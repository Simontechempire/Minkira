// Commands/auto.js - AUTO - Real Auto System
const fs = require("fs");
const path = require("path");
const config = require("../config");

// ===== FANCY FONT KEYBOARD =====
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
const M = (t) => fancy(t, "mono");
const D = (t) => fancy(t, "double");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}
function isOwner(msg) {
  const sender = (msg.key.participant || msg.key.remoteJid || "").split("@")[0].split(":")[0];
  return (config.owner || []).map(String).includes(sender);
}
const AUTO_PATH = path.join(__dirname, "../database/auto.json");
function loadAuto() {
  try { if (!fs.existsSync(AUTO_PATH)) return {}; return JSON.parse(fs.readFileSync(AUTO_PATH)); } catch { return {}; }
}
function saveAuto(db) {
  if (!fs.existsSync(path.dirname(AUTO_PATH))) fs.mkdirSync(path.dirname(AUTO_PATH), { recursive: true });
  fs.writeFileSync(AUTO_PATH, JSON.stringify(db, null, 2));
}
function toggle(sock, msg, key, args, label) {
  if (!isOwner(msg)) return reply(sock, msg, `❌ ${B("Owner only")}`);
  const mode = (args[0] || "on").toLowerCase();
  const db = loadAuto();
  if (mode === "off") { db[key] = false; } else { db[key] = true; if (args[1]) db[key + "_value"] = args.slice(1).join(" "); }
  saveAuto(db);
  const on = db[key];
  return reply(sock, msg, `${on ? "✅" : "❌"} ${B(label)} ${on ? "ON" : "OFF"}${db[key + "_value"] ? `\nValue: ${db[key + "_value"]}` : ""}`);
}

module.exports = {
  category: "AUTO",
  commands: {

    // 1 - AUTOREAD: real - auto blue tick
    autoread: async (sock, msg, args) => toggle(sock, msg, "autoread", args, "AUTO READ"),
    // 2 - AUTOREAD alias
    autoreadstatus: async (sock, msg, args) => toggle(sock, msg, "autoread", args, "AUTO READ"),

    // 3 - AUTOTYPING: real - show typing before reply
    autotyping: async (sock, msg, args) => toggle(sock, msg, "autotyping", args, "AUTO TYPING"),

    // 4 - AUTORECORD: real - show recording
    autorecord: async (sock, msg, args) => toggle(sock, msg, "autorecord", args, "AUTO RECORDING"),

    // 5 - AUTOREACT: real - auto react ❤️ to every message
    autoreact: async (sock, msg, args) => toggle(sock, msg, "autoreact", args, "AUTO REACT"),
    // 6 - AUTOLIKE: alias
    autolike: async (sock, msg, args) => toggle(sock, msg, "autoreact", args, "AUTO LIKE"),

    // 7 - AUTOVIEWSTATUS: real - auto view status
    autoviewstatus: async (sock, msg, args) => toggle(sock, msg, "autoviewstatus", args, "AUTO VIEW STATUS"),
    // 8 - AUTOSTATUSVIEW alias
    autostatusview: async (sock, msg, args) => toggle(sock, msg, "autoviewstatus", args, "AUTO STATUS VIEW"),
    // 9 - AUTOSTATUS alias
    autostatus: async (sock, msg, args) => toggle(sock, msg, "autoviewstatus", args, "AUTO STATUS"),

    // 10 - AUTOBIO: real - auto change bio every hour (value = bio text with {time})
    autobio: async (sock, msg, args) => toggle(sock, msg, "autobio", args, "AUTO BIO"),

    // 11 - AUTOREPLY: real - auto reply to Hi / Hello (value = reply text)
    autoreply: async (sock, msg, args) => toggle(sock, msg, "autoreply", args, "AUTO REPLY"),

    // 12 - AUTOREPLYSTATUS: real - auto reply to status
    autoreplystatus: async (sock, msg, args) => toggle(sock, msg, "autoreplystatus", args, "AUTO REPLY STATUS"),

    // 13 - AUTOBLOCK: real - auto block calls (handled in attachAuto)
    autoblock: async (sock, msg, args) => toggle(sock, msg, "autoblock", args, "AUTO BLOCK CALLS"),

    // 14 - AUTOREJECTCALL: real - reject calls
    autorejectcall: async (sock, msg, args) => toggle(sock, msg, "autorejectcall", args, "AUTO REJECT CALL"),

    // 15 - AUTOSTICKER: real - auto convert images to sticker
    autosticker: async (sock, msg, args) => toggle(sock, msg, "autosticker", args, "AUTO STICKER"),

    // 16 - AUTOPRESENCE: real - always online
    autopresence: async (sock, msg, args) => toggle(sock, msg, "autopresence", args, "AUTO PRESENCE / ONLINE"),
    // 17 - AUTOONLINE alias
    autoonline: async (sock, msg, args) => toggle(sock, msg, "autopresence", args, "AUTO ONLINE"),

    // 18 - AUTOSEEN: alias for autoread
    autoseen: async (sock, msg, args) => toggle(sock, msg, "autoread", args, "AUTO SEEN"),

    // 19 - AUTOSTATUSREACT: auto react to status
    autostatusreact: async (sock, msg, args) => toggle(sock, msg, "autostatusreact", args, "AUTO STATUS REACT"),

    // 20 - AUTOLIST: show all auto settings (real from file)
    autolist: async (sock, msg) => {
      const db = loadAuto();
      let out = `🤖 ${D("AUTO LIST")}\n━━━━━━━━━━━━━━\n\n`;
      const keys = ["autoread", "autotyping", "autorecord", "autoreact", "autoviewstatus", "autobio", "autoreply", "autoreplystatus", "autoblock", "autorejectcall", "autosticker", "autopresence", "autostatusreact"];
      keys.forEach(k => { out += `${db[k] ? "✅" : "❌"} ${k}${db[k + "_value"] ? ` = ${db[k + "_value"]}` : ""}\n`; });
      await reply(sock, msg, out);
    },

    // 21 - AUTOOFF: turn all auto off (real)
    autooff: async (sock, msg) => {
      if (!isOwner(msg)) return reply(sock, msg, `❌ Owner only`);
      saveAuto({});
      await reply(sock, msg, `❌ ${B("ALL AUTO OFF")}`);
    },

    // 22 - AUTOON: turn main autos on (real)
    autoon: async (sock, msg) => {
      if (!isOwner(msg)) return reply(sock, msg, `❌ Owner only`);
      const db = loadAuto();
      db.autoread = true; db.autotyping = true; db.autoviewstatus = true;
      saveAuto(db);
      await reply(sock, msg, `✅ ${B("MAIN AUTO ON")}\nAutoread + Autotyping + AutoViewStatus`);
    },

    // 23 - SETAUTOREACT: set emoji for autoreact (real)
    setautoreact: async (sock, msg, args) => {
      if (!isOwner(msg)) return reply(sock, msg, `❌ Owner only`);
      const emoji = args[0];
      if (!emoji) return reply(sock, msg, `Usage: .setautoreact ❤️`);
      const db = loadAuto(); db.autoreact = true; db.autoreact_value = emoji; saveAuto(db);
      await reply(sock, msg, `✅ ${B("Auto react emoji set to:")} ${emoji}`);
    },

    // 24 - SETAUTOREPLY: set auto reply text (real)
    setautoreply: async (sock, msg, args) => {
      if (!isOwner(msg)) return reply(sock, msg, `❌ Owner only`);
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .setautoreply Hello, bot is busy`);
      const db = loadAuto(); db.autoreply = true; db.autoreply_value = text; saveAuto(db);
      await reply(sock, msg, `✅ ${B("Auto reply set to:")} ${text}`);
    },
  }
};

// ===== SELF HANDLER - CALL ONCE =====
// In index.js: const a = require("./Commands/auto.js").attachAuto(sock);
let attached = false;
let bioInterval = null;
let presenceInterval = null;
function attachAuto(sock) {
  if (attached) return;
  attached = true;

  // AUTO BIO - every 1 hour real update
  if (bioInterval) clearInterval(bioInterval);
  bioInterval = setInterval(async () => {
    const db = loadAuto();
    if (db.autobio) {
      const time = new Date().toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos" });
      const bio = (db.autobio_value || "🤖 Online | {time}").replace("{time}", time).replace("{date}", new Date().toLocaleDateString());
      try { await sock.updateProfileStatus(bio); } catch {}
    }
  }, 60 * 60 * 1000);

  // AUTO PRESENCE - keep online
  if (presenceInterval) clearInterval(presenceInterval);
  presenceInterval = setInterval(async () => {
    const db = loadAuto();
    if (db.autopresence) { try { await sock.sendPresenceUpdate("available"); } catch {} }
  }, 30000);

  // CALL REJECT / BLOCK - real Baileys call event
  sock.ev.on("call", async (calls) => {
    const db = loadAuto();
    for (const c of calls) {
      if (c.status === "offer") {
        if (db.autorejectcall) { try { await sock.rejectCall(c.id, c.from); } catch {} }
        if (db.autoblock) { try { await sock.updateBlockStatus(c.from, "block"); } catch {} }
      }
    }
  });

  // MAIN MESSAGE AUTOS
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      try {
        if (!msg.message || msg.key.fromMe) continue;
        const db = loadAuto();
        const jid = msg.key.remoteJid;

        // AUTO READ
        if (db.autoread) { try { await sock.readMessages([msg.key]); } catch {} }

        // AUTO TYPING / RECORDING
        if (db.autotyping) { try { await sock.sendPresenceUpdate("composing", jid); } catch {} }
        if (db.autorecord) { try { await sock.sendPresenceUpdate("recording", jid); } catch {} }

        // AUTO REACT
        if (db.autoreact) {
          try { await sock.sendMessage(jid, { react: { text: db.autoreact_value || "❤️", key: msg.key } }); } catch {}
        }

        // AUTO VIEW STATUS
        if (jid === "status@broadcast" && db.autoviewstatus) {
          try { await sock.readMessages([msg.key]); } catch {}
        }
        // AUTO STATUS REACT
        if (jid === "status@broadcast" && db.autostatusreact) {
          try { await sock.sendMessage("status@broadcast", { react: { text: "❤️", key: msg.key } }); } catch {}
        }
        // AUTO REPLY STATUS
        if (jid === "status@broadcast" && db.autoreplystatus) {
          try { await sock.sendMessage(msg.key.participant || jid, { text: db.autoreplystatus_value || "❤️ Nice status!" }); } catch {}
        }

        // AUTO REPLY - only if message is Hi / Hello and not a command
        if (db.autoreply) {
          const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
          const lower = text.toLowerCase().trim();
          if (["hi", "hello", "hey", "hi bot", "hello bot"].includes(lower)) {
            await sock.sendMessage(jid, { text: db.autoreply_value || "Hello! Bot is here 👋" }, { quoted: msg });
          }
        }

        // AUTO STICKER - if image sent in DM, convert to sticker
        if (db.autosticker && msg.message?.imageMessage) {
          try {
            const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
            const stream = await downloadContentFromMessage(msg.message.imageMessage, "image");
            let buf = Buffer.from([]);
            for await (const ch of stream) buf = Buffer.concat([buf, ch]);
            const sharp = require("sharp");
            const webp = await sharp(buf).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
            await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });
          } catch {}
        }
      } catch {}
    }
  });
}
module.exports.attachAuto = attachAuto;
