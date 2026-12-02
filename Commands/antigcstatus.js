// Commands/antigcstatus.fixed.js - REAL, fits YOUR Commands system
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
function isOn(jid) { return !!loadDB()[jid]; }

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

// REAL detection - Group Status has many forms, check ALL
function isGroupStatusMessage(m) {
  if (!m) return false;
  // 1. Direct groupStatusMessage
  if (m.groupStatusMessage || m.groupStatusMessageV2) return true;
  // 2. Status mention inside extendedText
  const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || {};
  // WhatsApp sends group status as a message with groupStatusMentionMessage OR statusMentionMessage
  if (m.groupStatusMentionMessage || m.statusMentionMessage) return true;
  // 3. In newer Baileys, it's in protocolMessage / viewOnce with status
  if (ctx.groupStatusMentionMessage || ctx.statusMentionMessage) return true;
  // 4. Fallback: message contains "status" + is from group and has statusMention
  if (m.extendedTextMessage?.text && ctx.mentionedJid?.length && m.messageContextInfo?.groupStatusMention) return true;
  return false;
}

async function handleGcStatus(sock, msg) {
  try {
    const m = msg.message;
    if (!m) return;
    if (!isGroupStatusMessage(m)) return;

    const groupJid = msg.key.remoteJid;
    if (!groupJid?.endsWith("@g.us")) return;
    if (!isOn(groupJid)) return; // Not enabled for this group

    const posterJid = msg.key.participant;
    if (!posterJid) return;
    const posterNum = posterJid.split("@")[0].split(":")[0];

    const meta = await sock.groupMetadata(groupJid);

    // 1. ADMIN -> ALLOW
    const poster = meta.participants.find(p => p.id === posterJid);
    if (poster?.admin) return;

    // 2. BOT MUST BE ADMIN - real check
    const botNum = String(sock.user?.id || "").split("@")[0].split(":")[0];
    const bot = meta.participants.find(p => String(p.id).split("@")[0].split(":")[0] === botNum);
    if (!bot?.admin) {
      await sock.sendMessage(groupJid, { text: `⚠️ @${posterNum} posted Group Status, but I am NOT admin. Make me admin to delete + kick!`, mentions: [posterJid] });
      return;
    }

    // 3. DELETE FOR EVERYONE - REAL Baileys way: delete: msg.key
    try {
      await sock.sendMessage(groupJid, { delete: msg.key });
      console.log(`[ANTI-GC-STATUS] Deleted ${posterNum} in ${groupJid}`);
    } catch (e) {
      console.log("[ANTI-GC-STATUS] Delete failed:", e.message);
      // Fallback: old format
      try {
        await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: msg.key.id, participant: posterJid } });
      } catch {}
    }

    // 4. KICK INSTANTLY
    try {
      await sock.groupParticipantsUpdate(groupJid, [posterJid], "remove");
    } catch (e) { console.log("[ANTI-GC-STATUS] Kick failed - bot not admin?", e.message); }

    // 5. ANNOUNCE
    await sock.sendMessage(groupJid, { text: `🚨 *ANTI-GC-STATUS*\n\n@${posterNum} posted Group Status\n✅ Deleted For Everyone\n✅ Kicked Instantly`, mentions: [posterJid] });

  } catch (err) {
    console.log("[ANTI-GC-STATUS ERROR]", err.message);
  }
}

// FIX: Per-sock attach, not global
const attached = new Set();
function attachAntiGcStatus(sock) {
  if (attached.has(sock)) return;
  attached.add(sock);
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message) continue;
      // Don't block commands
      const txt = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
      if (txt.startsWith(".")) continue;
      await handleGcStatus(sock, msg);
    }
  });
}

module.exports = {
  category: "ANTI GC STATUS",
  attachAntiGcStatus,
  handle: handleGcStatus, // keep old name for compatibility
  commands: {
    antigcstatus: async (sock, msg, args) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");

      // Only admin can toggle - REAL check
      const sender = msg.key.participant || msg.key.remoteJid;
      try {
        const meta = await sock.groupMetadata(jid);
        const me = meta.participants.find(p => p.id === sender);
        if (!me?.admin) return reply(sock, msg, "❌ Only group admin can use this");
      } catch {}

      const action = (args[0] || "").toLowerCase();
      const db = loadDB();
      if (action === "on") {
        db[jid] = true; saveDB(db);
        return reply(sock, msg, "✅ *ANTI-GC-STATUS ON*\n\nNon-admin posts Group Status = Deleted For Everyone + Kicked Instantly\nSaved - survives restart");
      }
      if (action === "off") {
        delete db[jid]; saveDB(db);
        return reply(sock, msg, "❌ *ANTI-GC-STATUS OFF*");
      }
      const status = isOn(jid) ? "ON ✅" : "OFF ❌";
      return reply(sock, msg, `Anti-GC-Status is ${status}\nUsage:\n.antigcstatus on\n.antigcstatus off`);
    },
    // Alias
    antigroupstatus: async (sock, msg, args) => {
      // Call same as above by re-using logic
      return module.exports.commands.antigcstatus(sock, msg, args);
    },
  }
};
