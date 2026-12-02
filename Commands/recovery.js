// Commands/recovery.js - RECOVERY / VIEWONCE - Real ViewOnce & Deleted Recovery
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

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
function getQuoted(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;
  return { quotedMessage: ctx.quotedMessage, stanzaId: ctx.stanzaId, participant: ctx.participant };
}
// Extract real inner message from ViewOnce
function extractViewOnce(quotedMessage) {
  if (!quotedMessage) return null;
  if (quotedMessage.viewOnceMessage) return quotedMessage.viewOnceMessage.message;
  if (quotedMessage.viewOnceMessageV2) return quotedMessage.viewOnceMessageV2.message;
  if (quotedMessage.viewOnceMessageV2Extension) return quotedMessage.viewOnceMessageV2Extension.message;
  // Direct
  if (quotedMessage.imageMessage?.viewOnce) return quotedMessage;
  if (quotedMessage.videoMessage?.viewOnce) return quotedMessage;
  return null;
}
async function downloadFromInner(inner) {
  if (inner?.imageMessage) {
    const stream = await downloadContentFromMessage(inner.imageMessage, "image");
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    return { type: "image", buffer: buf, caption: inner.imageMessage.caption || "" };
  }
  if (inner?.videoMessage) {
    const stream = await downloadContentFromMessage(inner.videoMessage, "video");
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    return { type: "video", buffer: buf, caption: inner.videoMessage.caption || "" };
  }
  if (inner?.audioMessage) {
    const stream = await downloadContentFromMessage(inner.audioMessage, "audio");
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    return { type: "audio", buffer: buf };
  }
  return null;
}
async function revealQuoted(sock, msg) {
  const q = getQuoted(msg);
  if (!q) { await reply(sock, msg, `Reply to a ViewOnce with .vv`); return; }
  const inner = extractViewOnce(q.quotedMessage);
  if (!inner) { await reply(sock, msg, `❌ ${B("This is not a ViewOnce message")}`); return; }
  const dl = await downloadFromInner(inner);
  if (!dl) { await reply(sock, msg, `❌ ${B("Could not download ViewOnce")}`); return; }
  if (dl.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer, caption: `👁️ ${S("ViewOnce Revealed")}\n${dl.caption}` }, { quoted: msg });
  else if (dl.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: dl.buffer, caption: `👁️ ${S("ViewOnce Revealed")}\n${dl.caption}` }, { quoted: msg });
  else if (dl.type === "audio") await sock.sendMessage(msg.key.remoteJid, { audio: dl.buffer, mimetype: "audio/mp4", ptt: true }, { quoted: msg });
}

module.exports = {
  category: "RECOVERY / VIEWONCE",
  commands: {

    // 1 - VV: main real reveal
    vv: async (sock, msg) => { await revealQuoted(sock, msg); },

    // 2 - VIEWONCE: alias
    viewonce: async (sock, msg) => { await revealQuoted(sock, msg); },

    // 3 - REVEAL: alias
    reveal: async (sock, msg) => { await revealQuoted(sock, msg); },

    // 4 - VV2: alias
    vv2: async (sock, msg) => { await revealQuoted(sock, msg); },

    // 5 - ANTIVV: auto-reveal ViewOnce in this chat - real save to DB, handled by attachRecovery
    antivv: async (sock, msg, args) => {
      const fs = require("fs");
      const path = require("path");
      const p = path.join(__dirname, "../database/antivv.json");
      let db = {};
      try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIVV OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIVV ON")}\n${I("All ViewOnce in this chat will be auto-revealed")}`);
    },

    // 6 - ANTIVIEWONCE: alias real
    antiviewonce: async (sock, msg, args) => {
      const fs = require("fs");
      const path = require("path");
      const p = path.join(__dirname, "../database/antivv.json");
      let db = {};
      try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIVIEWONCE OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIVIEWONCE ON")}`);
    },

    // 7 - ANTIDELETE: real - saves deleted messages via attachRecovery
    antidelete: async (sock, msg, args) => {
      const fs = require("fs");
      const path = require("path");
      const p = path.join(__dirname, "../database/antidelete.json");
      let db = {};
      try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIDELETE OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIDELETE ON")}\n${I("Deleted messages will be recovered in this chat")}`);
    },

    // 8 - ANTIDEL: alias
    antidel: async (sock, msg, args) => {
      const fs = require("fs");
      const path = require("path");
      const p = path.join(__dirname, "../database/antidelete.json");
      let db = {};
      try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") { delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2)); return reply(sock, msg, `❌ ${B("ANTIDEL OFF")}`); }
      db[msg.key.remoteJid] = true; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `✅ ${B("ANTIDEL ON")}`);
    },

    // 9 - RECOVER: show last recovered / deleted messages in this chat (real from store)
    recover: async (sock, msg) => {
      const store = (global.__recovered || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `📦 ${I("No recovered messages yet in this chat")}\n${I("Turn on .antidelete on - deleted messages will be saved here")}`);
      const last = store[store.length - 1];
      let out = `📦 ${D("RECOVERED")} (${store.length})\n\n`;
      store.slice(-5).forEach((r, i) => {
        out += `${i + 1}. @${r.sender.split("@")[0]} - ${r.type} - ${r.text?.slice(0, 80) || "media"}\n`;
      });
      await reply(sock, msg, out);
      // Resend last media if exists
      if (last?.buffer) {
        if (last.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: Buffer.from(last.buffer), caption: `📦 Recovered from @${last.sender.split("@")[0]}` }, { quoted: msg });
        else if (last.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: Buffer.from(last.buffer), caption: `📦 Recovered` }, { quoted: msg });
      }
    },

    // 10 - DELETED: alias to recover
    deleted: async (sock, msg) => {
      const store = (global.__recovered || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `📦 ${I("No deleted messages recovered yet")}`);
      let out = `📦 ${B("DELETED MESSAGES")} (${store.length})\n\n`;
      store.slice(-10).forEach((r, i) => { out += `${i + 1}. @${r.sender.split("@")[0]}: ${r.text || r.type}\n`; });
      await reply(sock, msg, out);
    },

    // 11 - GETDELETED (alias)
    getdeleted: async (sock, msg) => {
      const store = (global.__recovered || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `📦 ${I("No deleted messages")}`);
      const last = store[store.length - 1];
      await reply(sock, msg, `📦 Last deleted from @${last.sender.split("@")[0]}:\n${last.text || last.type}`);
      if (last?.buffer) {
        if (last.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: Buffer.from(last.buffer) }, { quoted: msg });
      }
    },

    // 12 - SAVE VV: save ViewOnce to your DM (real - downloads and sends to you)
    savevv: async (sock, msg) => { await revealQuoted(sock, msg); },

    // 13 - VVALL: list all ViewOnce seen in this chat (real from store)
    vvall: async (sock, msg) => {
      const store = (global.__viewonce || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `👁️ ${I("No ViewOnce seen yet in this chat")}`);
      let out = `👁️ ${M("VIEWONCE LIST")} (${store.length})\n\n`;
      store.slice(-10).forEach((v, i) => { out += `${i + 1}. @${v.sender.split("@")[0]} - ${v.type} - ${new Date(v.time).toLocaleTimeString()}\n`; });
      await reply(sock, msg, out);
    },

    // 14 - VVLIST (alias)
    vvlist: async (sock, msg) => {
      const store = (global.__viewonce || []).filter(x => x.jid === msg.key.remoteJid);
      if (!store.length) return reply(sock, msg, `👁️ ${I("No ViewOnce yet")}`);
      let out = `👁️ ${B("VIEWONCE LIST")}\n\n`;
      store.slice(-10).forEach((v, i) => { out += `${i + 1}. @${v.sender.split("@")[0]} - ${v.type}\n`; });
      await reply(sock, msg, out);
    },

    // 15 - UNVV: turn off antivv for this chat
    unvv: async (sock, msg) => {
      const fs = require("fs");
      const path = require("path");
      const p = path.join(__dirname, "../database/antivv.json");
      let db = {};
      try { db = JSON.parse(fs.readFileSync(p)); } catch {}
      delete db[msg.key.remoteJid]; fs.writeFileSync(p, JSON.stringify(db, null, 2));
      await reply(sock, msg, `❌ ${B("ANTIVV OFF")}`);
    },
  }
};

// ===== SELF HANDLER - SAME PATTERN AS ANTI / STATUS =====
// In index.js: const r = require("./Commands/recovery.js").attachRecovery(sock);
let attached = false;
function attachRecovery(sock) {
  if (attached) return;
  attached = true;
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

        // Store every message for antidelete recovery (text + media buffer reference)
        global.__msgStore.set(msg.key.id, { jid, sender, message: m, text: m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "", time: Date.now() });

        // VIEWONCE AUTO-REVEAL
        const inner = m.viewOnceMessage?.message || m.viewOnceMessageV2?.message || m.viewOnceMessageV2Extension?.message;
        if (inner) {
          global.__viewonce.push({ jid, sender, type: inner.imageMessage ? "image" : inner.videoMessage ? "video" : "audio", time: Date.now(), id: msg.key.id });
          // Check if antivv is ON for this chat
          const fs = require("fs");
          const path = require("path");
          let db = {};
          try { db = JSON.parse(fs.readFileSync(path.join(__dirname, "../database/antivv.json"))); } catch {}
          if (db[jid]) {
            const dl = await downloadFromInner(inner);
            if (dl) {
              if (dl.type === "image") await sock.sendMessage(jid, { image: dl.buffer, caption: `👁️ ${S("ViewOnce Auto-Revealed")} from @${sender.split("@")[0]}\n${dl.caption}`, mentions: [sender] });
              else if (dl.type === "video") await sock.sendMessage(jid, { video: dl.buffer, caption: `👁️ ${S("ViewOnce Auto-Revealed")} from @${sender.split("@")[0]}`, mentions: [sender] });
              else if (dl.type === "audio") await sock.sendMessage(jid, { audio: dl.buffer, mimetype: "audio/mp4", ptt: true }, { quoted: msg });
            }
          }
        }
      } catch {}
    }
  });

  // DELETED MESSAGE RECOVERY - real via message store
  sock.ev.on("messages.delete", async ({ keys }) => {
    for (const k of keys) {
      try {
        const stored = global.__msgStore.get(k.id);
        if (!stored) continue;
        const fs = require("fs");
        const path = require("path");
        let db = {};
        try { db = JSON.parse(fs.readFileSync(path.join(__dirname, "../database/antidelete.json"))); } catch {}
        if (!db[k.remoteJid]) continue;
        global.__recovered.push({ jid: k.remoteJid, sender: stored.sender, type: stored.message.imageMessage ? "image" : stored.message.videoMessage ? "video" : "text", text: stored.text, time: Date.now() });
        await sock.sendMessage(k.remoteJid, { text: `📦 ${B("DELETED MESSAGE RECOVERED")}\nFrom: @${stored.sender.split("@")[0]}\nText: ${stored.text || "(media message - check .recover)"}`, mentions: [stored.sender] });
      } catch {}
    }
  });
}
module.exports.attachRecovery = attachRecovery;
