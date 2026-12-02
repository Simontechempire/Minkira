const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const pino = require("pino");
const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
let anti = null;
try { anti = require("./Commands/anti.js"); } catch(e) { try { anti = require("./commands/anti.js"); } catch(e2) { console.log("anti.js not found, skipping"); } }
try { require("./Commands/recovery.fixed.js").attachRecovery(sock); } catch(e) {}
try { require("./Commands/anticorruption.js").attachAntiCorruption(sock); } catch(e) {}
try { require("./Commands/antigcstatus.js").attachAntiGcStatus(sock); } catch(e) { console.log("antigcstatus attach failed:", e.message); }
const { handleCommand } = require("./Commands");

const { setBotProfile, followChannel } = require("./function");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const sessions = new Map();
const startingSet = new Set();

// ===== MINKIRA: MAIN OWNER vs BOT OWNER =====
// MAIN OWNER = You, creator of bot, controls ALL sessions
// BOT OWNER = Person who paired / linked, controls ONLY his session
// BOT OWNER is NOT sudo. Sudo is someone Bot Owner adds later.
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

function isSessionOwner(sender, sessionId, sock) {
  if (isMainOwner(sender)) return true;
  if (sock && sock._sessionOwner) return cleanNum(sender) === cleanNum(sock._sessionOwner);
  // Fallback: Bot Owner = sessionId = paired number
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
module.exports._minkira = { getSessionMode, setSessionMode, isMainOwner, isSessionOwner, isSudo, bannedUsers };
// ===== END =====

async function startSession(sessionId = "main") {
  if (sessions.has(sessionId)) return sessions.get(sessionId);
  while (startingSet.has(sessionId)) await new Promise(r => setTimeout(r, 400));
  if (sessions.has(sessionId)) return sessions.get(sessionId);
  startingSet.add(sessionId);
  try {
    const sessionPath = path.join(config.sessionDir, sessionId);
    await fs.ensureDir(sessionPath);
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
    sock._sessionOwner = sessionOwner;
    sock._sessionSudo = sessionSudo;
    sock._ownerFile = ownerFile;
    sock._sessionId = sessionId;
    if (anti && anti.attachAnti) { try { anti.attachAnti(sock); } catch(e) { console.log("attachAnti error:", e.message); } }
    sock.ev.on("creds.update", saveCreds);
    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;
      if (connection === "open") {
        console.log(`✅ [${sessionId}] Connected as`, sock.user?.id);
        // FIX: Real Bot Owner = connected WhatsApp number, save it
        const realOwner = cleanNum(sock.user?.id);
        if (realOwner && realOwner !== sessionOwner) {
          sessionOwner = realOwner;
          sock._sessionOwner = realOwner;
          try { await fs.writeJson(ownerFile, { owner: realOwner, sudo: sessionSudo, mode: getSessionMode(sessionId), pairedAt: Date.now() }); } catch {}
          console.log(`👑 [${sessionId}] Bot Owner set to ${realOwner}`);
        }
        sessions.set(sessionId, sock);
        try { await setBotProfile(sock); await followChannel(sock); } catch (e) { console.log("Post-connect tasks error:", e.message); }
      }
      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = code !== DisconnectReason.loggedOut;
        console.log(`❌ [${sessionId}] Closed. Code:${code} Reconnect:`, shouldReconnect);
        if (sessions.get(sessionId) === sock) sessions.delete(sessionId);
        startingSet.delete(sessionId);
        if (shouldReconnect) { setTimeout(() => { if (!sessions.has(sessionId)) startSession(sessionId); }, 3000); }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages }) => {
      const msg = messages[0];
      if (!msg.message) return;

      // ===== FIX: BOT OWNER REPLY - THE MAIN FIX =====
      // Bot Owner IS the bot account, so his messages come as fromMe = true
      // Old code: if (fromMe) return -> ignored Bot Owner forever
      // New: If fromMe AND sender is Bot Owner / Main Owner, DO NOT ignore, treat as command
      const isFromMe = !!msg.key.fromMe;
      // Who sent it? If fromMe, sender = bot itself = Bot Owner. If not fromMe, sender = participant / remoteJid
      const sender = isFromMe ? (sock.user?.id || sessionId) : (msg.key.participant || msg.key.remoteJid);
      const senderNum = cleanNum(sender);
      const isBotOwner = isSessionOwner(sender, sessionId, sock);
      const isMain = isMainOwner(sender);

      // Ignore fromMe ONLY if it's NOT Bot Owner / Main Owner (e.g. bot's own auto replies)
      if (isFromMe && !isBotOwner && !isMain) return;
      // Ignore other bots / status
      if (msg.key.remoteJid === "status@broadcast") return;

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        "";
      if (!text) return;
      if (
        text.startsWith("❌") ||
        text.startsWith("⏳") ||
        text.startsWith("Pong") ||
        text.startsWith("✅") ||
        text.startsWith("Order Complete")
      ) return;

      if (bannedUsers.has(senderNum) && !isMain) return;

      const cmd = text.trim().toLowerCase();
      const isGroup = msg.key.remoteJid?.endsWith("@g.us");

      if (cmd === ".self" || cmd === ".public" || cmd === ".mode self" || cmd === ".mode public") {
        if (!isBotOwner) return;
        const mode = cmd.includes("self") ? "self" : "public";
        setSessionMode(sessionId, mode);
        try {
          const cur = await fs.readJson(ownerFile).catch(() => ({ owner: sessionOwner, sudo: sessionSudo }));
          cur.mode = mode;
          await fs.writeJson(ownerFile, cur);
        } catch {}
        await sock.sendMessage(msg.key.remoteJid, { text: `✅ [${sessionId}] Mode set to ${mode}. This does NOT affect other sessions.` });
        return;
      }
      if (cmd.startsWith(".ban ")) {
        if (!isMain) return;
        const target = cleanNum(cmd.split(" ")[1]);
        if (target) bannedUsers.add(target);
        await sock.sendMessage(msg.key.remoteJid, { text: `✅ Banned ${target} from MINKIRA (all sessions)` });
        return;
      }
      if (cmd.startsWith(".unban ")) {
        if (!isMain) return;
        const target = cleanNum(cmd.split(" ")[1]);
        if (target) bannedUsers.delete(target);
        await sock.sendMessage(msg.key.remoteJid, { text: `✅ Unbanned ${target}` });
        return;
      }

      // .owner - Bot Owner can check who owns this session
      if (cmd === ".owner" || cmd === ".myid") {
        await sock.sendMessage(msg.key.remoteJid, { text: `👑 Bot Owner: ${sock._sessionOwner}\n🛠️ Main Owner: ${(Array.isArray(config.mainOwner) ? config.mainOwner[0] : config.mainOwner) || "Not set"}\n📱 Session: ${sessionId}\nMode: ${getSessionMode(sessionId)}` });
        return;
      }

      if (getSessionMode(sessionId) === "self" && !isBotOwner) return;
      if (!isGroup) {
        const allowedPrivate = isBotOwner || isSudo(sender, sock) || isMain;
        if (!allowedPrivate) return;
      }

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

app.post("/pair", async (req, res) => {
  try {
    const number = (req.body.number || "").replace(/[^0-9]/g, "");
    if (!number) return res.json({ error: "Number required" });
    const sessionId = number;
    let sock = sessions.get(sessionId);
    if (sock && sock.authState?.creds?.registered) {
      return res.json({ success: true, message: "Already registered", sessionId });
    }
    if (!sock) { sock = await startSession(sessionId); }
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

(async () => {
  await fs.ensureDir(config.sessionDir);
  app.listen(config.port, () => {
    console.log(`🚀 Dashboard running on http://localhost:${config.port}`);
  });
})();
