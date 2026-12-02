// anticorruption.js - FINAL V3 - SEND THIS
// Porn / XXX / Under 18 / Nudity / Explicit / Scam
// Text + Link + Image + Video + Sticker + Voice + Document + Group Status
// Delete For Everyone + Kick Instantly - NO WARN
// Put in: plugins/anticorruption.js

module.exports = {
  name: 'anticorruption',
  enabledGroups: new Set(),

  // ===== CHANGE HERE IF YOU WANT STRICT BY DEFAULT =====
  // true = BLOCK ALL media from non-admin - safest, group can never be banned
  // false = Only block media with bad caption/link
  config: {
    blockLinks: true,
    blockImages: true,   // true = any image from non-admin = kick
    blockVideos: true,   // true = any video from non-admin = kick
    blockStickers: true, // true = any sticker = kick - stickers hide porn
    blockVoice: true,    // true = any voice note = kick
    blockAudio: true,    // true = any audio = kick
    blockDocuments: true,
  },

  bannedWords: [
    // Porn / XXX
    'porn','xxx','pornhub','xvideos','xnxx','xhamster','onlyfans','pornography',
    'sex video','sex tape','leaked sex','nude video','naked video',
    // Nudity / Explicit
    'nude','naked','nudity','pussy','dick','cock','penis','vagina','boobs','breast',
    'suck dick','fuck me','have sex','sex chat','sex call','masturbat','orgasm','cum','blowjob','handjob',
    'erotic','sexual','sexually','horny','hookup for sex',
    // Under 18 - ZERO TOLERANCE
    'under 18','under18','minor','child porn','child sex','cp video',
    'school girl','schoolgirl','small girl','little girl','little boy','small boy',
    'teen porn','teen sex','young girl sex','young boy sex','14 years','15 years','16 years','17 years',
    'jss1','jss2','jss3','ss1 girl','minor girl','underage','under age','child','kid porn','baby sex',
    // Scam / Fraud
    'double your money','bring 10k get 20k','crypto double','investment double','forex double',
    'bet winning','fixed match','giveaway win','send money and get','hack whatsapp','hack account',
    'free data hack','awoof','yahoo boy','fraud','send card','send account number','otp code','verification code',
    'send 5k get 50k','send 10k get 100k','click this link to win','you have won','you won','congratulations you won'
  ],

  pornDomains: ['pornhub','xvideos','xnxx','xhamster','onlyfans','porn','xxx','redtube','youporn','brazzers','sex.com','nude','erotic'],

  async command(sock, m, args, from) {
    if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: '❌ Use in group' });
    const sender = m.key.participant || m.key.remoteJid;
    const meta = await sock.groupMetadata(from);
    const me = meta.participants.find(p => p.id === sender);
    if (!me || (me.admin !== 'admin' && me.admin !== 'superadmin')) return sock.sendMessage(from, { text: '❌ Only admin' });

    if (args[0] === 'on') {
      this.enabledGroups.add(from);
      return sock.sendMessage(from, { text: '✅ *ANTI-CORRUPTION ON*\n\nText + Link + Image + Video + Sticker + Voice + Doc + Group Status\n= Delete For Everyone + Kick Instantly\n\nCommands:\n.anticorruption strict - Block ALL media\n.anticorruption smart - Only bad caption/link' });
    }
    if (args[0] === 'off') { this.enabledGroups.delete(from); return sock.sendMessage(from, { text: '❌ *ANTI-CORRUPTION OFF*' }); }
    if (args[0] === 'strict') {
      this.config.blockImages = true; this.config.blockVideos = true; this.config.blockVoice = true; this.config.blockAudio = true; this.config.blockStickers = true; this.config.blockLinks = true;
      return sock.sendMessage(from, { text: '🔒 *STRICT MODE ON*\nALL image / video / sticker / voice / link from non-admin = Delete + Kick' });
    }
    if (args[0] === 'smart') {
      this.config.blockImages = false; this.config.blockVideos = false; this.config.blockVoice = false; this.config.blockAudio = false; this.config.blockStickers = false;
      return sock.sendMessage(from, { text: '🧠 *SMART MODE ON*\nOnly media with banned caption / link / filename = Delete + Kick' });
    }
    return sock.sendMessage(from, { text: 'Usage:\n.anticorruption on\n.anticorruption off\n.anticorruption strict\n.anticorruption smart' });
  },

  async handle(sock, m) {
    try {
      const msg = m.message;
      if (!msg) return;
      const groupJid = m.key.remoteJid;
      if (!groupJid || !groupJid.endsWith('@g.us')) return;
      if (!this.enabledGroups.has(groupJid)) return;
      const posterJid = m.key.participant || m.key.remoteJid;
      if (!posterJid) return;

      const isImage = !!msg.imageMessage;
      const isVideo = !!msg.videoMessage;
      const isSticker = !!msg.stickerMessage;
      const isVoice = !!msg.audioMessage && msg.audioMessage.ptt === true;
      const isAudio = !!msg.audioMessage && !msg.audioMessage.ptt;
      const isDoc = !!msg.documentMessage;
      const isGroupStatus = !!(msg.groupStatusMessage || msg.groupStatusMessageV2 || msg.groupStatusMentionMessage || msg.statusMentionMessage);

      let text = '';
      text += msg.conversation || '';
      text += msg.extendedTextMessage?.text || '';
      text += msg.imageMessage?.caption || '';
      text += msg.videoMessage?.caption || '';
      text += msg.documentMessage?.fileName || '';
      text += msg.documentMessage?.caption || '';
      text += msg.groupStatusMessage?.text || '';
      text += msg.groupStatusMessageV2?.text || '';
      text += msg.stickerMessage?.packName || '';
      const lower = text.toLowerCase();

      let reason = '';
      let shouldKick = false;

      // 1. Banned word in text / caption / filename
      const foundWord = this.bannedWords.find(w => lower.includes(w));
      if (foundWord) { shouldKick = true; reason = `Banned word: ${foundWord}`; }

      // 2. Link
      const linkMatch = lower.match(/https?:\/\/[^\s]+|www\.[^\s]+|t\.me\/[^\s]+|wa\.me\/[^\s]+|bit\.ly\/[^\s]+/);
      if (linkMatch && this.config.blockLinks) {
        shouldKick = true; reason = 'Link blocked';
        if (this.pornDomains.some(d => lower.includes(d))) reason = 'Porn / XXX Link';
      }

      // 3. Media - strict mode
      if (isImage && this.config.blockImages) { shouldKick = true; reason = 'Image blocked - Strict Mode'; }
      if (isVideo && this.config.blockVideos) { shouldKick = true; reason = 'Video blocked - Strict Mode'; }
      if (isSticker && this.config.blockStickers) { shouldKick = true; reason = 'Sticker blocked - Stickers hide porn'; }
      if (isVoice && this.config.blockVoice) { shouldKick = true; reason = 'Voice note blocked - Strict Mode'; }
      if (isAudio && this.config.blockAudio) { shouldKick = true; reason = 'Audio blocked - Strict Mode'; }
      if (isDoc && this.config.blockDocuments && foundWord) { shouldKick = true; reason = `Banned Document: ${foundWord}`; }

      // Group Status media always blocked if enabled
      if (isGroupStatus && (isImage || isVideo)) { shouldKick = true; reason = 'Media in Group Status'; }

      if (!shouldKick) return;

      const meta = await sock.groupMetadata(groupJid);
      const poster = meta.participants.find(p => p.id === posterJid);
      if (poster && (poster.admin === 'admin' || poster.admin === 'superadmin')) return;

      const botId = sock.user.id.split(':')[0];
      const bot = meta.participants.find(p => p.id.includes(botId));
      if (!bot || (bot.admin !== 'admin' && bot.admin !== 'superadmin')) return;

      const posterNum = posterJid.split('@')[0].split(':')[0];

      // 1. DELETE FOR EVERYONE INSTANTLY
      await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: false, id: m.key.id, participant: posterJid } });

      // 2. KICK INSTANTLY
      await sock.groupParticipantsUpdate(groupJid, [posterJid], 'remove');

      // 3. ANNOUNCE
      await sock.sendMessage(groupJid, {
        text: `🚨 *ANTI-CORRUPTION - KICKED*\n\n@${posterNum} posted banned content.\n✅ Deleted For Everyone\n✅ Kicked Instantly\n\nReason: ${reason}\nType: ${isImage?'Image':isVideo?'Video':isSticker?'Sticker':isVoice?'Voice Note':isAudio?'Audio':isDoc?'Document':linkMatch?'Link':'Text / Group Status'}\n\nZERO tolerance for Porn / XXX / Under 18 / Nudity / Scam.`,
        mentions: [posterJid]
      });

    } catch (e) { console.log('[ANTI-CORRUPTION ERROR]', e.message); }
  }
};
