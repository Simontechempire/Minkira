const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const pino = require("pino");
const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
// FIX 1: Don't call attachAnti(sock) here - sock doesn't exist yet
let anti = null;
try { anti = require("./commands/anti.js"); } catch(e) { console.log("anti.js not found, skipping"); }
const { handleCommand } = require("./Commands");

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

// FIX 2: Owner comes from saved owner.json, not just sessionId
function isSessionOwner(sender, sessionId, sock) {
  if (isMainOwner(sender)) return true;
  if (sock && sock._sessionOwner) return cleanNum(sender) === cleanNum(sock._sessionOwner);
  return cleanNum(sender) === cleanNum(sessionId);
}

function isSudo(sender, sock) {
  if (!sock || !sock._sessionSudo) return false;
  return sock._sessionSudo.some(n => cleanNum(n) === cleanNum(sender));
}

function getSessionMode(sessionId) {
  return sessionModes.get(String(sessionId)) || config.mode || "public";
}
function setSessionMode(sessionId, mode) {
  sessionModes.set(String(sessionId), mode);
}
// Export for commands.js to use for .self / .public / .ban
module.exports._minkira = { getSessionMode, setSessionMode, isMainOwner, isSessionOwner, isSudo, bannedUsers };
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

    // FIX 2: Load / Save owner per session - David stays David, Mji stays Mji
    const ownerFile = path.join(sessionPath, "owner.json");
    let sessionOwner = cleanNum(sessionId);
    let sessionSudo = [];
    let sessionModeSaved = null;
    if (await fs.pathExists(ownerFile)) {
      try {
        const saved = await fs.readJson(ownerFile);
        sessionOwner = saved.owner || sessionOwner;
        sessionSudo = saved.sudo || [];
        sessionModeSaved = saved.mode || null;
      } catch {}
    } else {
      // First pairing - pairer IS the owner
      await fs.writeJson(ownerFile, { owner: sessionOwner, sudo: [], mode: config.mode || "public", pairedAt: Date.now() });
    }
    if (sessionModeSaved) sessionModes.set(String(sessionId), sessionModeSaved);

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

    // Attach owner + sudo + ownerFile to sock so commands can use it
    sock._sessionOwner = sessionOwner;
    sock._sessionSudo = sessionSudo;
    sock._ownerFile = ownerFile;
    sock._sessionId = sessionId;

    // FIX 1: attach anti AFTER sock exists
    if (anti && anti.attachAnti) { try { anti.attachAnti(sock); } catch(e) { console.log("attachAnti error:", e.message); } }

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

        console.log(`❌ [${sessionId}] Closed. Code:${code} Reconnect:`, shouldReconnect);
        // FIX 4: Only delete THIS sock, never another session
        if (sessions.get(sessionId) === sock) sessions.delete(sessionId);
        startingSet.delete(sessionId);

        if (shouldReconnect) {
          setTimeout(() => { if (!sessions.has(sessionId)) startSession(sessionId); }, 3000);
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
        if (!isSessionOwner(sender, sessionId, sock)) return;
        const mode = cmd.includes("self") ? "self" : "public";
        setSessionMode(sessionId, mode);
        // Save mode to owner.json so it survives restart
        try {
          const cur = await fs.readJson(ownerFile).catch(() => ({ owner: sessionOwner, sudo: sessionSudo }));
          cur.mode = mode;
          await fs.writeJson(ownerFile, cur);
        } catch {}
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
      if (getSessionMode(sessionId) === "self" && !isSessionOwner(sender, sessionId, sock)) return;

      // FIX 3: PRIVATE LOCK - In private, only Owner + Sudo, NO public
      // Bot should respond to person who paired it, to respond to another person
      // In group it stays public/self as above. In private it is locked.
      if (!isGroup) {
        const allowedPrivate = isSessionOwner(sender, sessionId, sock) || isSudo(sender, sock) || isMainOwner(sender);
        if (!allowedPrivate) return;
      }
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

    // FIX 4: If already registered, don't create another sock - don't kick other sessions
    let sock = sessions.get(sessionId);
    if (sock && sock.authState?.creds?.registered) {
      return res.json({ success: true, message: "Already registered", sessionId });
    }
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
