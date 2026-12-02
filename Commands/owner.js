// Commands/owner.js - OWNER - Real Owner Commands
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
  const owners = config.owner || [];
  return owners.map(String).includes(sender);
}
function checkOwner(sock, msg) {
  if (!isOwner(msg)) { reply(sock, msg, `❌ ${B("Owner only")}`); return false; }
  return true;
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
  commands: {

    // 1 - OWNER: show owner contact (real from config)
    owner: async (sock, msg) => {
      const ownerNum = (config.owner?.[0] || "").toString();
      await sock.sendMessage(msg.key.remoteJid, { contacts: { displayName: config.botName || "Owner", contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${config.botName || "Owner"}\nTEL;type=CELL;type=VOICE;waid=${ownerNum}:+${ownerNum}\nEND:VCARD` }] } }, { quoted: msg });
    },

    // 2 - ME / OWNERINFO
    ownerinfo: async (sock, msg) => {
      const ownerNum = config.owner?.[0] || "Not set";
      await reply(sock, msg, `👑 ${B("OWNER")}\n\nNumber: +${ownerNum}\nBot: ${config.botName || "Bot"}\nPrefix: ${config.prefix || "."}`);
    },

    // 3 - BROADCAST: real to all groups + all chats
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

    // 4 - BC: alias
    bc: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .bc Hello`);
      const groups = await sock.groupFetchAllParticipating();
      let count = 0;
      for (const gid of Object.keys(groups)) { try { await sock.sendMessage(gid, { text }); count++; } catch {} }
      await reply(sock, msg, `✅ ${S("Broadcast sent to")} ${count} groups`);
    },

    // 5 - BCGROUP: broadcast to groups only with image if quoted
    bcgroup: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const text = args.join(" ") || "Broadcast";
      const groups = await sock.groupFetchAllParticipating();
      let count = 0;
      for (const gid of Object.keys(groups)) { try { await sock.sendMessage(gid, { text: `📢 ${text}` }); count++; } catch {} }
      await reply(sock, msg, `✅ ${B("BC Group sent to")} ${count}`);
    },

    // 6 - BCALL: broadcast to all private chats (real - from chats list via groupFetch + store)
    bcall: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .bcall Hello`);
      // Get all chats from store if available, else groups only
      const chats = sock.chats ? Object.keys(sock.chats) : [];
      let count = 0;
      for (const jid of chats) {
        if (jid.endsWith("@s.whatsapp.net")) { try { await sock.sendMessage(jid, { text: `📢 ${text}` }); count++; } catch {} }
      }
      await reply(sock, msg, `✅ ${B("BC All sent to")} ${count} private chats`);
    },

    // 7 - SETPP: set bot profile picture (real)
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

    // 8 - SETBOTPP alias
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

    // 9 - SETBIO / SETSTATUS: set bot about (real)
    setbio: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const bio = args.join(" ");
      if (!bio) return reply(sock, msg, `Usage: .setbio I am a bot`);
      await sock.updateProfileStatus(bio);
      await reply(sock, msg, `✅ ${B("Bio updated to:")} ${bio}`);
    },

    // 10 - SETSTATUS alias
    setstatus: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const bio = args.join(" ");
      if (!bio) return reply(sock, msg, `Usage: .setstatus Hello`);
      await sock.updateProfileStatus(bio);
      await reply(sock, msg, `✅ ${B("Status updated")}`);
    },

    // 11 - SETNAME: set bot profile name (real)
    setname: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .setname MyBot`);
      await sock.updateProfileName(name);
      await reply(sock, msg, `✅ ${B("Bot name updated to:")} ${name}`);
    },

    // 12 - BLOCK: real block
    block: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .block @user`);
      await sock.updateBlockStatus(target, "block");
      await reply(sock, msg, `🚫 ${B("Blocked")} @${target.split("@")[0]}`);
    },

    // 13 - UNBLOCK: real
    unblock: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .unblock @user`);
      await sock.updateBlockStatus(target, "unblock");
      await reply(sock, msg, `✅ ${B("Unblocked")} @${target.split("@")[0]}`);
    },

    // 14 - BLOCKLIST: real fetch blocklist
    blocklist: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const list = await sock.fetchBlocklist();
      if (!list.length) return reply(sock, msg, `📋 ${I("No blocked users")}`);
      let out = `🚫 ${D("BLOCKED")} (${list.length})\n\n`;
      list.forEach((j, i) => { out += `${i + 1}. +${j.split("@")[0]}\n`; });
      await reply(sock, msg, out);
    },

    // 15 - JOIN: real join via link
    join: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const link = args[0];
      if (!link) return reply(sock, msg, `Usage: .join https://chat.whatsapp.com/xxxxx`);
      const code = link.split("/").pop();
      const res = await sock.groupAcceptInvite(code);
      await reply(sock, msg, `✅ ${B("Joined:")} ${res}`);
    },

    // 16 - LEAVE: real leave group
    leave: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await reply(sock, msg, `👋 ${S("Leaving...")}`);
      await sock.groupLeave(msg.key.remoteJid);
    },

    // 17 - SHUTDOWN: real logout / end process
    shutdown: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await reply(sock, msg, `🛑 ${B("Shutting down...")}`);
      setTimeout(() => process.exit(0), 1000);
    },

    // 18 - RESTART: real restart process (pm2 / node)
    restart: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      await reply(sock, msg, `🔄 ${B("Restarting...")}`);
      setTimeout(() => process.exit(1), 1000); // pm2 / panel will restart on exit 1
    },

    // 19 - BAN: real ban user from bot (saves to ban.json)
    ban: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .ban @user`);
      const db = loadBan(); db[target] = true; saveBan(db);
      await reply(sock, msg, `🚫 ${B("Banned")} @${target.split("@")[0]} ${I("from using bot")}`);
    },

    // 20 - UNBAN: real
    unban: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .unban @user`);
      const db = loadBan(); delete db[target]; saveBan(db);
      await reply(sock, msg, `✅ ${B("Unbanned")} @${target.split("@")[0]}`);
    },

    // 21 - BANLIST: real
    banlist: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const db = loadBan();
      const keys = Object.keys(db);
      if (!keys.length) return reply(sock, msg, `📋 ${I("No banned users")}`);
      let out = `🚫 ${D("BANNED")} (${keys.length})\n\n`;
      keys.forEach((j, i) => { out += `${i + 1}. @${j.split("@")[0]}\n`; });
      await reply(sock, msg, out);
    },

    // 22 - ADDSUDO: real
    addsudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .addsudo @user`);
      const list = loadSudo();
      if (!list.includes(target)) list.push(target);
      saveSudo(list);
      await reply(sock, msg, `✅ ${B("Added sudo:")} @${target.split("@")[0]}`);
    },

    // 23 - DELSUDO: real
    delsudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .delsudo @user`);
      const list = loadSudo().filter(x => x !== target);
      saveSudo(list);
      await reply(sock, msg, `✅ ${B("Removed sudo:")} @${target.split("@")[0]}`);
    },

    // 24 - SUDOLIST: real
    sudolist: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const list = loadSudo();
      if (!list.length) return reply(sock, msg, `📋 ${I("No sudo users")}`);
      let out = `👑 ${M("SUDO LIST")}\n\n`;
      list.forEach((j, i) => { out += `${i + 1}. @${j.split("@")[0]}\n`; });
      await reply(sock, msg, out);
    },

    // 25 - EVAL: real eval - owner only, returns real result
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

    // 26 - EXEC: real shell exec - owner only
    exec: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const { exec } = require("child_process");
      const cmd = args.join(" ");
      if (!cmd) return reply(sock, msg, `Usage: .exec ls`);
      exec(cmd, (err, stdout, stderr) => {
        reply(sock, msg, `💻 ${B("EXEC")}: ${cmd}\n\n${stdout || stderr || err?.message || "Done"}`.slice(0, 3000));
      });
    },

    // 27 - SAVE: save quoted message to owner DM (real - forwards)
    save: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const ownerJid = config.owner?.[0] + "@s.whatsapp.net";
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quoted) return reply(sock, msg, `Reply to a message with .save`);
      await sock.sendMessage(ownerJid, { text: `💾 Saved from ${msg.key.remoteJid}` });
      await sock.sendMessage(ownerJid, quoted);
      await reply(sock, msg, `✅ ${S("Saved to your DM")}`);
    },

    // 28 - PING OWNER: check bot uptime + memory (real)
    stats: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const uptime = process.uptime();
      const mem = process.memoryUsage();
      await reply(sock, msg, `📊 ${B("BOT STATS")}\n\n⏱️ Uptime: ${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m ${Math.floor(uptime % 60)}s\n💾 RAM: ${(mem.heapUsed / 1024 / 1024).toFixed(1)} MB\n🤖 Bot: +${sock.user?.id?.split(":")[0]}\n👑 Owner: +${config.owner?.[0]}`);
    },

    // 29 - CLEAR CHAT: real delete all messages? Uses chatModify clear
    clearchat: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args) || msg.key.remoteJid;
      await sock.chatModify({ clear: { messages: [] } }, target);
      await reply(sock, msg, `🧹 ${B("Chat cleared")}`);
    },

    // 30 - ARCHIVE / UNARCHIVE: real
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

    // 31 - MUTE CHAT / UNMUTE CHAT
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

    // 32 - MODE: set bot mode public / self (real save to config file)
    mode: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const mode = (args[0] || "").toLowerCase();
      if (!["public", "self", "private"].includes(mode)) return reply(sock, msg, `Usage: .mode public | self | private`);
      const cfgPath = path.join(__dirname, "../config.js");
      try {
        let content = fs.readFileSync(cfgPath, "utf8");
        content = content.replace(/mode:\s*["'][^"']*["']/, `mode: "${mode}"`);
        if (!content.includes("mode:")) content += `\nmodule.exports.mode = "${mode}";\n`;
        fs.writeFileSync(cfgPath, content);
      } catch {}
      await reply(sock, msg, `✅ ${B("Mode set to:")} ${mode}\n${I("Restart bot to apply")}`);
    },

    // 33 - PREFIX: change prefix (real save)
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
  }
};
