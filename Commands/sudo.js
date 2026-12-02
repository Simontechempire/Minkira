// Commands/sudo.js - SUDO - Real Sudo System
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

const SUDO_PATH = path.join(__dirname, "../database/sudo.json");
function loadSudo() {
  try {
    if (!fs.existsSync(SUDO_PATH)) return [];
    const d = JSON.parse(fs.readFileSync(SUDO_PATH));
    return Array.isArray(d) ? d : [];
  } catch { return []; }
}
function saveSudo(list) {
  if (!fs.existsSync(path.dirname(SUDO_PATH))) fs.mkdirSync(path.dirname(SUDO_PATH), { recursive: true });
  fs.writeFileSync(SUDO_PATH, JSON.stringify(list, null, 2));
}
function isOwner(msg) {
  const sender = (msg.key.participant || msg.key.remoteJid || "").split("@")[0].split(":")[0];
  return (config.owner || []).map(String).includes(sender);
}
function isSudo(jid) {
  return loadSudo().includes(jid);
}
function getTarget(msg, args) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (ctx?.mentionedJid?.[0]) return ctx.mentionedJid[0];
  if (args[0]) {
    const n = args[0].replace(/[^0-9]/g, "");
    if (n) return n + "@s.whatsapp.net";
  }
  return null;
}
function checkOwner(sock, msg) {
  if (!isOwner(msg)) { reply(sock, msg, `❌ ${B("Owner only")}`); return false; }
  return true;
}

module.exports = {
  category: "SUDO",
  commands: {

    // 1 - ADDSUDO: real add to sudo.json
    addsudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .addsudo @user OR .addsudo 2348012345678\nOr reply to user's message with .addsudo`);
      const list = loadSudo();
      if (list.includes(target)) return reply(sock, msg, `⚠️ @${target.split("@")[0]} ${I("is already sudo")}`);
      list.push(target);
      saveSudo(list);
      await reply(sock, msg, `✅ ${B("ADDED SUDO")}\n👤 @${target.split("@")[0]}\n${I("Now they can use owner commands")}`);
    },

    // 2 - DESUDO: real remove from sudo.json (the one you asked)
    desudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .desudo @user OR .desudo 2348012345678\nOr reply to user's message with .desudo`);
      const list = loadSudo();
      if (!list.includes(target)) return reply(sock, msg, `⚠️ @${target.split("@")[0]} ${I("is not sudo")}`);
      saveSudo(list.filter(x => x !== target));
      await reply(sock, msg, `❌ ${B("REMOVED SUDO")}\n👤 @${target.split("@")[0]}\n${I("They can no longer use owner commands")}`);
    },

    // 3 - DELSUDO: alias real
    delsudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .delsudo @user`);
      const list = loadSudo();
      if (!list.includes(target)) return reply(sock, msg, `⚠️ Not sudo`);
      saveSudo(list.filter(x => x !== target));
      await reply(sock, msg, `❌ ${B("SUDO REMOVED")}: @${target.split("@")[0]}`);
    },

    // 4 - REMOVESUDO: alias real
    removesudo: async (sock, msg, args) => {
      if (!checkOwner(sock, msg)) return;
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .removesudo @user`);
      const list = loadSudo();
      saveSudo(list.filter(x => x !== target));
      await reply(sock, msg, `❌ ${S("Removed sudo")}: @${target.split("@")[0]}`);
    },

    // 5 - SUDOLIST: real list from file
    sudolist: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const list = loadSudo();
      if (!list.length) return reply(sock, msg, `📋 ${I("No sudo users yet")}\n${I("Use .addsudo @user to add one")}`);
      let out = `👑 ${D("SUDO LIST")} (${list.length})\n━━━━━━━━━━━━━━\n\n`;
      list.forEach((jid, i) => { out += `${i + 1}. @${jid.split("@")[0]}\n+${jid.split("@")[0]}\n\n`; });
      await sock.sendMessage(msg.key.remoteJid, { text: out, mentions: list }, { quoted: msg });
    },

    // 6 - LISTSUDO: alias real
    listsudo: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const list = loadSudo();
      if (!list.length) return reply(sock, msg, `📋 ${I("No sudo users")}`);
      let out = `👑 ${B("SUDO LIST")}\n\n`;
      list.forEach((jid, i) => { out += `${i + 1}. @${jid.split("@")[0]}\n`; });
      await sock.sendMessage(msg.key.remoteJid, { text: out, mentions: list }, { quoted: msg });
    },

    // 7 - GETSUDO: alias
    getsudo: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      const list = loadSudo();
      if (!list.length) return reply(sock, msg, `📋 ${I("No sudo")}`);
      await sock.sendMessage(msg.key.remoteJid, { text: `👑 Sudo (${list.length}):\n${list.map(j => `• @${j.split("@")[0]}`).join("\n")}`, mentions: list }, { quoted: msg });
    },

    // 8 - ISSUDO: check if a user is sudo (real)
    issudo: async (sock, msg, args) => {
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .issudo @user`);
      const yes = isSudo(target);
      await reply(sock, msg, yes ? `✅ @${target.split("@")[0]} ${B("IS SUDO")}` : `❌ @${target.split("@")[0]} ${I("is NOT sudo")}`);
    },

    // 9 - CHECKSUDO: alias
    checksudo: async (sock, msg, args) => {
      const target = getTarget(msg, args);
      if (!target) return reply(sock, msg, `Usage: .checksudo @user`);
      await reply(sock, msg, isSudo(target) ? `✅ @${target.split("@")[0]} is sudo` : `❌ @${target.split("@")[0]} is not sudo`);
    },

    // 10 - MYSUDO: check if you are sudo / owner
    mysudo: async (sock, msg) => {
      const sender = (msg.key.participant || msg.key.remoteJid);
      if (isOwner(msg)) return reply(sock, msg, `👑 ${B("You are OWNER")}`);
      if (isSudo(sender)) return reply(sock, msg, `✅ ${B("You are SUDO")}`);
      await reply(sock, msg, `❌ ${I("You are not sudo")}`);
    },

    // 11 - CLEARSUDO: remove all sudo (real)
    clearsudo: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      saveSudo([]);
      await reply(sock, msg, `🧹 ${B("All sudo cleared")}`);
    },

    // 12 - DELALLSUDO: alias
    delallsudo: async (sock, msg) => {
      if (!checkOwner(sock, msg)) return;
      saveSudo([]);
      await reply(sock, msg, `🧹 ${S("All sudo removed")}`);
    },

    // 13 - SUDO: run a command as sudo test - shows sudo can use owner cmds
    sudo: async (sock, msg) => {
      const sender = (msg.key.participant || msg.key.remoteJid);
      if (isOwner(msg)) return reply(sock, msg, `👑 ${B("You are Owner - you have all access")}`);
      if (isSudo(sender)) return reply(sock, msg, `✅ ${B("You are Sudo - you can use owner commands")}\n${I("Try: .broadcast, .ban, .block, .eval")}`);
      await reply(sock, msg, `❌ ${I("You are not sudo. Ask owner to .addsudo you")}`);
    },
  }
};

// Helper for index.js - use this in your handler
function isOwnerOrSudo(msg) {
  const sender = (msg.key.participant || msg.key.remoteJid || "").split("@")[0].split(":")[0];
  if ((config.owner || []).map(String).includes(sender)) return true;
  const jid = (msg.key.participant || msg.key.remoteJid);
  return loadSudo().includes(jid);
}
module.exports.isOwnerOrSudo = isOwnerOrSudo;
module.exports.isSudo = isSudo;
module.exports.loadSudo = loadSudo;
