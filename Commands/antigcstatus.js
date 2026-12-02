// antigcstatus.js - FINAL
// If NON-ADMIN posts in Group Status -> Delete For Everyone + Kick Instantly
// Put in: plugins/antigcstatus.js

module.exports = {
  name: 'antigcstatus',
  enabledGroups: new Set(), // groups where it is ON

  // .antigcstatus on / off
  async command(sock, m, args, from) {
    if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: '❌ Use in group' });

    const sender = m.key.participant || m.key.remoteJid;
    const meta = await sock.groupMetadata(from);
    const me = meta.participants.find(p => p.id === sender);
    if (!me || (me.admin !== 'admin' && me.admin !== 'superadmin'))
      return sock.sendMessage(from, { text: '❌ Only admin can use this' });

    if (args[0] === 'on') {
      this.enabledGroups.add(from);
      return sock.sendMessage(from, { text: '✅ *ANTI-GC-STATUS ON*\n\nNon-admin posts Group Status = Deleted For Everyone + Kicked Instantly' });
    }
    if (args[0] === 'off') {
      this.enabledGroups.delete(from);
      return sock.sendMessage(from, { text: '❌ *ANTI-GC-STATUS OFF*' });
    }
    return sock.sendMessage(from, { text: 'Usage:\n.antigcstatus on\n.antigcstatus off' });
  },

  // RUN THIS FIRST in messages.upsert
  async handle(sock, m) {
    try {
      const msg = m.message;
      if (!msg) return;

      // Detect Group Status only
      const isGroupStatus = msg.groupStatusMessage || msg.groupStatusMessageV2 || msg.groupStatusMentionMessage || msg.statusMentionMessage;
      if (!isGroupStatus) return;

      const groupJid = m.key.remoteJid;
      if (!groupJid || !groupJid.endsWith('@g.us')) return;
      if (!this.enabledGroups.has(groupJid)) return;

      const posterJid = m.key.participant;
      if (!posterJid) return;
      const posterNum = posterJid.split('@')[0].split(':')[0];

      // Get group metadata
      const meta = await sock.groupMetadata(groupJid);

      // 1. IF ADMIN -> ALLOW, DO NOTHING
      const poster = meta.participants.find(p => p.id === posterJid);
      if (poster && (poster.admin === 'admin' || poster.admin === 'superadmin')) return;

      // 2. CHECK BOT IS ADMIN - else cannot delete/kick
      const botId = sock.user.id.split(':')[0];
      const bot = meta.participants.find(p => p.id.includes(botId));
      if (!bot || (bot.admin !== 'admin' && bot.admin !== 'superadmin')) {
        await sock.sendMessage(groupJid, { text: `⚠️ @${posterNum} posted Group Status, but I am NOT admin. Make me admin!`, mentions: [posterJid] });
        return;
      }

      // 3. DELETE FOR EVERYONE INSTANTLY
      // Group Status is a group message, so admin delete works
      await sock.sendMessage(groupJid, {
        delete: {
          remoteJid: groupJid,
          fromMe: false,
          id: m.key.id,
          participant: posterJid
        }
      });

      // 4. KICK INSTANTLY
      await sock.groupParticipantsUpdate(groupJid, [posterJid], 'remove');

      // 5. ANNOUNCE
      await sock.sendMessage(groupJid, {
        text: `🚨 *ANTI-GC-STATUS*\n\n@${posterNum} posted Group Status\n✅ Deleted For Everyone\n✅ Kicked Instantly`,
        mentions: [posterJid]
      });

    } catch (err) {
      console.log('[ANTI-GC-STATUS ERROR]', err.message);
    }
  }
};
