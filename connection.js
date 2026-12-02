const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const pino = require("pino");
const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
const anti = require("./Commands/anti.js").attachAnti(sock);
const { handleCommand } = require("./commands");

const { setBotProfile, followChannel } = require("./function");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const sessions = new Map(); // sessionId → sock
const startingSet = new Set(); // FIX: per-session lock, not global

// ===== MINKIRA FIX: PER-SESSION CONTROL =====
// sessionId -> "public" | "self"
const sessionModes = new Map();
const bannedUsers = new Set((config.bannedNumbers || []).map(n => String(n).replace(/[^0-9]/g, "")));

function cleanNum(id) {
  return String(id || "").split("@")[0].replace(/[^0-9]/g, "");
}

function isMainOwner(sender) {
  const num = cleanNum(sender);
  const mains = config.mainOwner || config.ownerNumber || config.owner || [];
  const list = Array.isArray(mains) ? mains : [mains];
  return list.some(n => cleanNum(n) === num);
}

function isSessionOwner(sender, sessionId) {
  if (isMainOwner(sender)) return true;
  return cleanNum(sender) === cleanNum(sessionId);
}

function getSessionMode(sessionId) {
  return sessionModes.get(String(sessionId)) || config.mode || "public";
}
function setSessionMode(sessionId, mode) {
  sessionModes.set(String(sessionId), mode);
}
// Export for commands.js to use for .self / .public / .ban
module.exports._minkira = { getSessionMode, setSessionMode, isMainOwner, isSessionOwner, bannedUsers };
// ===== END FIX =====

async function startSession(sessionId = "main") {
  if (sessions.has(sessionId)) return sessions.get(sessionId);

  // FIX: wait only for THIS session, not all sessions
  while (startingSet.has(sessionId)) await new Promise(r => setTimeout(r, 400));
  if (sessions.has(sessionId)) return sessions.get(sessionId);

  startingSet.add(sessionId);

  try {
    const sessionPath = path.join(config.sessionDir, sessionId);
    await fs.ensureDir(sessionPath);

    const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      browser: Browsers.ubuntu("Chrome"),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: true
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;

      if (connection === "open") {
        console.log(`✅ [${sessionId}] Connected as`, sock.user?.id);
        sessions.set(sessionId, sock);

        try {
          await setBotProfile(sock);
          await followChannel(sock);
        } catch (e) {
          console.log("Post-connect tasks error:", e.message);
        }
      }

      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = code !== DisconnectReason.loggedOut;

        console.log(`❌ [${sessionId}] Closed. Reconnect:`, shouldReconnect);
        sessions.delete(sessionId);

        if (shouldReconnect) {
          setTimeout(() => startSession(sessionId), 3000);
        }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages }) => {
      const msg = messages[0];
      if (!msg.message || msg.key.fromMe) return;

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        "";

      if (
        text.startsWith("❌") ||
        text.startsWith("⏳") ||
        text.startsWith("Pong") ||
        text.startsWith("✅") ||
        text.startsWith("Order Complete")
      ) return;

      // ===== MINKIRA FIX: CHECK BEFORE HANDLE =====
      const sender = msg.key.participant || msg.key.remoteJid;
      const senderNum = cleanNum(sender);

      // 1. Banned by Main Owner - cannot use ANY session, except Main Owner himself
      if (bannedUsers.has(senderNum) && !isMainOwner(sender)) return;

      // 2. Handle .self / .public / .ban / .unban here, per-session, before normal commands
      const cmd = text.trim().toLowerCase();
      const isGroup = msg.key.remoteJid?.endsWith("@g.us");

      // .self / .public - only Session Owner or Main Owner, only affects THIS session
      if (cmd === ".self" || cmd === ".public" || cmd === ".mode self" || cmd === ".mode public") {
        if (!isSessionOwner(sender, sessionId)) return;
        const mode = cmd.includes("self") ? "self" : "public";
        setSessionMode(sessionId, mode);
        await sock.sendMessage(msg.key.remoteJid, { text: `✅ [${sessionId}] Mode set to ${mode}. This does NOT affect other sessions.` });
        return;
      }

      // .ban <number> - ONLY Main Owner, bans from ALL sessions
      if (cmd.startsWith(".ban ")) {
        if (!isMainOwner(sender)) return;
        const target = cleanNum(cmd.split(" ")[1]);
        if (target) bannedUsers.add(target);
        await sock.sendMessage(msg.key.remoteJid, { text: `✅ Banned ${target} from MINKIRA (all sessions)` });
        return;
      }

      // .unban <number> - ONLY Main Owner
      if (cmd.startsWith(".unban ")) {
        if (!isMainOwner(sender)) return;
        const target = cleanNum(cmd.split(" ")[1]);
        if (target) bannedUsers.delete(target);
        await sock.sendMessage(msg.key.remoteJid, { text: `✅ Unbanned ${target}` });
        return;
      }

      // 3. If THIS session is in self mode, only Session Owner / Main Owner can use it
      if (getSessionMode(sessionId) === "self" && !isSessionOwner(sender, sessionId)) return;
      // ===== END FIX =====

      await handleCommand(sock, msg, text, sessionId);
    });

    await new Promise(r => setTimeout(r, 1500));

    sessions.set(sessionId, sock);
    startingSet.delete(sessionId);
    return sock;

  } catch (err) {
    startingSet.delete(sessionId);
    console.error("startSession error:", err.message);
    throw err;
  }
}

// ========== PAIRING ENDPOINT ==========
app.post("/pair", async (req, res) => {
  try {
    const number = (req.body.number || "").replace(/[^0-9]/g, "");
    if (!number) return res.json({ error: "Number required" });

    const sessionId = number;

    let sock = sessions.get(sessionId);
    if (!sock) {
      sock = await startSession(sessionId);
    }

    await new Promise(r => setTimeout(r, 2000));

    if (!sock.authState.creds.registered) {
      const code = await sock.requestPairingCode(number);
      console.log(`🔐 Pairing code for ${number}: ${code}`);
      return res.json({ success: true, code, sessionId });
    } else {
      return res.json({ success: true, message: "Already registered", sessionId });
    }
  } catch (e) {
    console.error("Pair error:", e.message);
    res.json({ error: e.message });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start
(async () => {
  await fs.ensureDir(config.sessionDir);
  app.listen(config.port, () => {
    console.log(`🚀 Dashboard running on http://localhost:${config.port}`);
  });
})();
