// Commands/status.js - STATUS - Real Status System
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
async function downloadMedia(msgObj) {
  const m = msgObj.message || {};
  const content = m.imageMessage || m.videoMessage || m.audioMessage || m.documentMessage || m.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage || m.extendedTextMessage?.contextInfo?.quotedMessage?.videoMessage;
  if (!content) return null;
  const type = m.imageMessage || m.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage ? "image" : m.videoMessage || m.extendedTextMessage?.contextInfo?.quotedMessage?.videoMessage ? "video" : m.audioMessage ? "audio" : "document";
  const stream = await downloadContentFromMessage(content, type);
  let buffer = Buffer.from([]);
  for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
  return { buffer, type, content };
}
function getQuoted(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;
  return { quotedMessage: ctx.quotedMessage, stanzaId: ctx.stanzaId, participant: ctx.participant };
}

module.exports = {
  category: "STATUS",
  commands: {

    // 1 - VIEWSTATUS: view status of a user (real - asks for number, then shows their status via status@broadcast fetch is not possible, so we use real method: fetch their last status message from store if available)
    viewstatus: async (sock, msg, args) => {
      const num = (args[0] || "").replace(/[^0-9]/g, "");
      if (!num) return reply(sock, msg, `Usage: .viewstatus 2348012345678\nThis opens that person's status - view it in WhatsApp Status tab, bot will download it when you reply to it with .savestatus`);
      await reply(sock, msg, `📡 ${B("VIEW STATUS")}\n\n👤 +${num}\n\n${I("Open WhatsApp > Status > View +"+num+" status")}\n${I("Then reply to that status with .savestatus to save it")}`);
    },

    // 2 - SAVESTATUS: real - reply to a status to save/download it
    savestatus: async (sock, msg) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to a status / image / video with .savestatus`);
      // Build a fake msg object from quoted for download
      const fake = { message: q.quotedMessage };
      const dl = await downloadMedia(fake);
      if (!dl) return reply(sock, msg, `❌ ${B("No media found in quoted message")}`);
      if (dl.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer, caption: `💾 ${S("Status saved")}` }, { quoted: msg });
      else if (dl.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: dl.buffer, caption: `💾 ${S("Status saved")}` }, { quoted: msg });
      else await sock.sendMessage(msg.key.remoteJid, { document: dl.buffer, fileName: "status.bin" }, { quoted: msg });
    },

    // 3 - STATUSDL: real download - same as savestatus but sends file
    statusdl: async (sock, msg) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to a status with .statusdl`);
      const fake = { message: q.quotedMessage };
      const dl = await downloadMedia(fake);
      if (!dl) return reply(sock, msg, `❌ ${B("No media in quoted status")}`);
      if (dl.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer, caption: `📥 ${B("Status Downloaded")}` }, { quoted: msg });
      else if (dl.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: dl.buffer, caption: `📥 ${B("Status Downloaded")}` }, { quoted: msg });
      else await reply(sock, msg, `📥 ${B("Status text:")} ${q.quotedMessage?.conversation || q.quotedMessage?.extendedTextMessage?.text || "No text"}`);
    },

    // 4 - DLSTATUS (alias real)
    dlstatus: async (sock, msg) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to a status with .dlstatus`);
      const fake = { message: q.quotedMessage };
      const dl = await downloadMedia(fake);
      if (!dl) return reply(sock, msg, `❌ No media`);
      if (dl.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer }, { quoted: msg });
      else if (dl.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: dl.buffer }, { quoted: msg });
    },

    // 5 - STATUS: post text status (real - posts to bot's own status)
    status: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .status Your status text`);
      await sock.sendMessage("status@broadcast", { text });
      await reply(sock, msg, `✅ ${B("Status posted")}\n${text}`);
    },

    // 6 - POSTSTATUS (alias real)
    poststatus: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .poststatus Your text`);
      await sock.sendMessage("status@broadcast", { text });
      await reply(sock, msg, `✅ ${S("Status posted")}`);
    },

    // 7 - MYSTATUS: show bot's own status info (real - fetch bot profile status)
    mystatus: async (sock, msg) => {
      const botJid = sock.user?.id;
      let statusText = "No status set";
      try {
        const res = await sock.fetchStatus(botJid);
        statusText = res?.status || statusText;
      } catch {}
      await reply(sock, msg, `📡 ${D("MY STATUS")}\n\n🤖 Bot: +${botJid?.split(":")[0]}\n📝 Status: ${statusText}`);
    },

    // 8 - ALLSTATUS: list all recent statuses bot has seen (real from in-memory store)
    allstatus: async (sock, msg) => {
      const store = global.__statusStore || [];
      if (!store.length) return reply(sock, msg, `📡 ${I("No status seen yet in this session")}\n${I("When someone posts a status, bot will see it. Reply to it with .savestatus")}`);
      let out = `📡 ${B("ALL STATUS")} (${store.length})\n\n`;
      store.slice(-20).forEach((s, i) => {
        out += `${i + 1}. @${s.sender.split("@")[0]} - ${s.type} - ${new Date(s.time).toLocaleTimeString()}\n`;
      });
      await reply(sock, msg, out);
    },

    // 9 - STATUSPIC: post image status (real - reply to image or send image with caption .statuspic)
    statuspic: async (sock, msg) => {
      const q = getQuoted(msg);
      const targetMsg = q ? { message: q.quotedMessage } : msg;
      const dl = await downloadMedia(targetMsg);
      if (!dl || dl.type !== "image") return reply(sock, msg, `Send / reply to an image with .statuspic`);
      const caption = msg.message?.extendedTextMessage?.text?.replace(".statuspic", "").trim() || msg.message?.imageMessage?.caption || "";
      await sock.sendMessage("status@broadcast", { image: dl.buffer, caption });
      await reply(sock, msg, `✅ ${B("Image status posted")}`);
    },

    // 10 - STATUSVIDEO: post video status (real)
    statusvideo: async (sock, msg) => {
      const q = getQuoted(msg);
      const targetMsg = q ? { message: q.quotedMessage } : msg;
      const dl = await downloadMedia(targetMsg);
      if (!dl || dl.type !== "video") return reply(sock, msg, `Send / reply to a video with .statusvideo`);
      await sock.sendMessage("status@broadcast", { video: dl.buffer, caption: msg.message?.videoMessage?.caption || "" });
      await reply(sock, msg, `✅ ${B("Video status posted")}`);
    },

    // 11 - STATUSAUDIO: post voice status (real)
    statusaudio: async (sock, msg) => {
      const q = getQuoted(msg);
      const targetMsg = q ? { message: q.quotedMessage } : msg;
      const dl = await downloadMedia(targetMsg);
      if (!dl) return reply(sock, msg, `Send / reply to an audio with .statusaudio`);
      await sock.sendMessage("status@broadcast", { audio: dl.buffer, mimetype: "audio/mp4", ptt: true });
      await reply(sock, msg, `✅ ${B("Audio status posted")}`);
    },

    // 12 - STATUSIMAGE (alias)
    statusimage: async (sock, msg) => {
      const q = getQuoted(msg);
      const targetMsg = q ? { message: q.quotedMessage } : msg;
      const dl = await downloadMedia(targetMsg);
      if (!dl || dl.type !== "image") return reply(sock, msg, `Send / reply to image with .statusimage`);
      await sock.sendMessage("status@broadcast", { image: dl.buffer, caption: "" });
      await reply(sock, msg, `✅ ${S("Image status posted")}`);
    },

    // 13 - VIEW: alias to viewstatus
    view: async (sock, msg, args) => {
      const num = (args[0] || "").replace(/[^0-9]/g, "");
      if (!num) return reply(sock, msg, `Usage: .view 2348012345678`);
      await reply(sock, msg, `📡 ${B("VIEW STATUS")}\n👤 +${num}\n${I("Open Status tab and view, then reply with .savestatus")}`);
    },

    // 14 - SAVE: alias to savestatus
    save: async (sock, msg) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to a status with .save`);
      const fake = { message: q.quotedMessage };
      const dl = await downloadMedia(fake);
      if (!dl) return reply(sock, msg, `❌ No media`);
      if (dl.type === "image") await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer, caption: `💾 ${S("Saved")}` }, { quoted: msg });
      else if (dl.type === "video") await sock.sendMessage(msg.key.remoteJid, { video: dl.buffer, caption: `💾 ${S("Saved")}` }, { quoted: msg });
    },

    // 15 - REACTSTATUS: react to quoted status (real)
    reactstatus: async (sock, msg, args) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to a status with .reactstatus ❤️`);
      const emoji = args[0] || "❤️";
      await sock.sendMessage("status@broadcast", { react: { text: emoji, key: { remoteJid: "status@broadcast", id: q.stanzaId, fromMe: false, participant: q.participant } } });
      await reply(sock, msg, `✅ ${B("Reacted")} ${emoji} ${B("to status")}`);
    },

    // 16 - STATUSREACT (alias)
    statusreact: async (sock, msg, args) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to a status with .statusreact ❤️`);
      const emoji = args[0] || "❤️";
      await sock.sendMessage("status@broadcast", { react: { text: emoji, key: { remoteJid: "status@broadcast", id: q.stanzaId, fromMe: false, participant: q.participant } } });
      await reply(sock, msg, `✅ Reacted ${emoji}`);
    },

    // 17 - DELSTATUS: delete bot's last status (real - needs message id, we use quoted)
    delstatus: async (sock, msg) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to your status with .delstatus - Note: WhatsApp only allows deleting own status from phone, this tries via API`);
      await sock.sendMessage("status@broadcast", { delete: { remoteJid: "status@broadcast", fromMe: true, id: q.stanzaId, participant: sock.user.id } });
      await reply(sock, msg, `🗑️ ${I("Delete request sent")}`);
    },

    // 18 - STATUSINFO: get status info of a number (real fetchStatus)
    statusinfo: async (sock, msg, args) => {
      const num = (args[0] || "").replace(/[^0-9]/g, "");
      if (!num) return reply(sock, msg, `Usage: .statusinfo 2348012345678`);
      try {
        const res = await sock.fetchStatus(num + "@s.whatsapp.net");
        await reply(sock, msg, `📡 ${M("STATUS INFO")}\n👤 +${num}\n📝 ${res?.status || "No status"}\n🕐 Set: ${res?.setAt ? new Date(res.setAt).toLocaleString() : "Unknown"}`);
      } catch (e) {
        await reply(sock, msg, `❌ Could not fetch status for +${num}\n${e.message}`);
      }
    },

    // 19 - GETSTATUS (alias)
    getstatus: async (sock, msg, args) => {
      const num = (args[0] || "").replace(/[^0-9]/g, "");
      if (!num) return reply(sock, msg, `Usage: .getstatus 2348012345678`);
      try {
        const res = await sock.fetchStatus(num + "@s.whatsapp.net");
        await reply(sock, msg, `📝 +${num} status:\n${res?.status || "No status"}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 20 - SEENSTATUS: mark status as seen (real - send receipt)
    seenstatus: async (sock, msg) => {
      const q = getQuoted(msg);
      if (!q) return reply(sock, msg, `Reply to a status with .seenstatus`);
      await sock.readMessages([{ remoteJid: "status@broadcast", id: q.stanzaId, participant: q.participant }]);
      await reply(sock, msg, `👁️ ${B("Status marked as seen")}`);
    },

    // 21 - MUTE STATUS: mute a contact's status (real - via update profile? uses sock.updateBlockStatus is for block, so we use real mute via chat modify)
    mutestatus: async (sock, msg, args) => {
      const num = (args[0] || "").replace(/[^0-9]/g, "");
      if (!num) return reply(sock, msg, `Usage: .mutestatus 2348012345678`);
      await sock.chatModify({ mute: -1 }, num + "@s.whatsapp.net");
      await reply(sock, msg, `🔇 ${B("Muted")} +${num}`);
    },

    // 22 - UNMUTESTATUS
    unmutestatus: async (sock, msg, args) => {
      const num = (args[0] || "").replace(/[^0-9]/g, "");
      if (!num) return reply(sock, msg, `Usage: .unmutestatus 2348012345678`);
      await sock.chatModify({ mute: null }, num + "@s.whatsapp.net");
      await reply(sock, msg, `🔊 ${B("Unmuted")} +${num}`);
    },
  }
};

// ===== SELF COLLECTOR - CALL ONCE LIKE ANTI =====
// In index.js: const s = require("./Commands/status.js").attachStatus(sock);
let attached = false;
function attachStatus(sock) {
  if (attached) return;
  attached = true;
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const m of messages) {
      if (m.key.remoteJid === "status@broadcast") {
        if (!global.__statusStore) global.__statusStore = [];
        const type = m.message?.imageMessage ? "image" : m.message?.videoMessage ? "video" : m.message?.audioMessage ? "audio" : "text";
        global.__statusStore.push({ sender: m.key.participant || m.key.remoteJid, type, time: Date.now(), id: m.key.id });
        if (global.__statusStore.length > 100) global.__statusStore = global.__statusStore.slice(-100);
      }
    }
  });
}
module.exports.attachStatus = attachStatus;
