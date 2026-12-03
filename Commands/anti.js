// MINKIRA - Anti System - REAL - FIXED
// Fixes: comma, antibot, antidelete, LID
const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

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

const DB_PATH = path.join(__dirname, "../database/anti.json");
function loadDB() {
  try { if (!fs.existsSync(DB_PATH)) return {}; return JSON.parse(fs.readFileSync(DB_PATH, "utf8")); } catch { return {}; }
}
function saveDB(db) {
  if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}
function getAnti(from) {
  const db = loadDB();
  if (!db[from]) {
    db[from] = { antilink: false, antibot: false, antispam: false, antiflood: false, antitag: false, antidelete: false, antibadword: false, antisticker: false, antifake: false, antipromote: false, antifakeCodes: [], warnCount: {} };
    saveDB(db);
  }
  return db[from];
}
function setAnti(from, patch) {
  const db = loadDB();
  if (!db[from]) db[from] = getAnti(from);
  db[from] = { ...db[from], ...patch };
  saveDB(db);
  return db[from];
}
function save() {}

async function punish(sock, from, sender, senderNum, key, label, m, isBotAdmin) {
  const db = loadDB();
  if (!db[from]) db[from] = getAnti(from);
  if (!db[from].warnCount) db[from].warnCount = {};
  if (!db[from].warnCount[senderNum]) db[from].warnCount[senderNum] = {};
  db[from].warnCount[senderNum][key] = (db[from].warnCount[senderNum][key] || 0) + 1;
  const count = db[from].warnCount[senderNum][key];
  saveDB(db);
  try { await sock.sendMessage(from, { delete: m.key }); } catch {}
  if (count === 1) {
    await sock.sendMessage(from, { text: `⚠️ @${senderNum} - ${bold('Warning 1/3')} - ${bold(label)} ${bold('is not allowed.')}`, mentions: [sender] });
    return true;
  }
  if (count === 2) {
    await sock.sendMessage(from, { text: `🚫 @${senderNum} - ${bold('Warning 2/3')} - ${bold(label)} ${bold('again. Last chance!')}`, mentions: [sender] });
    return true;
  }
  db[from].warnCount[senderNum][key] = 0; saveDB(db);
  if (isBotAdmin) {
    await sock.sendMessage(from, { text: `👢 @${senderNum} ${bold('removed')} - ${bold(label)} ${bold('3 times!')}`, mentions: [sender] });
    try { await sock.groupParticipantsUpdate(from, [sender], 'remove'); } catch {}
  } else {
    await sock.sendMessage(from, { text: `🚫 @${senderNum} ${bold('exceeded 3 warnings for')} ${bold(label)} ${bold('but MINKIRA is not admin, cannot remove.')}`, mentions: [sender] });
  }
  return true;
}

if (!global.spamMap) global.spamMap = new Map();
if (!global.antiCache) global.antiCache = new Map();

// FIX: Get real phone number from LID using groupMetadata, not clean(LID)
async function getRealNumber(sock, from, sender) {
  try {
    const g = await sock.groupMetadata(from);
    const p = g.participants.find(x => x.id === sender || x.lid === sender || x.pn === sender || clean(x.id) === clean(sender));
    if (p?.pn) return { num: clean(p.pn), participant: p, group: g };
    if (p) return { num: clean(p.id), participant: p, group: g };
    return { num: clean(sender), participant: null, group: g };
  } catch { return { num: clean(sender), participant: null, group: null }; }
}

async function handleAnti(sock, m, ctx = {}) {
  try {
    const from = ctx.from || m.key?.remoteJid;
    const sender = ctx.sender || m.key?.participant || m.key?.remoteJid;
    if (!from?.endsWith('@g.us')) return false;
    if (m.key?.fromMe) return false;
    if (!sender) return false;
    const msg = m.message || {};
    const type = Object.keys(msg)[0] || '';
    const body = ctx.body ?? msg.conversation ?? msg.extendedTextMessage?.text ?? msg.imageMessage?.caption ?? msg.videoMessage?.caption ?? msg.documentMessage?.caption ?? '';
    const anti = getAnti(from);
    if (!anti.antilink && !anti.antibot && !anti.antispam && !anti.antiflood && !anti.antitag && !anti.antidelete && !anti.antibadword && !anti.antisticker && !anti.antifake && !anti.antipromote) return false;

    let isOwner = ctx.isOwner || false, isAdmin = ctx.isAdmin, isBotAdmin = ctx.isBotAdmin, senderNum = ctx.senderNum;
    let groupMeta = null, participant = null;
    try {
      const g = await sock.groupMetadata(from);
      groupMeta = g;
      const meJid = sock.user?.id;
      const me = g.participants.find(x => x.id === meJid || clean(x.id) === clean(meJid) || x.lid === sock.user?.lid || x.pn === clean(meJid));
      if (isBotAdmin === undefined) isBotAdmin = !!(me && (me.admin === 'admin' || me.admin === 'superadmin'));
      const p = g.participants.find(x => x.id === sender || x.lid === sender || x.pn === sender || clean(x.id) === clean(sender));
      participant = p;
      if (isAdmin === undefined) isAdmin = !!(p && (p.admin === 'admin' || p.admin === 'superadmin'));
      if (!senderNum) senderNum = p?.pn ? clean(p.pn) : clean(sender);
      // Owner = group owner JID
      if (g.owner && (clean(g.owner) === clean(sender) || g.owner === sender || (p?.pn && clean(g.owner) === clean(p.pn)))) isOwner = true;
    } catch { if (!senderNum) senderNum = clean(sender); }
    if (isOwner || isAdmin) return false;
    if (!body && type !== 'stickerMessage' && type !== 'imageMessage' && type !== 'videoMessage') return false;

    const textLower = (body || '').toLowerCase();
    const mentioned = msg.extendedTextMessage?.contextInfo?.mentionedJid || msg.imageMessage?.contextInfo?.mentionedJid || msg.videoMessage?.contextInfo?.mentionedJid || msg.extendedTextMessage?.contextInfo?.mentionedJid || [];

    if (anti.antisticker && type === 'stickerMessage') return await punish(sock, from, sender, senderNum, 'antisticker', 'Sticker', m, isBotAdmin);

    if (anti.antifake) {
      let real = senderNum;
      const allowed = (anti.antifakeCodes && anti.antifakeCodes.length) ? anti.antifakeCodes.map(String) : [];
      if (allowed.length === 0) {
        try { const owner = groupMeta?.owner || groupMeta?.participants[0]?.id; const ownerPn = groupMeta?.participants.find(x => x.id === owner)?.pn; const code = ownerPn ? clean(ownerPn).slice(0, 3) : clean(owner).slice(0, 3); if (code) allowed.push(code); } catch {}
      }
      if (allowed.length && !allowed.some(c => real.startsWith(c))) {
        try { await sock.sendMessage(from, { delete: m.key }); } catch {}
        await sock.sendMessage(from, { text: `🌍 @${real} ${bold('removed - Fake number not allowed. Only +' + allowed.join(', +') + ' allowed.')}`, mentions: [sender] });
        if (isBotAdmin) { try { await sock.groupParticipantsUpdate(from, [sender], 'remove'); } catch {} }
        return true;
      }
    }

    // FIXED ANTIBOT: Real check - Baileys marks bot messages in different places
    if (anti.antibot) {
      const ctxInfo = msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || {};
      const isBotSender = !!msg.botMessage || !!ctxInfo.isBot || !!m.message?.botMessage || sender.includes('bot') || !!msg.extendedTextMessage?.contextInfo?.isBot;
      // Also check if sender is a known bot JID pattern from WhatsApp: ends with @bot is old, new is in message
      if (isBotSender) return await punish(sock, from, sender, senderNum, 'antibot', 'Bot Message', m, isBotAdmin);
    }
    if (anti.antitag && mentioned.length >= 5) return await punish(sock, from, sender, senderNum, 'antitag', `Tagging ${mentioned.length} People`, m, isBotAdmin);

    if (anti.antilink) {
      const linkRegex = /(https?:\/\/|www\.|wa\.me\/|chat\.whatsapp\.com|t\.me\/|instagram\.com|tiktok\.com|youtube\.com|discord\.gg|bit\.ly)/i;
      if (linkRegex.test(body)) {
        let isOwnLink = false;
        try { const code = await sock.groupInviteCode(from); if (code && body.includes(code)) isOwnLink = true; } catch {}
        if (!isOwnLink) return await punish(sock, from, sender, senderNum, 'antilink', 'Link', m, isBotAdmin);
      }
    }
    if (anti.antipromote && /(dm me|dm for|join my group|join my channel|check my bio|follow me|subscribe to|promo|advert|earn money)/i.test(textLower)) {
      if (!/(chat\.whatsapp\.com|wa\.me\/)/i.test(body)) return await punish(sock, from, sender, senderNum, 'antipromote', 'Promotion', m, isBotAdmin);
    }
    if (anti.antibadword) {
      const bad = ['fuck','shit','bitch','sex','porn','dick','pussy','nigga','nigger','motherfucker','bastard','whore','slut','cock','penis','vagina','fucking','asshole'];
      if (bad.some(w => textLower.split(/\s+/).includes(w) || textLower.includes(w))) return await punish(sock, from, sender, senderNum, 'antibadword', 'Bad Word', m, isBotAdmin);
    }
    if (anti.antispam || anti.antiflood) {
      const key = from + ':' + sender;
      const now = Date.now();
      if (!global.spamMap.has(key)) global.spamMap.set(key, []);
      let arr = global.spamMap.get(key).filter(x => now - x.time < 10000);
      arr.push({ time: now, txt: body });
      global.spamMap.set(key, arr);
      const last5s = arr.filter(x => now - x.time < 5000);
      const sameTxt = arr.filter(x => x.txt === body && body.length > 0);
      if (anti.antiflood && last5s.length > 6) { global.spamMap.set(key, []); return await punish(sock, from, sender, senderNum, 'antiflood', 'Flooding (6 Messages in 5 Seconds)', m, isBotAdmin); }
      if (anti.antispam && sameTxt.length > 3 && body.length > 2) { global.spamMap.set(key, []); return await punish(sock, from, sender, senderNum, 'antispam', 'Spam (Same Message 3 Times)', m, isBotAdmin); }
    }
    return false;
  } catch (e) { console.log('[MINKIRA ANTI ERROR]', e.message); return false; }
}

async function cacheMessage(sock, from, m, body, type) {
  try {
    if (!global.antiCache) global.antiCache = new Map();
    if (!global.antiCache.has(from)) global.antiCache.set(from, new Map());
    const map = global.antiCache.get(from);
    const sender = m.key.participant || m.key.remoteJid;
    const { num } = await getRealNumber(sock, from, sender).catch(() => ({ num: clean(sender) }));
    let entry = { sender, senderNum: num, text: body, type, time: Date.now(), buffer: null, mimetype: null, mediaType: null };
    const anti = getAnti(from);
    if (anti.antidelete) {
      try {
        const mediaMsg = m.message?.imageMessage || m.message?.videoMessage || m.message?.stickerMessage || m.message?.audioMessage || m.message?.documentMessage;
        if (mediaMsg) {
          let mType = 'image';
          if (m.message.videoMessage) mType = 'video';
          else if (m.message.stickerMessage) mType = 'sticker';
          else if (m.message.audioMessage) mType = 'audio';
          else if (m.message.documentMessage) mType = 'document';
          const stream = await downloadContentFromMessage(mediaMsg, mType);
          let buf = Buffer.from([]);
          for await (const c of stream) buf = Buffer.concat([buf, c]);
          if (buf && buf.length > 100) { entry.buffer = buf; entry.mimetype = mediaMsg.mimetype || ''; entry.mediaType = mType; }
        }
      } catch {}
    }
    map.set(m.key.id, entry);
    if (map.size > 200) { const first = map.keys().next().value; map.delete(first); }
  } catch {}
}

async function handleDelete(sock, update) {
  try {
    const key = update.key || update;
    const groupId = key.remoteJid;
    if (!groupId?.endsWith('@g.us')) return;
    const anti = getAnti(groupId);
    if (!anti.antidelete) return;
    if (!global.antiCache) return;
    const cached = global.antiCache.get(groupId)?.get(key.id);
    if (!cached) return;
    const header = `🗑️ *${bold('MINKIRA ANTI-DELETE')}*\n\n👤 @${cached.senderNum} ${bold('deleted this message:')}\n⏰ ${new Date(cached.time).toLocaleTimeString('en-NG')}\n\n`;
    if (cached.buffer && cached.mediaType === 'image') await sock.sendMessage(groupId, { image: cached.buffer, caption: header + (cached.text || ''), mentions: [cached.sender] });
    else if (cached.buffer && cached.mediaType === 'video') await sock.sendMessage(groupId, { video: cached.buffer, caption: header + (cached.text || ''), mentions: [cached.sender] });
    else if (cached.buffer && cached.mediaType === 'sticker') { await sock.sendMessage(groupId, { sticker: cached.buffer }); await sock.sendMessage(groupId, { text: header + `${bold('Sticker from')} @${cached.senderNum}`, mentions: [cached.sender] }); }
    else if (cached.buffer && cached.mediaType === 'audio') await sock.sendMessage(groupId, { audio: cached.buffer, mimetype: cached.mimetype || 'audio/mp4', mentions: [cached.sender] });
    else if (cached.buffer && cached.mediaType === 'document') await sock.sendMessage(groupId, { document: cached.buffer, fileName: 'deleted-file', mimetype: cached.mimetype || 'application/octet-stream', mentions: [cached.sender] });
    else await sock.sendMessage(groupId, { text: header + (cached.text || `[${cached.type} - No Text]`), mentions: [cached.sender] });
  } catch {}
}

async function handleParticipantUpdate(sock, update) {
  try {
    const { id, participants, action } = update;
    if (!id?.endsWith('@g.us')) return;
    if (action !== 'add') return;
    const anti = getAnti(id);
    if (!anti.antifake) return;
    const allowed = (anti.antifakeCodes && anti.antifakeCodes.length) ? anti.antifakeCodes.map(String) : [];
    for (const p of participants) {
      let real = clean(p);
      try { const g = await sock.groupMetadata(id); const found = g.participants.find(x => x.id === p || x.lid === p || x.pn === p); if (found?.pn) real = clean(found.pn); } catch {}
      if (allowed.length && !allowed.some(c => real.startsWith(c))) {
        try {
          const g = await sock.groupMetadata(id);
          const botId = sock.user?.id;
          const me = g.participants.find(x => x.id === botId || x.lid === sock.user?.lid || clean(x.id) === clean(botId));
          if (me?.admin) {
            await sock.sendMessage(id, { text: `🌍 @${real} ${bold('removed - Fake number not allowed. Only +' + allowed.join(', +') + ' allowed.')}`, mentions: [p] });
            await sock.groupParticipantsUpdate(id, [p], 'remove');
          }
        } catch {}
      }
    }
  } catch {}
}

// FIXED COMMANDS - COMMA FIX: Use full text after command, not args[0]
function makeAntiCommand(key, label, emoji) {
  return {
    command: [key],
    adminOnly: true,
    run: async (ctx) => {
      const { reply, from, isGroup, args, text } = ctx;
      if (!isGroup) return reply(`❌ ${bold('Anti commands only work in a group.')}`);
      // FIX: Get everything after ".antilink" / ".antifake" - keeps comma
      // text = ".antifake 234,44" -> rest = "234,44"
      // text = ".antilink on" -> rest = "on"
      let rest = "";
      if (text) {
        const parts = String(text).trim().split(/\s+/);
        parts.shift(); // remove command
        rest = parts.join(" ").trim();
      }
      if (!rest && args && args.length) rest = args.join(" ").trim();
      // Also join args with comma if handler split by comma: args = ["234","44"] -> "234,44"
      // If args were split by comma, re-join with comma when rest has space but original had comma
      // We use rest as primary, it already preserves comma if text was used
      const raw = rest.toLowerCase().trim();
      const rawOriginal = rest.trim();

      if (key === 'antifake' && rawOriginal && /^\d/.test(rawOriginal)) {
        // FIXED: Split by comma OR space, keep all codes
        // Works for: 234,44 , 234, 44 , 234 44 , 234,44,1
        const codes = rawOriginal.split(/[\s,]+/).map(c => c.replace(/[^0-9]/g, '')).filter(Boolean);
        if (codes.length) { setAnti(from, { antifake: true, antifakeCodes: codes }); return reply(`🌍 ${bold('Anti-Fake ENABLED - Real allowed: +' + codes.join(', +'))}\nSaved to database/anti.json`); }
      }
      if (raw === 'on' || raw === 'enable' || raw === '1') {
        setAnti(from, { [key]: true });
        return reply(`✅ ${bold(label)} ENABLED - Saved to file. Bot will really delete + warn + remove.`);
      }
      if (raw === 'off' || raw === 'disable' || raw === '0') {
        setAnti(from, { [key]: false });
        return reply(`❌ ${bold(label)} DISABLED - Saved to file. Bot will stop checking this.`);
      }
      if (raw && raw !== '') return reply(`❌ Use: .${key} on OR .${key} off`);
      const a = getAnti(from);
      return reply(`🛡️ ${bold(label)} is ${a[key] ? 'ON ✅' : 'OFF ❌'} (real state from database/anti.json)\nUsage: .${key} on / off`);
    }
  };
}

const commands = [
  makeAntiCommand('antilink', 'ANTI-LINK', '🔗'),
  makeAntiCommand('antibot', 'ANTI-BOT', '🤖'),
  makeAntiCommand('antispam', 'ANTI-SPAM', '🚫'),
  makeAntiCommand('antiflood', 'ANTI-FLOOD', '🌊'),
  makeAntiCommand('antitag', 'ANTI-TAG', '🏷️'),
  makeAntiCommand('antidelete', 'ANTI-DELETE', '🗑️'),
  makeAntiCommand('antibadword', 'ANTI-BADWORD', '🤬'),
  makeAntiCommand('antisticker', 'ANTI-STICKER', '🏷️'),
  makeAntiCommand('antifake', 'ANTI-FAKE', '🌍'),
  makeAntiCommand('antipromote', 'ANTI-PROMOTE', '⬆️'),
  {
    command: ['antistatus', 'antilist'],
    adminOnly: true,
    run: async ({ reply, from, isGroup }) => {
      if (!isGroup) return reply(`❌ ${bold('Only in a group.')}`);
      const a = getAnti(from);
      const line = (name, v) => `${v ? '✅' : '❌'} ${bold(name + ':')} ${bold(v ? 'ON' : 'OFF')}`;
      await reply(`🛡️ ${bold('MINKIRA ANTI STATUS - REAL FROM FILE')}\n\n${line('AntiLink', a.antilink)}\n${line('AntiBot', a.antibot)}\n${line('AntiSpam', a.antispam)}\n${line('AntiFlood', a.antiflood)}\n${line('AntiTag', a.antitag)}\n${line('AntiDelete', a.antidelete)}\n${line('AntiBadword', a.antibadword)}\n${line('AntiSticker', a.antisticker)}\n${line('AntiFake', a.antifake)} (+${(a.antifakeCodes||[]).join(',+') || 'not set'})\n${line('AntiPromote', a.antipromote)}`);
    }
  },
  {
    command: ['antiall', 'antion'],
    adminOnly: true,
    run: async ({ reply, from, isGroup }) => {
      if (!isGroup) return reply(`❌ ${bold('Only in a group.')}`);
      setAnti(from, { antilink: true, antibot: true, antispam: true, antiflood: true, antitag: true, antidelete: true, antibadword: true, antisticker: true, antifake: true, antipromote: true });
      await reply(`✅ ${bold('All Anti ENABLED - Saved to file. All will really work.')}`);
    }
  },
  {
    command: ['antioff'],
    adminOnly: true,
    run: async ({ reply, from, isGroup }) => {
      if (!isGroup) return reply(`❌ ${bold('Only in a group.')}`);
      setAnti(from, { antilink: false, antibot: false, antispam: false, antiflood: false, antitag: false, antidelete: false, antibadword: false, antisticker: false, antifake: false, antipromote: false });
      await reply(`❌ ${bold('All Anti DISABLED - Saved to file. Bot will stop checking.')}`);
    }
  },
  {
    command: ['resetwarn', 'clearwarn', 'unwarn'],
    adminOnly: true,
    run: async ({ reply, from, isGroup, args, text }) => {
      if (!isGroup) return reply(`❌ ${bold('Only in a group.')}`);
      const db = loadDB(); const a = db[from] || getAnti(from);
      const full = String(text || '').toLowerCase();
      if (full.includes('all')) { a.warnCount = {}; db[from] = a; saveDB(db); return reply(`✅ ${bold('All warnings cleared - real file updated')}`); }
      const target = String(args?.[0] || '').replace(/[^0-9]/g, '');
      if (!target) return reply(`❌ ${bold('Usage:')} .resetwarn @user ${bold('OR')} .resetwarn all`);
      if (a.warnCount) delete a.warnCount[target];
      db[from] = a; saveDB(db); return reply(`✅ ${bold('Warnings cleared for')} @${target}`);
    }
  },
  {
    command: ['antireset'],
    adminOnly: true,
    run: async ({ reply, from, isGroup }) => {
      if (!isGroup) return reply(`❌ ${bold('Only in a group.')}`);
      const db = loadDB(); delete db[from]; saveDB(db); return reply(`✅ ${bold('Anti settings reset for this group - real file deleted')}`);
    }
  },
];

function attachAnti(sock) {
  if (sock._minkiraAntiAttached) return;
  sock._minkiraAntiAttached = true;
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages) {
      try {
        if (!m.message) continue;
        const from = m.key.remoteJid;
        if (!from?.endsWith('@g.us')) continue;
        const body = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || m.message.documentMessage?.caption || '';
        const type = Object.keys(m.message)[0] || '';
        await cacheMessage(sock, from, m, body, type);
        await handleAnti(sock, m, { from, sender: m.key.participant || m.key.remoteJid });
      } catch {}
    }
  });
  // FIXED ANTIDELETE: Baileys sends messages.update with different shapes
  sock.ev.on('messages.update', async (updates) => {
    for (const u of updates) {
      try {
        const upd = u.update || u;
        const isRevoked = upd.message === null || upd.status === 'revoked' || upd.revoked === true || upd.message === undefined && upd.key;
        // Only handle if it looks like a delete - key must exist and cache must exist
        if (upd.message === null || upd.status === 'revoked') await handleDelete(sock, { key: u.key });
      } catch {}
    }
  });
  // FIXED: Also listen to messages.delete - newer Baileys uses this
  if (sock.ev.on) {
    try {
      sock.ev.on('messages.delete', async (update) => {
        try { await handleDelete(sock, update); } catch {}
      });
    } catch {}
  }
  sock.ev.on('group-participants.update', async (update) => { await handleParticipantUpdate(sock, update); });
  console.log('🛡️ [MINKIRA] Anti attached - REAL file mode - FIXED');
}

module.exports = { commands, attachAnti, handleAnti, handleDelete, handleParticipantUpdate, cacheMessage, getAnti, bold };
module.exports.default = module.exports;
