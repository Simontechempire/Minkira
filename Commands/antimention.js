// antimention.js - FINAL
// Member mentions GROUP in his/her personal Status
// 1st time = Delete For Everyone + Warn
// 2nd time = Delete For Everyone + Kick Instantly
// Put in: plugins/antimention.js

module.exports = {
  name: 'antimention',
  enabledGroups: new Set(),
  warns: {}, // { "groupJid|userJid": 1 }

  // .antimention on / off / reset @user
  async command(sock, m, args, from) {
    if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: '❌ Use in group' });

    const sender = m.key.participant || m.key.remoteJid;
    const meta = await sock.groupMetadata(from);
    const me = meta.participants.find(p => p.id === sender);
    if (!me || (me.admin !== 'admin' && me.admin !== 'superadmin'))
      return sock.sendMessage(from, { text: '❌ Only admin' });

    if (args[0] === 'on') {
      this.enabledGroups.add(from);
      return sock.sendMessage(from, { text: '✅ *ANTI-MENTION ON*\n\nMember mentions group in his/her Status:\n1st time = Delete + Warn\n2nd time = Delete + Kick' });
    }
    if (args[0] === 'off') {
      this.enabledGroups.delete(from);
      return sock.sendMessage(from, { text: '❌ *ANTI-MENTION OFF*' });
    }
    if (args[0] === 'reset' && m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]) {
      const target = m.message.extendedTextMessage.contextInfo.mentionedJid[0];
      delete this.warns[`${from}|${target}`];
      return sock.sendMessage(from, { text: `✅ Warn cleared for @${target.split('@')[0]}`, mentions: [target] });
    }
    return sock.sendMessage(from, { text: 'Usage:\n.antimention on\n.antimention off\n.antimention reset @user' });
  },

  // RUN FIRST in messages.upsert
  async handle(sock, m) {
    try {
      const msg = m.message;
      if (!msg) return;

      // Detect Status Mention - Group mentioned in personal status
      // Baileys types: statusMentionMessage, groupStatusMentionMessage
      const isStatusMention = msg.statusMentionMessage || msg.groupStatusMentionMessage;
      if (!isStatusMention) return;

      // Group where mention was sent to
      const groupJid = m.key.remoteJid;
      if (!groupJid || !groupJid.endsWith('@g.us')) return;
      if (!this.enabledGroups.has(groupJid)) return;

      const posterJid = m.key.participant;
      if (!posterJid) return;
      const posterNum = posterJid.split('@')[0].split(':')[0];

      const meta = await sock.groupMetadata(groupJid);

      // Admins allowed
      const poster = meta.participants.find(p => p.id === posterJid);
      if (poster && (poster.admin === 'admin' || poster.admin === 'superadmin')) return;

      // Bot must be admin
      const botId = sock.user.id.split(':')[0];
      const bot = meta.participants.find(p => p.id.includes(botId));
      if (!bot || (bot.admin !== 'admin' && bot.admin !== 'superadmin')) {
        await sock.sendMessage(groupJid, { text: `⚠️ @${posterNum} mentioned group in Status, but I am NOT admin.`, mentions: [posterJid] });
        return;
      }

      // Warn counter
      const key = `${groupJid}|${posterJid}`;
      const warns = (this.warns[key] || 0) + 1;
      this.warns[key] = warns;

      // 1. DELETE FOR EVERYONE INSTANTLY - Always, both times
      await sock.sendMessage(groupJid, {
        delete: {
          remoteJid: groupJid,
          fromMe: false,
          id: m.key.id,
          participant: posterJid
        }
      });

      // 2. 1ST TIME = WARN ONLY
      if (warns === 1) {
        await sock.sendMessage(groupJid, {
          text: `⚠️ *ANTI-MENTION - WARNING 1/1*\n\n@${posterNum} mentioned this group in his/her Status.\n\n✅ Mention deleted for everyone\n⚠️ This is your ONLY warning.\n\nNext time you mention this group in your Status = You will be kicked instantly.\n\nDo NOT mention group in Status, it gets group banned.`,
          mentions: [posterJid]
        });
        return;
      }

      // 3. 2ND TIME = KICK INSTANTLY
      await sock.groupParticipantsUpdate(groupJid, [posterJid], 'remove');
      delete this.warns[key]; // reset after kick

      await sock.sendMessage(groupJid, {
        text: `🚨 *ANTI-MENTION - KICKED*\n\n@${posterNum} mentioned group in Status AGAIN.\n✅ Mention deleted for everyone\n✅ Kicked instantly\n\nReason: Warned 1 time before, still repeated.`,
        mentions: [posterJid]
      });

    } catch (err) {
      console.log('[ANTI-MENTION ERROR]', err.message);
    }
  }
};
