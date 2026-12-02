// Commands/main&bot.js - MAIN & BOT - Fancy Font + Different Styles
const os = require("os");
const config = require("../config");
const { mainMenu } = require("../menu");

const startTime = Date.now();

// ===== FANCY FONT KEYBOARD =====
const FONTS = {
  bold: { a: "𝐚", A: "𝐀", map: (c) => String.fromCodePoint(c.charCodeAt(0) + 120016) },
  italic: { map: (c) => String.fromCodePoint(c.charCodeAt(0) + 120042) },
  boldItalic: { map: (c) => String.fromCodePoint(c.charCodeAt(0) + 120094) },
  script: { map: (c) => String.fromCodePoint(c.charCodeAt(0) + 120068) },
  mono: { map: (c) => String.fromCodePoint(c.charCodeAt(0) + 120146) },
  double: { map: (c) => String.fromCodePoint(c.charCodeAt(0) + 120120) },
  circled: { map: (c) => "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ"["abcdefghijklmnopqrstuvwxyz".indexOf(c.toLowerCase())] || c },
};

function fancy(text, style = "bold") {
  if (!text) return text;
  const digitsBold = { "0": "𝟎", "1": "𝟏", "2": "𝟐", "3": "𝟑", "4": "𝟒", "5": "𝟓", "6": "𝟔", "7": "𝟕", "8": "𝟖", "9": "𝟗" };
  const digitsMono = { "0": "𝟶", "1": "𝟷", "2": "𝟸", "3": "𝟹", "4": "𝟺", "5": "𝟻", "6": "𝟼", "7": "𝟽", "8": "𝟾", "9": "𝟿" };
  const digitsDouble = { "0": "𝟘", "1": "𝟙", "2": "𝟚", "3": "𝟛", "4": "𝟜", "5": "𝟝", "6": "𝟞", "7": "𝟟", "8": "𝟠", "9": "𝟡" };
  return text.split("").map(ch => {
    if (/[0-9]/.test(ch)) {
      if (style === "mono") return digitsMono[ch];
      if (style === "double") return digitsDouble[ch];
      return digitsBold[ch] || ch;
    }
    if (!/[a-zA-Z]/.test(ch)) return ch;
    const base = ch.toLowerCase();
    const isUpper = ch !== base;
    const idx = base.charCodeAt(0) - 97;
    // Offsets for mathematical alphanumeric
    const offsets = { bold: [119808, 119834], italic: [119860, 119886], boldItalic: [119912, 119938], script: [119964, 119990], mono: [120016, 120042], double: [120068, 120094] };
    const o = offsets[style] || offsets.bold;
    // Exceptions for script font (h is different)
    if (style === "script" && base === "h") return isUpper ? "ℋ" : "𝒽";
    try { return String.fromCodePoint((isUpper ? o[1] : o[0]) + idx); } catch { return ch; }
  }).join("");
}
const F = fancy;
// Shortcuts
const B = (t) => F(t, "bold");
const I = (t) => F(t, "italic");
const S = (t) => F(t, "script");
const M = (t) => F(t, "mono");
const D = (t) => F(t, "double");

function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d > 0) return `${d}d ${h}h ${m}m ${sec}s`;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}
function getUptime() { return formatUptime(Date.now() - startTime); }
async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

module.exports = {
  category: "MAIN & BOT",
  commands: {

    // STYLE 1 - MENU: Bold Box
    menu: async (sock, msg) => { await reply(sock, msg, mainMenu(getUptime())); },
    help: async (sock, msg) => { await reply(sock, msg, mainMenu(getUptime())); },
    list: async (sock, msg) => { await reply(sock, msg, mainMenu(getUptime())); },

    // STYLE 2 - PING: Neon Bar
    ping: async (sock, msg) => {
      const start = Date.now();
      const sent = await sock.sendMessage(msg.key.remoteJid, { text: "⚡ " + B("Pinging...") }, { quoted: msg });
      const ms = Date.now() - start;
      await sock.sendMessage(msg.key.remoteJid, {
        text: `▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬\n⚡ ${B("PONG")}\n▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬\n✦ ${B("Speed")} : ${ms}ms\n✦ ${B("Uptime")} : ${getUptime()}\n✦ ${B("Status")} : ${B("Online")}`,
        edit: sent.key
      });
    },

    // STYLE 3 - UPTIME: Script
    uptime: async (sock, msg) => {
      await reply(sock, msg, `⏱️ ${S("Uptime")}\n\n${S("Running for")} : ${getUptime()}\n${S("Started")} : ${new Date(startTime).toLocaleString()}`);
    },

    // STYLE 4 - RUNTIME: Mono
    runtime: async (sock, msg) => {
      await reply(sock, msg, `┌─ ${M("RUNTIME")} ─┐\n│ ${M(getUptime())} │\n└───────────┘`);
    },

    // STYLE 5 - OWNER: Royal Card
    owner: async (sock, msg) => {
      await sock.sendMessage(msg.key.remoteJid, {
        contacts: { displayName: config.ownerName, contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${config.ownerName}\nTEL;TYPE=CELL;TYPE=VOICE;waid=${config.ownerNumber}:+${config.ownerNumber}\nEND:VCARD` }] }
      }, { quoted: msg });
      await reply(sock, msg, `👑 ${D("OWNER")}\n━━━━━━━━━━━━━━\n${B("Name")} : ${config.ownerName}\n${B("Number")} : +${config.ownerNumber}\n━━━━━━━━━━━━━━\n${I("Tap contact above to save")}`);
    },

    // STYLE 6 - BOTINFO: Double-struck Table
    botinfo: async (sock, msg) => {
      const botNumber = sock.user?.id?.split(":")[0] || "Unknown";
      await reply(sock, msg,
        `╔══════════════════╗\n` +
        `  🤖 ${D("BOT INFO")}\n` +
        `╚══════════════════╝\n` +
        `❖ ${B("Name")} : ${config.botName}\n` +
        `❖ ${B("Owner")} : ${config.ownerName}\n` +
        `❖ ${B("Number")} : +${botNumber}\n` +
        `❖ ${B("Prefix")} : ${config.prefix}\n` +
        `❖ ${B("Mode")} : ${config.mode}\n` +
        `❖ ${B("Uptime")} : ${getUptime()}\n` +
        `❖ ${B("Node")} : ${process.version}`
      );
    },

    // STYLE 7 - SPEED: Lightning line
    speed: async (sock, msg) => {
      const start = Date.now();
      await reply(sock, msg, "⚡ " + I("Testing speed..."));
      const ms = Date.now() - start;
      await reply(sock, msg, `⚡ ${B("SPEED")} → ${ms}ms\n${ms < 300 ? "🟢 " + B("Super Fast") : ms < 800 ? "🟡 " + B("Normal") : "🔴 " + B("Slow")}`);
    },

    // STYLE 8 - ALIVE: Big Banner
    alive: async (sock, msg) => {
      await reply(sock, msg, `✦✦✦✦✦✦✦✦✦✦✦\n  ✅ ${B(config.botName.toUpperCase())} ${B("IS ALIVE")}\n✦✦✦✦✦✦✦✦✦✦✦\n⏱️ ${getUptime()}\n⚡ ${config.prefix}menu`);
    },

    // STYLE 9 - INFO: Clean list
    info: async (sock, msg) => {
      await reply(sock, msg, `${S(config.botName)}\n\n👑 ${S("Owner")} : ${config.ownerName}\n⏱️ ${S("Uptime")} : ${getUptime()}\n🔰 ${S("Prefix")} : ${config.prefix}\n🌍 ${S("Mode")} : ${config.mode}\n\n${I("Type .menu for all commands")}`);
    },

    // STYLE 10 - SUPPORT: Help desk
    support: async (sock, msg) => {
      await reply(sock, msg, `🛠️ ${B("SUPPORT")}\n────────────────\n${B("Owner")} : ${config.ownerName}\n${B("Phone")} : +${config.ownerNumber}\n────────────────\n${I("Send .report <issue>")}`);
    },

    // STYLE 11 - DONATE: Gold
    donate: async (sock, msg) => {
      await reply(sock, msg, `💰 ${D("DONATE")}\n✨ ${S("Support")} ${S(config.botName)}\n👑 ${config.ownerName}\n📞 +${config.ownerNumber}\n\n${B("Thank you for supporting!")}`);
    },

    // STYLE 12 - REPO: Code block style
    repo: async (sock, msg) => {
      await reply(sock, msg, `📦 ${M("REPO")}\n> ${M(config.botName)}\n> ${M(config.repoUrl || "Ask owner for link")}\n> ${M("Owner: " + config.ownerName)}`);
    },

    // STYLE 13 - RESTART: Warning
    restart: async (sock, msg, args, ctx) => {
      if (!ctx.isOwner) return reply(sock, msg, "❌ " + B("Only owner can restart."));
      await reply(sock, msg, "🔄 " + B("Restarting bot..."));
      process.exit(0);
    },

    // STYLE 14 - VERSION: Mono tag
    version: async (sock, msg) => {
      await reply(sock, msg, `📌 ${M(config.botName + " v1.0.0")}\n💻 ${M("Node: " + process.version)}\n🖥️ ${M(os.type() + " " + os.release())}\n⏱️ ${M(getUptime())}`);
    },

    // STYLE 15 - CREATOR: Crown script
    creator: async (sock, msg) => {
      await reply(sock, msg, `👑 ${S("Creator")}\n\n${S(config.ownerName)}\n+${config.ownerNumber}`);
    },

    // STYLE 16 - ABOUT: Story style
    about: async (sock, msg) => {
      await reply(sock, msg, `✨ ── ${B("ABOUT")} ── ✨\n\n${I(config.botName + " is a fast WhatsApp bot for groups, tools, games, AI and downloads.")}\n\n👑 ${config.ownerName}  •  🔰 ${config.prefix}  •  ⏱️ ${getUptime()}`);
    },

    // STYLE 17 - RULES: Numbered fancy
    rules: async (sock, msg) => {
      await reply(sock, msg, `📜 ${B("GROUP RULES")}\n\n𝟏. ${B("No spam")}\n𝟐. ${B("No porn / abuse")}\n𝟑. ${B("Respect admins")}\n𝟒. ${B("No link without permission")}\n𝟓. ${B("Use commands properly")}`);
    },

    // STYLE 18 - REPORT: Alert box
    report: async (sock, msg, args, ctx) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: ${config.prefix}report <issue>\nExample: ${config.prefix}report menu not working`);
      await sock.sendMessage(config.ownerNumber + "@s.whatsapp.net", { text: `🚨 ${B("New Report")}\nFrom: +${ctx.sender.split("@")[0]}\nChat: ${msg.key.remoteJid}\nIssue: ${text}` });
      await reply(sock, msg, `✅ ${B("Report sent to owner.")}`);
    },

    // STYLE 19 - BUG: Bug card
    bug: async (sock, msg, args, ctx) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: ${config.prefix}bug <describe bug>`);
      await sock.sendMessage(config.ownerNumber + "@s.whatsapp.net", { text: `🐛 Bug Report\nFrom: +${ctx.sender.split("@")[0]}\nBug: ${text}` });
      await reply(sock, msg, `🐛 ${I("Bug reported to owner.")}`);
    },

    // STYLE 20 - FEEDBACK: Heart
    feedback: async (sock, msg, args, ctx) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: ${config.prefix}feedback <your feedback>`);
      await sock.sendMessage(config.ownerNumber + "@s.whatsapp.net", { text: `💬 Feedback\nFrom: +${ctx.sender.split("@")[0]}\nFeedback: ${text}` });
      await reply(sock, msg, `💖 ${S("Thanks for your feedback!")}`);
    },

    // STYLE 21 - REQUEST: Inbox
    request: async (sock, msg, args, ctx) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: ${config.prefix}request <feature you want>`);
      await sock.sendMessage(config.ownerNumber + "@s.whatsapp.net", { text: `📩 Feature Request\nFrom: +${ctx.sender.split("@")[0]}\nRequest: ${text}` });
      await reply(sock, msg, `📩 ${B("Request sent to owner.")}`);
    },

    // STYLE 22 - ME: ID Card
    me: async (sock, msg, args, ctx) => {
      const num = ctx.sender.split("@")[0];
      await reply(sock, msg, `┏━━━━━━━━━━━━┓\n  👤 ${B("YOU")}\n┗━━━━━━━━━━━━┛\n📞 +${num}\n🆔 ${ctx.sender}\n👑 Owner: ${ctx.isOwner ? "Yes" : "No"}\n🛡️ Admin: ${ctx.isAdmin ? "Yes" : "No"}`);
    },

    // STYLE 23 - MYINFO: Profile
    myinfo: async (sock, msg, args, ctx) => {
      const num = ctx.sender.split("@")[0];
      let name = "Unknown";
      try { name = await sock.getName(ctx.sender) || name; } catch {}
      await reply(sock, msg, `👤 ${S("Your Profile")}\n\n📛 ${S("Name")} : ${name}\n📞 ${S("Number")} : +${num}\n🆔 ${S("JID")} : ${ctx.sender}`);
    },

    // STYLE 24 - JID: Mono
    jid: async (sock, msg, args, ctx) => {
      await reply(sock, msg, `🆔 ${M("YOUR JID")}\n${M(ctx.sender)}\n\n💬 ${M("CHAT JID")}\n${M(msg.key.remoteJid)}`);
    },

    // STYLE 25 - ID: Small
    id: async (sock, msg) => {
      await reply(sock, msg, `🆔 ${I("Chat ID")}: ${msg.key.remoteJid}\n📩 ${I("Msg ID")}: ${msg.key.id}`);
    },

    // STYLE 26 - MODE: Globe
    mode: async (sock, msg) => {
      await reply(sock, msg, `🌍 ${D("MODE")} : ${B(config.mode)}\n🔰 ${D("PREFIX")} : ${B(config.prefix)}`);
    },

    // STYLE 27 - PREFIX: Key
    prefix: async (sock, msg) => {
      await reply(sock, msg, `🔑 ${B("PREFIX")} : ${B(config.prefix)}\n${I("Example")}: ${config.prefix}ping`);
    },

    // STYLE 28 - SYSTEM: Tech table
    system: async (sock, msg) => {
      const totalMem = (os.totalmem() / 1024 / 1024).toFixed(0);
      const freeMem = (os.freemem() / 1024 / 1024).toFixed(0);
      const usedMem = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
      await reply(sock, msg,
        `🖥️ ${B("SYSTEM")}\n` +
        `┄┄┄┄┄┄┄┄┄┄┄┄┄┄\n` +
        `CPU : ${os.cpus()[0].model}\n` +
        `Cores : ${os.cpus().length}\n` +
        `RAM Total : ${totalMem} MB\n` +
        `RAM Free : ${freeMem} MB\n` +
        `Bot RAM : ${usedMem} MB\n` +
        `OS : ${os.type()} ${os.release()}\n` +
        `Uptime : ${getUptime()}`
      );
    },

    // STYLE 29 - SERVER: Server card
    server: async (sock, msg) => {
      await reply(sock, msg, `🖥️ ${S("Server")}\n\nHost : ${os.hostname()}\nOS : ${os.platform()} ${os.arch()}\nNode : ${process.version}\nUptime : ${getUptime()}`);
    },

    // STYLE 30 - SHUTDOWN: Red
    shutdown: async (sock, msg, args, ctx) => {
      if (!ctx.isOwner) return reply(sock, msg, "❌ " + B("Only owner can shutdown."));
      await reply(sock, msg, "🛑 " + B("Shutting down..."));
      process.exit(0);
    },

    // STYLE 31 - TEST: Check
    test: async (sock, msg) => {
      await reply(sock, msg, `✅ ${B("Bot is working!")}\n⏱️ ${getUptime()}\n📶 ${I("Send .ping for latency")}`);
    },

    // STYLE 32 - NEW: OWNER NUMBER quick
    ownernumber: async (sock, msg) => {
      await reply(sock, msg, `👑 ${B("OWNER NUMBER")}\n+${config.ownerNumber}`);
    },

    // STYLE 33 - NEW: BOT NUMBER
    botnumber: async (sock, msg) => {
      const n = sock.user?.id?.split(":")[0] || "Unknown";
      await reply(sock, msg, `🤖 ${B("BOT NUMBER")}\n+${n}`);
    },
  }
};
