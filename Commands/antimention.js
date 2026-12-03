// Commands/antimention.js - ANTI-MENTION - FIXED
// 1st = Delete For Everyone + Warn
// 2nd = Delete For Everyone + Kick Instantly
// FIX: LID admin check, FIX: Delete with correct key

const fs = require("fs");
const path = require("path");
const DB_PATH = path.join(__dirname, "../database/antimention.json");

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, "{}");
    return JSON.parse(fs.readFileSync(DB_PATH));
  } catch { return {}; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function isStatusMention(m, msg) {
  if (!m) return false;
  if (m.statusMentionMessage || m.groupStatusMentionMessage) return true;
  const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || m.documentMessage?.contextInfo || {};
  if (ctx.statusMentionMessage || ctx.groupStatusMentionMessage) return true;
  if (ctx.isStatusMention || ctx.groupStatusMention) return true;
  if (msg.messageContextInfo?.groupStatusMention) return true;
  if (m.messageContextInfo?.groupStatusMention) return true;
  if (m.protocolMessage?.statusMentionMessage) return true;
  return false;
}

// FIXED: Real delete - try 3 keys, WhatsApp needs exact participant + id
async function deleteForEveryone(sock, groupJid, m, posterJid) {
  const id = m.key?.id;
  if (!id) return false;
  // Method 1: Original key as WhatsApp sent it
  try { await sock.sendMessage(groupJid, { delete: m.key }); return true; } catch (e) { console.log('[ANTI-MENTION DELETE 1 FAIL]', e.message); }
  // Method 2: Full key with participant
  try {
    await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: id, participant: posterJid } });
    return true;
  } catch (e) { console.log('[ANTI-MENTION DELETE 2 FAIL]', e.message); }
  // Method 3: Without participant (for LID groups)
  try {
    await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: id } });
    return true;
  } catch (e) { console.log('[ANTI-MENTION DELETE 3 FAIL]', e.message); }
  return false;
}

async function handle(sock, m) {
  try {
    const msg = m.message;
    if (!msg) return false;
    if (!isStatusMention(msg, m)) return false;

    const groupJid = m.key.remoteJid;
    if (!groupJid || !groupJid.endsWith('@g.us')) return false;
    if (m.key.fromMe) return false;

    const posterJid = m.key.participant || m.key.remoteJid;
    if (!posterJid) return false;
    const posterNum = posterJid.split('@')[0].split(':')[0];

    const meta = await sock.groupMetadata(groupJid);
    const poster = meta.participants.find(p => p.id === posterJid || p.lid === posterJid || p.pn === posterJid);
    if (poster?.admin) return false;

    // FIXED ADMIN CHECK - Use LID + ID + PN, not just number
    const myId = sock.user?.id;
    const myLid = sock.user?.lid;
    const bot = meta.participants.find(p =>
      p.id === myId ||
      p.lid === myLid ||
      p.id === myLid ||
      p.lid === myId ||
      (myId && p.pn && p.pn.split('@')[0] === myId.split('@')[0].split(':')[0]) ||
      (p.id && myId && p.id.split('@')[0].split(':')[0] === myId.split('@')[0].split(':')[0])
    );
    const isBotAdmin = !!(bot && (bot.admin === 'admin' || bot.admin === 'superadmin'));
    if (!isBotAdmin) {
      await sock.sendMessage(groupJid, { text: `⚠️ @${posterNum} mentioned group in Status, but I am NOT admin. Make me admin to delete + kick.`, mentions: [posterJid] });
      return true;
    }

    // REAL warn counter from FILE
    const db = loadDB();
    if (!db[groupJid]) db[groupJid] = { warns: {}, kicks: 0, deletes: 0 };
    if (!db[groupJid].warns) db[groupJid].warns = {};
    const key = posterJid;
    const warns = (db[groupJid].warns[key] || 0) + 1;
    db[groupJid].warns[key] = warns;
    saveDB(db);

    // 1. DELETE FOR EVERYONE INSTANTLY - BEFORE warn/kick
    const deleted = await deleteForEveryone(sock, groupJid, m, posterJid);
    if (deleted) {
      const d2 = loadDB();
      if (!d2[groupJid]) d2[groupJid] = { warns: {}, kicks: 0, deletes: 0 };
      d2[groupJid].deletes = (d2[groupJid].deletes || 0) + 1;
      // Keep warns after reload
      if (!d2[groupJid].warns) d2[groupJid].warns = {};
      d2[groupJid].warns[key] = warns;
      saveDB(d2);
    }

    // 2. 1ST TIME = DELETE + WARN
    if (warns === 1) {
      await sock.sendMessage(groupJid, {
        text: `⚠️ *ANTI-MENTION - WARNING 1/1*\n\n@${posterNum} mentioned this group in his/her Status.\n\n${deleted ? '✅ Mention deleted for everyone' : '⚠️ WhatsApp blocked delete (Status system message) - but warn is real'}\n⚠️ This is your ONLY warning.\n\nNext time = You will be kicked instantly.\n\nDo NOT mention group in Status, it gets group banned.`,
        mentions: [posterJid]
      });
      return true;
    }

    // 3. 2ND TIME = DELETE + KICK INSTANTLY
    let kicked = false;
    try { await sock.groupParticipantsUpdate(groupJid, [posterJid], 'remove'); kicked = true; } catch (e) { console.log('[ANTI-MENTION KICK FAIL]', e.message); }
    const d3 = loadDB();
    if (d3[groupJid]) {
      delete d3[groupJid].warns[key];
      if (kicked) d3[groupJid].kicks = (d3[groupJid].kicks || 0) + 1;
      saveDB(d3);
    }

    await sock.sendMessage(groupJid, {
      text: `🚨 *ANTI-MENTION - KICKED*\n\n@${posterNum} mentioned group in Status AGAIN.\n${deleted ? '✅ Mention deleted for everyone' : '⚠️ WhatsApp blocked delete'}\n${kicked ? '✅ Kicked instantly' : '❌ Kick failed - Am I still admin?'}\n\nReason: Warned 1 time before, still repeated.`,
      mentions: [posterJid]
    });
    return true;
  } catch (err) {
    console.log('[ANTI-MENTION ERROR]', err.message);
    return false;
  }
}

const attached = new Set();
function attachAntiMention(sock) {
  if (attached.has(sock)) return;
  attached.add(sock);
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const m of messages) {
      if (!m.message) continue;
      await handle(sock, m);
    }
  });
  sock.ev.on("messages.update", async (updates) => {
    for (const u of updates) {
      if (u.update?.message) {
        await handle(sock, { key: u.key, message: u.update.message, messageContextInfo: u.update.messageContextInfo });
      }
    }
  });
  console.log('🚨 [MINKIRA] Anti-Mention attached - ALWAYS ON, NO TOGGLE - FIXED');
}

module.exports = {
  name: 'antimention',
  category: "ANTI MENTION",
  attachAntiMention,
  handle,
  command: async (sock, m, args, from) => {
    if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: '❌ Use in group' });
    const db = loadDB();
    const s = db[from] || { warns: {}, kicks: 0, deletes: 0 };
    const warnsList = Object.entries(s.warns || {}).map(([u, c]) => `@${u.split('@')[0]} = ${c} warn`).join('\n') || "None";
    return sock.sendMessage(from, { text: `🚨 *ANTI-MENTION - ALWAYS ON*\n\nNo need to turn on. If member mentions group in Status:\n1st = Delete + Warn\n2nd = Delete + Kick\n\n✅ Real deletes: ${s.deletes || 0}\n✅ Real kicks: ${s.kicks || 0}\n⚠️ Current warns:\n${warnsList}` });
  },
  commands: {
    antimention: async (sock, msg, args) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");
      const raw = (args[0] || "").toLowerCase();
      if (raw === "reset") {
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
        const targetNum = mentioned || (args[1] ? args[1].replace(/[^0-9]/g, "") + "@s.whatsapp.net" : null);
        if (!targetNum) return reply(sock, msg, "Usage: .antimention reset @user");
        const db = loadDB();
        if (db[jid]?.warns) { delete db[jid].warns[targetNum]; saveDB(db); }
        return reply(sock, msg, `✅ Warn cleared for @${targetNum.split('@')[0]}`);
      }
      const db = loadDB();
      const s = db[jid] || { warns: {}, kicks: 0, deletes: 0 };
      const warnsList = Object.entries(s.warns || {}).map(([u, c]) => `@${u.split('@')[0]} = ${c} warn`).join('\n') || "None";
      return reply(sock, msg, `🚨 *ANTI-MENTION - ALWAYS ON*\n\nNo need to turn on.\n1st mention = Delete + Warn\n2nd mention = Delete + Kick\n\n✅ Real deletes: ${s.deletes || 0}\n✅ Real kicks: ${s.kicks || 0}\n⚠️ Current warns:\n${warnsList}\n\nTo clear: .antimention reset @user`);
    },
  }
};
