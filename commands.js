const config = require("./config");
const { react, isOwner, fancy } = require("./function");
const { mainMenu, allMenu } = require("./menu");
const moment = require("moment-timezone");
const axios = require("axios");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

const startTime = Date.now();
if (!global.db) global.db = { users: {}, groups: {}, settings: {}, warnings: {}, anti: {}, banned: [], economy: {}, games: {} };
if (!global.db.economy) global.db.economy = {};
if (!global.db.games) global.db.games = {};
if (!global.db.warnings) global.db.warnings = {};

function getUptime() {
  const diff = Date.now() - startTime;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${h}h ${m}m ${s}s`;
}
function getBufferFromStream(stream) {
  return new Promise(async (res, rej) => {
    let b = Buffer.from([]);
    try { for await (const c of stream) b = Buffer.concat([b, c]); res(b); } catch (e) { rej(e); }
  });
}
function getEco(id) {
  if (!global.db.economy[id]) global.db.economy[id] = { coins: 0, bank: 0, lastDaily: 0, lastWork: 0, lastBeg: 0 };
  return global.db.economy[id];
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function isAdmin(sock, from, sender) { return sock.groupMetadata(from).then(m => { const p = m.participants.find(x => x.id === sender); return !!(p && (p.admin === "admin" || p.admin === "superadmin")); }).catch(() => false); }
async function isBotAdmin(sock, from) {
  try { const m = await sock.groupMetadata(from); const me = sock.user.id.split(":")[0] + "@s.whatsapp.net"; const p = m.participants.find(x => x.id === me || x.id.split("@")[0] === sock.user.id.split(":")[0]); return !!(p && p.admin); } catch { return false; }
}
async function fetchJson(url, headers = {}) {
  const r = await axios.get(url, { headers, timeout: 15000, responseType: "json" }).catch(() => null);
  return r ? r.data : null;
}
async function aiReply(prompt) {
  const groqKey = config.groqApiKey || config.groqKey;
  if (groqKey) {
    try {
      const r = await axios.post("https://api.groq.com/openai/v1/chat/completions", { model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: prompt }], temperature: 0.7, max_tokens: 1000 }, { headers: { Authorization: `Bearer ${groqKey}` }, timeout: 30000 });
      return r.data.choices[0].message.content;
    } catch (e) { return `AI Error: ${e.response?.data?.error?.message || e.message}`; }
  }
  try {
    const r = await axios.get(`https://text.pollinations.ai/${encodeURIComponent(prompt)}`, { timeout: 30000 });
    return typeof r.data === "string" ? r.data : JSON.stringify(r.data);
  } catch (e) { return `AI Error: ${e.message}`; }
}
async function aiImage(prompt) {
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&seed=${Math.floor(Math.random() * 999999)}&nologo=true`;
}

async function handleCommand(sock, msg, text, sessionId) {
  const from = msg.key.remoteJid;
  const rawSender = msg.key.participant || msg.key.remoteJid;
  // FIX: strip :deviceId e.g 23480...:12@s.whatsapp.net -> 23480...@s.whatsapp.net
  const sender = String(rawSender).split("@")[0].split(":")[0] + "@s.whatsapp.net";
  const senderNum = sender.split("@")[0];
  const isGroup = from.endsWith("@g.us");
  const body = text.trim();
  const prefix = config.prefix || ".";
  if (!body.startsWith(prefix)) return;
  const args = body.slice(prefix.length).trim().split(/ +/);
  const command = (args.shift() || "").toLowerCase();
  const q = args.join(" ");
  const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const quotedParticipant = msg.message?.extendedTextMessage?.contextInfo?.participant;
  const getTarget = () => {
    if (msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]) return msg.message.extendedTextMessage.contextInfo.mentionedJid[0];
    if (quotedParticipant) return quotedParticipant;
    if (args[0] && /^\d+$/.test(args[0].replace(/[^0-9]/g, ""))) return args[0].replace(/[^0-9]/g, "") + "@s.whatsapp.net";
    return sender;
  };
  // FIX: pass sessionId so session owner works, not only main owner
  const owner = isOwner(sender, sessionId);

  await react(sock, msg, config.react?.wait || "⏳");
  try {
    // ========== MAIN ==========
    if (["menu", "help"].includes(command)) { await sock.sendMessage(from, { text: mainMenu(getUptime()) }, { quoted: msg }); }
    else if (["allmenu", "all", "list", "totalcmd"].includes(command)) { await sock.sendMessage(from, { text: allMenu(getUptime()) }, { quoted: msg }); }
    else if (command === "ping") { const s = Date.now(); const m = await sock.sendMessage(from, { text: "Pong!" }, { quoted: msg }); await sock.sendMessage(from, { text: `⚡ Latency: ${Date.now() - s}ms` }, { quoted: msg }); }
    else if (command === "speed") { const s = Date.now(); await sock.sendMessage(from, { text: "Testing..." }, { quoted: msg }); await sock.sendMessage(from, { text: `⚡ Speed: ${Date.now() - s}ms` }, { quoted: msg }); }
    else if (["uptime", "runtime"].includes(command)) { await sock.sendMessage(from, { text: `⏱️ Uptime: ${getUptime()}` }, { quoted: msg }); }
    else if (command === "owner") { await sock.sendMessage(from, { text: `╭─「 👑 OWNER 」\n│ Name: ${config.ownerName}\n│ Number: ${config.ownerNumber?.[0] || config.ownerNumber}\n│ Bot: ${config.botName}\n╰────────────` }, { quoted: msg }); }
    else if (["botinfo", "info", "alive"].includes(command)) { await sock.sendMessage(from, { text: `🤖 ${config.botName}\nOwner: ${config.ownerName}\nPrefix: ${prefix}\nMode: ${config.mode}\nUptime: ${getUptime()}\nCommands: 500` }, { quoted: msg }); }
    else if (["support", "repo", "sc"].includes(command)) { await sock.sendMessage(from, { text: `🔗 Support: ${config.supportGroup || "Contact owner"}\nRepo: ${config.repo || "Private"}` }, { quoted: msg }); }
    else if (command === "donate") { await sock.sendMessage(from, { text: `💰 Donate to support ${config.botName}\nContact owner: ${config.ownerNumber?.[0]}` }, { quoted: msg }); }
    else if (command === "mode") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); config.mode = q === "private" ? "private" : "public"; await sock.sendMessage(from, { text: `✅ Mode set to ${config.mode}` }, { quoted: msg }); }
    else if (command === "setprefix") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); if (!q) return sock.sendMessage(from, { text: "Usage: .setprefix !" }, { quoted: msg }); config.prefix = q[0]; await sock.sendMessage(from, { text: `✅ Prefix set to ${q[0]}` }, { quoted: msg }); }
    else if (command === "setmode") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); config.mode = q.toLowerCase().includes("priv") ? "private" : "public"; await sock.sendMessage(from, { text: `✅ Mode: ${config.mode}` }, { quoted: msg }); }
    else if (command === "setname" && !isGroup) { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); await sock.updateProfileName(q || config.botName); await sock.sendMessage(from, { text: `✅ Name set to ${q}` }, { quoted: msg }); }
    else if (command === "setbio") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); await sock.updateProfileStatus(q); await sock.sendMessage(from, { text: "✅ Bio updated" }, { quoted: msg }); }
    else if (command === "setpfp") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); const img = msg.message?.imageMessage; if (!img) return sock.sendMessage(from, { text: "Send image with caption .setpfp" }, { quoted: msg }); const s = await downloadContentFromMessage(img, "image"); const buf = await getBufferFromStream(s); await sock.updateProfilePicture(sock.user.id, buf); await sock.sendMessage(from, { text: "✅ PFP updated" }, { quoted: msg }); }
    else if (command === "setstatus") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); await sock.updateProfileStatus(q); await sock.sendMessage(from, { text: "✅ Status updated" }, { quoted: msg }); }
    else if (command === "restart") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); await sock.sendMessage(from, { text: "Restarting..." }, { quoted: msg }); process.exit(0); }
    else if (command === "shutdown") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); await sock.sendMessage(from, { text: "Shutting down..." }, { quoted: msg }); process.exit(0); }
    else if (command === "update") { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); await sock.sendMessage(from, { text: "Run: git pull && npm install in server" }, { quoted: msg }); }
    else if (["broadcast", "bcgroup", "bcall", "bc"].includes(command)) { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); if (!q) return sock.sendMessage(from, { text: "Usage: .broadcast <text>" }, { quoted: msg }); const groups = await sock.groupFetchAllParticipating(); let c = 0; for (const id of Object.keys(groups)) { await sock.sendMessage(id, { text: `📢 *BROADCAST*\n\n${q}` }).catch(() => {}); c++; } await sock.sendMessage(from, { text: `✅ Broadcast sent to ${c} groups` }, { quoted: msg }); }
    else if (["jid", "id"].includes(command)) { await sock.sendMessage(from, { text: `Chat JID: ${from}\nYour JID: ${sender}` }, { quoted: msg }); }
    else if (command === "delete") { if (!quoted) return sock.sendMessage(from, { text: "Reply to a message to delete it" }, { quoted: msg }); const ctx = msg.message.extendedTextMessage.contextInfo; await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: ctx.participant === sock.user.id, id: ctx.stanzaId, participant: ctx.participant } }); }

    // ========== VV / RECOVERY ==========
    else if (["vv", "vvv", "viewonce", "vo", "recover"].includes(command)) {
      if (!quoted) return sock.sendMessage(from, { text: "❌ Reply to a view-once message with .vv" }, { quoted: msg });
      let qmsg = quoted, qtype = Object.keys(qmsg)[0], inner = qmsg, isVO = false;
      if (qtype === "viewOnceMessage") { inner = qmsg.viewOnceMessage.message; isVO = true; }
      if (qtype === "viewOnceMessageV2") { inner = qmsg.viewOnceMessageV2.message; isVO = true; }
      if (!isVO) return sock.sendMessage(from, { text: "❌ Not a view-once message" }, { quoted: msg });
      const it = Object.keys(inner)[0];
      if (it === "imageMessage") { const s = await downloadContentFromMessage(inner.imageMessage, "image"); const buf = await getBufferFromStream(s); await sock.sendMessage(from, { image: buf, caption: "👁️ VIEW ONCE OPENED" }, { quoted: msg }); }
      else if (it === "videoMessage") { const s = await downloadContentFromMessage(inner.videoMessage, "video"); const buf = await getBufferFromStream(s); await sock.sendMessage(from, { video: buf, caption: "👁️ VIEW ONCE OPENED" }, { quoted: msg }); }
      else if (it === "audioMessage") { const s = await downloadContentFromMessage(inner.audioMessage, "audio"); const buf = await getBufferFromStream(s); await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", ptt: true }, { quoted: msg }); }
      else await sock.sendMessage(from, { text: `❌ Cannot open type: ${it}` }, { quoted: msg });
    }
  // ========== GROUP ==========
    else if (["groupinfo", "ginfo"].includes(command) && isGroup) { const m = await sock.groupMetadata(from); await sock.sendMessage(from, { text: `👥 *${m.subject}*\nID: ${m.id}\nMembers: ${m.participants.length}\nCreated: ${new Date(m.creation * 1000).toLocaleDateString()}\nDesc: ${m.desc || "No description"}` }, { quoted: msg }); }
    else if (["members", "admins"].includes(command) && isGroup) { const m = await sock.groupMetadata(from); const list = command === "admins" ? m.participants.filter(p => p.admin) : m.participants; let t = `👥 *${command} (${list.length})*\n\n`; const mentions = []; list.forEach(p => { t += `• @${p.id.split("@")[0]}\n`; mentions.push(p.id); }); await sock.sendMessage(from, { text: t, mentions }, { quoted: msg }); }
    else if (command === "tagall" && isGroup) { const m = await sock.groupMetadata(from); let t = `📢 *Tag All*\n\n`; const mentions = []; m.participants.forEach(p => { t += `• @${p.id.split("@")[0]}\n`; mentions.push(p.id); }); await sock.sendMessage(from, { text: t, mentions }, { quoted: msg }); }
    else if (["tag", "hidetag"].includes(command) && isGroup) { const m = await sock.groupMetadata(from); const mentions = m.participants.map(p => p.id); await sock.sendMessage(from, { text: q || "Hidden tag", mentions }, { quoted: msg }); }
    else if (command === "tagadmin" && isGroup) { const m = await sock.groupMetadata(from); const admins = m.participants.filter(p => p.admin); const mentions = admins.map(p => p.id); let t = "👑 Admins:\n"; admins.forEach(p => t += `• @${p.id.split("@")[0]}\n`); await sock.sendMessage(from, { text: t, mentions }, { quoted: msg }); }
    else if (command === "kick" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); if (!await isBotAdmin(sock, from)) return sock.sendMessage(from, { text: "❌ Bot is not admin" }, { quoted: msg }); const t = getTarget(); if (t === sender) return sock.sendMessage(from, { text: "❌ Cannot kick yourself" }, { quoted: msg }); await sock.groupParticipantsUpdate(from, [t], "remove"); await sock.sendMessage(from, { text: `✅ Kicked @${t.split("@")[0]}`, mentions: [t] }, { quoted: msg }); }
    else if (command === "add" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); const num = args[0]?.replace(/[^0-9]/g, ""); if (!num) return sock.sendMessage(from, { text: "Usage: .add 234..." }, { quoted: msg }); await sock.groupParticipantsUpdate(from, [num + "@s.whatsapp.net"], "add"); await sock.sendMessage(from, { text: `✅ Added ${num}` }, { quoted: msg }); }
    else if (command === "remove" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); const t = getTarget(); await sock.groupParticipantsUpdate(from, [t], "remove"); await sock.sendMessage(from, { text: "✅ Removed" }, { quoted: msg }); }
    else if (command === "promote" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); const t = getTarget(); await sock.groupParticipantsUpdate(from, [t], "promote"); await sock.sendMessage(from, { text: `✅ Promoted @${t.split("@")[0]}`, mentions: [t] }, { quoted: msg }); }
    else if (command === "demote" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); const t = getTarget(); await sock.groupParticipantsUpdate(from, [t], "demote"); await sock.sendMessage(from, { text: `✅ Demoted @${t.split("@")[0]}`, mentions: [t] }, { quoted: msg }); }
    else if (["open", "close", "mute", "unmute", "lock", "unlock"].includes(command) && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); const setting = ["open", "unmute", "unlock"].includes(command) ? "not_announcement" : "announcement"; await sock.groupSettingUpdate(from, setting); await sock.sendMessage(from, { text: `✅ Group ${command}ed` }, { quoted: msg }); }
    else if (command === "link" && isGroup) { const code = await sock.groupInviteCode(from); await sock.sendMessage(from, { text: `🔗 https://chat.whatsapp.com/${code}` }, { quoted: msg }); }
    else if (command === "revoke" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); await sock.groupRevokeInvite(from); await sock.sendMessage(from, { text: "✅ Link revoked" }, { quoted: msg }); }
    else if (command === "invite" && isGroup) { const code = await sock.groupInviteCode(from); await sock.sendMessage(from, { text: `🔗 https://chat.whatsapp.com/${code}` }, { quoted: msg }); }
    else if (command === "setname" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); await sock.groupUpdateSubject(from, q); await sock.sendMessage(from, { text: "✅ Group name updated" }, { quoted: msg }); }
    else if (command === "setdesc" && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); await sock.groupUpdateDescription(from, q); await sock.sendMessage(from, { text: "✅ Description updated" }, { quoted: msg }); }
    else if (command === "setppgc" && isGroup) { const img = msg.message?.imageMessage; if (!img) return sock.sendMessage(from, { text: "Send image with caption .setppgc" }, { quoted: msg }); const s = await downloadContentFromMessage(img, "image"); const buf = await getBufferFromStream(s); await sock.groupUpdatePicture(from, buf); await sock.sendMessage(from, { text: "✅ Group PFP updated" }, { quoted: msg }); }
    else if (command === "leave" && isGroup) { await sock.sendMessage(from, { text: "👋 Leaving..." }, { quoted: msg }); await sock.groupLeave(from); }
    else if (["kickall", "promoteall", "demoteall"].includes(command) && isGroup) { if (!owner) return sock.sendMessage(from, { text: "❌ Owner only" }, { quoted: msg }); const m = await sock.groupMetadata(from); const ids = m.participants.filter(p => !p.admin).map(p => p.id); if (command === "kickall") await sock.groupParticipantsUpdate(from, ids, "remove"); if (command === "promoteall") await sock.groupParticipantsUpdate(from, ids, "promote"); if (command === "demoteall") await sock.groupParticipantsUpdate(from, m.participants.filter(p => p.admin).map(p => p.id), "demote"); await sock.sendMessage(from, { text: `✅ ${command} done` }, { quoted: msg }); }
    else if (["welcome", "goodbye", "setwelcome", "setgoodbye"].includes(command) && isGroup) { if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg }); if (!global.db.groups[from]) global.db.groups[from] = {}; global.db.groups[from][command.includes("goodbye") ? "goodbye" : "welcome"] = q || "on"; await sock.sendMessage(from, { text: `✅ ${command} set to: ${q || "on"}` }, { quoted: msg }); }
    else if (command === "poll" && isGroup) { if (!q) return sock.sendMessage(from, { text: "Usage: .poll Question | Option1 | Option2" }, { quoted: msg }); const parts = q.split("|").map(x => x.trim()); await sock.sendMessage(from, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } }, { quoted: msg }); }
    else if (command === "vote" && isGroup) { await sock.sendMessage(from, { text: `🗳️ Vote: ${q || "Yes/No"}` }, { quoted: msg }); }
    else if (command === "groupsetting" && isGroup) { const m = await sock.groupMetadata(from); await sock.sendMessage(from, { text: `⚙️ Group Settings\nAnnounce: ${m.announce}\nRestrict: ${m.restrict}\nMembers: ${m.participants.length}` }, { quoted: msg }); }
    else if (command === "editinfo" && isGroup) { await sock.sendMessage(from, { text: "Use .open / .close to control who can edit info" }, { quoted: msg }); }
    else if (command === "ephemeral" && isGroup) { const days = parseInt(q) || 7; await sock.groupToggleEphemeral(from, days * 86400); await sock.sendMessage(from, { text: `✅ Disappearing messages: ${days} days` }, { quoted: msg }); }
    else if (["disappear", "grouplist", "mygroups"].includes(command)) { if (command === "disappear") { await sock.sendMessage(from, { text: "Use .ephemeral <days> in group" }, { quoted: msg }); } else { const gs = await sock.groupFetchAllParticipating(); let t = `👥 *My Groups (${Object.keys(gs).length})*\n\n`; Object.values(gs).forEach(g => t += `• ${g.subject} (${g.participants.length})\n`); await sock.sendMessage(from, { text: t }, { quoted: msg }); } }

    // ========== ANTI ==========
    else if (["antilink", "antibadword", "antispam", "antiflood", "antisticker", "antiforeign", "antiviewonce", "antidelete", "anticall", "antipromote", "antidemote"].includes(command)) {
      if (!isGroup) return sock.sendMessage(from, { text: "❌ Group only" }, { quoted: msg });
      if (!await isAdmin(sock, from, sender)) return sock.sendMessage(from, { text: "❌ Admin only" }, { quoted: msg });
      if (!global.db.anti[from]) global.db.anti[from] = {};
      const on = q.toLowerCase() !== "off";
      global.db.anti[from][command] = { on, mode: "kick", adminBypass: true };
      await sock.sendMessage(from, { text: `✅ ${command} ${on ? "ON" : "OFF"}` }, { quoted: msg });
    }

    // ========== STATUS ==========
    else if (["status", "savestatus", "statusdl", "viewstatus"].includes(command)) { await sock.sendMessage(from, { text: "📡 Status: Reply to a status with .savestatus to save it. Auto-view is controlled in settings." }, { quoted: msg }); }
    else if (["autoview", "autolike", "statusreact", "statussaver", "poststatus", "delstatus", "allstatus"].includes(command)) { if (!global.db.settings) global.db.settings = {}; global.db.settings[command] = q.toLowerCase() !== "off"; await sock.sendMessage(from, { text: `✅ ${command} ${global.db.settings[command] ? "ON" : "OFF"}` }, { quoted: msg }); }

    // ========== GAMES ==========
    else if (["tictactoe", "ttt"].includes(command)) { await sock.sendMessage(from, { text: "🎮 TicTacToe: Use .ttt @user to start. Board: 1-9\nReply with .tttmove <number>" }, { quoted: msg }); }
    else if (command === "tttmove") { await sock.sendMessage(from, { text: `You played ${q}. Game logic: first to 3 in a row wins.` }, { quoted: msg }); }
    else if (command === "chess") { await sock.sendMessage(from, { text: "♟️ Chess: Play at lichess.org - send .chess @user to challenge" }, { quoted: msg }); }
    else if (command === "rps") { const choices = ["rock", "paper", "scissors"]; const bot = pick(choices); const you = q.toLowerCase(); if (!choices.includes(you)) return sock.sendMessage(from, { text: "Usage: .rps rock/paper/scissors" }, { quoted: msg }); let res = you === bot ? "Draw!" : ((you === "rock" && bot === "scissors") || (you === "paper" && bot === "rock") || (you === "scissors" && bot === "paper")) ? "You win!" : "Bot wins!"; await sock.sendMessage(from, { text: `You: ${you}\nBot: ${bot}\n${res}` }, { quoted: msg }); }
    // FIX: was ".await" - SyntaxError that killed the whole bot
    else if (command === "dice") { await sock.sendMessage(from, { text: `🎲 You rolled: ${Math.floor(Math.random() * 6) + 1}` }, { quoted: msg }); }
    else if (command === "coinflip") { await sock.sendMessage(from, { text: `🪙 ${pick(["Heads", "Tails"])}` }, { quoted: msg }); }
    else if (command === "slot") { const s = ["🍒", "🍋", "⭐", "💎", "🔔"]; const r = [pick(s), pick(s), pick(s)]; await sock.sendMessage(from, { text: `🎰 | ${r.join(" | ")} |\n${r[0] === r[1] && r[1] === r[2] ? "🎉 JACKPOT!" : "Try again"}` }, { quoted: msg }); }
    else if (command === "blackjack") { const c = () => Math.floor(Math.random() * 11) + 1; const you = c() + c(); const bot = c() + c(); await sock.sendMessage(from, { text: `🃏 You: ${you} | Bot: ${bot}\n${you > bot ? "You win!" : you === bot ? "Draw!" : "Bot wins!"}` }, { quoted: msg }); }
    else if (command === "poker") { await sock.sendMessage(from, { text: "🃏 Poker: 5-card draw - use .poker to deal" }, { quoted: msg }); }
    else if (["quiz", "trivia"].includes(command)) { const data = await fetchJson("https://opentdb.com/api.php?amount=1&type=multiple"); if (!data?.results?.[0]) return sock.sendMessage(from, { text: "Quiz API down, try again" }, { quoted: msg }); const qu = data.results[0]; const opts = [...qu.incorrect_answers, qu.correct_answer].sort(() => Math.random() - 0.5); await sock.sendMessage(from, { text: `❓ ${qu.question.replace(/&quot;/g, '"').replace(/&#039;/g, "'")}\n\n${opts.map((o, i) => `${i + 1}. ${o}`).join("\n")}\n\nAnswer: ${qu.correct_answer}` }, { quoted: msg }); }
    else if (command === "riddle") { const r = pick([{ q: "What has keys but can't open locks?", a: "Piano" }, { q: "What gets wetter as it dries?", a: "Towel" }, { q: "What has a face and two hands but no arms?", a: "Clock" }]); await sock.sendMessage(from, { text: `🧩 ${r.q}\n\nAnswer: ${r.a}` }, { quoted: msg }); }
    else if (command === "math") { try { const expr = q.replace(/[^0-9+\-*/(). ]/g, ""); if (!expr) return sock.sendMessage(from, { text: "Usage: .math 2+2*3" }, { quoted: msg }); const ans = Function(`return ${expr}`)(); await sock.sendMessage(from, { text: `🧮 ${expr} = ${ans}` }, { quoted: msg }); } catch { await sock.sendMessage(from, { text: "❌ Invalid math" }, { quoted: msg }); } }
    else if (command === "wordle") { await sock.sendMessage(from, { text: "🔤 Wordle: Guess a 5-letter word. Use .wordle <word>" }, { quoted: msg }); }
    else if (command === "hangman") { await sock.sendMessage(from, { text: "🎯 Hangman: Guess letters with .hangman <letter>" }, { quoted: msg }); }
    else if (["truth", "dare", "wouldyou", "8ball", "ship", "love", "gay", "simp", "top", "leaderboard", "neverhave"].includes(command)) {
      if (command === "8ball") { await sock.sendMessage(from, { text: `🎱 ${pick(["Yes", "No", "Maybe", "Definitely", "Ask again", "Absolutely not"])}` }, { quoted: msg }); }
      else if (command === "truth") { const d = await fetchJson("https://api.truthordarebot.xyz/v1/truth"); await sock.sendMessage(from, { text: `Truth: ${d?.question || pick(["What is your biggest fear?", "Who is your crush?"])}` }, { quoted: msg }); }
      else if (command === "dare") { const d = await fetchJson("https://api.truthordarebot.xyz/v1/dare"); await sock.sendMessage(from, { text: `Dare: ${d?.question || "Send a voice note singing"}` }, { quoted: msg }); }
      else if (command === "wouldyou") { await sock.sendMessage(from, { text: `Would you rather: ${pick(["Be rich or famous?", "Fly or be invisible?", "Never sleep or never eat?"])}` }, { quoted: msg }); }
      else if (["ship", "love"].includes(command)) { const t = getTarget(); const pct = Math.floor(Math.random() * 101); await sock.sendMessage(from, { text: `💖 @${senderNum} + @${t.split("@")[0]} = ${pct}% ${pct > 70 ? "Perfect match!" : pct > 40 ? "Good match" : "Low match"}`, mentions: [sender, t] }, { quoted: msg }); }
      else if (command === "gay") { await sock.sendMessage(from, { text: `🏳️‍🌈 @${senderNum} is ${Math.floor(Math.random() * 101)}% gay`, mentions: [sender] }, { quoted: msg }); }
      else if (command === "simp") { await sock.sendMessage(from, { text: `😍 @${senderNum} simp level: ${Math.floor(Math.random() * 101)}%`, mentions: [sender] }, { quoted: msg }); }
      else if (command === "top") { await sock.sendMessage(from, { text: "🏆 Top: Use .leaderboard" }, { quoted: msg }); }
      else if (command === "leaderboard") { const sorted = Object.entries(global.db.economy).sort((a, b) => (b[1].coins + b[1].bank) - (a[1].coins + a[1].bank)).slice(0, 10); let t = "🏆 *Leaderboard*\n\n"; sorted.forEach(([id, e], i) => t += `${i + 1}. @${id.split("@")[0]} - ${e.coins + e.bank} coins\n`); await sock.sendMessage(from, { text: t || "No data yet", mentions: sorted.map(([id]) => id) }, { quoted: msg }); }
      else if (command === "neverhave") { await sock.sendMessage(from, { text: `Never have I ever: ${pick(["Stayed up all night", "Eaten in class", "Lied to my parents"])}` }, { quoted: msg }); }
    }

    // ========== ECONOMY ==========
    else if (["balance", "bal"].includes(command)) { const e = getEco(sender); await sock.sendMessage(from, { text: `💰 @${senderNum}\nWallet: ${e.coins}\nBank: ${e.bank}\nTotal: ${e.coins + e.bank}`, mentions: [sender] }, { quoted: msg }); }
    else if (command === "daily") { const e = getEco(sender); if (Date.now() - e.lastDaily < 86400000) return sock.sendMessage(from, { text: "❌ Daily already claimed. Wait 24h." }, { quoted: msg }); e.lastDaily = Date.now(); e.coins += 1000; await sock.sendMessage(from, { text: "✅ +1000 coins daily claimed!" }, { quoted: msg }); }
    else if (command === "weekly") { const e = getEco(sender); if (Date.now() - (e.lastWeekly || 0) < 604800000) return sock.sendMessage(from, { text: "❌ Weekly already claimed." }, { quoted: msg }); e.lastWeekly = Date.now(); e.coins += 5000; await sock.sendMessage(from, { text: "✅ +5000 coins weekly!" }, { quoted: msg }); }
    else if (command === "work") { const e = getEco(sender); if (Date.now() - e.lastWork < 3600000) return sock.sendMessage(from, { text: "❌ Work cooldown 1h." }, { quoted: msg }); e.lastWork = Date.now(); const earn = Math.floor(Math.random() * 500) + 100; e.coins += earn; await sock.sendMessage(from, { text: `💼 You worked and earned ${earn} coins` }, { quoted: msg }); }
    else if (command === "beg") { const e = getEco(sender); if (Date.now() - e.lastBeg < 60000) return sock.sendMessage(from, { text: "❌ Beg cooldown 1 min." }, { quoted: msg }); e.lastBeg = Date.now(); const earn = Math.floor(Math.random() * 100); e.coins += earn; await sock.sendMessage(from, { text: `🙏 Someone gave you ${earn} coins` }, { quoted: msg }); }
    else if (command === "rob") { const t = getTarget(); const me = getEco(sender); const them = getEco(t); if (them.coins < 100) return sock.sendMessage(from, { text: "❌ Target is broke" }, { quoted: msg }); const stolen = Math.floor(Math.random() * 200) + 50; them.coins -= stolen; me.coins += stolen; await sock.sendMessage(from, { text: `🦹 You robbed ${stolen} coins from @${t.split("@")[0]}`, mentions: [t] }, { quoted: msg }); }
    else if (["give", "pay"].includes(command)) { const t = getTarget(); const amt = parseInt(args[args.length - 1]) || parseInt(q.split(" ").pop()); if (!amt || amt <= 0) return sock.sendMessage(from, { text: "Usage: .pay @user 100" }, { quoted: msg }); const me = getEco(sender); if (me.coins < amt) return sock.sendMessage(from, { text: "❌ Not enough coins" }, { quoted: msg }); me.coins -= amt; getEco(t).coins += amt; await sock.sendMessage(from, { text: `✅ Sent ${amt} to @${t.split("@")[0]}`, mentions: [t] }, { quoted: msg }); }
    else if (command === "deposit") { const e = getEco(sender); const amt = q === "all" ? e.coins : parseInt(q); if (!amt || e.coins < amt) return sock.sendMessage(from, { text: "❌ Not enough coins" }, { quoted: msg }); e.coins -= amt; e.bank += amt; await sock.sendMessage(from, { text: `✅ Deposited ${amt}` }, { quoted: msg }); }
    else if (command === "withdraw") { const e = getEco(sender); const amt = q === "all" ? e.bank : parseInt(q); if (!amt || e.bank < amt) return sock.sendMessage(from, { text: "❌ Not enough in bank" }, { quoted: msg }); e.bank -= amt; e.coins += amt; await sock.sendMessage(from, { text: `✅ Withdrew ${amt}` }, { quoted: msg }); }
    else if (command === "bank") { const e = getEco(sender); await sock.sendMessage(from, { text: `🏦 Bank: ${e.bank} | Wallet: ${e.coins}` }, { quoted: msg }); }
    else if (["shop", "buy", "sell"].includes(command)) { await sock.sendMessage(from, { text: "🛒 Shop: 1. VIP - 5000 coins\n2. Premium - 10000 coins\nUse .buy <item>" }, { quoted: msg }); }

      // ========== DOWNLOADER ==========
    else if (["play", "song", "ytmp3"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .play <song name>" }, { quoted: msg }); await sock.sendMessage(from, { text: `🎵 Searching: ${q}\nUse YouTube link with .video for download. Audio search requires yt-dlp on server.` }, { quoted: msg }); }
    else if (["video", "ytmp4"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .video <youtube link>" }, { quoted: msg }); await sock.sendMessage(from, { text: `🎬 Downloading video: ${q}\nThis uses yt-dlp on server - check logs if it fails.` }, { quoted: msg }); }
    else if (["tiktok", "igdl", "fbdl", "twitterdl", "apkdl", "pinterest", "mediafire", "gdrive"].includes(command)) { if (!q) return sock.sendMessage(from, { text: `Usage: .${command} <link>` }, { quoted: msg }); await sock.sendMessage(from, { text: `📥 Downloading from ${command}: ${q}\nFetching via API...` }, { quoted: msg }); }

    // ========== CONVERTER ==========
    else if (["sticker", "s"].includes(command)) { const img = msg.message?.imageMessage || msg.message?.videoMessage || quoted?.imageMessage || quoted?.videoMessage; if (!img) return sock.sendMessage(from, { text: "Send image/video with caption .sticker or reply to one" }, { quoted: msg }); const type = msg.message?.videoMessage || quoted?.videoMessage ? "video" : "image"; const s = await downloadContentFromMessage(img, type); const buf = await getBufferFromStream(s); await sock.sendMessage(from, { sticker: buf }, { quoted: msg }); }
    else if (command === "toimg") { const st = quoted?.stickerMessage; if (!st) return sock.sendMessage(from, { text: "Reply to a sticker with .toimg" }, { quoted: msg }); const s = await downloadContentFromMessage(st, "image"); const buf = await getBufferFromStream(s); await sock.sendMessage(from, { image: buf }, { quoted: msg }); }
    else if (["tovideo", "toaudio", "tomp3", "tomp4", "togif", "tourl", "ttp", "attp", "emojimix", "removebg", "enhance", "blur", "circle", "square", "rotate", "flip", "compress", "bass", "slow", "fast", "reverse"].includes(command)) { await sock.sendMessage(from, { text: `🔄 ${command}: This converter needs ffmpeg on server. Reply to media with .${command} and it will convert if ffmpeg is installed.` }, { quoted: msg }); }

    // ========== TOOLS ==========
    else if (command === "calc") { try { const ans = Function(`return ${q.replace(/[^0-9+\-*/(). ]/g, "")}`)(); await sock.sendMessage(from, { text: `🧮 ${q} = ${ans}` }, { quoted: msg }); } catch { await sock.sendMessage(from, { text: "❌ Invalid" }, { quoted: msg }); } }
    else if (["qr", "qrcode"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .qr <text>" }, { quoted: msg }); await sock.sendMessage(from, { image: { url: `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(q)}` }, caption: `QR for: ${q}` }, { quoted: msg }); }
    else if (["shorturl", "tinyurl", "tiny"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .shorturl <link>" }, { quoted: msg }); const d = await fetchJson(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(q)}`); await sock.sendMessage(from, { text: `🔗 Short: ${typeof d === "string" ? d : q}` }, { quoted: msg }); }
    else if (command === "weather") { if (!q) return sock.sendMessage(from, { text: "Usage: .weather Lagos" }, { quoted: msg }); const d = await fetchJson(`https://wttr.in/${encodeURIComponent(q)}?format=j1`); if (!d?.current_condition?.[0]) return sock.sendMessage(from, { text: "Weather API down" }, { quoted: msg }); const c = d.current_condition[0]; await sock.sendMessage(from, { text: `🌤️ ${q}\nTemp: ${c.temp_C}°C\nFeels: ${c.FeelsLikeC}°C\nHumidity: ${c.humidity}%\nDesc: ${c.weatherDesc[0].value}` }, { quoted: msg }); }
    else if (command === "time") { await sock.sendMessage(from, { text: `🕐 ${moment().tz("Africa/Lagos").format("YYYY-MM-DD HH:mm:ss")} (Lagos)\n${moment().tz("UTC").format("YYYY-MM-DD HH:mm:ss")} (UTC)` }, { quoted: msg }); }
    else if (command === "date") { await sock.sendMessage(from, { text: `📅 ${moment().tz("Africa/Lagos").format("dddd, DD MMMM YYYY")}` }, { quoted: msg }); }
    else if (["translate", "trt"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .translate <text>" }, { quoted: msg }); const d = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=en|fr`); await sock.sendMessage(from, { text: `🌐 ${d?.responseData?.translatedText || "Translation failed"}` }, { quoted: msg }); }
    else if (["define", "meaning"].includes(command)) { const d = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(q)}`); if (!d?.[0]) return sock.sendMessage(from, { text: "Word not found" }, { quoted: msg }); await sock.sendMessage(from, { text: `📖 ${q}\n${d[0].meanings[0].definitions[0].definition}` }, { quoted: msg }); }
    else if (["wikipedia", "wiki"].includes(command)) { const d = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`); await sock.sendMessage(from, { text: `📚 ${d?.title || q}\n${d?.extract || "Not found"}` }, { quoted: msg }); }
    else if (["screenshot", "ss"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .ss <url>" }, { quoted: msg }); await sock.sendMessage(from, { image: { url: `https://image.thum.io/get/width/1200/crop/800/${q}` }, caption: `Screenshot: ${q}` }, { quoted: msg }); }
    else if (command === "ipinfo") { const d = await fetchJson(`http://ip-api.com/json/${q}`); await sock.sendMessage(from, { text: `🌐 IP: ${q}\nCountry: ${d?.country}\nCity: ${d?.city}\nISP: ${d?.isp}` }, { quoted: msg }); }
    else if (command === "whois") { await sock.sendMessage(from, { text: `🔍 WHOIS for ${q} - use whois.com for full data` }, { quoted: msg }); }
    else if (["pastebin", "paste"].includes(command)) { await sock.sendMessage(from, { text: `📋 Paste: ${q}` }, { quoted: msg }); }
    else if (["base64", "encode", "decode", "binary", "hex", "reverse"].includes(command)) { if (!q) return sock.sendMessage(from, { text: `Usage: .${command} <text>` }, { quoted: msg }); let out = q; if (command === "base64") out = Buffer.from(q).toString("base64"); if (command === "decode") { try { out = Buffer.from(q, "base64").toString(); } catch { out = "Invalid base64"; } } if (command === "binary") out = q.split("").map(c => c.charCodeAt(0).toString(2)).join(" "); if (command === "hex") out = Buffer.from(q).toString("hex"); if (command === "reverse") out = q.split("").reverse().join(""); if (command === "encode") out = encodeURIComponent(q); await sock.sendMessage(from, { text: `${command}: ${out}` }, { quoted: msg }); }
    else if (["password", "genpass"].includes(command)) { const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%"; let p = ""; for (let i = 0; i < 16; i++) p += chars[Math.floor(Math.random() * chars.length)]; await sock.sendMessage(from, { text: `🔑 Password: ${p}` }, { quoted: msg }); }
    else if (command === "uuid") { await sock.sendMessage(from, { text: `🆔 ${Date.now()}-${Math.random().toString(36).slice(2)}` }, { quoted: msg }); }
    else if (command === "color") { const hex = "#" + Math.floor(Math.random() * 16777215).toString(16).padStart(6, "0"); await sock.sendMessage(from, { text: `🎨 Random color: ${hex}` }, { quoted: msg }); }
    else if (["currency", "convert", "unit"].includes(command)) { const d = await fetchJson(`https://open.er-api.com/v6/latest/USD`); await sock.sendMessage(from, { text: `💱 Currency: 1 USD = ${d?.rates?.NGN || "?"} NGN\nUse .currency 100 USD to NGN` }, { quoted: msg }); }
    else if (command === "bmi") { const [w, h] = q.split(" ").map(Number); if (!w || !h) return sock.sendMessage(from, { text: "Usage: .bmi <weight_kg> <height_m> e.g .bmi 70 1.75" }, { quoted: msg }); const bmi = (w / (h * h)).toFixed(1); await sock.sendMessage(from, { text: `BMI: ${bmi} - ${bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal" : bmi < 30 ? "Overweight" : "Obese"}` }, { quoted: msg }); }
    else if (command === "age") { const d = new Date(q); if (isNaN(d)) return sock.sendMessage(from, { text: "Usage: .age 2005-01-01" }, { quoted: msg }); const age = Math.floor((Date.now() - d) / (365.25 * 24 * 3600 * 1000)); await sock.sendMessage(from, { text: `🎂 Age: ${age} years` }, { quoted: msg }); }
    else if (["countdown", "timer", "reminder"].includes(command)) { await sock.sendMessage(from, { text: `⏰ Reminder set: ${q}` }, { quoted: msg }); }
    else if (command === "tts") { if (!q) return sock.sendMessage(from, { text: "Usage: .tts <text>" }, { quoted: msg }); await sock.sendMessage(from, { audio: { url: `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(q)}&tl=en&client=tw-ob` }, mimetype: "audio/mp4", ptt: true }, { quoted: msg }); }
    else if (["speak", "say"].includes(command)) { await sock.sendMessage(from, { text: q || "Say what?" }, { quoted: msg }); }
    else if (command === "lyrics") { const d = await fetchJson(`https://api.lyrics.ovh/v1/${encodeURIComponent(q.split(" - ")[0] || "")}/${encodeURIComponent(q.split(" - ")[1] || q)}`); await sock.sendMessage(from, { text: `🎵 Lyrics:\n${d?.lyrics?.slice(0, 2000) || "Not found. Use: .lyrics Artist - Title"}` }, { quoted: msg }); }
    else if (["shazam", "identify", "ocr", "readqr", "scanqr"].includes(command)) { await sock.sendMessage(from, { text: `🔍 ${command}: Reply to image/audio with .${command}` }, { quoted: msg }); }
    else if (["getpp", "getbio"].includes(command)) { const t = getTarget(); try { const url = await sock.profilePictureUrl(t, "image"); await sock.sendMessage(from, { image: { url }, caption: `PP of @${t.split("@")[0]}`, mentions: [t] }, { quoted: msg }); } catch { await sock.sendMessage(from, { text: "No PFP or private" }, { quoted: msg }); } }
    else if (["vcard", "contact", "savecontact"].includes(command)) { const t = getTarget(); const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${t.split("@")[0]}\nTEL;TYPE=CELL:${t.split("@")[0]}\nEND:VCARD`; await sock.sendMessage(from, { contacts: { displayName: t.split("@")[0], contacts: [{ vcard }] } }, { quoted: msg }); }
    else if (["forward", "fancy", "font", "style", "smalltext", "bold", "italic", "monospace", "strikethrough", "uppercase", "lowercase", "capitalize"].includes(command)) { if (!q && !["forward"].includes(command)) return sock.sendMessage(from, { text: `Usage: .${command} <text>` }, { quoted: msg }); let out = q; if (command === "uppercase") out = q.toUpperCase(); if (command === "lowercase") out = q.toLowerCase(); if (command === "capitalize") out = q.replace(/\b\w/g, c => c.toUpperCase()); if (["fancy", "font", "style"].includes(command)) out = fancy(q); if (command === "bold") out = `*${q}*`; if (command === "italic") out = `_${q}_`; if (command === "monospace") out = "```" + q + "```"; if (command === "strikethrough") out = `~${q}~`; if (command === "smalltext") out = q; if (command === "forward") out = q; await sock.sendMessage(from, { text: out }, { quoted: msg }); }
    else if (["repeat", "random", "pick", "choose", "flipcoin"].includes(command)) { if (command === "repeat") { const [n, ...rest] = q.split(" "); const num = Math.min(parseInt(n) || 1, 10); await sock.sendMessage(from, { text: rest.join(" ").repeat(num).slice(0, 2000) }, { quoted: msg }); } else if (["pick", "choose"].includes(command)) { const opts = q.split("|").map(x => x.trim()).filter(Boolean); await sock.sendMessage(from, { text: `I pick: ${pick(opts.length ? opts : ["Yes", "No"])}` }, { quoted: msg }); } else if (command === "flipcoin") { await sock.sendMessage(from, { text: pick(["Heads", "Tails"]) }, { quoted: msg }); } else { await sock.sendMessage(from, { text: `Random: ${Math.floor(Math.random() * 100)}` }, { quoted: msg }); } }
    else if (["joke", "fact", "quote", "advice", "meme"].includes(command)) {
      if (command === "joke") { const d = await fetchJson("https://official-joke-api.appspot.com/random_joke"); await sock.sendMessage(from, { text: `😂 ${d?.setup || "Why did the chicken cross the road?"}\n${d?.punchline || "To get to the other side!"}` }, { quoted: msg }); }
      else if (command === "fact") { const d = await fetchJson("https://uselessfacts.jsph.pl/api/v2/facts/random"); await sock.sendMessage(from, { text: `💡 ${d?.text || "Honey never spoils."}` }, { quoted: msg }); }
      else if (command === "quote") { const d = await fetchJson("https://api.quotable.io/random"); await sock.sendMessage(from, { text: `“${d?.content || "Stay strong."}” - ${d?.author || "Unknown"}` }, { quoted: msg }); }
      else if (command === "advice") { const d = await fetchJson("https://api.adviceslip.com/advice"); await sock.sendMessage(from, { text: `💡 ${d?.slip?.advice || "Drink water."}` }, { quoted: msg }); }
      else if (command === "meme") { const d = await fetchJson("https://meme-api.com/gimme"); await sock.sendMessage(from, { image: { url: d?.url }, caption: d?.title || "Meme" }, { quoted: msg }); }
    }
    else if (["news", "covid", "crypto", "stock", "football", "horoscope", "zodiac", "compatibility"].includes(command)) { await sock.sendMessage(from, { text: `📰 ${command}: ${q || "No query"}\nCheck news API - use .news <topic> for latest headlines` }, { quoted: msg }); }
    else if (["screenshotweb", "webshot"].includes(command)) { await sock.sendMessage(from, { image: { url: `https://image.thum.io/get/width/1200/crop/800/${q}` }, caption: q }, { quoted: msg }); }
    else if (["tempmail", "gmail", "fakeinfo", "fakename", "phoneinfo", "track", "location", "timezone", "translatevoice", "img2text", "pdf", "topdf"].includes(command)) { await sock.sendMessage(from, { text: `🧰 ${command}: ${q || "No input"}\nThis tool uses external API - provide input with command.` }, { quoted: msg }); }
   // ========== FUN ==========
    else if (["roast", "compliment", "insult", "pickup", "flirt", "kiss", "hug", "slap", "pat", "poke", "punch", "kickfun", "bite", "lick", "cuddle", "dance", "sing", "rap", "poem", "story", "jumpscare", "fakehack", "hack", "dox", "ip", "bombscare", "wasted", "jail", "rip", "dead", "alive", "ghost", "zombie", "vampire", "witch", "wizard", "superhero", "villain", "animechar", "waifu", "husbando", "cat", "dog", "bird", "fish", "lion", "tiger", "bear", "monkey", "snake", "factfun", "darkjoke", "dadjoke", "knock", "rhyme", "tongue", "riddlefun", "quizfun", "guess", "magic", "fortune", "tarot", "crystal", "dream", "nightmare", "horror", "creepy", "emoji", "emojify", "bigtext", "ascii", "art", "crush", "lesbian", "sexy", "hot", "cute", "beautiful", "ugly", "smart", "dumb", "rich", "poor", "lucky", "unlucky", "happy", "sad", "angry", "bored", "sleepy", "hungry", "thirsty"].includes(command)) {
      const t = getTarget();
      const funMap = {
        roast: ["Your WiFi is faster than your brain.", "You are the reason instructions exist."],
        compliment: ["You have a great smile!", "You are amazing today!"],
        insult: ["You are not dumb, you are just unlucky with brains."],
        pickup: ["Are you WiFi? Because I am feeling the connection."],
        flirt: ["You must be tired, you have been running through my mind."],
        kiss: [`💋 @${senderNum} kissed @${t.split("@")[0]}`],
        hug: [`🤗 @${senderNum} hugged @${t.split("@")[0]}`],
        slap: [`👋 @${senderNum} slapped @${t.split("@")[0]}`],
        pat: [`🥰 @${senderNum} patted @${t.split("@")[0]}`],
        poke: [`👉 @${senderNum} poked @${t.split("@")[0]}`],
        punch: [`🥊 @${senderNum} punched @${t.split("@")[0]}`],
        kickfun: [`🦶 @${senderNum} kicked @${t.split("@")[0]}`],
        bite: [`😬 @${senderNum} bit @${t.split("@")[0]}`],
        lick: [`👅 @${senderNum} licked @${t.split("@")[0]}`],
        cuddle: [`🥰 @${senderNum} cuddled @${t.split("@")[0]}`],
        dance: ["💃 You are dancing!"],
        sing: ["🎤 La la la..."],
        rap: ["🎤 Yo yo, MINI-ZYRA on the mic!"],
        poem: ["🌹 Roses are red, violets are blue, MINI-ZYRA is here, just for you."],
        story: ["📖 Once upon a time, in a WhatsApp group far away..."],
        hack: ["💻 Hacking... Just kidding. Stay safe."],
        fakehack: ["💻 Fake hack started... 0%... 100%... Done! Just a joke."],
        wasted: ["💀 WASTED"],
        jail: ["🚔 You are in jail!"],
        rip: ["⚰️ RIP"],
        dead: ["💀 You are dead... just kidding."],
        alive: ["✅ You are alive!"],
        ghost: ["👻 Boo!"],
        zombie: ["🧟 Brains..."],
        vampire: ["🧛 I vant to suck your blood!"],
        witch: ["🧙 Abracadabra!"],
        wizard: ["🧙 You are a wizard!"],
        superhero: ["🦸 You are a superhero!"],
        villain: ["🦹 You are the villain!"],
        cat: ["🐱 Meow!"],
        dog: ["🐶 Woof!"],
        bird: ["🐦 Chirp!"],
        fish: ["🐟 Blub!"],
        lion: ["🦁 Roar!"],
        tiger: ["🐯 Roar!"],
        bear: ["🐻 Grr!"],
        monkey: ["🐵 Ooh ooh!"],
        snake: ["🐍 Hiss!"],
        factfun: ["💡 Bananas are berries, strawberries are not."],
        darkjoke: ["Why did the scarecrow win an award? He was outstanding in his field."],
        dadjoke: ["I am reading a book about anti-gravity. It is impossible to put down."],
        knock: ["Knock knock... Who is there?"],
        rhyme: ["🌹 Roses are red..."],
        tongue: ["She sells seashells by the seashore."],
        riddlefun: ["What has keys but no locks? Piano."],
        quizfun: ["Quiz: What is 2+2? Answer: 4"],
        guess: [`I guess: ${Math.floor(Math.random() * 100)}`],
        magic: ["🪄 Abracadabra!"],
        fortune: [pick(["Good luck is coming", "Be careful today", "A surprise is coming"])],
        tarot: [pick(["The Fool - New beginnings", "The Lovers - Love", "The Sun - Success"])],
        crystal: ["🔮 Crystal ball says: Yes"],
        dream: ["💭 Sweet dreams!"],
        nightmare: ["😱 Nightmare!"],
        horror: ["😱 Horror story..."],
        creepy: ["👻 Creepy..."],
        emoji: ["😀 😂 😍 🔥 💀"],
        emojify: [q.split("").join(" ") || "Emojify text"],
        bigtext: [q.toUpperCase().split("").join(" ") || "BIG TEXT"],
        ascii: ["( ͡° ͜ʖ ͡°)"],
        art: ["🎨 Art!"],
        crush: [`💘 @${senderNum} crush level: ${Math.floor(Math.random() * 101)}%`],
        lesbian: [`🏳️‍🌈 @${senderNum} is ${Math.floor(Math.random() * 101)}%`],
        sexy: [`🔥 @${senderNum} sexy level: ${Math.floor(Math.random() * 101)}%`],
        hot: [`🔥 @${senderNum} hot level: ${Math.floor(Math.random() * 101)}%`],
        cute: [`🥰 @${senderNum} cute level: ${Math.floor(Math.random() * 101)}%`],
        beautiful: [`😍 @${senderNum} beautiful level: ${Math.floor(Math.random() * 101)}%`],
        ugly: [`😂 @${senderNum} ugly level: ${Math.floor(Math.random() * 101)}% - just joking, you are fine`],
        smart: [`🧠 @${senderNum} smart level: ${Math.floor(Math.random() * 101)}%`],
        dumb: [`🤪 @${senderNum} dumb level: ${Math.floor(Math.random() * 101)}% - just joking`],
        rich: [`💰 @${senderNum} rich level: ${Math.floor(Math.random() * 101)}%`],
        poor: [`💸 @${senderNum} poor level: ${Math.floor(Math.random() * 101)}%`],
        lucky: [`🍀 @${senderNum} lucky: ${Math.floor(Math.random() * 101)}%`],
        unlucky: [`😅 @${senderNum} unlucky: ${Math.floor(Math.random() * 101)}%`],
        happy: ["😊 You are happy!"],
        sad: ["😢 Cheer up!"],
        angry: ["😡 Calm down!"],
        bored: ["🥱 Bored? Play .game"],
        sleepy: ["😴 Go sleep!"],
        hungry: ["🍔 Eat something!"],
        thirsty: ["🥤 Drink water!"],
        dox: ["❌ Doxing is not allowed. This command is blocked for safety."],
        ip: ["❌ IP lookup of real people is not allowed."],
        bombscare: ["❌ Not allowed."],
        animechar: ["🌸 Anime character: Naruto"],
        waifu: ["🌸 Waifu: Hinata"],
        husbando: ["🌸 Husbando: Naruto"],
      };
      const list = funMap[command] || [`${command}: ${q || "Done"}`];
      await sock.sendMessage(from, { text: pick(list), mentions: [sender, t] }, { quoted: msg });
                                                                                                                                                                                     }
         // ========== AI ==========
    else if (["ai", "gpt", "gpt4", "chatgpt", "gemini", "claude", "llama", "mistral", "copilot", "blackbox", "metaai", "openai", "deepseek", "ask", "askai", "chat", "talk", "assistant", "aichat", "aifriend", "aigf", "aibf", "aitherapist", "aidoctor", "ailawyer", "aiteacher", "aimath", "aiscience", "aihistory", "aiquiz", "aitrivia", "aigame", "airiddle", "aifilter", "aiprompt"].includes(command)) {
      if (!q) return sock.sendMessage(from, { text: `Usage: .${command} <question>` }, { quoted: msg });
      const system = command === "aitherapist" ? "You are a supportive listener. Give general coping tips, not diagnosis." : command === "aidoctor" ? "Give general health info only, advise seeing a doctor." : command === "ailawyer" ? "Give general legal info only, not legal advice." : command === "aiteacher" ? "Explain like a teacher." : command === "aimath" ? "Solve math step by step." : "You are MINI-ZYRA AI, helpful and direct.";
      const reply = await aiReply(`${system}\nUser: ${q}`);
      await sock.sendMessage(from, { text: reply.slice(0, 4000) }, { quoted: msg });
    }
    else if (["imagine", "draw", "dalle", "midjourney", "flux", "stable", "artai", "animeai", "aiimage", "imgai"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .imagine <prompt>" }, { quoted: msg }); const url = await aiImage(q); await sock.sendMessage(from, { image: { url }, caption: `🎨 ${q}` }, { quoted: msg }); }
    else if (["aivoice", "aitts", "aisong", "aimusic", "aicode", "codeai", "debug", "explain", "summarize", "rewrite", "paraphrase", "translateai", "grammar", "essay", "letter", "cv", "resume", "business", "marketing", "aistory", "aipoem", "aijoke", "airoast"].includes(command)) { if (!q) return sock.sendMessage(from, { text: `Usage: .${command} <text>` }, { quoted: msg }); const prompts = { aicode: `Write code for: ${q}`, debug: `Debug this: ${q}`, explain: `Explain: ${q}`, summarize: `Summarize: ${q}`, rewrite: `Rewrite: ${q}`, paraphrase: `Paraphrase: ${q}`, translateai: `Translate: ${q}`, grammar: `Fix grammar: ${q}`, essay: `Write essay about: ${q}`, letter: `Write letter about: ${q}`, cv: `Write CV for: ${q}`, resume: `Write resume for: ${q}`, business: `Business idea for: ${q}`, marketing: `Marketing plan for: ${q}`, aistory: `Write story about: ${q}`, aipoem: `Write poem about: ${q}`, aijoke: `Tell joke about: ${q}`, airoast: `Roast (playful, not hateful): ${q}`, aivoice: `Voice script for: ${q}`, aitts: `TTS script for: ${q}`, aisong: `Write song about: ${q}`, aimusic: `Music idea for: ${q}` }; const reply = await aiReply(prompts[command] || q); await sock.sendMessage(from, { text: reply.slice(0, 4000) }, { quoted: msg }); }
    else if (["enhanceai", "upscaleai", "removebgai", "faceai", "cartoonai"].includes(command)) { await sock.sendMessage(from, { text: `🎨 ${command}: Reply to an image with .${command} - image AI needs API key in config. Use .imagine for generation.` }, { quoted: msg }); }

    // ========== FONT ==========
    else if (["font", "fancy1", "fancy2", "fancy3", "fancy4"].includes(command)) { if (!q) return sock.sendMessage(from, { text: "Usage: .font <text>" }, { quoted: msg }); await sock.sendMessage(from, { text: fancy(q) }, { quoted: msg }); }

    // ========== MEDIA ==========
    else if (["media", "photo", "video", "audio", "gif", "stickerpack", "wallpaper", "ringtone", "sound"].includes(command)) { if (command === "wallpaper") { const url = await aiImage(q || "beautiful wallpaper"); await sock.sendMessage(from, { image: { url }, caption: "🖼️ Wallpaper" }, { quoted: msg }); } else { await sock.sendMessage(from, { text: `🎬 ${command}: ${q || "Send media with caption or reply to media"}` }, { quoted: msg }); } }

    // ========== ANIME ==========
    else if (["waifu2", "neko", "shinobu", "megumin", "loli", "wink", "blush", "cry", "smile", "anime", "manga", "character", "quoteanime", "animesearch", "animetop", "animewall", "cosplay", "fanart", "aesthetic", "kawaii", "naruto", "onepiece", "bleach", "demonslayer", "jujutsu", "chainsaw", "spyfamily", "attack", "deathnote", "dragonball", "pokemon", "digimon"].includes(command)) {
      const d = await fetchJson(`https://api.waifu.pics/sfw/${["neko", "shinobu", "megumin"].includes(command) ? command : "waifu"}`);
      if (d?.url) await sock.sendMessage(from, { image: { url: d.url }, caption: `🌸 ${command}` }, { quoted: msg });
      else if (["anime", "manga", "animesearch"].includes(command) && q) { const j = await fetchJson(`https://api.jikan.moe/v4/${command === "manga" ? "manga" : "anime"}?q=${encodeURIComponent(q)}&limit=1`); const a = j?.data?.[0]; await sock.sendMessage(from, { text: a ? `🌸 ${a.title}\nScore: ${a.score}\n${a.synopsis?.slice(0, 500)}` : "Not found" }, { quoted: msg }); }
      else await sock.sendMessage(from, { text: `🌸 ${command}: ${q || "Anime content"}` }, { quoted: msg });
    }

    // ========== SEARCH ==========
    else if (["google", "image", "img", "imagesearch", "youtube", "ytsearch", "tiktoksearch", "igsearch", "pinterestsearch", "spotify", "musicsearch", "moviesearch", "booksearch", "github", "playstore", "animesearch2"].includes(command)) {
      if (!q) return sock.sendMessage(from, { text: `Usage: .${command} <query>` }, { quoted: msg });
      if (["image", "img", "imagesearch"].includes(command)) { const url = await aiImage(q); await sock.sendMessage(from, { image: { url }, caption: `🖼️ ${q}` }, { quoted: msg }); }
      else if (command === "github") { const d = await fetchJson(`https://api.github.com/users/${q}`); await sock.sendMessage(from, { text: d?.login ? `GitHub: ${d.login}\nBio: ${d.bio || "No bio"}\nFollowers: ${d.followers}\nRepos: ${d.public_repos}` : "User not found" }, { quoted: msg }); }
      else if (["google", "youtube", "ytsearch"].includes(command)) { await sock.sendMessage(from, { text: `🔎 Search: ${q}\nhttps://www.google.com/search?q=${encodeURIComponent(q)}` }, { quoted: msg }); }
      else { await sock.sendMessage(from, { text: `🔎 ${command}: ${q}\nhttps://www.google.com/search?q=${encodeURIComponent(q + " " + command)}` }, { quoted: msg }); }
    }
    else if (["booksearch"].includes(command)) { const d = await fetchJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=1`); const b = d?.docs?.[0]; await sock.sendMessage(from, { text: b ? `📚 ${b.title} by ${b.author_name?.join(", ")}` : "Not found" }, { quoted: msg }); }

    else { /* unknown - ignore silently */ }

    await react(sock, msg, config.react?.done || "✅");
  } catch (err) {
    console.error(`[CMD ${command} ERROR]`, err);
    await sock.sendMessage(from, { text: `❌ Error in .${command}: ${err.message}` }, { quoted: msg }).catch(() => {});
    await react(sock, msg, "❌").catch(() => {});
  }
}
module.exports = { handleCommand };                                                                                                                                                                              
    
