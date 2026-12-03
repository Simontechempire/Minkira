// Commands/antimention.js - ANTI-MENTION
// Default: OFF
// .antimention on = Enable, .antimention off = Disable
// 1st = Delete For Everyone + Warn
// 2nd = Delete For Everyone + Kick

const fs = require("fs");
const path = require("path");
const DB_PATH = path.join(__dirname, "../database/antimention.json");

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, "{}");
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch { return {}; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }

function getGroupState(db, groupJid) {
  if (!db[groupJid]) db[groupJid] = { enabled: false, warns: {}, kicks: 0, deletes: 0 };
  if (!db[groupJid].warns) db[groupJid].warns = {};
  if (db[groupJid].enabled === undefined) db[groupJid].enabled = false;
  return db[groupJid];
}

function cleanNum(id) {
  return String(id || "").split("@")[0].replace(/[^0-9]/g, "").split(":")[0];
}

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

async function deleteForEveryone(sock, groupJid, m, posterJid) {
  const id = m.key?.id;
  if (!id) return false;
  try { await sock.sendMessage(groupJid, { delete: m.key }); return true; } catch {}
  try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id, participant: posterJid } }); return true; } catch {}
  try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id } }); return true; } catch {}
  return false;
}

function resolvePoster(msg) {
  const p = msg.key.participant;
  const pAlt = msg.key.participantAlt;
  if (p && String(p).endsWith("@lid") && pAlt) return pAlt;
  return p || msg.key.remoteJid;
}

async function handle(sock, m) {
  try {
    const msg = m.message;
    if (!msg) return false;
    if (!isStatusMention(msg, m)) return false;

    const groupJid = m.key.remoteJid;
    if (!groupJid || !groupJid.endsWith('@g.us')) return false;
    if (m.key.fromMe) return false;

    // Check if enabled - DEFAULT OFF
    const dbCheck = loadDB();
    const stateCheck = dbCheck[groupJid];
    if (!stateCheck || stateCheck.enabled !== true) return false;

    const posterJid = resolvePoster(m);
    const rawPoster = m.key.participant || posterJid;
    if (!posterJid) return false;
    const posterNum = cleanNum(posterJid);

    const meta = await sock.groupMetadata(groupJid);

    const findParticipant = (id) => meta.participants.find(p => {
      if (!p) return false;
      if (p.id === id) return true;
      if (p.lid === id) return true;
      if (p.pn === id) return true;
      if (cleanNum(p.id) === cleanNum(id)) return true;
      if (p.lid && cleanNum(p.lid) === cleanNum(id)) return true;
      if (p.pn && cleanNum(p.pn) === cleanNum(id)) return true;
      return false;
    });

    const poster = findParticipant(posterJid) || findParticipant(rawPoster) || findParticipant(m.key.participantAlt);
    if (poster?.admin) return false;

    const myId = sock.user?.id;
    const myLid = sock.user?.lid;
    const bot = meta.participants.find(p => {
      if (!p) return false;
      if (myId && (p.id === myId || p.lid === myId || p.pn === myId)) return true;
      if (myLid && (p.id === myLid || p.lid === myLid || p.pn === myLid)) return true;
      if (myId && p.id && cleanNum(p.id) === cleanNum(myId)) return true;
      if (myId && p.pn && cleanNum(p.pn) === cleanNum(myId)) return true;
      return false;
    });
    const isBotAdmin = !!(bot && (bot.admin === 'admin' || bot.admin === 'superadmin'));
    if (!isBotAdmin) {
      await sock.sendMessage(groupJid, { text: `Anti-Mention: @${posterNum} mentioned group in Status, but bot is not admin. Make bot admin to delete and kick.`, mentions: [posterJid] });
      return true;
    }

    // Load fresh DB, do NOT reload after delete - this was the bug that reset warns
    const db = loadDB();
    const state = getGroupState(db, groupJid);

    const warnKey = poster?.id || posterJid;
    const warns = (state.warns[warnKey] || 0) + 1;
    state.warns[warnKey] = warns;

    // Delete first
    const deleted = await deleteForEveryone(sock, groupJid, m, posterJid);
    if (deleted) state.deletes = (state.deletes || 0) + 1;

    // Save once, before warn/kick message
    saveDB(db);

    // 1st time = Delete + Real Warn
    if (warns === 1) {
      await sock.sendMessage(groupJid, {
        text: `ANTI-MENTION - WARNING 1/2\n\n@${posterNum} mentioned this group in Status.\n\n${deleted ? 'Message deleted for everyone.' : 'Delete failed. WhatsApp blocked delete.'}\nThis is your first and only warning.\n\nNext mention = You will be removed from the group.\n\nDo not mention group in Status. It can cause the group to be banned.`,
        mentions: [posterJid]
      });
      return true;
    }

    // 2nd time = Delete + Kick - Executive Kick
    let kicked = false;
    const kickId = poster?.id || posterJid;
    try { await sock.groupParticipantsUpdate(groupJid, [kickId], 'remove'); kicked = true; } catch {}
    if (!kicked && poster?.lid) {
      try { await sock.groupParticipantsUpdate(groupJid, [poster.lid], 'remove'); kicked = true; } catch {}
    }
    if (!kicked && poster?.pn) {
      try { await sock.groupParticipantsUpdate(groupJid, [poster.pn], 'remove'); kicked = true; } catch {}
    }

    // Update DB after kick - reload then apply
    const db2 = loadDB();
    const state2 = getGroupState(db2, groupJid);
    delete state2.warns[warnKey];
    if (kicked) state2.kicks = (state2.kicks || 0) + 1;
    // Keep delete count
    if (deleted) state2.deletes = Math.max(state2.deletes || 0, state.deletes);
    saveDB(db2);

    await sock.sendMessage(groupJid, {
      text: `ANTI-MENTION - REMOVED\n\n@${posterNum} mentioned group in Status again.\n${deleted ? 'Message deleted for everyone.' : 'Delete failed.'}\n${kicked ? 'User removed from group.' : 'Remove failed. Check if bot is still admin.'}\n\nReason: Warned 1 time before, still repeated.`,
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
  console.log('[MINKIRA] Anti-Mention attached - DEFAULT OFF, use .antimention on');
}

module.exports = {
  name: 'antimention',
  category: "ANTI MENTION",
  attachAntiMention,
  handle,
  commands: {
    antimention: async (sock, msg, args) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "This command can only be used in a group.");
      const raw = String(args?.[0] || "").toLowerCase().trim();
      const db = loadDB();
      const state = getGroupState(db, jid);

      // Toggle
      if (raw === "on" || raw === "enable" || raw === "1") {
        state.enabled = true;
        saveDB(db);
        return reply(sock, msg, `ANTI-MENTION - ENABLED\n\n1st mention = Delete + Warn\n2nd mention = Delete + Remove\n\nStatus: ON`);
      }
      if (raw === "off" || raw === "disable" || raw === "0") {
        state.enabled = false;
        saveDB(db);
        return reply(sock, msg, `ANTI-MENTION - DISABLED\n\nMembers can mention group in Status. No action will be taken.\n\nStatus: OFF`);
      }
      if (raw === "reset") {
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
        const target = mentioned || (args[1] ? args[1].replace(/[^0-9]/g, "") + "@s.whatsapp.net" : null);
        if (!target) return reply(sock, msg, "Usage: .antimention reset @user");
        // Clear warn for any key matching that number
        for (const k of Object.keys(state.warns)) {
          if (cleanNum(k) === cleanNum(target)) delete state.warns[k];
        }
        saveDB(db);
        return reply(sock, msg, `Warn cleared for @${cleanNum(target)}`);
      }

      const warnsList = Object.entries(state.warns || {}).map(([u, c]) => `@${cleanNum(u)} = ${c} warn`).join('\n') || "None";
      return reply(sock, msg, `ANTI-MENTION - ${state.enabled ? "ON" : "OFF"}\n\nDefault: OFF\nTo enable: .antimention on\nTo disable: .antimention off\n\n1st mention = Delete + Warn\n2nd mention = Delete + Remove\n\nReal deletes: ${state.deletes || 0}\nReal removals: ${state.kicks || 0}\nCurrent warns:\n${warnsList}\n\nTo clear warn: .antimention reset @user`);
    },
  }
};
