// Commands/antigcstatus.js - ANTI-GC-STATUS - REAL, ALWAYS ON, NO TOGGLE
// Like ANTILINK: If someone posts link -> deleted.
// Here: If someone posts GROUP STATUS -> deleted for everyone instantly.
// Deletes: Image, Video, Text, Link - all types. No on/off, no guessing.

const fs = require("fs");
const path = require("path");
const DB_PATH = path.join(__dirname, "../database/antigcstatus.json");

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, "{}");
    return JSON.parse(fs.readFileSync(DB_PATH));
  } catch { return {}; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }
function addStat(jid) {
  const db = loadDB();
  if (!db[jid]) db[jid] = { deleted: 0, lastDelete: null, lastType: null, lastUser: null };
  db[jid].deleted = (db[jid].deleted || 0) + 1;
  saveDB(db);
  return db[jid];
}

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

// REAL detection - Group Status has MANY forms in Baileys, check ALL
function isGroupStatusMessage(m, msg) {
  if (!m) return false;
  // 1. Direct group status message types
  if (m.groupStatusMessage || m.groupStatusMessageV2 || m.groupStatusMentionMessage || m.statusMentionMessage) return true;
  // 2. ContextInfo contains status mention
  const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || m.documentMessage?.contextInfo || {};
  if (ctx.groupStatusMentionMessage || ctx.statusMentionMessage) return true;
  if (ctx.groupStatusMention || ctx.isGroupStatusMention) return true;
  // 3. messageContextInfo
  if (msg.messageContextInfo?.groupStatusMention) return true;
  if (m.messageContextInfo?.groupStatusMention) return true;
  // 4. Protocol / viewOnce wrapper
  if (m.viewOnceMessageV2?.message?.groupStatusMessage) return true;
  if (m.viewOnceMessage?.message?.groupStatusMessage) return true;
  // 5. Baileys newer: protocolMessage with group status
  if (m.protocolMessage?.groupStatusMessage) return true;
  return false;
}

function getType(m) {
  if (m.imageMessage) return "Image";
  if (m.videoMessage) return "Video";
  if (m.stickerMessage) return "Sticker";
  if (m.audioMessage) return "Audio / Voice";
  if (m.documentMessage) return "Document";
  if (m.extendedTextMessage || m.conversation) return "Text";
  if (m.groupStatusMessage || m.groupStatusMessageV2) return "Group Status";
  return "Status";
}

async function handleGcStatus(sock, msg) {
  try {
    const m = msg.message;
    if (!m) return false;
    if (!isGroupStatusMessage(m, msg)) return false;

    const groupJid = msg.key.remoteJid;
    if (!groupJid?.endsWith("@g.us")) return false;
    if (msg.key.fromMe) return false;

    const posterJid = msg.key.participant || msg.key.remoteJid;
    if (!posterJid) return false;
    const posterNum = posterJid.split("@")[0].split(":")[0];
    const type = getType(m);

    // REAL admin check from real groupMetadata
    const meta = await sock.groupMetadata(groupJid);
    const poster = meta.participants.find(p => p.id === posterJid || p.lid === posterJid || p.pn === posterJid);
    if (poster?.admin) return false; // Admin allowed - do NOT delete

    const botNum = String(sock.user?.id || "").split("@")[0].split(":")[0];
    const bot = meta.participants.find(p => String(p.id).split("@")[0].split(":")[0] === botNum || p.lid === sock.user?.lid);
    if (!bot?.admin) {
      // Cannot delete without admin - tell real truth, don't fake delete
      await sock.sendMessage(groupJid, { text: `⚠️ @${posterNum} posted Group Status (${type}), but I am NOT admin. Make me admin to delete it.`, mentions: [posterJid] });
      return true;
    }

    // REAL DELETE FOR EVERYONE - same as antilink does for link
    // Works for Image, Video, Text, Link - all use same delete: msg.key
    let deleted = false;
    try { await sock.sendMessage(groupJid, { delete: msg.key }); deleted = true; } catch {}
    if (!deleted) {
      try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: msg.key.id, participant: posterJid } }); deleted = true; } catch {}
    }

    if (deleted) {
      const stat = addStat(groupJid);
      const db = loadDB();
      db[groupJid].lastDelete = new Date().toISOString();
      db[groupJid].lastType = type;
      db[groupJid].lastUser = posterNum;
      saveDB(db);

      // Announce - like antilink announces
      await sock.sendMessage(groupJid, { text: `🚨 *ANTI-GC-STATUS*\n\n@${posterNum} posted Group Status (${type})\n✅ Deleted For Everyone Instantly\n\nGroup Status is NOT allowed here.\nTotal deleted in this group: ${stat.deleted}`, mentions: [posterJid] });
      console.log(`[ANTI-GC-STATUS] Deleted ${type} from ${posterNum} in ${groupJid}`);
      return true;
    }
    return false;
  } catch (err) {
    console.log("[ANTI-GC-STATUS ERROR]", err.message);
    return false;
  }
}

const attached = new Set();
function attachAntiGcStatus(sock) {
  if (attached.has(sock)) return;
  attached.add(sock);
  // 1. Normal messages - Group Status comes as messages.upsert
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message) continue;
      await handleGcStatus(sock, msg);
    }
  });
  // 2. Also check messages.update - some status updates come here
  sock.ev.on("messages.update", async (updates) => {
    for (const u of updates) {
      if (u.update?.message) {
        await handleGcStatus(sock, { key: u.key, message: u.update.message, messageContextInfo: u.update.messageContextInfo });
      }
    }
  });
  console.log('🚨 [MINKIRA] Anti-GC-Status attached - ALWAYS ON, NO TOGGLE');
}

module.exports = {
  category: "ANTI GC STATUS",
  attachAntiGcStatus,
  handle: handleGcStatus,
  commands: {
    // NO on/off anymore. Only real status from real file.
    antigcstatus: async (sock, msg, args) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");
      const db = loadDB();
      const s = db[jid] || { deleted: 0, lastDelete: null, lastType: null, lastUser: null };
      return reply(sock, msg, `🚨 *ANTI-GC-STATUS - ALWAYS ON*\n\nNo need to turn on. Like ANTILINK.\n\nIf anyone posts Group Status -> Deleted For Everyone Instantly.\n\n✅ Real deleted: ${s.deleted}\n📝 Last type: ${s.lastType || "None yet"}\n👤 Last user: ${s.lastUser ? "@" + s.lastUser : "None yet"}\n⏰ Last delete: ${s.lastDelete ? new Date(s.lastDelete).toLocaleString("en-NG") : "None yet"}\n\nDeletes: Image ✅ Video ✅ Text ✅ Link ✅`);
    },
    antigroupstatus: async (sock, msg, args) => {
      return module.exports.commands.antigcstatus(sock, msg, args);
    },
    antigcstatusstatus: async (sock, msg, args) => {
      return module.exports.commands.antigcstatus(sock, msg, args);
    },
  }
};
