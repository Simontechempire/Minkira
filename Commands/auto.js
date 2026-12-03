// Commands/auto.js - AUTO - REAL - NO SIMULATION - FIXED
const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const config = require("../config");

function fancy(text, style = "bold") {
  if (!text) return text;
  const dBold = { "0": "𝟎", "1": "𝟏", "2": "𝟐", "3": "𝟑", "4": "𝟒", "5": "𝟓", "6": "𝟔", "7": "𝟕", "8": "𝟖", "9": "𝟗" };
  return text.split("").map(ch => {
    if (/[0-9]/.test(ch)) return dBold[ch] || ch;
    if (!/[a-zA-Z]/.test(ch)) return ch;
    const base = ch.toLowerCase(); const isUpper = ch !== base; const idx = base.charCodeAt(0) - 97;
    const offsets = { bold: [119808, 119834], italic: [119860, 119886], script: [119964, 119990], mono: [120016, 120042], double: [120068, 120094] };
    const o = offsets[style] || offsets.bold;
    if (style === "script" && base === "h") return isUpper ? "ℋ" : "𝒽";
    try { return String.fromCodePoint((isUpper ? o[1] : o[0]) + idx); } catch { return ch; }
  }).join("");
}
const B = (t) => fancy(t, "bold");
const D = (t) => fancy(t, "double");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function cleanNum(jid) { return String(jid || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, ""); }

// FIXED OWNER - Check LID + ID + PN, not just number
function isOwner(sock, msg) {
  if (msg.key.fromMe) return true;
  const senderJid = msg.key.participant || msg.key.remoteJid || "";
  const sender = cleanNum(senderJid);
  if (!sender) return false;
  if (sock) {
    if (sock._sessionOwner && (cleanNum(sock._sessionOwner) === sender || sock._sessionOwner === senderJid)) return true;
    if (sock.user?.id && (cleanNum(sock.user.id) === sender || sock.user.id === senderJid)) return true;
    if (sock.user?.lid && (sock.user.lid === senderJid || cleanNum(sock.user.lid) === sender)) return true;
    if (sock._sessionSudo && sock._sessionSudo.some(n => cleanNum(n) === sender || n === senderJid)) return true;
  }
  const all = [...(config.mainOwner || []), ...(config.ownerNumber || []), ...(config.owner || [])];
  if (all.map(n => cleanNum(n)).includes(sender)) return true;
  try {
    const sudo = JSON.parse(fs.readFileSync(path.join(__dirname, "../database/sudo.json")));
    if (sudo.map(n => cleanNum(n)).includes(sender)) return true;
  } catch {}
  return false;
}

const AUTO_PATH = path.join(__dirname, "../database/auto.json");
function loadAuto() {
  try { if (!fs.existsSync(AUTO_PATH)) return {}; return JSON.parse(fs.readFileSync(AUTO_PATH)); } catch { return {}; }
}
function saveAuto(db) {
  if (!fs.existsSync(path.dirname(AUTO_PATH))) fs.mkdirSync(path.dirname(AUTO_PATH), { recursive: true });
  fs.writeFileSync(AUTO_PATH, JSON.stringify(db, null, 2));
}

// FIXED TOGGLE - No arg = SHOW REAL STATE, never force ON
async function toggle(sock, msg, key, args, label) {
  if (!isOwner(sock, msg)) return reply(sock, msg, `❌ ${B("Owner only")}`);
  const db = loadAuto();
  const raw = String(args[0] || "").toLowerCase().trim();

  // NO ARG = SHOW REAL STATE FROM FILE
  if (!raw) {
    const on = !!db[key];
    return reply(sock, msg, `${on ? "✅" : "❌"} ${B(label)} is ${on ? "ON" : "OFF"} (real from database/auto.json)${db[key + "_value"] ? `\nValue: ${db[key + "_value"]}` : ""}\nUsage: .${key} on / off`);
  }

  if (raw === "off" || raw === "0" || raw === "disable") {
    db[key] = false;
    saveAuto(db);
    return reply(sock, msg, `❌ ${B(label)} OFF - Saved to file. Real action stopped.`);
  }
  if (raw === "on" || raw === "1" || raw === "enable") {
    db[key] = true;
    // If value passed: .autobio on TEXT or .autoreply on TEXT
    if (args[1]) db[key + "_value"] = args.slice(1).join(" ");
    saveAuto(db);
    // REAL IMMEDIATE ACTION - Don't wait for interval
    if (key === "autobio") {
      try { await sock.updateProfileStatus(buildBio(db.autobio_value)); } catch {}
    }
    if (key === "autopresence") {
      try { await sock.sendPresenceUpdate("available"); } catch {}
    }
    return reply(sock, msg, `✅ ${B(label)} ON - Saved to file. Real action will now happen.${db[key + "_value"] ? `\nValue: ${db[key + "_value"]}` : ""}`);
  }
  return reply(sock, msg, `Usage: .${key} on / off`);
}

const startTime = Date.now();
function getUptime() {
  const s = Math.floor((Date.now() - startTime) / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h}h ${m}m`;
}
function buildBio(template) {
  const now = new Date();
  const time = now.toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos" });
  const date = now.toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" });
  return (template || "🤖 MINKIRA Online | {time} | {date}")
    .replaceAll("{time}", time)
    .replaceAll("{date}", date)
    .replaceAll("{uptime}", getUptime());
}

module.exports = {
  category: "AUTO",
  commands: {
    autoread: async (sock, msg, args) => toggle(sock, msg, "autoread", args, "AUTO READ"),
    autotyping: async (sock, msg, args) => toggle(sock, msg, "autotyping", args, "AUTO TYPING"),
    autorecord: async (sock, msg, args) => toggle(sock, msg, "autorecord", args, "AUTO RECORDING"),
    autoreact: async (sock, msg, args) => toggle(sock, msg, "autoreact", args, "AUTO REACT"),
    autolike: async (sock, msg, args) => toggle(sock, msg, "autoreact", args, "AUTO LIKE"),
    autoviewstatus: async (sock, msg, args) => toggle(sock, msg, "autoviewstatus", args, "AUTO VIEW STATUS"),
    autostatusview: async (sock, msg, args) => toggle(sock, msg, "autoviewstatus", args, "AUTO STATUS VIEW"),
    autostatus: async (sock, msg, args) => toggle(sock, msg, "autoviewstatus", args, "AUTO STATUS"),
    autobio: async (sock, msg, args) => toggle(sock, msg, "autobio", args, "AUTO BIO"),
    autoreply: async (sock, msg, args) => toggle(sock, msg, "autoreply", args, "AUTO REPLY"),
    autoreplystatus: async (sock, msg, args) => toggle(sock, msg, "autoreplystatus", args, "AUTO REPLY STATUS"),
    autoblock: async (sock, msg, args) => toggle(sock, msg, "autoblock", args, "AUTO BLOCK CALLS"),
    autorejectcall: async (sock, msg, args) => toggle(sock, msg, "autorejectcall", args, "AUTO REJECT CALL"),
    autosticker: async (sock, msg, args) => toggle(sock, msg, "autosticker", args, "AUTO STICKER"),
    autopresence: async (sock, msg, args) => toggle(sock, msg, "autopresence", args, "AUTO PRESENCE / ONLINE"),
    autoonline: async (sock, msg, args) => toggle(sock, msg, "autopresence", args, "AUTO ONLINE"),
    autoseen: async (sock, msg, args) => toggle(sock, msg, "autoread", args, "AUTO SEEN"),
    autostatusreact: async (sock, msg, args) => toggle(sock, msg, "autostatusreact", args, "AUTO STATUS REACT"),
    autolist: async (sock, msg) => {
      const db = loadAuto();
      let out = `🤖 ${D("AUTO LIST - REAL STATUS")}\n━━━━━━━━━━━━━━\n\n`;
      const keys = [["autoread","AUTO READ"],["autotyping","AUTO TYPING"],["autorecord","AUTO RECORDING"],["autoreact","AUTO REACT"],["autoviewstatus","AUTO VIEW STATUS"],["autobio","AUTO BIO"],["autoreply","AUTO REPLY"],["autoreplystatus","AUTO REPLY STATUS"],["autoblock","AUTO BLOCK CALLS"],["autorejectcall","AUTO REJECT CALL"],["autosticker","AUTO STICKER"],["autopresence","AUTO ONLINE"],["autostatusreact","AUTO STATUS REACT"]];
      keys.forEach(([k,label]) => { out += `${db[k] ? "✅" : "❌"} ${label}${db[k+"_value"] ? ` = ${db[k+"_value"]}` : ""}\n`; });
      out += `\nReal from database/auto.json. No arg = show, on/off = change.`;
      await reply(sock, msg, out);
    },
    autooff: async (sock, msg) => {
      if (!isOwner(sock, msg)) return reply(sock, msg, `❌ Owner only`);
      saveAuto({});
      if (sock._autoIntervals) { sock._autoIntervals.forEach(clearInterval); sock._autoIntervals = []; }
      await reply(sock, msg, `❌ ${B("ALL AUTO OFF")} - All real actions stopped, file cleared`);
    },
    // FIXED: autoon = turn on ALL, not just 3
    autoon: async (sock, msg) => {
      if (!isOwner(sock, msg)) return reply(sock, msg, `❌ Owner only`);
      const db = loadAuto();
      db.autoread = true; db.autotyping = true; db.autoviewstatus = true; db.autoreact = true; db.autopresence = true; db.autostatusreact = true;
      saveAuto(db);
      await reply(sock, msg, `✅ ${B("MAIN AUTO ON")}\nAutoread + Autotyping + AutoViewStatus + AutoReact + AutoOnline + AutoStatusReact - REAL from file`);
    },
    setautoreact: async (sock, msg, args) => {
      if (!isOwner(sock, msg)) return reply(sock, msg, `❌ Owner only`);
      const emoji = args[0];
      if (!emoji) return reply(sock, msg, `Usage: .setautoreact ❤️`);
      const db = loadAuto(); db.autoreact = true; db.autoreact_value = emoji; saveAuto(db);
      await reply(sock, msg, `✅ ${B("Auto react emoji set to:")} ${emoji}\nBot will really react with this emoji to every incoming message.`);
    },
    setautoreply: async (sock, msg, args) => {
      if (!isOwner(sock, msg)) return reply(sock, msg, `❌ Owner only`);
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .setautoreply Hello, bot is busy`);
      const db = loadAuto(); db.autoreply = true; db.autoreply_value = text; saveAuto(db);
      await reply(sock, msg, `✅ ${B("Auto reply set to:")} ${text}`);
    },
    setautobio: async (sock, msg, args) => {
      if (!isOwner(sock, msg)) return reply(sock, msg, `❌ Owner only`);
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .setautobio MINKIRA Online | {time} | {date}\nPlaceholders: {time} {date} {uptime}`);
      const db = loadAuto(); db.autobio = true; db.autobio_value = text; saveAuto(db);
      try { await sock.updateProfileStatus(buildBio(text)); } catch {}
      await reply(sock, msg, `✅ ${B("Auto bio set to:")} ${text}\nBio updated now, not in 30 mins.`);
    },
  }
};

function attachAuto(sock) {
  if (sock._autoAttached) return;
  sock._autoAttached = true;
  sock._autoIntervals = [];

  const bioInterval = setInterval(async () => {
    const db = loadAuto();
    if (!db.autobio) return;
    try { await sock.updateProfileStatus(buildBio(db.autobio_value)); } catch (e) { console.log('[AUTO BIO FAIL]', e.message); }
  }, 30 * 60 * 1000);
  sock._autoIntervals.push(bioInterval);
  (async () => { const db = loadAuto(); if (db.autobio) { try { await sock.updateProfileStatus(buildBio(db.autobio_value)); } catch {} } })();

  const presenceInterval = setInterval(async () => {
    const db = loadAuto();
    if (db.autopresence) { try { await sock.sendPresenceUpdate("available"); } catch {} }
  }, 25000);
  sock._autoIntervals.push(presenceInterval);

  sock.ev.on("call", async (calls) => {
    const db = loadAuto();
    for (const c of calls) {
      if (c.status === "offer") {
        if (db.autorejectcall) { try { await sock.rejectCall(c.id, c.from); } catch {} }
        if (db.autoblock) { try { await sock.updateBlockStatus(c.from, "block"); } catch {} }
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      try {
        if (!msg.message || msg.key.fromMe) continue;
        const db = loadAuto();
        const jid = msg.key.remoteJid;
        const isStatus = jid === "status@broadcast";
        const sender = msg.key.participant || jid;

        if (db.autoread) { try { await sock.readMessages([msg.key]); } catch {} }
        if (!isStatus && db.autotyping) { try { await sock.sendPresenceUpdate("composing", jid); } catch {} }
        if (!isStatus && db.autorecord) { try { await sock.sendPresenceUpdate("recording", jid); } catch {} }
        if (!isStatus && db.autoreact) {
          try { await sock.sendMessage(jid, { react: { text: db.autoreact_value || "❤️", key: msg.key } }); } catch (e) { console.log('[AUTO REACT FAIL]', e.message); }
        }

        if (isStatus) {
          if (db.autoviewstatus) { try { await sock.readMessages([msg.key]); } catch {} }
          if (db.autostatusreact) { try { await sock.sendMessage(jid, { react: { text: db.autoreact_value || "❤️", key: msg.key } }); } catch {} }
          if (db.autoreplystatus) {
            try {
              const replyText = (db.autoreplystatus_value || "❤️ Nice status!").replaceAll("{time}", new Date().toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos" }));
              await sock.sendMessage(sender, { text: replyText });
            } catch {}
          }
          continue;
        }

        // FIXED AUTOREPLY - NO GUESSING TRIGGERS. If autoreply ON, reply to EVERY real text that is not a command.
        if (db.autoreply) {
          const text = (msg.message?.conversation || msg.message?.extendedTextMessage?.text || msg.message?.imageMessage?.caption || "").trim();
          if (text && !text.startsWith(".")) {
            const replyText = (db.autoreply_value || "Hello! MINKIRA is here 👋")
              .replaceAll("{time}", new Date().toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos" }))
              .replaceAll("{date}", new Date().toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" }))
              .replaceAll("{sender}", sender.split("@")[0]);
            await sock.sendMessage(jid, { text: replyText }, { quoted: msg });
          }
        }

        if (db.autosticker && msg.message?.imageMessage) {
          try {
            const stream = await downloadContentFromMessage(msg.message.imageMessage, "image");
            let buf = Buffer.from([]);
            for await (const ch of stream) buf = Buffer.concat([buf, ch]);
            const sharp = require("sharp");
            const webp = await sharp(buf).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
            await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });
          } catch (e) { console.log('[AUTO STICKER FAIL]', e.message); }
        }
      } catch {}
    }
  });
}
module.exports.attachAuto = attachAuto;
