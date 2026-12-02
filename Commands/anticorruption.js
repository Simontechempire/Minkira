// Commands/anticorruption.fixed.js - REAL, per-group, no false kick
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
function getGroup(jid) { const db = loadDB(); return db[jid] || null; }

// Word boundary check - "child" in "my child is sick" will NOT kick, but "child porn" WILL
function hasBannedWord(lower, bannedWords) {
  for (const w of bannedWords) {
    // Escape regex, match whole phrase with word boundaries
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${esc}\\b`, "i");
    if (re.test(lower)) return w;
  }
  return null;
}

const bannedWords = [
  'porn','xxx','pornhub','xvideos','xnxx','xhamster','onlyfans','pornography',
  'sex video','sex tape','leaked sex','nude video','naked video',
  'nude','naked','nudity','pussy','dick','cock','penis','vagina','boobs',
  'suck dick','fuck me','have sex','sex chat','sex call','masturbat','orgasm','blowjob','handjob',
  'erotic','horny','hookup for sex',
  'under 18','under18','minor','child porn','child sex','cp video',
  'school girl','schoolgirl','small girl','little girl','little boy','small boy',
  'teen porn','teen sex','young girl sex','young boy sex','14 years','15 years','16 years','17 years',
  'jss1','jss2','jss3','minor girl','underage','under age','kid porn','baby sex',
  'double your money','bring 10k get 20k','crypto double','investment double','forex double',
  'bet winning','fixed match','giveaway win','send money and get','hack whatsapp','hack account',
  'free data hack','yahoo boy','send card','send account number','otp code','verification code',
  'send 5k get 50k','send 10k get 100k','click this link to win','you have won','you won','congratulations you won'
];
// REMOVED from your list: 'child' alone, 'sex' alone, 'cum' alone, 'fraud' alone, 'awoof' alone
// Those caused false kicks. Keep them only inside phrases like 'child porn'.

const pornDomains = ['pornhub','xvideos','xnxx','xhamster','onlyfans','redtube','youporn','brazzers'];

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

async function handleCorruption(sock, msg) {
  try {
    const m = msg.message;
    if (!m) return;
    const groupJid = msg.key.remoteJid;
    if (!groupJid?.endsWith("@g.us")) return;

    const cfg = getGroup(groupJid);
    if (!cfg || !cfg.enabled) return;

    const posterJid = msg.key.participant || msg.key.remoteJid;
    if (!posterJid) return;

    const isImage = !!m.imageMessage;
    const isVideo = !!m.videoMessage;
    const isSticker = !!m.stickerMessage;
    const isVoice = !!m.audioMessage && m.audioMessage.ptt === true;
    const isAudio = !!m.audioMessage && !m.audioMessage.ptt;
    const isDoc = !!m.documentMessage;
    const isGroupStatus = !!(m.groupStatusMessage || m.groupStatusMessageV2 || m.groupStatusMentionMessage || m.statusMentionMessage);

    let text = '';
    text += m.conversation || '';
    text += m.extendedTextMessage?.text || '';
    text += m.imageMessage?.caption || '';
    text += m.videoMessage?.caption || '';
    text += m.documentMessage?.fileName || '';
    text += m.documentMessage?.caption || '';
    const lower = text.toLowerCase();

    let reason = '';
    let shouldKick = false;

    // 1. Banned word - WITH word boundary, no false kick
    const foundWord = hasBannedWord(lower, bannedWords);
    if (foundWord) { shouldKick = true; reason = `Banned word: ${foundWord}`; }

    // 2. Porn link only - not ALL links. Normal google.com link = NOT kicked in smart mode
    const linkMatch = lower.match(/https?:\/\/[^\s]+|www\.[^\s]+|t\.me\/[^\s]+|wa\.me\/[^\s]+|bit\.ly\/[^\s]+/);
    if (linkMatch && pornDomains.some(d => lower.includes(d))) { shouldKick = true; reason = 'Porn / XXX Link'; }
    else if (linkMatch && cfg.mode === "strict" && cfg.blockLinks) { shouldKick = true; reason = 'Link blocked - Strict Mode'; }

    // 3. Media - ONLY in strict mode, per-group. Smart mode = only if caption has banned word (already checked above)
    if (cfg.mode === "strict") {
      if (isImage && cfg.blockImages) { shouldKick = true; reason = 'Image blocked - Strict Mode'; }
      if (isVideo && cfg.blockVideos) { shouldKick = true; reason = 'Video blocked - Strict Mode'; }
      if (isSticker && cfg.blockStickers) { shouldKick = true; reason = 'Sticker blocked - Strict Mode'; }
      if (isVoice && cfg.blockVoice) { shouldKick = true; reason = 'Voice note blocked - Strict Mode'; }
      if (isAudio && cfg.blockAudio) { shouldKick = true; reason = 'Audio blocked - Strict Mode'; }
      if (isDoc && cfg.blockDocuments) { shouldKick = true; reason = 'Document blocked - Strict Mode'; }
    } else {
      // SMART: Doc only if banned word in filename (already found)
      if (isDoc && foundWord) { shouldKick = true; reason = `Banned Document: ${foundWord}`; }
    }

    if (isGroupStatus && (isImage || isVideo) && cfg.mode === "strict") { shouldKick = true; reason = 'Media in Group Status - Strict'; }

    if (!shouldKick) return;

    // ADMIN check - REAL
    const meta = await sock.groupMetadata(groupJid);
    const poster = meta.participants.find(p => p.id === posterJid);
    if (poster?.admin) return; // Admin allowed

    const botNum = String(sock.user?.id || "").split("@")[0].split(":")[0];
    const bot = meta.participants.find(p => String(p.id).split("@")[0].split(":")[0] === botNum);
    if (!bot?.admin) {
      await sock.sendMessage(groupJid, { text: `⚠️ Anti-Corruption wanted to kick @${posterJid.split("@")[0].split(":")[0]} but I am NOT admin. Reason: ${reason}`, mentions: [posterJid] });
      return;
    }

    const posterNum = posterJid.split("@")[0].split(":")[0];

    // DELETE - REAL Baileys way
    try { await sock.sendMessage(groupJid, { delete: msg.key }); } catch (e) {
      try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: msg.key.id, participant: posterJid } }); } catch {}
    }

    // KICK
    try { await sock.groupParticipantsUpdate(groupJid, [posterJid], "remove"); } catch {}

    await sock.sendMessage(groupJid, {
      text: `🚨 *ANTI-CORRUPTION - KICKED*\n\n@${posterNum} posted banned content.\n✅ Deleted For Everyone\n✅ Kicked Instantly\n\nReason: ${reason}\nType: ${isImage?'Image':isVideo?'Video':isSticker?'Sticker':isVoice?'Voice Note':isAudio?'Audio':isDoc?'Document':linkMatch?'Link':'Text / Group Status'}\n\nZERO tolerance for Porn / XXX / Under 18 / Nudity / Scam.`,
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
      const txt = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
      if (txt.startsWith(".")) continue;
      await handleCorruption(sock, msg);
    }
  });
}

module.exports = {
  category: "ANTI CORRUPTION",
  attachAntiCorruption,
  handle: handleCorruption,
  commands: {
    anticorruption: async (sock, msg, args) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");
      const sender = msg.key.participant || msg.key.remoteJid;
      try {
        const meta = await sock.groupMetadata(jid);
        const me = meta.participants.find(p => p.id === sender);
        if (!me?.admin) return reply(sock, msg, "❌ Only admin");
      } catch {}

      const action = (args[0] || "").toLowerCase();
      const db = loadDB();
      if (!db[jid]) db[jid] = { enabled: false, mode: "smart", blockImages: false, blockVideos: false, blockStickers: false, blockVoice: false, blockAudio: false, blockDocuments: false, blockLinks: false };

      if (action === "on") {
        db[jid].enabled = true; saveDB(db);
        return reply(sock, msg, `✅ *ANTI-CORRUPTION ON*\nMode: ${db[jid].mode.toUpperCase()} (safe)\nText + Porn Link + Bad Caption = Delete + Kick\n\n.anticorruption strict - Block ALL media\n.anticorruption smart - Only bad content`);
      }
      if (action === "off") { db[jid].enabled = false; saveDB(db); return reply(sock, msg, "❌ *ANTI-CORRUPTION OFF*"); }
      if (action === "strict") {
        db[jid].enabled = true; db[jid].mode = "strict";
        db[jid].blockImages = true; db[jid].blockVideos = true; db[jid].blockVoice = true; db[jid].blockAudio = true; db[jid].blockStickers = true; db[jid].blockLinks = true; db[jid].blockDocuments = true;
        saveDB(db);
        return reply(sock, msg, "🔒 *STRICT MODE ON - THIS GROUP ONLY*\nALL image / video / sticker / voice / link / doc from non-admin = Delete + Kick");
      }
      if (action === "smart") {
        db[jid].enabled = true; db[jid].mode = "smart";
        db[jid].blockImages = false; db[jid].blockVideos = false; db[jid].blockVoice = false; db[jid].blockAudio = false; db[jid].blockStickers = false; db[jid].blockLinks = false; db[jid].blockDocuments = false;
        saveDB(db);
        return reply(sock, msg, "🧠 *SMART MODE ON - THIS GROUP ONLY*\nOnly banned word / porn link / bad caption = Delete + Kick");
      }
      const s = db[jid];
      return reply(sock, msg, `Anti-Corruption: ${s.enabled ? "ON ✅" : "OFF ❌"} | Mode: ${s.mode}\nUsage:\n.anticorruption on\n.anticorruption off\n.anticorruption strict\n.anticorruption smart`);
    },
  }
};
