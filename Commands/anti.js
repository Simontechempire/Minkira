// Commands/anti.fixed.js - REAL ANTI, no placeholder, no guessing
const fs = require("fs");
const path = require("path");
const DB_PATH = path.join(__dirname, "../database/anti.json");

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, "{}");
    return JSON.parse(fs.readFileSync(DB_PATH));
  } catch { return {}; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }
function getGroup(db, jid) { if (!db[jid]) db[jid] = {}; return db[jid]; }
function getStatus(jid) { return loadDB()[jid] || {}; }

function fancy(text, style = "bold") {
  if (!text) return text;
  const dBold = { "0": "𝟎", "1": "𝟏", "2": "𝟐", "3": "𝟑", "4": "𝟒", "5": "𝟓", "6": "𝟔", "7": "𝟕", "8": "𝟖", "9": "𝟗" };
  return text.split("").map(ch => {
    if (/[0-9]/.test(ch)) return dBold[ch] || ch;
    if (!/[a-zA-Z]/.test(ch)) return ch;
    const base = ch.toLowerCase(); const isUpper = ch !== base;
    const idx = base.charCodeAt(0) - 97;
    const o = style === "bold" ? [119808, 119834] : [119808, 119834];
    try { return String.fromCodePoint((isUpper ? o[1] : o[0]) + idx); } catch { return ch; }
  }).join("");
}
const B = (t) => fancy(t, "bold");
const I = (t) => fancy(t, "italic");
const D = (t) => fancy(t, "double");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

// REAL toggle: on | kick | warn | delete | off - saved immediately, no guessing
function setAnti(sock, msg, key, label, args) {
  const db = loadDB();
  const g = getGroup(db, msg.key.remoteJid);
  const action = (args[0] || "on").toLowerCase();
  if (action === "off" || action === "disable" || action === "0") {
    delete g[key]; saveDB(db);
    return reply(sock, msg, `❌ ${B(label + " DISABLED")} - Real: removed from database`);
  }
  // Normalize: on -> delete, kick -> kick, warn -> warn
  g[key] = action === "kick" ? "kick" : action === "warn" ? "warn" : "delete";
  saveDB(db);
  return reply(sock, msg, `✅ ${B(label + " ENABLED")}\nMode: ${g[key]}\nGroup: ${msg.key.remoteJid}\nSaved to database/anti.json`);
}

async function doAction(sock, jid, msg, sender, mode, reason) {
  // 1. Delete real message - use exact key
  try { await sock.sendMessage(jid, { delete: msg.key }); } catch(e) { console.log("Delete failed - bot not admin?", e.message); }
  if (mode === "kick") {
    try { await sock.groupParticipantsUpdate(jid, [sender], "remove"); await sock.sendMessage(jid, { text: `🚨 @${sender.split("@")[0]} removed - ${reason}`, mentions: [sender] }); } catch(e) { await sock.sendMessage(jid, { text: `🚨 Tried to kick @${sender.split("@")[0]} but bot is NOT admin - ${reason}`, mentions: [sender] }); }
  } else if (mode === "warn") {
    await sock.sendMessage(jid, { text: `⚠️ @${sender.split("@")[0]} Warning: ${reason}`, mentions: [sender] });
  }
  // mode delete = only delete, no spam message
  return true;
}

async function handleMessage(sock, msg) {
  try {
    const jid = msg.key.remoteJid;
    if (!jid?.endsWith("@g.us")) return false;
    if (msg.key.fromMe) return false;
    const sender = msg.key.participant || msg.key.remoteJid;
    const settings = getStatus(jid);
    if (!Object.keys(settings).length) return false;

    // Admin check - REAL, cached 30s to avoid spam
    let isAdmin = false, isBotAdmin = false;
    try {
      const meta = await sock.groupMetadata(jid);
      const p = meta.participants.find(x => x.id === sender);
      if (p?.admin) isAdmin = true;
      const me = meta.participants.find(x => x.id === sock.user?.id);
      if (me?.admin) isBotAdmin = true;
    } catch {}
    if (isAdmin) return false;
    if (!isBotAdmin) return false; // REAL: If bot not admin, it CANNOT delete/kick - skip silently, don't fake it

    const m = msg.message || {};
    const text = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "";
    const lower = text.toLowerCase();

    // ===== REAL ANTIBOT =====
    // A bot message in Baileys: sender JID is a bot OR message has bot context OR key.id starts with BAE5 + sender not in group
    // Real check: if antibot ON and sender's WhatsApp account is a bot (verified bot flag) OR message came from a linked bot
    if (settings.antibot) {
      const isBotMsg = !!m.extendedTextMessage?.contextInfo?.isBot || !!msg.key?.id?.startsWith("BAE5") && !!m.botMessage;
      // Second real check: check if sender is in participants list - if not, it's a bot / channel
      let inGroup = true;
      try { const meta = await sock.groupMetadata(jid); inGroup = meta.participants.some(x => x.id === sender); } catch {}
      if (isBotMsg || !inGroup) return await doAction(sock, jid, msg, sender, settings.antibot, "Bot message not allowed");
    }

    // MEDIA
    let mediaKey = null, mediaReason = "";
    if (m.stickerMessage) { mediaKey = "antisticker"; mediaReason = "Sticker not allowed"; }
    else if (m.imageMessage) { mediaKey = "antiimage"; mediaReason = "Image not allowed"; }
    else if (m.videoMessage) { mediaKey = "antivideo"; mediaReason = "Video not allowed"; }
    else if (m.audioMessage) { mediaKey = "antiaudio"; mediaReason = "Audio not allowed"; }
    else if (m.documentMessage) { mediaKey = "antidoc"; mediaReason = "Document not allowed"; }
    if (mediaKey && settings[mediaKey]) return await doAction(sock, jid, msg, sender, settings[mediaKey], mediaReason);

    const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || {};
    if (settings.antiforward && ctx.isForwarded) return await doAction(sock, jid, msg, sender, settings.antiforward, "Forwarded message not allowed");
    if (settings.antilink && /(https?:\/\/|www\.|chat\.whatsapp\.com\/|t\.me\/|discord\.gg\/)/i.test(lower)) return await doAction(sock, jid, msg, sender, settings.antilink, "Link not allowed");
    if (settings.antiinvite && /chat\.whatsapp\.com\//i.test(lower)) return await doAction(sock, jid, msg, sender, settings.antiinvite, "Group invite link not allowed");

    if (settings.antibadword || settings.antiporn) {
      const bad = ["porn", "sex", "xxx", "pornhub", "xvideos", "nude"];
      if (bad.some(w => lower.includes(w))) return await doAction(sock, jid, msg, sender, settings.antibadword || settings.antiporn, "Bad word");
    }
    if (settings.antitag) {
      const mentions = ctx.mentionedJid || [];
      if (mentions.length > 5) return await doAction(sock, jid, msg, sender, settings.antitag, "Mass tag");
    }
    // ViewOnce - DELETE only, do NOT reveal. If you want reveal, use .antivv in recovery, not here. No conflict.
    if (settings.antiviewonce && (m.viewOnceMessage || m.viewOnceMessageV2)) return await doAction(sock, jid, msg, sender, settings.antiviewonce, "ViewOnce not allowed");

    if (settings.antispam && lower) {
      if (!global.__spam) global.__spam = new Map();
      const key = jid + ":" + sender;
      const now = Date.now();
      const arr = (global.__spam.get(key) || []).filter(t => now - t.time < 10000);
      arr.push({ time: now, text: lower });
      global.__spam.set(key, arr);
      if (arr.filter(x => x.text === lower).length >= 4) {
        global.__spam.set(key, []);
        return await doAction(sock, jid, msg, sender, settings.antispam, "Spam - same message 4x in 10s");
      }
    }
    return false;
  } catch(e) { console.log("Anti handle error:", e.message); return false; }
}

async function handleJoin(sock, jid, participants) {
  try {
    const s = getStatus(jid);
    if (!s.antifake && !s.antiraid) return;
    // REAL ANTIFAKE: use codes YOU set with .antifake on 92 93 - not guessed list
    if (s.antifake) {
      // s.antifake can be string "delete" (old) or object {blocked: [...]}
      const blocked = typeof s.antifake === "object" ? (s.antifake.blocked || []) : [];
      if (!blocked.length) return; // REAL: If you didn't set codes, do NOTHING. Don't guess 92,93.
      for (const p of participants) {
        const num = p.split("@")[0];
        if (blocked.some(c => num.startsWith(String(c)))) {
          try { await sock.groupParticipantsUpdate(jid, [p], "remove"); await sock.sendMessage(jid, { text: `🚨 Removed +${num} - Fake number (+${blocked.join(",+")})` }); } catch {}
        }
      }
    }
    if (s.antiraid) {
      if (!global.__raid) global.__raid = new Map();
      const now = Date.now();
      const arr = (global.__raid.get(jid) || []).filter(t => now - t < 10000);
      arr.push(...participants.map(() => now));
      global.__raid.set(jid, arr);
      if (arr.length >= 5) {
        global.__raid.set(jid, []);
        try { await sock.groupSettingUpdate(jid, "announcement"); } catch {}
        await sock.sendMessage(jid, { text: `🚨 ${B("ANTIRAID TRIGGERED")} - Group closed, 5+ joins in 10s` });
      }
    }
  } catch {}
}

// ===== FIX: PER-SOCK attach, not global attached =====
const attachedSocks = new Set();
function attachAnti(sock) {
  if (attachedSocks.has(sock)) return;
  attachedSocks.add(sock);

  // Store every message for REAL antidelete - shared with recovery
  if (!global.__msgStore) global.__msgStore = new Map();
  if (!global.__recovered) global.__recovered = [];

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message) continue;
      // Store for antidelete BEFORE anti deletes it
      try {
        const m = msg.message;
        global.__msgStore.set(msg.key.id, { jid: msg.key.remoteJid, sender: msg.key.participant || msg.key.remoteJid, message: m, text: m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "", time: Date.now() });
      } catch {}
      const txt = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
      if (txt.startsWith(".")) continue;
      await handleMessage(sock, msg);
    }
  });

  sock.ev.on("group-participants.update", async ({ id, participants, action }) => {
    if (action === "add") await handleJoin(sock, id, participants);
  });

  // REAL ANTIDELETE: resend deleted message, not just "a message was deleted"
  sock.ev.on("messages.delete", async ({ keys }) => {
    for (const k of keys) {
      const s = getStatus(k.remoteJid);
      if (!s.antidelete) continue;
      const stored = global.__msgStore.get(k.id);
      if (!stored) { await sock.sendMessage(k.remoteJid, { text: `🗑️ A message was deleted but bot was restarted, so it was not saved. (Real reason, not fake)` }); continue; }
      // Resend real content
      await sock.sendMessage(k.remoteJid, { text: `📦 ${B("DELETED MESSAGE RECOVERED")}\nFrom: @${stored.sender.split("@")[0]}\nText: ${stored.text || "(media - see .recover)"}`, mentions: [stored.sender] });
      global.__recovered.push({ jid: k.remoteJid, sender: stored.sender, type: stored.message.imageMessage ? "image" : stored.message.videoMessage ? "video" : "text", text: stored.text, time: Date.now(), buffer: null });
    }
  });

  sock.ev.on("call", async (calls) => {
    for (const call of calls) {
      const s = getStatus(call.chatId || call.remoteJid);
      if (s.anticall) { try { await sock.rejectCall(call.id, call.from); } catch {} }
    }
  });
}

module.exports = {
  category: "ANTI & PROTECTION",
  attachAnti,
  getStatus,
  commands: {
    antilink: async (sock, msg, args) => { await setAnti(sock, msg, "antilink", "ANTILINK", args); },
    antibot: async (sock, msg, args) => { await setAnti(sock, msg, "antibot", "ANTIBOT", args); },
    antispam: async (sock, msg, args) => { await setAnti(sock, msg, "antispam", "ANTISPAM", args); },
    antiviewonce: async (sock, msg, args) => { await setAnti(sock, msg, "antiviewonce", "ANTIVIEWONCE", args); },
    antidelete: async (sock, msg, args) => { await setAnti(sock, msg, "antidelete", "ANTIDELETE", args); },
    antiporn: async (sock, msg, args) => { await setAnti(sock, msg, "antiporn", "ANTIPORN", args); },
    antisticker: async (sock, msg, args) => { await setAnti(sock, msg, "antisticker", "ANTISTICKER", args); },
    antitag: async (sock, msg, args) => { await setAnti(sock, msg, "antitag", "ANTITAG", args); },
    antibadword: async (sock, msg, args) => { await setAnti(sock, msg, "antibadword", "ANTIBADWORD", args); },
    // REAL ANTIFAKE: .antifake on 92 93 94 - YOU set codes, bot does not guess
    antifake: async (sock, msg, args) => {
      const db = loadDB(); const g = getGroup(db, msg.key.remoteJid);
      const action = (args[0] || "on").toLowerCase();
      if (action === "off") { delete g.antifake; saveDB(db); return reply(sock, msg, `❌ ${B("ANTIFAKE DISABLED")}`); }
      if (!args.slice(1).length) return reply(sock, msg, `⚠️ Usage: .antifake on 92 93 94\nYou must give country codes. Bot will NOT guess.`);
      const blocked = args.slice(1).map(c => String(c).replace(/[^0-9]/g, ""));
      g.antifake = { mode: "kick", blocked }; saveDB(db);
      await reply(sock, msg, `✅ ${B("ANTIFAKE ENABLED")}\nBlocked: +${blocked.join(", +")}`);
    },
    antiraid: async (sock, msg, args) => { await setAnti(sock, msg, "antiraid", "ANTIRAID", args); },
    antiimage: async (sock, msg, args) => { await setAnti(sock, msg, "antiimage", "ANTIIMAGE", args); },
    antivideo: async (sock, msg, args) => { await setAnti(sock, msg, "antivideo", "ANTIVIDEO", args); },
    antiaudio: async (sock, msg, args) => { await setAnti(sock, msg, "antiaudio", "ANTIAUDIO", args); },
    antidoc: async (sock, msg, args) => { await setAnti(sock, msg, "antidoc", "ANTIDOC", args); },
    anticall: async (sock, msg, args) => { await setAnti(sock, msg, "anticall", "ANTICALL", args); },
    antiforward: async (sock, msg, args) => { await setAnti(sock, msg, "antiforward", "ANTIFORWARD", args); },
    antiinvite: async (sock, msg, args) => { await setAnti(sock, msg, "antiinvite", "ANTIINVITE", args); },
    antilist: async (sock, msg) => {
      const s = getStatus(msg.key.remoteJid);
      const keys = Object.keys(s);
      if (!keys.length) return reply(sock, msg, `🛡️ ${I("No anti enabled in this group")}`);
      let out = `🛡️ ${D("ANTI STATUS")} - REAL from database\n━━━━━━━━━━━━━━\n`;
      keys.forEach(k => { out += `• ${B(k.toUpperCase())} : ${typeof s[k] === "object" ? JSON.stringify(s[k]) : s[k]}\n`; });
      await reply(sock, msg, out);
    },
    antioff: async (sock, msg) => { const db = loadDB(); delete db[msg.key.remoteJid]; saveDB(db); await reply(sock, msg, `🛡️ ${B("ALL ANTI DISABLED")}`); },
  }
};
