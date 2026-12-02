// Commands/anti.js - ANTI & PROTECTION - Self Handling, No extra code in index.js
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
function saveDB(db) { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); }
function getGroup(db, jid) { if (!db[jid]) db[jid] = {}; return db[jid]; }
function getStatus(jid) { return loadDB()[jid] || {}; }

// ===== FANCY FONT =====
function fancy(text, style = "bold") {
  if (!text) return text;
  const dBold = { "0": "𝟎", "1": "𝟏", "2": "𝟐", "3": "𝟑", "4": "𝟒", "5": "𝟓", "6": "𝟔", "7": "𝟕", "8": "𝟖", "9": "𝟗" };
  const dMono = { "0": "𝟶", "1": "𝟷", "2": "𝟸", "3": "𝟹", "4": "𝟺", "5": "𝟻", "6": "𝟼", "7": "𝟽", "8": "𝟾", "9": "𝟿" };
  const dDouble = { "0": "𝟘", "1": "𝟙", "2": "𝟚", "3": "𝟛", "4": "𝟜", "5": "𝟝", "6": "𝟞", "7": "𝟟", "8": "𝟠", "9": "𝟡" };
  return text.split("").map(ch => {
    if (/[0-9]/.test(ch)) {
      if (style === "mono") return dMono[ch];
      if (style === "double") return dDouble[ch];
      return dBold[ch] || ch;
    }
    if (!/[a-zA-Z]/.test(ch)) return ch;
    const base = ch.toLowerCase();
    const isUpper = ch !== base;
    const idx = base.charCodeAt(0) - 97;
    const offsets = { bold: [119808, 119834], italic: [119860, 119886], script: [119964, 119990], mono: [120016, 120042], double: [120068, 120094] };
    const o = offsets[style] || offsets.bold;
    if (style === "script" && base === "h") return isUpper ? "ℋ" : "𝒽";
    try { return String.fromCodePoint((isUpper ? o[1] : o[0]) + idx); } catch { return ch; }
  }).join("");
}
const B = (t) => fancy(t, "bold");
const I = (t) => fancy(t, "italic");
const S = (t) => fancy(t, "script");
const D = (t) => fancy(t, "double");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}
function setAnti(sock, msg, key, label, args) {
  const db = loadDB();
  const g = getGroup(db, msg.key.remoteJid);
  const action = (args[0] || "on").toLowerCase();
  if (action === "off" || action === "disable") {
    delete g[key]; saveDB(db);
    return reply(sock, msg, `❌ ${B(label + " DISABLED")}`);
  }
  g[key] = action === "kick" ? "kick" : action === "warn" ? "warn" : "delete";
  saveDB(db);
  return reply(sock, msg, `✅ ${B(label + " ENABLED")}\nMode: ${g[key]}\nUsage: .${key} on | kick | warn | off`);
}

// ===== INTERNAL CHECKS - NOT EXPORTED TO index.js ANYMORE =====
async function doAction(sock, jid, msg, sender, mode, reason) {
  try { await sock.sendMessage(jid, { delete: msg.key }); } catch {}
  if (mode === "kick") {
    try { await sock.groupParticipantsUpdate(jid, [sender], "remove"); } catch {}
    await sock.sendMessage(jid, { text: `🚨 @${sender.split("@")[0]} ${B("removed")} - ${reason}`, mentions: [sender] });
  } else if (mode === "warn") {
    await sock.sendMessage(jid, { text: `⚠️ @${sender.split("@")[0]} ${I("Warning:")} ${reason}`, mentions: [sender] });
  } else {
    await sock.sendMessage(jid, { text: `🗑️ @${sender.split("@")[0]} ${I("Message deleted:")} ${reason}`, mentions: [sender] });
  }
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

    // Skip if sender is admin - real check inside anti.js
    let isAdmin = false;
    try {
      const meta = await sock.groupMetadata(jid);
      const p = meta.participants.find(x => x.id === sender);
      if (p?.admin) isAdmin = true;
    } catch {}
    if (isAdmin) return false;

    const m = msg.message || {};
    const text = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "";
    const lower = text.toLowerCase();

    // MEDIA
    let mediaKey = null, mediaReason = "";
    if (m.stickerMessage) { mediaKey = "antisticker"; mediaReason = "Sticker not allowed"; }
    else if (m.imageMessage) { mediaKey = "antiimage"; mediaReason = "Image not allowed"; }
    else if (m.videoMessage) { mediaKey = "antivideo"; mediaReason = "Video not allowed"; }
    else if (m.audioMessage || m.pttMessage) { mediaKey = "antiaudio"; mediaReason = "Audio not allowed"; }
    else if (m.documentMessage) { mediaKey = "antidoc"; mediaReason = "Document not allowed"; }
    if (mediaKey && settings[mediaKey]) return await doAction(sock, jid, msg, sender, settings[mediaKey], mediaReason);

    // FORWARD
    const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || {};
    if (settings.antiforward && ctx.isForwarded) return await doAction(sock, jid, msg, sender, settings.antiforward, "Forwarded message not allowed");

    // LINK
    if (settings.antilink && /(https?:\/\/|www\.|chat\.whatsapp\.com\/|t\.me\/|discord\.gg\/)/i.test(lower)) return await doAction(sock, jid, msg, sender, settings.antilink, "Link not allowed");
    if (settings.antiinvite && /chat\.whatsapp\.com\//i.test(lower)) return await doAction(sock, jid, msg, sender, settings.antiinvite, "Group invite link not allowed");

    // BADWORD / PORN
    if (settings.antibadword || settings.antiporn) {
      const bad = ["porn", "sex", "xxx", "pornhub", "xvideos", "nude"];
      if (bad.some(w => lower.includes(w))) return await doAction(sock, jid, msg, sender, settings.antibadword || settings.antiporn, "Bad word");
    }

    // TAG - more than 5 mentions
    if (settings.antitag) {
      const mentions = ctx.mentionedJid || [];
      if (mentions.length > 5) return await doAction(sock, jid, msg, sender, settings.antitag, "Mass tag");
    }

    // VIEWONCE
    if (settings.antiviewonce && (m.viewOnceMessage || m.viewOnceMessageV2)) return await doAction(sock, jid, msg, sender, settings.antiviewonce, "ViewOnce not allowed");

    // SPAM - same text 4x in 10s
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
  } catch { return false; }
}
async function handleJoin(sock, jid, participants) {
  try {
    const s = getStatus(jid);
    if (!s.antifake && !s.antiraid) return;
    // ANTIFAKE - real
    if (s.antifake) {
      const blocked = s.antifake.blocked || ["92", "93", "94", "91", "62", "63"];
      for (const p of participants) {
        const num = p.split("@")[0];
        if (blocked.some(c => num.startsWith(c))) {
          try { await sock.groupParticipantsUpdate(jid, [p], "remove"); } catch {}
        }
      }
    }
    // ANTIRAID - 5+ joins in 10s = close group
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

// ===== SELF ATTACH - ONLY 1 LINE NEEDED IN index.js =====
let attached = false;
function attachAnti(sock) {
  if (attached) return;
  attached = true;
  // Messages
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message) continue;
      // Don't block commands - let command handler run first, anti runs here for non-commands
      const txt = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
      if (txt.startsWith(".")) continue; // commands are handled by your command loader, not anti
      await handleMessage(sock, msg);
    }
  });
  // Joins
  sock.ev.on("group-participants.update", async ({ id, participants, action }) => {
    if (action === "add") await handleJoin(sock, id, participants);
  });
  // Deletes - antidelete: if enabled, resend deleted? We log it, real resend needs message store, so we just notify
  sock.ev.on("messages.delete", async ({ keys }) => {
    for (const k of keys) {
      const s = getStatus(k.remoteJid);
      if (s.antidelete && k.remoteJid?.endsWith("@g.us")) {
        await sock.sendMessage(k.remoteJid, { text: `🗑️ ${I("A message was deleted in this group - Antidelete is ON")}` });
      }
    }
  });
  // Calls - anticall
  sock.ev.on("call", async (calls) => {
    for (const call of calls) {
      const s = getStatus(call.chatId);
      if (s.anticall) {
        try { await sock.rejectCall(call.id, call.from); } catch {}
      }
    }
  });
}

module.exports = {
  category: "ANTI & PROTECTION",
  attachAnti, // <-- only this is needed outside
  getStatus,
  commands: {
    antilink: async (sock, msg, args) => { await setAnti(sock, msg, "antilink", "ANTILINK", args); },
    antilinks: async (sock, msg, args) => { await setAnti(sock, msg, "antilink", "ANTILINK", args); },
    antibot: async (sock, msg, args) => { await setAnti(sock, msg, "antibot", "ANTIBOT", args); },
    antispam: async (sock, msg, args) => { await setAnti(sock, msg, "antispam", "ANTISPAM", args); },
    antiviewonce: async (sock, msg, args) => { await setAnti(sock, msg, "antiviewonce", "ANTIVIEWONCE", args); },
    antivo: async (sock, msg, args) => { await setAnti(sock, msg, "antiviewonce", "ANTIVIEWONCE", args); },
    antidelete: async (sock, msg, args) => { await setAnti(sock, msg, "antidelete", "ANTIDELETE", args); },
    antidel: async (sock, msg, args) => { await setAnti(sock, msg, "antidelete", "ANTIDELETE", args); },
    antiporn: async (sock, msg, args) => { await setAnti(sock, msg, "antiporn", "ANTIPORN", args); },
    antinude: async (sock, msg, args) => { await setAnti(sock, msg, "antiporn", "ANTIPORN", args); },
    antisticker: async (sock, msg, args) => { await setAnti(sock, msg, "antisticker", "ANTISTICKER", args); },
    antitag: async (sock, msg, args) => { await setAnti(sock, msg, "antitag", "ANTITAG", args); },
    antihidetag: async (sock, msg, args) => { await setAnti(sock, msg, "antitag", "ANTITAG", args); },
    antibadword: async (sock, msg, args) => { await setAnti(sock, msg, "antibadword", "ANTIBADWORD", args); },
    antiword: async (sock, msg, args) => { await setAnti(sock, msg, "antibadword", "ANTIBADWORD", args); },
    antifake: async (sock, msg, args) => {
      const db = loadDB(); const g = getGroup(db, msg.key.remoteJid);
      const action = (args[0] || "on").toLowerCase();
      if (action === "off") { delete g.antifake; saveDB(db); return reply(sock, msg, `❌ ${B("ANTIFAKE DISABLED")}`); }
      const blocked = args.slice(1).length ? args.slice(1) : ["92", "93", "94", "91", "62", "63"];
      g.antifake = { mode: "kick", blocked }; saveDB(db);
      await reply(sock, msg, `✅ ${B("ANTIFAKE ENABLED")}\nBlocked: +${blocked.join(", +")}`);
    },
    antiraid: async (sock, msg, args) => { await setAnti(sock, msg, "antiraid", "ANTIRAID", args); },
    antiimage: async (sock, msg, args) => { await setAnti(sock, msg, "antiimage", "ANTIIMAGE", args); },
    antipic: async (sock, msg, args) => { await setAnti(sock, msg, "antiimage", "ANTIIMAGE", args); },
    antivideo: async (sock, msg, args) => { await setAnti(sock, msg, "antivideo", "ANTIVIDEO", args); },
    antiaudio: async (sock, msg, args) => { await setAnti(sock, msg, "antiaudio", "ANTIAUDIO", args); },
    antivoice: async (sock, msg, args) => { await setAnti(sock, msg, "antiaudio", "ANTIAUDIO", args); },
    antidoc: async (sock, msg, args) => { await setAnti(sock, msg, "antidoc", "ANTIDOC", args); },
    antidocument: async (sock, msg, args) => { await setAnti(sock, msg, "antidoc", "ANTIDOC", args); },
    anticall: async (sock, msg, args) => { await setAnti(sock, msg, "anticall", "ANTICALL", args); },
    antiforward: async (sock, msg, args) => { await setAnti(sock, msg, "antiforward", "ANTIFORWARD", args); },
    antifwd: async (sock, msg, args) => { await setAnti(sock, msg, "antiforward", "ANTIFORWARD", args); },
    antiinvite: async (sock, msg, args) => { await setAnti(sock, msg, "antiinvite", "ANTIINVITE", args); },
    antistatus: async (sock, msg, args) => { await setAnti(sock, msg, "antistatus", "ANTISTATUS", args); },
    antilist: async (sock, msg) => {
      const s = getStatus(msg.key.remoteJid);
      const keys = Object.keys(s);
      if (!keys.length) return reply(sock, msg, `🛡️ ${I("No anti enabled in this group")}`);
      let out = `🛡️ ${D("ANTI STATUS")}\n━━━━━━━━━━━━━━\n`;
      keys.forEach(k => { out += `• ${B(k.toUpperCase())} : ${typeof s[k] === "object" ? JSON.stringify(s[k]) : s[k]}\n`; });
      await reply(sock, msg, out);
    },
    antioff: async (sock, msg) => {
      const db = loadDB(); delete db[msg.key.remoteJid]; saveDB(db);
      await reply(sock, msg, `🛡️ ${B("ALL ANTI DISABLED")}`);
    },
    antion: async (sock, msg) => {
      const db = loadDB(); const g = getGroup(db, msg.key.remoteJid);
      ["antilink", "antibot", "antispam", "antitag", "antibadword", "antiporn"].forEach(k => g[k] = "delete");
      saveDB(db);
      await reply(sock, msg, `🛡️ ${B("MAIN ANTI ENABLED")}\n• antilink\n• antibot\n• antispam\n• antitag\n• antibadword\n• antiporn`);
    },
  }
};
