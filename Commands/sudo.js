// KNIGHT XMD - Sudo System - REAL
const fs = require('fs');
const path = require('path');

const clean = (jid) => (jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');

function bold(str) {
  const map = {};
  const A = '𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙';
  const a = '𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳';
  const n = '𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗';
  for (let i = 0; i < 26; i++) { map[String.fromCharCode(65+i)] = A[i]; map[String.fromCharCode(97+i)] = a[i]; }
  for (let i = 0; i < 10; i++) map[String(i)] = n[i];
  return String(str).split('').map(c => map[c] || c).join('');
}

const SUDO_PATH = path.join(__dirname, '../database/sudo.json');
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

// KNIGHT METHOD: Bot Owner = person who paired, not config.owner only
function isBotOwner(sock, senderJid) {
  const s = clean(senderJid);
  if (!s) return false;
  if (sock._sessionOwner && clean(sock._sessionOwner) === s) return true;
  if (sock._sessionId && clean(sock._sessionId) === s) return true;
  if (sock.user?.id && clean(sock.user.id) === s) return true;
  try {
    const config = require('../config');
    const all = [...(config.mainOwner || []), ...(config.ownerNumber || []), ...(config.owner || [])];
    if (all.map(n => clean(n)).includes(s)) return true;
  } catch {}
  return false;
}

function isSudo(jid) {
  const n = clean(jid);
  return loadSudo().map(x => clean(x)).includes(n);
}

function isOwnerOrSudo(sock, senderJid) {
  if (isBotOwner(sock, senderJid)) return true;
  return isSudo(senderJid);
}

function getTarget(ctx) {
  const msg = ctx.msg || ctx.m;
  const args = ctx.args || [];
  const ctxInfo = msg?.message?.extendedTextMessage?.contextInfo;
  if (ctxInfo?.participant) return ctxInfo.participant;
  if (ctxInfo?.mentionedJid?.[0]) return ctxInfo.mentionedJid[0];
  if (args[0]) {
    const n = String(args[0]).replace(/[^0-9]/g, '');
    if (n) return n + '@s.whatsapp.net';
  }
  return null;
}

function checkOwner(ctx) {
  if (!isBotOwner(ctx.sock, ctx.sender)) { ctx.reply(`❌ ${bold('Owner only')}`); return false; }
  return true;
}

async function addSudoRun(ctx, label) {
  if (!checkOwner(ctx)) return;
  const target = getTarget(ctx);
  if (!target) return ctx.reply(`Usage: .addsudo @user OR .addsudo 2348012345678\nOr reply to user's message with .addsudo`);
  const list = loadSudo();
  if (list.map(x => clean(x)).includes(clean(target))) return ctx.reply(`⚠️ @${clean(target)} ${bold('is already sudo')}`);
  list.push(clean(target) + '@s.whatsapp.net');
  saveSudo(list);
  await ctx.reply(`✅ ${bold('ADDED SUDO')}\n👤 @${clean(target)}\n${bold('Now they can use owner commands')}`);
}

async function removeSudoRun(ctx, label) {
  if (!checkOwner(ctx)) return;
  const target = getTarget(ctx);
  if (!target) return ctx.reply(`Usage: .desudo @user OR .desudo 2348012345678\nOr reply to user's message with .desudo`);
  const list = loadSudo();
  if (!list.map(x => clean(x)).includes(clean(target))) return ctx.reply(`⚠️ @${clean(target)} ${bold('is not sudo')}`);
  saveSudo(list.filter(x => clean(x) !== clean(target)));
  await ctx.reply(`❌ ${bold(label)}\n👤 @${clean(target)}\n${bold('They can no longer use owner commands')}`);
}

async function listSudoRun(ctx) {
  if (!checkOwner(ctx)) return;
  const list = loadSudo();
  if (!list.length) return ctx.reply(`📋 ${bold('No sudo users yet')}\n${bold('Use .addsudo @user to add one')}`);
  let out = `👑 ${bold('SUDO LIST')} (${list.length})\n━━━━━━━━━━━━━━\n\n`;
  list.forEach((jid, i) => { out += `${i + 1}. @${clean(jid)}\n+${clean(jid)}\n\n`; });
  await ctx.sock.sendMessage(ctx.from, { text: out, mentions: list }, { quoted: ctx.msg });
}

const commands = [
  { command: ['addsudo'], ownerOnly: true, run: async (ctx) => { await addSudoRun(ctx, 'ADDED SUDO'); } },
  { command: ['desudo', 'delsudo', 'removesudo'], ownerOnly: true, run: async (ctx) => { await removeSudoRun(ctx, 'REMOVED SUDO'); } },
  { command: ['sudolist', 'listsudo', 'getsudo'], ownerOnly: true, run: async (ctx) => { await listSudoRun(ctx); } },
  { command: ['issudo', 'checksudo'], run: async (ctx) => {
    const target = getTarget(ctx);
    if (!target) return ctx.reply(`Usage: .issudo @user`);
    await ctx.reply(isSudo(target) ? `✅ @${clean(target)} ${bold('IS SUDO')}` : `❌ @${clean(target)} ${bold('is NOT sudo')}`);
  }},
  { command: ['mysudo', 'sudo'], run: async (ctx) => {
    if (isBotOwner(ctx.sock, ctx.sender)) return ctx.reply(`👑 ${bold('You are OWNER')}`);
    if (isSudo(ctx.sender)) return ctx.reply(`✅ ${bold('You are SUDO - you can use owner commands')}\n${bold('Try: .broadcast, .ban, .block, .eval')}`);
    await ctx.reply(`❌ ${bold('You are not sudo. Ask owner to .addsudo you')}`);
  }},
  { command: ['clearsudo', 'delallsudo'], ownerOnly: true, run: async (ctx) => {
    if (!checkOwner(ctx)) return;
    saveSudo([]);
    await ctx.reply(`🧹 ${bold('All sudo cleared')}`);
  }},
];

module.exports = { commands, loadSudo, saveSudo, isSudo, isBotOwner, isOwnerOrSudo, category: 'SUDO' };
module.exports.commands = commands;
module.exports.isOwnerOrSudo = isOwnerOrSudo;
module.exports.isSudo = isSudo;
module.exports.loadSudo = loadSudo;
