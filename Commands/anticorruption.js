// Commands/anticorruption.js - ANTI-CORRUPTION - SCAN IMAGE / STICKER / VIDEO / DOC / VOICE
// ALWAYS ON, NO TOGGLE - Delete + Kick
// Needs: npm install tesseract.js sharp

const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const DB_PATH = path.join(__dirname, "../database/anticorruption.json");

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, "{}");
    return JSON.parse(fs.readFileSync(DB_PATH));
  } catch { return {}; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }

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
  try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: id, participant: posterJid } }); return true; } catch {}
  try { await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: id } }); return true; } catch {}
  return false;
}

// ===== SCAN MEDIA =====
async function downloadBuffer(mediaMsg, type) {
  const stream = await downloadContentFromMessage(mediaMsg, type);
  let buf = Buffer.from([]);
  for await (const c of stream) buf = Buffer.concat([buf, c]);
  return buf;
}

// OCR - Read text inside image / sticker / video thumbnail
async function ocrBuffer(buffer) {
  try {
    let imgBuf = buffer;
    // Sticker is WebP - convert to PNG for OCR
    if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46) {
      try {
        const sharp = require("sharp");
        imgBuf = await sharp(buffer).png().toBuffer();
      } catch {}
    }
    const Tesseract = require("tesseract.js");
    const { data: { text } } = await Tesseract.recognize(imgBuf, "eng", { logger: () => {} });
    return (text || "").trim();
  } catch (e) { console.log('[OCR FAIL]', e.message); return ""; }
}

// Voice / Audio - Transcribe with Whisper if key exists, else skip (no fake)
async function transcribeAudio(buffer, mimetype) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return "";
  try {
    const ext = (mimetype || "").includes("ogg") ? "ogg" : "mp3";
    const tmp = path.join(__dirname, `../database/tmp_${Date.now()}.${ext}`);
    fs.writeFileSync(tmp, buffer);
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimetype || "audio/ogg" }), `voice.${ext}`);
    form.append("model", "whisper-1");
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
    const j = await res.json();
    try { fs.unlinkSync(tmp); } catch {}
    return j.text || "";
  } catch (e) { console.log('[TRANSCRIBE FAIL]', e.message); return ""; }
}

async function scanMedia(sock, m) {
  // Returns { scannedText, source }
  let scanned = "";
  let source = "";

  try {
    // IMAGE - OCR image
    if (m.imageMessage) {
      const buf = await downloadBuffer(m.imageMessage, "image");
      if (buf.length > 100) {
        const ocr = await ocrBuffer(buf);
        if (ocr) { scanned += " " + ocr; source = "Image OCR"; }
      }
    }
    // STICKER - OCR sticker (convert WebP)
    if (m.stickerMessage) {
      const buf = await downloadBuffer(m.stickerMessage, "sticker");
      if (buf.length > 100) {
        const ocr = await ocrBuffer(buf);
        if (ocr) { scanned += " " + ocr; source = "Sticker OCR"; }
      }
      // Sticker file may have text in filename? No, OCR is main
    }
    // VIDEO - OCR thumbnail + caption, thumbnail has first frame text
    if (m.videoMessage) {
      if (m.videoMessage.jpegThumbnail) {
        const ocr = await ocrBuffer(Buffer.from(m.videoMessage.jpegThumbnail));
        if (ocr) { scanned += " " + ocr; source = "Video Thumbnail OCR"; }
      }
      // Also try to OCR video file first frame? Baileys thumbnail is enough for text posters
      // If video has no thumbnail, skip - no fake frame extraction without ffmpeg
    }
    // DOCUMENT - Try to read text if txt/pdf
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
        // PDF text needs pdf-parse, if installed use it, else filename only
        try { const pdfParse = require("pdf-parse"); const buf = await downloadBuffer(m.documentMessage, "document"); const data = await pdfParse(buf); scanned += " " + (data.text || "").slice(0, 5000); source = "PDF Text"; } catch {}
      }
    }
    // VOICE / AUDIO - Transcribe
    if (m.audioMessage) {
      const buf = await downloadBuffer(m.audioMessage, "audio");
      if (buf.length > 100) {
        const txt = await transcribeAudio(buf, m.audioMessage.mimetype);
        if (txt) { scanned += " " + txt; source = "Voice Transcribe"; }
      }
    }
  } catch (e) { console.log('[SCAN MEDIA FAIL]', e.message); }
  return { scannedText: scanned, source };
}

async function handleCorruption(sock, msg) {
  try {
    const m = msg.message;
    if (!m) return;
    const groupJid = msg.key.remoteJid;
    if (!groupJid?.endsWith("@g.us")) return;
    if (msg.key.fromMe) return;
    const posterJid = msg.key.participant || msg.key.remoteJid;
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

    // SCAN MEDIA FIRST - Only if it is media, to save time
    let scanSource = "";
    if (isImage || isSticker || isVideo || isDoc || isVoice || isAudio) {
      const { scannedText, source } = await scanMedia(sock, m);
      if (scannedText) { text += " " + scannedText; scanSource = source; }
    }

    const lower = text.toLowerCase();
    let reason = '';
    let shouldKick = false;

    const foundWord = hasBannedWord(lower, bannedWords);
    if (foundWord) { shouldKick = true; reason = `Banned phrase: "${foundWord}"${scanSource ? ` (found in ${scanSource})` : ''}`; }

    const linkMatch = lower.match(/https?:\/\/[^\s]+|www\.[^\s]+|t\.me\/[^\s]+|wa\.me\/[^\s]+|bit\.ly\/[^\s]+/);
    if (!shouldKick && linkMatch && pornDomains.some(d => lower.includes(d))) { shouldKick = true; reason = 'Porn / XXX Link' + (scanSource ? ` (found in ${scanSource})` : ''); }

    if (!shouldKick) return;

    const meta = await sock.groupMetadata(groupJid);
    const poster = meta.participants.find(p => p.id === posterJid || p.lid === posterJid || p.pn === posterJid);
    if (poster?.admin) return;

    const myId = sock.user?.id;
    const myLid = sock.user?.lid;
    const bot = meta.participants.find(p =>
      p.id === myId || p.lid === myLid || p.id === myLid || p.lid === myId ||
      (myId && p.pn && p.pn.split('@')[0] === myId.split('@')[0].split(':')[0]) ||
      (p.id && myId && p.id.split('@')[0].split(':')[0] === myId.split('@')[0].split(':')[0])
    );
    const isBotAdmin = !!(bot && (bot.admin === 'admin' || bot.admin === 'superadmin'));
    const posterNum = poster?.pn ? poster.pn.split('@')[0].split(':')[0] : posterJid.split("@")[0].split(":")[0];

    if (!isBotAdmin) {
      await sock.sendMessage(groupJid, { text: `⚠️ Anti-Corruption wanted to remove @${posterNum} but I am NOT admin.\nReason: ${reason}`, mentions: [posterJid] });
      return;
    }

    const deleted = await deleteForEveryone(sock, groupJid, msg, posterJid);
    if (deleted) addStat(groupJid, "delete");

    let kicked = false;
    try { await sock.groupParticipantsUpdate(groupJid, [posterJid], "remove"); kicked = true; } catch {}
    const stat = addStat(groupJid, "kick");
    const db = loadDB();
    if (!db[groupJid]) db[groupJid] = { kicks: 0, deletes: 0, lastKick: null, lastReason: null };
    db[groupJid].lastKick = new Date().toISOString();
    db[groupJid].lastReason = reason;
    saveDB(db);

    await sock.sendMessage(groupJid, {
      text: `🚨 *ANTI-CORRUPTION - KICKED*\n\n@${posterNum} posted banned content.\n${deleted ? '✅ Deleted For Everyone' : '⚠️ WhatsApp blocked delete'}\n${kicked ? '✅ Kicked' : '❌ Kick failed - Am I still admin?'}\n\nReason: ${reason}\nType: ${isImage ? 'Image' : isVideo ? 'Video' : isSticker ? 'Sticker' : isVoice ? 'Voice Note' : isAudio ? 'Audio' : isDoc ? 'Document' : linkMatch ? 'Link' : 'Text'}\nScanned: ${scanSource || 'Caption/Text'}\n\nTotal kicks: ${stat.kicks}\n\nZERO tolerance for Porn / Child Sex / Underage Sex / Scam.`,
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
  console.log('🚨 [MINKIRA] Anti-Corruption attached - ALWAYS ON - SCAN IMAGE/STICKER/VIDEO - FIXED');
}

module.exports = {
  category: "ANTI CORRUPTION",
  attachAntiCorruption,
  handle: handleCorruption,
  commands: {
    anticorruption: async (sock, msg, args) => {
      const jid = msg.key.remoteJid;
      if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");
      const raw = String(args?.[0] || "").toLowerCase().trim();
      if (raw === "on" || raw === "off" || raw === "enable" || raw === "disable") {
        return reply(sock, msg, `🚨 *ANTI-CORRUPTION - ALWAYS ON*\n\nThere is NO on/off. It cannot be turned off.`);
      }
      const db = loadDB();
      const s = db[jid] || { kicks: 0, deletes: 0, lastKick: null, lastReason: null };
      return reply(sock, msg, `🚨 *ANTI-CORRUPTION - ALWAYS ON - SCAN ON*\n\n✅ Scans: Text + Image OCR + Sticker OCR + Video Thumbnail OCR + Document + Voice (if OPENAI_API_KEY)\n✅ Real kicks: ${s.kicks}\n✅ Real deletes: ${s.deletes}\n📝 Last reason: ${s.lastReason || "None yet"}\n⏰ Last kick: ${s.lastKick ? new Date(s.lastKick).toLocaleString("en-NG") : "None yet"}`);
    },
    anticorruptionstatus: async (sock, msg, args) => {
      return module.exports.commands.anticorruption(sock, msg, args);
    },
  }
};
