// Commands/recovery.fixed.js - SAME as your recovery.js, but VV download FIXED
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const pino = require("pino");
const logger = pino({ level: "silent" });

// ===== FANCY FONT - SAME AS YOURS =====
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

function getQuoted(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;
  return { quotedMessage: ctx.quotedMessage, stanzaId: ctx.stanzaId, participant: ctx.participant, quotedKey: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false } };
}

// ===== FIXED DOWNLOAD - WORKING VV METHOD =====
async function downloadViewOnce(sock, quoted, quotedKey, msgKey) {
  // quoted = quotedMessage object from contextInfo
  // Find the ViewOnce wrapper
  let wrapperType = Object.keys(quoted)[0];
  let realMsg = null;

  if (wrapperType === "viewOnceMessage" || wrapperType === "viewOnceMessageV2" || wrapperType === "viewOnceMessageV2Extension") {
    realMsg = quoted[wrapperType]?.message;
  } else if (quoted.imageMessage?.viewOnce || quoted.videoMessage?.viewOnce || quoted.audioMessage?.viewOnce) {
    // Direct viewOnce without wrapper
    realMsg = quoted;
    wrapperType = "direct";
  } else {
    return null;
  }
  if (!realMsg) return null;

  const realType = Object.keys(realMsg)[0]; // imageMessage / videoMessage / audioMessage
  if (!["imageMessage","videoMessage","audioMessage"].includes(realType)) return null;

  // WORKING METHOD: downloadMediaMessage with key + reuploadRequest
  // Try quoted key first, then msg key - one of them will work
  const keysToTry = [quotedKey, msgKey];
  for (const k of keysToTry) {
    try {
      const buffer = await downloadMediaMessage(
        { key: k, message: { [realType]: realMsg[realType] } },
        "buffer",
        {},
        { logger, reuploadRequest: sock.updateMediaMessage }
      );
      if (buffer && buffer.length > 0) {
        return { type: realType === "imageMessage" ? "image" : realType === "videoMessage" ? "video" : "audio", buffer, caption: realMsg[realType].caption || "" };
      }
    } catch(e) { console.log("VV download try failed:", e.message); }
  }
  return null;
}

async function revealQuoted(sock, msg) {
  const q = getQuoted(msg);
  if (!q) { await reply(sock, msg, `Reply to a ViewOnce with .vv`); return; }
  const dl = await downloadViewOnce(sock, q.quotedMessage, q.quotedKey, msg.key);
  if (!dl) { await reply(sock, msg, `❌ ${B("This is not a ViewOnce message")} / ${B("Failed to unlock - try again, ViewOnce may have expired")}`); return; }
  if (dl.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer, caption: `👁️ ${S("ViewOnce Revealed")}\n${dl.caption}` }, { quoted: msg });
  else if (dl.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: dl.buffer, caption: `👁️ ${S("ViewOnce Revealed")}\n${dl.caption}` }, { quoted: msg });
  else if (dl.type === "audio") await sock.sendMessage(msg.key.remoteJid, { audio: dl.buffer, mimetype: "audio/mp4", ptt: true }, { quoted: msg });
}

module.exports = {
  category: "RECOVERY / VIEWONCE",
  commands: {
    vv: async (sock, msg) => { await revealQuoted(sock, msg); },
    viewonce: async (sock, msg) => { await revealQuoted(sock, msg); },
    reveal: async (sock, msg) => { await revealQuoted(sock, msg); },
    vv2: async (sock, msg) => { await revealQuoted(sock, msg); },
    antivv: async (sock, msg, args) => {
      const fs = require("fs"); const path = require("path");
      const p = path.join(__dirname, "../database/antivv.json");
      let db = {}; try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIVV OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIVV ON")}\n${I("All ViewOnce in this chat will be auto-revealed")}`);
    },
    antiviewonce: async (sock, msg, args) => {
      const fs = require("fs"); const path = require("path");
      const p = path.join(__dirname, "../database/antivv.json");
      let db = {}; try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIVIEWONCE OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIVIEWONCE ON")}`);
    },
    antidelete: async (sock, msg, args) => {
      const fs = require("fs"); const path = require("path");
      const p = path.join(__dirname, "../database/antidelete.json");
      let db = {}; try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIDELETE OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIDELETE ON")}\n${I("Deleted messages will be recovered in this chat")}`);
    },
    antidel: async (sock, msg, args) => {
      const fs = require("fs"); const path = require("path");
      const p = path.join(__dirname, "../database/antidelete.json");
      let db = {}; try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIDEL OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIDEL ON")}`);
    },
    recover: async (sock, msg) => {
      const store = (global.__recovered || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `📦 ${I("No recovered messages yet in this chat")}\n${I("Turn on .antidelete on - deleted messages will be saved here")}`);
      const last = store[store.length - 1];
      let out = `📦 ${D("RECOVERED")} (${store.length})\n\n`;
      store.slice(-5).forEach((r, i) => { out += `${i + 1}. @${r.sender.split("@")[0]} - ${r.type} - ${r.text?.slice(0, 80) || "media"}\n`; });
      await reply(sock, msg, out);
      if (last?.buffer) {
        if (last.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: Buffer.from(last.buffer), caption: `📦 Recovered from @${last.sender.split("@")[0]}` }, { quoted: msg });
        else if (last.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: Buffer.from(last.buffer), caption: `📦 Recovered` }, { quoted: msg });
      }
    },
    deleted: async (sock, msg) => {
      const store = (global.__recovered || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `📦 ${I("No deleted messages recovered yet")}`);
      let out = `📦 ${B("DELETED MESSAGES")} (${store.length})\n\n`;
      store.slice(-10).forEach((r, i) => { out += `${i + 1}. @${r.sender.split("@")[0]}: ${r.text || r.type}\n`; });
      await reply(sock, msg, out);
    },
    getdeleted: async (sock, msg) => {
      const store = (global.__recovered || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `📦 ${I("No deleted messages")}`);
      const last = store[store.length - 1];
      await reply(sock, msg, `📦 Last deleted from @${last.sender.split("@")[0]}:\n${last.text || last.type}`);
      if (last?.buffer) { if (last.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: Buffer.from(last.buffer) }, { quoted: msg }); }
    },
    savevv: async (sock, msg) => { await revealQuoted(sock, msg); },
    vvall: async (sock, msg) => {
      const store = (global.__viewonce || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `👁️ ${I("No ViewOnce seen yet in this chat")}`);
      let out = `👁️ ${M("VIEWONCE LIST")} (${store.length})\n\n`;
      store.slice(-10).forEach((v, i) => { out += `${i + 1}. @${v.sender.split("@")[0]} - ${v.type} - ${new Date(v.time).toLocaleTimeString()}\n`; });
      await reply(sock, msg, out);
    },
    vvlist: async (sock, msg) => {
      const store = (global.__viewonce || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `👁️ ${I("No ViewOnce yet")}`);
      let out = `👁️ ${B("VIEWONCE LIST")}\n\n`;
      store.slice(-10).forEach((v, i) => { out += `${i + 1}. @${v.sender.split("@")[0]} - ${v.type}\n`; });
      await reply(sock, msg, out);
    },
    unvv: async (sock, msg) => {
      const fs = require("fs"); const path = require("path");
      const p = path.join(__dirname, "../database/antivv.json");
      let db = {}; try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `❌ ${B("ANTIVV OFF")}`);
    },
  }
};

// ===== ATTACH - FIXED TO USE downloadMediaMessage =====
let attached = false;
function attachRecovery(sock) {
  if (attached) return; attached = true;
  if (!global.__recovered) global.__recovered = [];
  if (!global.__viewonce) global.__viewonce = [];
  if (!global.__msgStore) global.__msgStore = new Map();
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      try {
        if (!msg.message) continue;
        const jid = msg.key.remoteJid;
        const sender = msg.key.participant || msg.key.remoteJid;
        const m = msg.message;
        global.__msgStore.set(msg.key.id, { jid, sender, message: m, text: m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "", time: Date.now() });
        const inner = m.viewOnceMessage?.message || m.viewOnceMessageV2?.message || m.viewOnceMessageV2Extension?.message;
        if (inner) {
          global.__viewonce.push({ jid, sender, type: inner.imageMessage ? "image" : inner.videoMessage ? "video" : "audio", time: Date.now(), id: msg.key.id });
          const fs = require("fs"); const path = require("path");
          let db = {}; try { db = JSON.parse(fs.readFileSync(path.join(__dirname, "../database/antivv.json"))); } catch {}
          if (db[jid]) {
            const realType = Object.keys(inner)[0];
            try {
              const buffer = await downloadMediaMessage({ key: msg.key, message: { [realType]: inner[realType] } }, "buffer", {}, { logger, reuploadRequest: sock.updateMediaMessage });
              if (realType === "imageMessage") await sock.sendMessage(jid, { image: buffer, caption: `👁️ ${S("ViewOnce Auto-Revealed")} from @${sender.split("@")[0]}\n${inner[realType].caption || ""}`, mentions: [sender] });
              else if (realType === "videoMessage") await sock.sendMessage(jid, { video: buffer, caption: `👁️ ${S("ViewOnce Auto-Revealed")} from @${sender.split("@")[0]}`, mentions: [sender] });
              else if (realType === "audioMessage") await sock.sendMessage(jid, { audio: buffer, mimetype: "audio/mp4", ptt: true });
            } catch(e) { console.log("Auto VV failed:", e.message); }
          }
        }
      } catch {}
    }
  });
  sock.ev.on("messages.delete", async ({ keys }) => {
    for (const k of keys) {
      try {
        const stored = global.__msgStore.get(k.id); if (!stored) continue;
        const fs = require("fs"); const path = require("path");
        let db = {}; try { db = JSON.parse(fs.readFileSync(path.join(__dirname, "../database/antidelete.json"))); } catch {}
        if (!db[k.remoteJid]) continue;
        global.__recovered.push({ jid: k.remoteJid, sender: stored.sender, type: stored.message.imageMessage ? "image" : stored.message.videoMessage ? "video" : "text", text: stored.text, time: Date.now() });
        await sock.sendMessage(k.remoteJid, { text: `📦 ${B("DELETED MESSAGE RECOVERED")}\nFrom: @${stored.sender.split("@")[0]}\nText: ${stored.text || "(media message - check .recover)"}`, mentions: [stored.sender] });
      } catch {}
    }
  });
}
module.exports.attachRecovery = attachRecovery;
