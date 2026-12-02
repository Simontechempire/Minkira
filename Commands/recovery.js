// KNIGHT XMD - Recovery / ViewOnce - REAL - No Demo
const { downloadMediaMessage, downloadContentFromMessage } = require('@whiskeysockets/baileys');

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

if (!global.__recovered) global.__recovered = [];
if (!global.__viewonce) global.__viewonce = [];
if (!global.__msgStore) global.__msgStore = new Map();
if (!global.db) global.db = {};
if (!global.db.antivv) global.db.antivv = {};
if (!global.db.antidelete) global.db.antidelete = {};
function save() { if (global.dbSave) global.dbSave(); }

// ===== KNIGHT METHOD: unwrap ALL VV layers =====
// Real VV can be: viewOnceMessage / viewOnceMessageV2 / viewOnceMessageV2Extension
// wrapped in: ephemeralMessage / viewOnceMessage -> ephemeralMessage
function unwrapVV(quoted) {
  if (!quoted) return null;
  let cur = quoted;
  for (let i = 0; i < 4; i++) {
    if (!cur) return null;
    const k = Object.keys(cur)[0];
    if (k === 'ephemeralMessage') { cur = cur.ephemeralMessage?.message; continue; }
    if (k === 'viewOnceMessage' || k === 'viewOnceMessageV2' || k === 'viewOnceMessageV2Extension') {
      const inner = cur[k]?.message;
      if (!inner) return null;
      // inner can be ephemeral again
      if (inner.ephemeralMessage) return unwrapVV(inner);
      return inner;
    }
    // direct image/video with viewOnce flag
    if (cur.imageMessage?.viewOnce || cur.videoMessage?.viewOnce || cur.audioMessage?.viewOnce) return cur;
    if (k === 'imageMessage' || k === 'videoMessage' || k === 'audioMessage') return cur;
    return null;
  }
  return null;
}

async function downloadVVBuffer(sock, key, realMsg) {
  const realType = Object.keys(realMsg)[0];
  if (!['imageMessage','videoMessage','audioMessage'].includes(realType)) return null;
  const media = realMsg[realType];
  // METHOD 1: downloadMediaMessage - KNIGHT working method
  try {
    const buf = await downloadMediaMessage({ key, message: { [realType]: media } }, 'buffer', {}, { logger: { level: 'silent' }, reuploadRequest: sock.updateMediaMessage });
    if (buf && buf.length > 100) return { type: realType, buffer: buf, caption: media.caption || '' };
  } catch (e) { console.log('[VV M1 fail]', e.message); }
  // METHOD 2: downloadContentFromMessage - fallback when M1 fails
  try {
    const typeMap = { imageMessage: 'image', videoMessage: 'video', audioMessage: 'audio' };
    const stream = await downloadContentFromMessage(media, typeMap[realType]);
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    if (buf && buf.length > 100) return { type: realType, buffer: buf, caption: media.caption || '' };
  } catch (e) { console.log('[VV M2 fail]', e.message); }
  return null;
}

async function revealQuoted(sock, msg, reply) {
  const ctxInfo = msg.message?.extendedTextMessage?.contextInfo;
  if (!ctxInfo?.quotedMessage) { await reply(`❌ ${bold('Reply to a ViewOnce with .vv')}`); return; }
  const quoted = ctxInfo.quotedMessage;
  const realMsg = unwrapVV(quoted);
  if (!realMsg) { await reply(`❌ ${bold('This is not a ViewOnce message')}`); return; }
  // FIXED: quoted key must use quoted participant + stanzaId, fromMe = false if not me
  const quotedKey = { remoteJid: msg.key.remoteJid, id: ctxInfo.stanzaId, participant: ctxInfo.participant, fromMe: false };
  const dl = await downloadVVBuffer(sock, quotedKey, realMsg);
  if (!dl) { await reply(`❌ ${bold('Failed to unlock - ViewOnce may have expired or was already opened')}`); return; }
  const jid = msg.key.remoteJid;
  if (dl.type === 'imageMessage') await sock.sendMessage(jid, { image: dl.buffer, caption: `👁️ ${bold('ViewOnce Revealed')}\n${dl.caption}` }, { quoted: msg });
  else if (dl.type === 'videoMessage') await sock.sendMessage(jid, { video: dl.buffer, caption: `👁️ ${bold('ViewOnce Revealed')}\n${dl.caption}` }, { quoted: msg });
  else await sock.sendMessage(jid, { audio: dl.buffer, mimetype: 'audio/mp4', ptt: true }, { quoted: msg });
}

function toggleVV(ctx, key, label) {
  const { reply, from, isGroup } = ctx;
  const db = key === 'antivv' ? global.db.antivv : global.db.antidelete;
  const arg = String((ctx.args && ctx.args[0]) || '').toLowerCase();
  if (!isGroup && !from) return reply(`❌ ${bold('No chat')}`);
  if (arg === 'off') { delete db[from]; save(); return reply(`❌ ${bold(label + ' OFF')}`); }
  db[from] = true; save(); return reply(`✅ ${bold(label + ' ON')}`);
}

const commands = [
  { command: ['vv', 'viewonce', 'reveal', 'vv2', 'savevv'], run: async (ctx) => { await revealQuoted(ctx.sock, ctx.msg || ctx.m, ctx.reply); } },
  { command: ['antivv', 'antiviewonce', 'unvv'], adminOnly: true, run: async (ctx) => {
    const arg = String((ctx.args && ctx.args[0]) || '').toLowerCase();
    if (arg === 'off' || ctx.command === 'unvv') { delete global.db.antivv[ctx.from]; save(); return ctx.reply(`❌ ${bold('ANTIVV OFF')}`); }
    return toggleVV(ctx, 'antivv', 'ANTIVV');
  }},
  { command: ['antidelete', 'antidel'], adminOnly: true, run: async (ctx) => { return toggleVV(ctx, 'antidelete', 'ANTIDELETE'); } },
  { command: ['recover', 'deleted', 'getdeleted'], run: async (ctx) => {
    const store = (global.__recovered || []).filter(x => x.jid === ctx.from);
    if (!store.length) return ctx.reply(`📦 ${bold('No recovered messages yet in this chat')}`);
    const last = store[store.length - 1];
    let out = `📦 ${bold('RECOVERED')} (${store.length})\n\n`;
    store.slice(-5).forEach((r, i) => { out += `${i + 1}. @${r.sender.split('@')[0]} - ${r.type} - ${(r.text || 'media').slice(0, 80)}\n`; });
    await ctx.reply(out);
    if (last?.buffer) {
      if (last.type === 'image') await ctx.sock.sendMessage(ctx.from, { image: Buffer.from(last.buffer), caption: `📦 Recovered from @${last.sender.split('@')[0]}` }, { quoted: ctx.msg });
      else if (last.type === 'video') await ctx.sock.sendMessage(ctx.from, { video: Buffer.from(last.buffer), caption: `📦 Recovered` }, { quoted: ctx.msg });
    }
  }},
  { command: ['vvall', 'vvlist'], run: async (ctx) => {
    const store = (global.__viewonce || []).filter(x => x.jid === ctx.from);
    if (!store.length) return ctx.reply(`👁️ ${bold('No ViewOnce seen yet in this chat')}`);
    let out = `👁️ ${bold('VIEWONCE LIST')} (${store.length})\n\n`;
    store.slice(-10).forEach((v, i) => { out += `${i + 1}. @${v.sender.split('@')[0]} - ${v.type} - ${new Date(v.time).toLocaleTimeString()}\n`; });
    await ctx.reply(out);
  }},
];

const attached = new Set();
function attachRecovery(sock) {
  if (attached.has(sock)) return;
  attached.add(sock);
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      try {
        if (!msg.message) continue;
        const jid = msg.key.remoteJid;
        const sender = msg.key.participant || msg.key.remoteJid;
        const m = msg.message;
        global.__msgStore.set(msg.key.id, { jid, sender, message: m, text: m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || '', time: Date.now() });
        // FIXED: unwrap ephemeral + VV layers for auto-reveal + list
        const inner = unwrapVV(m);
        if (inner) {
          global.__viewonce.push({ jid, sender, type: inner.imageMessage ? 'image' : inner.videoMessage ? 'video' : 'audio', time: Date.now(), id: msg.key.id });
          if (global.db.antivv[jid]) {
            const dl = await downloadVVBuffer(sock, msg.key, inner);
            if (dl) {
              if (dl.type === 'imageMessage') await sock.sendMessage(jid, { image: dl.buffer, caption: `👁️ ${bold('ViewOnce Auto-Revealed')} from @${clean(sender)}\n${dl.caption}`, mentions: [sender] });
              else if (dl.type === 'videoMessage') await sock.sendMessage(jid, { video: dl.buffer, caption: `👁️ ${bold('ViewOnce Auto-Revealed')} from @${clean(sender)}`, mentions: [sender] });
              else await sock.sendMessage(jid, { audio: dl.buffer, mimetype: 'audio/mp4', ptt: true });
            }
          }
        }
      } catch {}
    }
  });
  sock.ev.on('messages.delete', async ({ keys }) => {
    for (const k of keys) {
      try {
        const stored = global.__msgStore.get(k.id); if (!stored) continue;
        if (!global.db.antidelete[k.remoteJid]) continue;
        global.__recovered.push({ jid: k.remoteJid, sender: stored.sender, type: stored.message.imageMessage ? 'image' : stored.message.videoMessage ? 'video' : 'text', text: stored.text, time: Date.now() });
        await sock.sendMessage(k.remoteJid, { text: `📦 ${bold('DELETED MESSAGE RECOVERED')}\nFrom: @${clean(stored.sender)}\nText: ${stored.text || '(media - check .recover)'}`, mentions: [stored.sender] });
      } catch {}
    }
  });
}

module.exports = { commands, attachRecovery, revealQuoted, unwrapVV, category: 'RECOVERY / VIEWONCE' };
module.exports.attachRecovery = attachRecovery;
module.exports.commands = commands;
