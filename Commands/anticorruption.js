// Commands/anticorruption.js - ANTI-CORRUPTION
// ALWAYS ON. No toggle. No on/off command.
// Action: Delete message + Kick sender. Real action only.

const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

const DB_PATH = path.join(__dirname, "../database/anticorruption.json");

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, "{}");
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch { return {}; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }

function cleanNum(id) {
  return String(id || "").split("@")[0].replace(/[^0-9]/g, "").split(":")[0];
}

function addStat(jid, type) {
  const db = loadDB();
  if (!db[jid]) db[jid] = { kicks: 0, deletes: 0, lastKick: null, lastReason: null };
  if (type === "kick") db[jid].kicks++;
  if (type === "delete") db[jid].deletes++;
  saveDB(db);
  return db[jid];
}

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function hasBannedWord(lower, bannedWords) {
  for (const w of bannedWords) {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${esc}\\b`, "i");
    if (re.test(lower)) return w;
  }
  return null;
}

const bannedWords = [
  'porn', 'pornhub', 'xvideos', 'xnxx', 'xhamster', 'onlyfans', 'pornography',
  'sex video', 'sex tape', 'leaked sex', 'nude video', 'naked video', 'nude', 'naked',
  'suck dick', 'fuck me', 'have sex', 'sex chat', 'sex call', 'blowjob', 'handjob', 'masturbate', 'orgasm', 'erotic',
  'child porn', 'child sex', 'minor sex', 'underage sex', 'underage porn', 'teen porn', 'teen sex', 'kid porn', 'baby sex',
  'under 18 sex', 'under18 sex',
  'double your money', 'bring 10k get 20k', 'send 5k get 50k', 'send 10k get 100k',
  'send money and get', 'send card', 'send account number', 'send otp', 'send verification code', 'verification code',
  'hack whatsapp', 'hack account', 'free data hack', 'you have won', 'congratulations you won', 'click this link to win'
];

const pornDomains = ['pornhub', 'xvideos', 'xnxx', 'xhamster', 'onlyfans', 'redtube', 'youporn', 'brazzers'];

async function deleteForEveryone(sock, groupJid, msg, posterJid) {
  const id = msg.key?.id;
  if (!id) return false;
  try { await sock.sendMessage(groupJid, { delete: msg.key }); return true; } catch {}
  try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id, participant: posterJid } }); return true; } catch {}
  return false;
}

async function downloadBuffer(mediaMsg, type) {
  const stream = await downloadContentFromMessage(mediaMsg, type);
  let buf = Buffer.from([]);
  for await (const c of stream) buf = Buffer.concat([buf, c]);
  return buf;
}

async function ocrBuffer(buffer) {
  try {
    let imgBuf = buffer;
    if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46) {
      try {
        const sharp = require("sharp");
        imgBuf = await sharp(buffer).png().toBuffer();
      } catch { return ""; }
    }
    const Tesseract = require("tesseract.js");
    const { data: { text } } = await Tesseract.recognize(imgBuf, "eng", { logger: () => {} });
    return (text || "").trim();
  } catch { return ""; }
}

async function transcribeAudio(buffer, mimetype) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return "";
  try {
    const ext = (mimetype || "").includes("ogg") ? "ogg" : "mp3";
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimetype || "audio/ogg" }), `voice.${ext}`);
    form.append("model", "whisper-1");
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
    const j = await res.json();
    return j.text || "";
  } catch { return ""; }
}

async function scanMedia(sock, m) {
  let scanned = "";
  let source = "";
  try {
    if (m.imageMessage) {
      const buf = await downloadBuffer(m.imageMessage, "image");
      if (buf.length > 100) {
        const ocr = await ocrBuffer(buf);
        if (ocr) { scanned += " " + ocr; source = "Image OCR"; }
      }
    }
    if (m.stickerMessage) {
      const buf = await downloadBuffer(m.stickerMessage, "sticker");
      if (buf.length > 100) {
        const ocr = await ocrBuffer(buf);
        if (ocr) { scanned += " " + ocr; source = "Sticker OCR"; }
      }
    }
    if (m.videoMessage && m.videoMessage.jpegThumbnail) {
      const ocr = await ocrBuffer(Buffer.from(m.videoMessage.jpegThumbnail));
      if (ocr) { scanned += " " + ocr; source = "Video Thumbnail OCR"; }
    }
    if (m.documentMessage) {
      const fname = (m.documentMessage.fileName || "").toLowerCase();
      scanned += " " + fname;
      if (fname.endsWith(".txt")) {
        try {
          const buf = await downloadBuffer(m.documentMessage, "document");
          scanned += " " + buf.toString("utf8").slice(0, 5000);
          source = "Document Text";
        } catch {}
      }
      if (fname.endsWith(".pdf")) {
        try {
          const pdfParse = require("pdf-parse");
          const buf = await downloadBuffer(m.documentMessage, "document");
          const data = await pdfParse(buf);
          scanned += " " + (data.text || "").slice(0, 5000);
          source = "PDF Text";
        } catch {}
      }
    }
    if (m.audioMessage) {
      const buf = await downloadBuffer(m.audioMessage, "audio");
      if (buf.length > 100) {
        const txt = await transcribeAudio(buf, m.audioMessage.mimetype);
        if (txt) { scanned += " " + txt; source = "Voice Transcription"; }
      }
    }
  } catch (e) { console.log('[SCAN MEDIA FAIL]', e.message); }
  return { scannedText: scanned, source };
}

// Resolve participant to real JID using Alt fields
function resolvePoster(msg) {
  const p = msg.key.participant;
  const pAlt = msg.key.participantAlt;
  if (p && String(p).endsWith("@lid") && pAlt) return pAlt;
  return p || msg.key.remoteJid;
}

async function handleCorruption(sock, msg) {
  try {
    const m = msg.message;
    if (!m) return;
    const groupJid = msg.key.remoteJid;
    if (!groupJid?.endsWith("@g.us")) return;
    if (msg.key.fromMe) return;

    const posterJid = resolvePoster(msg);
    if (!posterJid) return;

    const rawTxt = m.conversation || m.extendedTextMessage?.text || "";
    if (rawTxt.startsWith(".")) return;

    let text = '';
    text += m.conversation || '';
    text += m.extendedTextMessage?.text || '';
    text += m.imageMessage?.caption || '';
    text += m.videoMessage?.caption || '';
    text += m.documentMessage?.fileName || '';
    text += m.documentMessage?.caption || '';

    const isImage = !!m.imageMessage;
    const isVideo = !!m.videoMessage;
    const isSticker = !!m.stickerMessage;
    const isVoice = !!m.audioMessage && m.audioMessage.ptt === true;
    const isAudio = !!m.audioMessage && !m.audioMessage.ptt;
    const isDoc = !!m.documentMessage;

    let scanSource = "";
    if (isImage || isSticker || isVideo || isDoc || isVoice || isAudio) {
      const { scannedText, source } = await scanMedia(sock, m);
      if (scannedText) { text += " " + scannedText; scanSource = source; }
    }

    const lower = text.toLowerCase();
    let reason = '';
    let shouldKick = true;

    const foundWord = hasBannedWord(lower, bannedWords);
    if (foundWord) { shouldKick = true; reason = `Banned phrase: "${foundWord}"${scanSource ? ` (found in ${scanSource})` : ''}`; }

    const linkMatch = lower.match(/https?:\/\/[^\s]+|www\.[^\s]+|t\.me\/[^\s]+|wa\.me\/[^\s]+|bit\.ly\/[^\s]+/);
    if (!shouldKick && linkMatch && pornDomains.some(d => lower.includes(d))) { shouldKick = true; reason = 'Pornography Link' + (scanSource ? ` (found in ${scanSource})` : ''); }

    if (!shouldKick) return;

    // Group metadata - FIXED: match by id, lid, pn, and cleaned number
    const meta = await sock.groupMetadata(groupJid);
    const posterNum = cleanNum(posterJid);
    const rawPoster = msg.key.participant || posterJid;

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

    const poster = findParticipant(posterJid) || findParticipant(rawPoster) || findParticipant(msg.key.participantAlt);
    if (poster?.admin) return; // Do not kick admin

    // Bot admin check - FIXED: match bot by all IDs, not only sock.user.id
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
      await sock.sendMessage(groupJid, { text: `Anti-Corruption: Wanted to remove @${posterNum} but bot is not admin.\nReason: ${reason}`, mentions: [posterJid] });
      return;
    }

    const deleted = await deleteForEveryone(sock, groupJid, msg, posterJid);
    if (deleted) addStat(groupJid, "delete");

    let kicked = true;
    // Kick using the exact ID WhatsApp expects in this group
    const kickId = poster?.id || posterJid;
    try { await sock.groupParticipantsUpdate(groupJid, [kickId], "remove"); kicked = true; } catch {}
    if (!kicked && poster?.lid) {
      try { await sock.groupParticipantsUpdate(groupJid, [poster.lid], "remove"); kicked = true; } catch {}
    }

    const stat = addStat(groupJid, "kick");
    const db = loadDB();
    if (!db[groupJid]) db[groupJid] = { kicks: 0, deletes: 0, lastKick: null, lastReason: null };
    db[groupJid].lastKick = new Date().toISOString();
    db[groupJid].lastReason = reason;
    saveDB(db);

    await sock.sendMessage(groupJid, {
      text: `ANTI-CORRUPTION - REMOVED\n\n@${posterNum} posted banned content.\n${deleted ? 'Message deleted for everyone.' : 'Delete failed.'}\n${kicked ? 'User removed from group.' : 'Remove failed. Check if bot is still admin.'}\n\nReason: ${reason}\nType: ${isImage ? 'Image' : isVideo ? 'Video' : isSticker ? 'Sticker' : isVoice ? 'Voice Note' : isAudio ? 'Audio' : isDoc ? 'Document' : linkMatch ? 'Link' : 'Text'}\nScanned: ${scanSource || 'Caption / Text'}\n\nTotal removals in this group: ${stat.kicks}\n\nZero tolerance for pornography, child abuse, and scams.`,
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
  console.log('[MINKIRA] Anti-Corruption attached - ALWAYS ON');
}

module.exports = {
  category: "ANTI CORRUPTION",
  attachAntiCorruption,
  handle: handleCorruption,
  commands: {
    anticorruption: async (sock, msg) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "This command can only be used in a group.");
      const db = loadDB();
      const s = db[jid] || { kicks: 0, deletes: 0, lastKick: null, lastReason: null };
      return reply(sock, msg, `ANTI-CORRUPTION - ALWAYS ON\n\nScans: Text, Image OCR, Sticker OCR, Video Thumbnail OCR, Document, Voice (requires OPENAI_API_KEY)\nRemovals: ${s.kicks}\nDeleted messages: ${s.deletes}\nLast reason: ${s.lastReason || "None"}\nLast removal: ${s.lastKick ? new Date(s.lastKick).toLocaleString("en-NG") : "None"}\n\nThis feature cannot be turned off.`);
    },
  }
};
