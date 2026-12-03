const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion, makeCacheableSignalKeyStore } = require("@whiskeysockets/baileys");
const pino = require("pino");
const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
let anti = null;
try { anti = require("./Commands/anti.js"); } catch(e) { try { anti = require("./commands/anti.js"); } catch(e2) { console.log("anti.js not found, skipping"); } }
// FIXED: Removed top-level attachRecovery / anticorruption / antigcstatus - sock did not exist yet, always crashed
const { handleCommand } = require("./Commands");
const { handleCommand } = require("./plugins");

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

// ===== FIX: LID vs JID - OWNER FAIL ON MULTI-DEVICE - START =====
// WhatsApp multi-device sends owner sometimes as @lid, sometimes as @s.whatsapp.net
// Baileys puts the real JID in participantAlt / remoteJidAlt when participant is LID
// We must resolve to real JID first, else owner check fails
function resolveSender(msg, sock) {
  if (!msg || !msg.key) return null;
  // 1. If sender is LID, use Alt (real JID) if available
  const participant = msg.key.participant;
  const participantAlt = msg.key.participantAlt;
  const remoteJid = msg.key.remoteJid;
  const remoteJidAlt = msg.key.remoteJidAlt;

  // Group message: participant is sender
  if (participant) {
    if (String(participant).endsWith("@lid") && participantAlt) return participantAlt;
    if (String(participant).endsWith("@lid")) {
      // No Alt - try to find mapped JID from sock
      if (sock && sock._lidToJid && sock._lidToJid.get(participant)) return sock._lidToJid.get(participant);
      // Check if this LID is owner LID
      if (sock && sock._ownerLid && String(participant) === String(sock._ownerLid)) return sock._sessionOwnerJid || sock._sessionOwner;
      return participant; // keep LID, will be checked via _ownerLid below
    }
    return participant;
  }
  // DM message: remoteJid is sender
  if (remoteJid) {
    if (String(remoteJid).endsWith("@lid") && remoteJidAlt) return remoteJidAlt;
    if (String(remoteJid).endsWith("@lid") && sock && sock._lidToJid) {
      return sock._lidToJid.get(remoteJid) || remoteJid;
    }
    return remoteJid;
  }
  return null;
}

function isLid(id) {
  return String(id || "").endsWith("@lid");
}
// Check if a sender (JID or LID) matches a stored owner (JID or LID)
function matchesOwner(sender, ownerStored, sock) {
  if (!sender || !ownerStored) return false;
  const sNum = cleanNum(sender);
  const oNum = cleanNum(ownerStored);
  if (sNum && oNum && sNum === oNum) return true;
  // If sender is LID, check against sock owner LID
  if (sock && sock._ownerLid && String(sender) === String(sock._ownerLid)) return true;
  if (sock && sock._ownerLid && cleanNum(sock._ownerLid) === sNum) return true;
  // If ownerStored is LID, check mapping
  if (sock && sock._lidToJid) {
    const mapped = sock._lidToJid.get(String(sender));
    if (mapped && cleanNum(mapped) === oNum) return true;
  }
  return false;
}
// ===== FIX: LID vs JID - END =====

function isMainOwner(sender) {
  const num = cleanNum(sender);
  const mains = config.mainOwner || config.ownerNumber || config.owner || [];
  const list = Array.isArray(mains) ? mains : [mains];
  return list.some(n => cleanNum(n) === num);
}

function isSessionOwner(sender, sessionId, sock) {
  if (isMainOwner(sender)) return true;
  // FIX: check LID too
  if (sock && sock._ownerLid && (String(sender) === String(sock._ownerLid) || cleanNum(sender) === cleanNum(sock._ownerLid))) return true;
  if (sock && sock._sessionOwner) return matchesOwner(sender, sock._sessionOwner, sock) || cleanNum(sender) === cleanNum(sock._sessionOwner);
  return cleanNum(sender) === cleanNum(sessionId);
}

function isSudo(sender, sock) {
  if (!sock || !sock._sessionSudo) return false;
  return sock._sessionSudo.some(n => cleanNum(n) === cleanNum(sender));
}

function getSessionMode(sessionId) {
  return (sessionModes.get(String(sessionId)) || config.mode || "public").toLowerCase();
}
function setSessionMode(sessionId, mode) {
  sessionModes.set(String(sessionId), mode.toLowerCase());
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
      // FIX 1 - WAITING / CACHE MESSAGE: use cacheable keys, not raw state
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "silent" })),
      },
      logger: pino({ level: "silent" }),
      browser: Browsers.ubuntu("Chrome"),
      printQRInTerminal: false,
      // ===== OFFLINE FIX =====
      markOnlineOnConnect: true,
      syncFullHistory: false,
      generateHighQualityLinkPreview: true,
      keepAliveIntervalMs: 30000,
      retryRequestDelayMs: 2000,
      maxMsgRetryCount: 5,
      // FIX 1 - WAITING / CACHE MESSAGE: returning fake message caused "Waiting for this message". Must return undefined.
      getMessage: async (key) => {
        return undefined;
      }
    });
    sock._sessionOwner = sessionOwner;
    sock._sessionSudo = sessionSudo;
    sock._ownerFile = ownerFile;
    sock._sessionId = sessionId;
    // FIX: LID map for this session
    sock._lidToJid = new Map();
    sock._ownerLid = null;
    sock._sessionOwnerJid = sessionOwner.includes("@") ? sessionOwner : sessionOwner + "@s.whatsapp.net";

    // FIXED: Attach all anti modules HERE, after sock exists
    if (anti && anti.attachAnti) { try { anti.attachAnti(sock); } catch(e) { console.log("attachAnti error:", e.message); } }
    try { require("./Commands/recovery.fixed.js").attachRecovery(sock); } catch(e) {}
    try { require("./Commands/anticorruption.js").attachAntiCorruption(sock); } catch(e) {}
    try { require("./Commands/antigcstatus.js").attachAntiGcStatus(sock); } catch(e) { console.log("antigcstatus attach failed:", e.message); }

    // ===== OFFLINE FIX: keep-alive presence =====
    if (sock._keepAlive) clearInterval(sock._keepAlive);
    sock._keepAlive = setInterval(async () => {
      try { await sock.sendPresenceUpdate('available'); } catch {}
    }, 25000);

    sock.ev.on("creds.update", saveCreds);
    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;
      if (connection === "open") {
        console.log(`✅ [${sessionId}] Connected as`, sock.user?.id);
        const realOwner = cleanNum(sock.user?.id);
        // FIX: sock.user.id can be LID on multi-device - save both JID and LID
        if (sock.user?.id && String(sock.user.id).endsWith("@lid")) {
          sock._ownerLid = sock.user.id;
          // Try to get real JID from alt if Baileys provides it
          if (sock.user?.jid) sock._sessionOwnerJid = sock.user.jid;
        } else if (realOwner) {
          sock._sessionOwnerJid = sock.user.id;
        }
        if (realOwner && realOwner !== sessionOwner && !String(sock.user?.id).endsWith("@lid")) {
          sessionOwner = realOwner;
          sock._sessionOwner = realOwner;
          try { await fs.writeJson(ownerFile, { owner: realOwner, sudo: sessionSudo, mode: getSessionMode(sessionId), pairedAt: Date.now() }); } catch {}
          console.log(`👑 [${sessionId}] Bot Owner set to ${realOwner}`);
        }
        sessions.set(sessionId, sock);
        try { await sock.sendPresenceUpdate('available'); } catch {}
        try { await setBotProfile(sock); await followChannel(sock); } catch (e) { console.log("Post-connect tasks error:", e.message); }
      }
      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        // ===== OFFLINE FIX: 401 = logged out, others = reconnect =====
        const shouldReconnect = code !== DisconnectReason.loggedOut && code !== 401;
        console.log(`❌ [${sessionId}] Closed. Code:${code} Reconnect:`, shouldReconnect);
        if (sock._keepAlive) clearInterval(sock._keepAlive);
        if (sessions.get(sessionId) === sock) sessions.delete(sessionId);
        startingSet.delete(sessionId);
        if (shouldReconnect) {
          // backoff: 515 needs a bit longer, else 3s
          const delay = code === 515 ? 5000 : 3000;
          setTimeout(() => { if (!sessions.has(sessionId)) startSession(sessionId); }, delay);
        } else {
          console.log(`🔒 [${sessionId}] Logged out - need re-pair, not auto-reconnect`);
        }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages }) => {
      const msg = messages[0];
      if (!msg.message) return;

      const isFromMe = !!msg.key.fromMe;
      // ===== FIX: OWNER JID FAIL - USE resolveSender, NOT raw participant =====
      // This is the ONLY change in this handler - bot now responds to BOTH owner + others
      // Learn LID -> JID mapping for future messages
      if (msg.key.participant && msg.key.participantAlt) {
        sock._lidToJid.set(msg.key.participant, msg.key.participantAlt);
      }
      if (msg.key.remoteJid && msg.key.remoteJidAlt) {
        sock._lidToJid.set(msg.key.remoteJid, msg.key.remoteJidAlt);
      }
      // If message is from owner LID, remember it
      if (isFromMe && msg.key.participant && String(msg.key.participant).endsWith("@lid")) {
        sock._ownerLid = msg.key.participant;
      }
      const resolvedSender = resolveSender(msg, sock);
      const sender = isFromMe ? (sock.user?.id || sessionId) : (resolvedSender || msg.key.participant || msg.key.remoteJid);
      // For owner check, use BOTH resolved sender AND raw sender (in case one is LID)
      const senderForOwnerCheck = resolvedSender || sender;
      const senderNum = cleanNum(senderForOwnerCheck);
      // FIX: isBotOwner / isMain must check LID + JID
      const isBotOwner = isSessionOwner(senderForOwnerCheck, sessionId, sock) || (msg.key.participant && isSessionOwner(msg.key.participant, sessionId, sock)) || (msg.key.participantAlt && isSessionOwner(msg.key.participantAlt, sessionId, sock));
      const isMain = isMainOwner(senderForOwnerCheck) || (msg.key.participant && isMainOwner(msg.key.participant)) || (msg.key.participantAlt && isMainOwner(msg.key.participantAlt));
      // ===== END FIX =====

      if (isFromMe && !isBotOwner && !isMain) return;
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
      const mode = getSessionMode(sessionId);

      // FIXED: .self / .public / .private / .mode all work
      if (cmd === ".self" || cmd === ".public" || cmd === ".private" || cmd.startsWith(".mode ")) {
        if (!isBotOwner && !isMain) return;
        let newMode = "public";
        if (cmd === ".self" || cmd.includes("self")) newMode = "self";
        else if (cmd === ".private" || cmd.includes("private")) newMode = "private";
        else if (cmd === ".public" || cmd.includes("public")) newMode = "public";
        else return;
        setSessionMode(sessionId, newMode);
        try {
          const cur = await fs.readJson(ownerFile).catch(() => ({ owner: sessionOwner, sudo: sessionSudo }));
          cur.mode = newMode;
          await fs.writeJson(ownerFile, cur);
        } catch {}
        await sock.sendMessage(msg.key.remoteJid, { text: `✅ [${sessionId}] Mode set to ${newMode}. This does NOT affect other sessions.` });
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

      // FIXED: Removed .owner / .myid block here - let owner.js handle it, so it uses sock._sessionOwner

      // FIXED: MODE LOGIC - THE MAIN FIX
      // private / self = only Bot Owner + Sudo + Main Owner, everywhere (group + DM)
      // public = everyone in group + everyone in DM
      if ((mode === "self" || mode === "private") && !isBotOwner && !isMain && !isSudo(sender, sock)) return;
      // In public mode, do NOT block DM. Everyone can use bot in DM + group.
      // Owner-only commands are still blocked inside owner.js / handleCommand.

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
    // FIX 2 - ALL NUMBERS CAN LINK: if old sock exists but never registered, it was stuck on 2348071569915. Remove it and start fresh for THIS number.
    if (sock && !sock.authState?.creds?.registered) {
      try { sock.ev.removeAllListeners(); } catch {}
      sessions.delete(sessionId);
      startingSet.delete(sessionId);
      sock = null;
    }
    if (sock && sock.authState?.creds?.registered) {
      return res.json({ success: true, message: "Already registered", sessionId });
    }
    if (!sock) { sock = await startSession(sessionId); }
    await new Promise(r => setTimeout(r, 2000));
    if (!sock.authState.creds.registered) {
      // FIX 2: use the number from request, NOT a fixed number. Now any number works.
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
  // ===== OFFLINE FIX: auto-restore old sessions on boot =====
  try {
    const dirs = await fs.readdir(config.sessionDir);
    for (const d of dirs) {
      const full = path.join(config.sessionDir, d);
      if ((await fs.stat(full)).isDirectory()) {
        console.log(`🔄 Restoring session: ${d}`);
        startSession(d).catch(e => console.log("Restore failed", d, e.message));
        await new Promise(r => setTimeout(r, 1000));
      }
    }
  } catch {}
})();
