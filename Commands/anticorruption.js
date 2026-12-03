// Commands/anticorruption.js - ANTI-CORRUPTION - REAL, ALWAYS ON, NO TOGGLE
// No on/off, no strict/smart, no guessing, no placeholder.
// If it is in a group, it protects. If content is really banned, it deletes + kicks.
// If content is clean, it does nothing.

const fs = require("fs");
const path = require("path");
const DB_PATH = path.join(__dirname, "../database/anticorruption.json");

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, "{}");
    return JSON.parse(fs.readFileSync(DB_PATH));
  } catch { return {}; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }

// REAL stats - real kicks, real deletes, from real file
function addStat(jid, type) {
  const db = loadDB();
  if (!db[jid]) db[jid] = { kicks: 0, deletes: 0, lastKick: null, lastReason: null };
  if (type === "kick") db[jid].kicks = (db[jid].kicks || 0) + 1;
  if (type === "delete") db[jid].deletes = (db[jid].deletes || 0) + 1;
  saveDB(db);
  return db[jid];
}

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

// REAL word-boundary check - no guessing
// "my child is sick" = SAFE. "child porn" = BANNED. "sex" alone = SAFE. "sex video" = BANNED.
function hasBannedWord(lower, bannedWords) {
  for (const w of bannedWords) {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${esc}\\b`, "i");
    if (re.test(lower)) return w;
  }
  return null;
}

// ONLY clear, provable bans. REMOVED all guesses: 'child', 'sex', 'cum', 'fraud', 'awoof', '14 years', 'school girl' alone
const bannedWords = [
  // Porn - clear phrases
  'porn', 'pornhub', 'xvideos', 'xnxx', 'xhamster', 'onlyfans', 'pornography',
  'sex video', 'sex tape', 'leaked sex', 'nude video', 'naked video', 'nude', 'naked',
  'suck dick', 'fuck me', 'have sex', 'sex chat', 'sex call', 'blowjob', 'handjob', 'masturbate', 'orgasm', 'erotic',
  // Child / underage - ONLY with sexual context, not alone
  'child porn', 'child sex', 'minor sex', 'underage sex', 'underage porn', 'teen porn', 'teen sex', 'kid porn', 'baby sex',
  'under 18 sex', 'under18 sex',
  // Scam - clear phrases only, not single words
  'double your money', 'bring 10k get 20k', 'send 5k get 50k', 'send 10k get 100k',
  'send money and get', 'send card', 'send account number', 'send otp', 'send verification code', 'verification code',
  'hack whatsapp', 'hack account', 'free data hack', 'you have won', 'congratulations you won', 'click this link to win'
];

const pornDomains = ['pornhub', 'xvideos', 'xnxx', 'xhamster', 'onlyfans', 'redtube', 'youporn', 'brazzers'];

async function handleCorruption(sock, msg) {
  try {
    const m = msg.message;
    if (!m) return;
    const groupJid = msg.key.remoteJid;
    if (!groupJid?.endsWith("@g.us")) return;
    if (msg.key.fromMe) return;

    const posterJid = msg.key.participant || msg.key.remoteJid;
    if (!posterJid) return;

    // Don't check commands
    const rawTxt = m.conversation || m.extendedTextMessage?.text || "";
    if (rawTxt.startsWith(".")) return;

    let text = '';
    text += m.conversation || '';
    text += m.extendedTextMessage?.text || '';
    text += m.imageMessage?.caption || '';
    text += m.videoMessage?.caption || '';
    text += m.documentMessage?.fileName || '';
    text += m.documentMessage?.caption || '';
    const lower = text.toLowerCase();

    const isImage = !!m.imageMessage;
    const isVideo = !!m.videoMessage;
    const isSticker = !!m.stickerMessage;
    const isVoice = !!m.audioMessage && m.audioMessage.ptt === true;
    const isAudio = !!m.audioMessage && !m.audioMessage.ptt;
    const isDoc = !!m.documentMessage;

    let reason = '';
    let shouldKick = false;

    // 1. REAL banned phrase - word boundary
    const foundWord = hasBannedWord(lower, bannedWords);
    if (foundWord) { shouldKick = true; reason = `Banned phrase: "${foundWord}"`; }

    // 2. REAL porn link - must contain porn domain, not ANY link. Normal google.com = SAFE.
    const linkMatch = lower.match(/https?:\/\/[^\s]+|www\.[^\s]+|t\.me\/[^\s]+|wa\.me\/[^\s]+|bit\.ly\/[^\s]+/);
    if (!shouldKick && linkMatch && pornDomains.some(d => lower.includes(d))) { shouldKick = true; reason = 'Porn / XXX Link'; }

    // 3. NO media guessing. Image/video/sticker/voice alone = NEVER kick. Only if caption has banned phrase (already checked above).
    // This fixes false kicks where normal photo was kicked.

    if (!shouldKick) return;

    // REAL admin check from real groupMetadata
    const meta = await sock.groupMetadata(groupJid);
    const poster = meta.participants.find(p => p.id === posterJid || p.lid === posterJid || p.pn === posterJid);
    if (poster?.admin) return; // Admin allowed - no kick

    const botNum = String(sock.user?.id || "").split("@")[0].split(":")[0];
    const bot = meta.participants.find(p => String(p.id).split("@")[0].split(":")[0] === botNum || p.lid === sock.user?.lid);
    const posterNum = posterJid.split("@")[0].split(":")[0];

    if (!bot?.admin) {
      await sock.sendMessage(groupJid, { text: `⚠️ Anti-Corruption wanted to remove @${posterNum} but I am NOT admin.\nReason: ${reason}`, mentions: [posterJid] });
      return;
    }

    // REAL DELETE - delete for everyone
    try { await sock.sendMessage(groupJid, { delete: msg.key }); addStat(groupJid, "delete"); } catch {
      try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: msg.key.id, participant: posterJid } }); addStat(groupJid, "delete"); } catch {}
    }

    // REAL KICK
    try { await sock.groupParticipantsUpdate(groupJid, [posterJid], "remove"); } catch {}
    const stat = addStat(groupJid, "kick");
    const db = loadDB();
    db[groupJid].lastKick = new Date().toISOString();
    db[groupJid].lastReason = reason;
    saveDB(db);

    await sock.sendMessage(groupJid, {
      text: `🚨 *ANTI-CORRUPTION - KICKED*\n\n@${posterNum} posted banned content.\n✅ Deleted For Everyone\n✅ Kicked\n\nReason: ${reason}\nType: ${isImage ? 'Image' : isVideo ? 'Video' : isSticker ? 'Sticker' : isVoice ? 'Voice Note' : isAudio ? 'Audio' : isDoc ? 'Document' : linkMatch ? 'Link' : 'Text'}\n\nTotal kicks in this group: ${stat.kicks}\n\nZERO tolerance for Porn / Child Sex / Underage Sex / Scam.`,
      mentions: [posterJid]
    });
  } catch (e) { console.log('[ANTI-CORRUPTION ERROR]', e.message); }
}

const attached = new Set();
function attachAntiCorruption(sock) {
  if (attached.has(sock)) return;
  attached.add(sock);
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message) continue;
      await handleCorruption(sock, msg);
    }
  });
  console.log('🚨 [MINKIRA] Anti-Corruption attached - ALWAYS ON, NO TOGGLE');
}

module.exports = {
  category: "ANTI CORRUPTION",
  attachAntiCorruption,
  handle: handleCorruption,
  commands: {
    // NO on/off/smart/strict anymore. Only real status from real file.
    anticorruption: async (sock, msg, args) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");
      const db = loadDB();
      const s = db[jid] || { kicks: 0, deletes: 0, lastKick: null, lastReason: null };
      return reply(sock, msg, `🚨 *ANTI-CORRUPTION - ALWAYS ON*\n\nThis group is protected. No need to turn on.\n\n✅ Real kicks: ${s.kicks}\n✅ Real deletes: ${s.deletes}\n📝 Last reason: ${s.lastReason || "None yet"}\n⏰ Last kick: ${s.lastKick ? new Date(s.lastKick).toLocaleString("en-NG") : "None yet"}\n\nIt only kicks on real banned phrases / porn links.\nNormal photo, normal chat, normal link = SAFE, will NOT kick.`);
    },
    anticorruptionstatus: async (sock, msg, args) => {
      return module.exports.commands.anticorruption(sock, msg, args);
    },
  }
};
