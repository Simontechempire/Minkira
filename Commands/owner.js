// Commands/owner.js - OWNER - Dynamic Owner + Private/Public Mode
const fs = require("fs");
const path = require("path");
const config = require("../config");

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
const M = (t) => fancy(t, "mono");
const D = (t) => fancy(t, "double");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

// ===== DYNAMIC OWNER FIX =====
// Owner = bot's own number (whoever paired) + config.owner + sudo list + fromMe
function cleanNum(jid) {
  return (jid || "").split("@")[0].split(":")[0];
}
function getBotNumber(sock) {
  return cleanNum(sock.user?.id || "");
}
function getSudoList() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, "../database/sudo.json"))); } catch { return []; }
}
function isOwner(sock, msg) {
  if (msg.key.fromMe) return true; // you sending from paired phone
  const sender = cleanNum(msg.key.participant || msg.key.remoteJid || "");
  const botNum = getBotNumber(sock);
  if (sender && botNum && sender === botNum) return true;
  const owners = (config.owner || []).map(x => String(x).replace(/[^0-9]/g, ""));
  if (owners.includes(sender)) return true;
  const sudo = getSudoList().map(x => cleanNum(x));
  if (sudo.includes(sender)) return true;
  return false;
}
function isSudo(sock, msg) {
  const sender = cleanNum(msg.key.participant || msg.key.remoteJid || "");
  return getSudoList().map(x => cleanNum(x)).includes(sender);
}
function checkOwner(sock, msg) {
  if (!isOwner(sock, msg)) { reply(sock, msg, `❌ ${B("Owner only")}`); return false; }
  return true;
}
// For public/private check - use this in index.js too
function canUseBot(sock, msg) {
  const mode = (config.mode || "public").toLowerCase();
  if (mode === "public") return true; // everyone can use
  // private / self / private mode -> only owner/sudo
  return isOwner(sock, msg);
}
function getTarget(msg, args) {
  const quoted = msg.message?.extendedTextMessage?.contextInfo?.participant;
  if (quoted) return quoted;
  if (msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]) return msg.message.extendedTextMessage.contextInfo.mentionedJid[0];
  if (args[0]) { const n = args[0].replace(/[^0-9]/g, ""); if (n) return n + "@s.whatsapp.net"; }
  return null;
}
const BAN_PATH = path.join(__dirname, "../database/ban.json");
function loadBan() { try { return JSON.parse(fs.readFileSync(BAN_PATH)); } catch { return {}; } }
function saveBan(d) { if (!fs.existsSync(path.dirname(BAN_PATH))) fs.mkdirSync(path.dirname(BAN_PATH), { recursive: true }); fs.writeFileSync(BAN_PATH, JSON.stringify(d, null, 2)); }
const SUDO_PATH = path.join(__dirname, "../database/sudo.json");
function loadSudo() { try { return JSON.parse(fs.readFileSync(SUDO_PATH)); } catch { return []; } }
function saveSudo(d) { if (!fs.existsSync(path.dirname(SUDO_PATH))) fs.mkdirSync(path.dirname(SUDO_PATH), { recursive: true }); fs.writeFileSync(SUDO_PATH, JSON.stringify(d, null, 2)); }

module.exports = {
  category: "OWNER",
  // export helpers for index.js / connection.js
  isOwner, canUseBot, getBotNumber,
  commands: {

    owner: async (sock, msg) => {
      const ownerNum = getBotNumber(sock) || (config.owner?.[0] || "");
      await sock.sendMessage(msg.key.remoteJid, { contacts: { displayName: config.botName || "Owner", contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${config.botName || "Owner"}\nTEL;type=CELL;type=VOICE;waid=${ownerNum}:+${ownerNum}\nEND:VCARD` }] } }, { quoted: msg });
    },

    ownerinfo: async (sock, msg) => {
      const ownerNum = getBotNumber(sock) || config.owner?.[0] || "Not set";
      await reply(sock, msg, `👑 ${B("OWNER")}\n\nNumber: +${ownerNum}\nBot: ${config.botName || "Bot"}\nPrefix: ${config.prefix || "."}\nMode: ${config.mode || "public"}\nSudo: ${loadSudo().length} users`);
    },

    // MISSING: who am I / my id
    me: async (sock, msg) => {
      const sender = cleanNum(msg.key.participant || msg.key.remoteJid);
      await reply(sock, msg, `👤 ${B("YOU")}\n\nNumber: +${sender}\nOwner: ${isOwner(sock, msg) ? "✅ YES" : "❌ NO"}\nSudo: ${isSudo(sock, msg) ? "✅ YES" : "❌ NO"}\nBot: +${getBotNumber(sock)}`);
    },
    myid: async (sock, msg) => {
      const sender = cleanNum(msg.key.participant || msg.key.remoteJid);
      await reply(sock, msg, `🆔 Your ID: ${sender}@s.whatsapp.net\nBot ID: ${getBotNumber(sock)}`);
    },

    // MISSING: MODE CHECK + QUICK MODE
    getmode: async (sock, msg) => {
      await reply(sock, msg, `⚙️ ${B("MODE")}: ${config.mode || "public"}\n\n${B("public")} = everyone can use\n${B("private/self")} = only owner/sudo`);
    },
    public: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      config.mode = "public";
      try { let c = fs.readFileSync(path.join(__dirname, "../config.js"), "utf8"); c = c.replace(/mode:\s*["'][^"']*["']/, `mode: "public"`); fs.writeFileSync(path.join(__dirname, "../config.js"), c); } catch {}
      await reply(sock, msg, `🌍 ${B("Mode: PUBLIC")}\nEveryone can now use bot`);
    },
    self: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      config.mode = "self";
      try { let c = fs.readFileSync(path.join(__dirname, "../config.js"), "utf8"); c = c.replace(/mode:\s*["'][^"']*["']/, `mode: "self"`); fs.writeFileSync(path.join(__dirname, "../config.js"), c); } catch {}
      await reply(sock, msg, `🔒 ${B("Mode: SELF / PRIVATE")}\nOnly owner/sudo can use bot`);
    },
    private: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      config.mode = "private";
      try { let c = fs.readFileSync(path.join(__dirname, "../config.js"), "utf8"); c = c.replace(/mode:\s*["'][^"']*["']/, `mode: "private"`); fs.writeFileSync(path.join(__dirname, "../config.js"), c); } catch {}
      await reply(sock, msg, `🔒 ${B("Mode: PRIVATE")}\nOnly owner/sudo can use bot`);
    },

    broadcast: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .broadcast Hello everyone`);
      const groups = await sock.groupFetchAllParticipating();
      let count = 0;
      for (const gid of Object.keys(groups)) {
        try { await sock.sendMessage(gid, { text: `📢 ${B("BROADCAST")}\n\n${text}` }); count++; } catch {}
      }
      await reply(sock, msg, `✅ ${B("Broadcast sent to")} ${count} groups`);
    },
    bc: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .bc Hello`);
      const groups = await sock.groupFetchAllParticipating();
      let count = 0;
      for (const gid of Object.keys(groups)) { try { await sock.sendMessage(gid, { text }); count++; } catch {} }
      await reply(sock, msg, `✅ ${S("Broadcast sent to")} ${count} groups`);
    },
    bcgroup: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const text = args.join(" ") || "Broadcast";
      const groups = await sock.groupFetchAllParticipating();
      let count = 0;
      for (const gid of Object.keys(groups)) { try { await sock.sendMessage(gid, { text: `📢 ${text}` }); count++; } catch {} }
      await reply(sock, msg, `✅ ${B("BC Group sent to")} ${count}`);
    },
    bcall: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .bcall Hello`);
      const chats = sock.chats ? Object.keys(sock.chats) : [];
      let count = 0;
      for (const jid of chats) {
        if (jid.endsWith("@s.whatsapp.net")) { try { await sock.sendMessage(jid, { text: `📢 ${text}` }); count++; } catch {} }
      }
      await reply(sock, msg, `✅ ${B("BC All sent to")} ${count} private chats`);
    },
    setpp: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Send / reply to an image with .setpp`);
      const stream = await downloadContentFromMessage(img, "image");
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      await sock.updateProfilePicture(sock.user.id, buf);
      await reply(sock, msg, `✅ ${B("Bot profile picture updated")}`);
    },
    setbotpp: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Send / reply image with .setbotpp`);
      const stream = await downloadContentFromMessage(img, "image");
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      await sock.updateProfilePicture(sock.user.id, buf);
      await reply(sock, msg, `✅ ${S("Bot PP updated")}`);
    },
    setbio: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const bio = args.join(" ");
      if (!bio) return reply(sock, msg, `Usage: .setbio I am a bot`);
      await sock.updateProfileStatus(bio);
      await reply(sock, msg, `✅ ${B("Bio updated to:")} ${bio}`);
    },
    setstatus: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const bio = args.join(" ");
      if (!bio) return reply(sock, msg, `Usage: .setstatus Hello`);
      await sock.updateProfileStatus(bio);
      await reply(sock, msg, `✅ ${B("Status updated")}`);
    },
    setname: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .setname MyBot`);
      await sock.updateProfileName(name);
      await reply(sock, msg, `✅ ${B("Bot name updated to:")} ${name}`);
    },
    block: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .block @user`);
      await sock.updateBlockStatus(target, "block");
      await reply(sock, msg, `🚫 ${B("Blocked")} @${target.split("@")[0]}`);
    },
    unblock: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .unblock @user`);
      await sock.updateBlockStatus(target, "unblock");
      await reply(sock, msg, `✅ ${B("Unblocked")} @${target.split("@")[0]}`);
    },
    blocklist: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const list = await sock.fetchBlocklist();
      if (!list.length) return reply(sock, msg, `📋 ${I("No blocked users")}`);
      let out = `🚫 ${D("BLOCKED")} (${list.length})\n\n`;
      list.forEach((j, i) => { out += `${i + 1}. +${j.split("@")[0]}\n`; });
      await reply(sock, msg, out);
    },
    join: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const link = args[0];
      if (!link) return reply(sock, msg, `Usage: .join https://chat.whatsapp.com/xxxxx`);
      const code = link.split("/").pop();
      const res = await sock.groupAcceptInvite(code);
      await reply(sock, msg, `✅ ${B("Joined:")} ${res}`);
    },
    leave: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await reply(sock, msg, `👋 ${S("Leaving...")}`);
      await sock.groupLeave(msg.key.remoteJid);
    },
    shutdown: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await reply(sock, msg, `🛑 ${B("Shutting down...")}`);
      setTimeout(() => process.exit(0), 1000);
    },
    restart: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await reply(sock, msg, `🔄 ${B("Restarting...")}`);
      setTimeout(() => process.exit(1), 1000);
    },
    ban: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .ban @user`);
      const db = loadBan(); db[target] = true; saveBan(db);
      await reply(sock, msg, `🚫 ${B("Banned")} @${target.split("@")[0]} ${I("from using bot")}`);
    },
    unban: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .unban @user`);
      const db = loadBan(); delete db[target]; saveBan(db);
      await reply(sock, msg, `✅ ${B("Unbanned")} @${target.split("@")[0]}`);
    },
    banlist: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const db = loadBan();
      const keys = Object.keys(db);
      if (!keys.length) return reply(sock, msg, `📋 ${I("No banned users")}`);
      let out = `🚫 ${D("BANNED")} (${keys.length})\n\n`;
      keys.forEach((j, i) => { out += `${i + 1}. @${j.split("@")[0]}\n`; });
      await reply(sock, msg, out);
    },
    addsudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .addsudo @user`);
      const list = loadSudo();
      if (!list.includes(target)) list.push(target);
      saveSudo(list);
      await reply(sock, msg, `✅ ${B("Added sudo:")} @${target.split("@")[0]}`);
    },
    delsudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .delsudo @user`);
      const list = loadSudo().filter(x => x !== target);
      saveSudo(list);
      await reply(sock, msg, `✅ ${B("Removed sudo:")} @${target.split("@")[0]}`);
    },
    sudolist: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const list = loadSudo();
      if (!list.length) return reply(sock, msg, `📋 ${I("No sudo users")}`);
      let out = `👑 ${M("SUDO LIST")}\n\n`;
      list.forEach((j, i) => { out += `${i + 1}. @${j.split("@")[0]}\n`; });
      await reply(sock, msg, out);
    },
    eval: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const code = args.join(" ");
      if (!code) return reply(sock, msg, `Usage: .eval 1+1`);
      try {
        let result = await eval(code);
        if (typeof result === "object") result = JSON.stringify(result, null, 2);
        await reply(sock, msg, `✅ ${B("Eval Result:")}\n${String(result).slice(0, 3000)}`);
      } catch (e) {
        await reply(sock, msg, `❌ ${B("Eval Error:")}\n${e.message}`);
      }
    },
    exec: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const { exec } = require("child_process");
      const cmd = args.join(" ");
      if (!cmd) return reply(sock, msg, `Usage: .exec ls`);
      exec(cmd, (err, stdout, stderr) => {
        reply(sock, msg, `💻 ${B("EXEC")}: ${cmd}\n\n${stdout || stderr || err?.message || "Done"}`.slice(0, 3000));
      });
    },
    save: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const ownerJid = getBotNumber(sock) + "@s.whatsapp.net";
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quoted) return reply(sock, msg, `Reply to a message with .save`);
      await sock.sendMessage(ownerJid, { text: `💾 Saved from ${msg.key.remoteJid}` });
      await sock.sendMessage(ownerJid, quoted);
      await reply(sock, msg, `✅ ${S("Saved to your DM")}`);
    },
    stats: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const uptime = process.uptime();
      const mem = process.memoryUsage();
      await reply(sock, msg, `📊 ${B("BOT STATS")}\n\n⏱️ Uptime: ${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m ${Math.floor(uptime % 60)}s\n💾 RAM: ${(mem.heapUsed / 1024 / 1024).toFixed(1)} MB\n🤖 Bot: +${getBotNumber(sock)}\n👑 Owner: +${getBotNumber(sock)}`);
    },
    clearchat: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args) || msg.key.remoteJid;
      await sock.chatModify({ clear: { messages: [] } }, target);
      await reply(sock, msg, `🧹 ${B("Chat cleared")}`);
    },
    archive: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await sock.chatModify({ archive: true }, msg.key.remoteJid);
      await reply(sock, msg, `📦 ${I("Chat archived")}`);
    },
    unarchive: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await sock.chatModify({ archive: false }, msg.key.remoteJid);
      await reply(sock, msg, `📦 ${I("Chat unarchived")}`);
    },
    mutechat: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await sock.chatModify({ mute: -1 }, msg.key.remoteJid);
      await reply(sock, msg, `🔇 ${B("Chat muted")}`);
    },
    unmutechat: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await sock.chatModify({ mute: null }, msg.key.remoteJid);
      await reply(sock, msg, `🔊 ${B("Chat unmuted")}`);
    },
    mode: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const mode = (args[0] || "").toLowerCase();
      if (!["public", "self", "private"].includes(mode)) return reply(sock, msg, `Usage: .mode public | self | private`);
      config.mode = mode;
      const cfgPath = path.join(__dirname, "../config.js");
      try {
        let content = fs.readFileSync(cfgPath, "utf8");
        content = content.replace(/mode:\s*["'][^"']*["']/, `mode: "${mode}"`);
        if (!content.includes("mode:")) content += `\nmodule.exports.mode = "${mode}";\n`;
        fs.writeFileSync(cfgPath, content);
      } catch {}
      await reply(sock, msg, `✅ ${B("Mode set to:")} ${mode}\n${I("Restart bot to apply")}`);
    },
    setprefix: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const prefix = args[0];
      if (!prefix) return reply(sock, msg, `Usage: .setprefix !`);
      const cfgPath = path.join(__dirname, "../config.js");
      try {
        let content = fs.readFileSync(cfgPath, "utf8");
        content = content.replace(/prefix:\s*["'][^"']*["']/, `prefix: "${prefix}"`);
        fs.writeFileSync(cfgPath, content);
      } catch {}
      await reply(sock, msg, `✅ ${B("Prefix set to:")} ${prefix}\n${I("Restart bot to apply")}`);
    },

        // MISSING: setmode alias + setbotname + getpp + logout
    setmode: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const mode = (args[0] || "").toLowerCase();
      if (!["public", "self", "private"].includes(mode)) return reply(sock, msg, `Usage: .setmode public | private`);
      config.mode = mode;
      await reply(sock, msg, `✅ ${B("Mode set to:")} ${mode}`);
    },
    getpp: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args) || msg.key.remoteJid;
      try {
        const url = await sock.profilePictureUrl(target, "image");
        await sock.sendMessage(msg.key.remoteJid, { image: { url }, caption: `PP of +${target.split("@")[0]}` }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ No PP`); }
    },
    setbotname: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .setbotname MyBot`);
      await sock.updateProfileName(name);
      await reply(sock, msg, `✅ ${B("Bot name:")} ${name}`);
    },
    logout: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await reply(sock, msg, `👋 ${B("Logging out...")}`);
      setTimeout(() => sock.logout(), 1000);
    },
  }
};
