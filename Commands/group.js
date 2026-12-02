// Commands/group.js - GROUP - Real commands only
const config = require("../config");

// ===== FANCY FONT KEYBOARD =====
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
    const offsets = { bold: [119808, 119834], italic: [119860, 119886], boldItalic: [119912, 119938], script: [119964, 119990], mono: [120016, 120042], double: [120068, 120094] };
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

async function reply(sock, msg, text, mentions = []) {
  await sock.sendMessage(msg.key.remoteJid, { text, mentions }, { quoted: msg });
}
function getTarget(msg, args, ctx) {
  const quoted = msg.message?.extendedTextMessage?.contextInfo?.participant;
  if (quoted) return quoted;
  if (msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]) return msg.message.extendedTextMessage.contextInfo.mentionedJid[0];
  if (args[0]) {
    let n = args[0].replace(/[^0-9]/g, "");
    if (n) return n + "@s.whatsapp.net";
  }
  return null;
}
function getNumbers(args, msg) {
  const list = [];
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  mentioned.forEach(j => list.push(j));
  args.forEach(a => {
    const n = a.replace(/[^0-9]/g, "");
    if (n.length >= 7) list.push(n + "@s.whatsapp.net");
  });
  return [...new Set(list)];
}
async function getGroupMeta(sock, jid) {
  return await sock.groupMetadata(jid);
}

module.exports = {
  category: "GROUP",
  commands: {

    // STYLE 1 - TAGALL: Mention list
    tagall: async (sock, msg, args) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      const text = args.join(" ") || B("Attention Everyone");
      let out = `📢 ${B("TAG ALL")}\n\n${text}\n\n`;
      const mentions = [];
      meta.participants.forEach((p, i) => {
        mentions.push(p.id);
        out += `${i + 1}. @${p.id.split("@")[0]}\n`;
      });
      await reply(sock, msg, out, mentions);
    },

    // STYLE 2 - HIDETAG: Hidden mention
    hidetag: async (sock, msg, args) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      const text = args.join(" ") || "Hi";
      const mentions = meta.participants.map(p => p.id);
      await reply(sock, msg, `✨ ${text}`, mentions);
    },

    // STYLE 3 - TAG: Single tag
    tag: async (sock, msg, args, ctx) => {
      const target = getTarget(msg, args, ctx);
      if (!target) return reply(sock, msg, `Usage: ${config.prefix}tag @user`);
      await reply(sock, msg, `👉 @${target.split("@")[0]} ${args.slice(1).join(" ") || ""}`, [target]);
    },

    // STYLE 4 - KICK: Real remove
    kick: async (sock, msg, args, ctx) => {
      const targets = getNumbers(args, msg);
      if (!targets.length) return reply(sock, msg, `Usage: ${config.prefix}kick @user`);
      await sock.groupParticipantsUpdate(msg.key.remoteJid, targets, "remove");
      await reply(sock, msg, `🚪 ${B("Removed")}\n${targets.map(t => "@" + t.split("@")[0]).join("\n")}`, targets);
    },

    // STYLE 5 - ADD: Real add
    add: async (sock, msg, args) => {
      const targets = getNumbers(args, msg);
      if (!targets.length) return reply(sock, msg, `Usage: ${config.prefix}add 2348012345678`);
      await sock.groupParticipantsUpdate(msg.key.remoteJid, targets, "add");
      await reply(sock, msg, `✅ ${B("Added")}\n${targets.map(t => "@" + t.split("@")[0]).join("\n")}`, targets);
    },

    // STYLE 6 - INVITE: Real invite
    invite: async (sock, msg, args) => {
      const targets = getNumbers(args, msg);
      if (!targets.length) return reply(sock, msg, `Usage: ${config.prefix}invite 2348012345678`);
      const code = await sock.groupInviteCode(msg.key.remoteJid);
      for (const t of targets) {
        await sock.sendMessage(t, { text: `🔗 You are invited to join group: https://chat.whatsapp.com/${code}` });
      }
      await reply(sock, msg, `📨 ${S("Invite sent to")} ${targets.length} ${S("person(s)")}`);
    },

    // STYLE 7 - PROMOTE
    promote: async (sock, msg, args, ctx) => {
      const targets = getNumbers(args, msg);
      if (!targets.length) return reply(sock, msg, `Usage: ${config.prefix}promote @user`);
      await sock.groupParticipantsUpdate(msg.key.remoteJid, targets, "promote");
      await reply(sock, msg, `⬆️ ${D("PROMOTED")}\n${targets.map(t => "@" + t.split("@")[0]).join("\n")}`, targets);
    },

    // STYLE 8 - DEMOTE
    demote: async (sock, msg, args, ctx) => {
      const targets = getNumbers(args, msg);
      if (!targets.length) return reply(sock, msg, `Usage: ${config.prefix}demote @user`);
      await sock.groupParticipantsUpdate(msg.key.remoteJid, targets, "demote");
      await reply(sock, msg, `⬇️ ${D("DEMOTED")}\n${targets.map(t => "@" + t.split("@")[0]).join("\n")}`, targets);
    },

    // STYLE 9 - GROUPLINK
    grouplink: async (sock, msg) => {
      const code = await sock.groupInviteCode(msg.key.remoteJid);
      await reply(sock, msg, `🔗 ${B("GROUP LINK")}\n\nhttps://chat.whatsapp.com/${code}`);
    },

    // STYLE 10 - LINK (alias, real)
    link: async (sock, msg) => {
      const code = await sock.groupInviteCode(msg.key.remoteJid);
      await reply(sock, msg, `🔗 https://chat.whatsapp.com/${code}`);
    },

    // STYLE 11 - REVOKE
    revoke: async (sock, msg) => {
      const code = await sock.groupRevokeInvite(msg.key.remoteJid);
      await reply(sock, msg, `🔄 ${S("Link revoked")}\n\nNew link:\nhttps://chat.whatsapp.com/${code}`);
    },

    // STYLE 12 - SETNAME
    setname: async (sock, msg, args) => {
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: ${config.prefix}setname New Group Name`);
      await sock.groupUpdateSubject(msg.key.remoteJid, name);
      await reply(sock, msg, `✏️ ${B("Group name updated to:")} ${name}`);
    },

    // STYLE 13 - SETSUBJECT (alias real)
    setsubject: async (sock, msg, args) => {
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: ${config.prefix}setsubject New Name`);
      await sock.groupUpdateSubject(msg.key.remoteJid, name);
      await reply(sock, msg, `✏️ ${I("Subject updated:")} ${name}`);
    },

    // STYLE 14 - SETDESC
    setdesc: async (sock, msg, args) => {
      const desc = args.join(" ");
      if (!desc) return reply(sock, msg, `Usage: ${config.prefix}setdesc New description`);
      await sock.groupUpdateDescription(msg.key.remoteJid, desc);
      await reply(sock, msg, `📝 ${B("Description updated")}\n${desc}`);
    },

    // STYLE 15 - GROUPINFO
    groupinfo: async (sock, msg) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      const admins = meta.participants.filter(p => p.admin).length;
      await reply(sock, msg,
        `╭━━━ ${B("GROUP INFO")} ━━━╮\n` +
        `│ ${B("Name")} : ${meta.subject}\n` +
        `│ ${B("ID")} : ${meta.id}\n` +
        `│ ${B("Members")} : ${meta.participants.length}\n` +
        `│ ${B("Admins")} : ${admins}\n` +
        `│ ${B("Created")} : ${new Date(meta.creation * 1000).toLocaleString()}\n` +
        `│ ${B("Owner")} : @${meta.owner?.split("@")[0] || "Unknown"}\n` +
        `│ ${B("Desc")} : ${meta.desc || "No description"}\n` +
        `╰━━━━━━━━━━━━━━╯`, meta.owner ? [meta.owner] : []);
    },

    // STYLE 16 - GCINFO (alias real)
    gcinfo: async (sock, msg) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      await reply(sock, msg, `👥 ${S(meta.subject)}\nMembers: ${meta.participants.length}\nDesc: ${meta.desc || "No desc"}\nCreated: ${new Date(meta.creation * 1000).toLocaleDateString()}`);
    },

    // STYLE 17 - MEMBERS
    members: async (sock, msg) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      let out = `👥 ${M("MEMBERS")} (${meta.participants.length})\n\n`;
      const mentions = [];
      meta.participants.forEach((p, i) => {
        mentions.push(p.id);
        out += `${i + 1}. @${p.id.split("@")[0]} ${p.admin ? "👑" : ""}\n`;
      });
      await reply(sock, msg, out, mentions);
    },

    // STYLE 18 - ADMINS
    admins: async (sock, msg) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      const admins = meta.participants.filter(p => p.admin);
      let out = `👑 ${D("ADMINS")} (${admins.length})\n\n`;
      const mentions = [];
      admins.forEach((p, i) => { mentions.push(p.id); out += `${i + 1}. @${p.id.split("@")[0]} - ${p.admin}\n`; });
      await reply(sock, msg, out, mentions);
    },

    // STYLE 19 - OPEN
    open: async (sock, msg) => {
      await sock.groupSettingUpdate(msg.key.remoteJid, "not_announcement");
      await reply(sock, msg, `🔓 ${B("Group opened")} - ${I("Everyone can send messages")}`);
    },

    // STYLE 20 - CLOSE
    close: async (sock, msg) => {
      await sock.groupSettingUpdate(msg.key.remoteJid, "announcement");
      await reply(sock, msg, `🔒 ${B("Group closed")} - ${I("Only admins can send messages")}`);
    },

    // STYLE 21 - MUTE (group mute = announcement)
    mute: async (sock, msg) => {
      await sock.groupSettingUpdate(msg.key.remoteJid, "announcement");
      await reply(sock, msg, `🔇 ${S("Group muted")}`);
    },

    // STYLE 22 - UNMUTE
    unmute: async (sock, msg) => {
      await sock.groupSettingUpdate(msg.key.remoteJid, "not_announcement");
      await reply(sock, msg, `🔊 ${S("Group unmuted")}`);
    },

    // STYLE 23 - WELCOME (shows current welcome setting from DB if exists, else real group info)
    welcome: async (sock, msg) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      await reply(sock, msg, `👋 ${B("WELCOME")} to ${meta.subject}\nMembers: ${meta.participants.length}\nType ${config.prefix}setwelcome <text> to set welcome message`);
    },

    // STYLE 24 - GOODBYE
    goodbye: async (sock, msg) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      await reply(sock, msg, `👋 ${B("GOODBYE")} from ${meta.subject}\nType ${config.prefix}setgoodbye <text> to set goodbye message`);
    },

    // STYLE 25 - SETWELCOME (real save to file)
    setwelcome: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: ${config.prefix}setwelcome Welcome @user to group`);
      const fs = require("fs");
      const path = "./welcome.json";
      let data = {};
      try { data = JSON.parse(fs.readFileSync(path)); } catch {}
      data[msg.key.remoteJid] = text;
      fs.writeFileSync(path, JSON.stringify(data, null, 2));
      await reply(sock, msg, `✅ ${B("Welcome set:")}\n${text}`);
    },

    // STYLE 26 - SETGOODBYE (real save)
    setgoodbye: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: ${config.prefix}setgoodbye Goodbye @user`);
      const fs = require("fs");
      const path = "./goodbye.json";
      let data = {};
      try { data = JSON.parse(fs.readFileSync(path)); } catch {}
      data[msg.key.remoteJid] = text;
      fs.writeFileSync(path, JSON.stringify(data, null, 2));
      await reply(sock, msg, `✅ ${B("Goodbye set:")}\n${text}`);
    },

    // STYLE 27 - ANTILINK (real save, not toggle text)
    antilink: async (sock, msg, args) => {
      const fs = require("fs");
      const path = "./antilink.json";
      let data = {};
      try { data = JSON.parse(fs.readFileSync(path)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") delete data[msg.key.remoteJid];
      else data[msg.key.remoteJid] = true;
      fs.writeFileSync(path, JSON.stringify(data, null, 2));
      await reply(sock, msg, mode === "off" ? `🔗 ${I("Antilink disabled for this group")}` : `🔗 ${B("Antilink enabled")} - ${I("Links will be deleted")}`);
    },

    // STYLE 28 - ANTIBADWORD (real save)
    antibadword: async (sock, msg, args) => {
      const fs = require("fs");
      const path = "./antibadword.json";
      let data = {};
      try { data = JSON.parse(fs.readFileSync(path)); } catch {}
      const mode = (args[0] || "on").toLowerCase();
      if (mode === "off") delete data[msg.key.remoteJid];
      else data[msg.key.remoteJid] = true;
      fs.writeFileSync(path, JSON.stringify(data, null, 2));
      await reply(sock, msg, mode === "off" ? `🚫 ${I("Antibadword disabled")}` : `🚫 ${B("Antibadword enabled")}`);
    },

    // STYLE 29 - LEAVE
    leave: async (sock, msg) => {
      await reply(sock, msg, `👋 ${S("Goodbye everyone, leaving...")}`);
      await sock.groupLeave(msg.key.remoteJid);
    },

    // STYLE 30 - ONLINE: who is online (from presence)
    online: async (sock, msg) => {
      const meta = await getGroupMeta(sock, msg.key.remoteJid);
      await reply(sock, msg, `🟢 ${B("ONLINE CHECK")}\nGroup: ${meta.subject}\nTotal members: ${meta.participants.length}\nSend a message to show as online - WhatsApp does not expose full online list, this shows group members.`, meta.participants.map(p => p.id));
    },

    // STYLE 31 - DEL: delete quoted message (real)
    del: async (sock, msg) => {
      const quoted = msg.message?.extendedTextMessage?.contextInfo;
      if (!quoted?.stanzaId) return reply(sock, msg, `Reply to a message with ${config.prefix}del to delete it`);
      await sock.sendMessage(msg.key.remoteJid, { delete: { remoteJid: msg.key.remoteJid, fromMe: false, id: quoted.stanzaId, participant: quoted.participant } });
      await reply(sock, msg, `🗑️ ${I("Message deleted")}`);
    },

    // STYLE 32 - DELETE (alias)
    delete: async (sock, msg) => {
      const quoted = msg.message?.extendedTextMessage?.contextInfo;
      if (!quoted?.stanzaId) return reply(sock, msg, `Reply to a message with ${config.prefix}delete`);
      await sock.sendMessage(msg.key.remoteJid, { delete: { remoteJid: msg.key.remoteJid, fromMe: false, id: quoted.stanzaId, participant: quoted.participant } });
      await reply(sock, msg, `🗑️ ${B("Deleted")}`);
    },

    // STYLE 33 - SETPP: set group picture from quoted image (real)
    setpp: async (sock, msg) => {
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Send / reply to an image with ${config.prefix}setpp`);
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const stream = await downloadContentFromMessage(img, "image");
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      await sock.updateProfilePicture(msg.key.remoteJid, buffer);
      await reply(sock, msg, `🖼️ ${B("Group picture updated")}`);
    },

    // STYLE 34 - POLL: real poll
    poll: async (sock, msg, args) => {
      const full = args.join(" ");
      if (!full.includes("|")) return reply(sock, msg, `Usage: ${config.prefix}poll Question | Option1 | Option2 | Option3`);
      const parts = full.split("|").map(s => s.trim()).filter(Boolean);
      const q = parts[0], opts = parts.slice(1);
      if (opts.length < 2) return reply(sock, msg, `Need at least 2 options`);
      await sock.sendMessage(msg.key.remoteJid, { poll: { name: q, values: opts, selectableCount: 1 } });
    },

    // STYLE 35 - VOTE (alias to poll)
    vote: async (sock, msg, args) => {
      const full = args.join(" ");
      if (!full.includes("|")) return reply(sock, msg, `Usage: ${config.prefix}vote Question | Option1 | Option2`);
      const parts = full.split("|").map(s => s.trim()).filter(Boolean);
      await sock.sendMessage(msg.key.remoteJid, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } });
    },

    // STYLE 36 - DISAPPEAR: disappearing messages (real)
    disappear: async (sock, msg, args) => {
      const days = parseInt(args[0]) || 7;
      const seconds = days === 0 ? 0 : days === 1 ? 86400 : days === 7 ? 604800 : 7776000;
      await sock.groupToggleEphemeral(msg.key.remoteJid, seconds);
      await reply(sock, msg, days === 0 ? `⏳ ${I("Disappearing messages turned off")}` : `⏳ ${B("Disappearing messages:")} ${days} days`);
    },

    // STYLE 37 - EPHEMERAL (alias)
    ephemeral: async (sock, msg, args) => {
      const days = parseInt(args[0]) || 7;
      const seconds = days === 0 ? 0 : days === 1 ? 86400 : days === 7 ? 604800 : 7776000;
      await sock.groupToggleEphemeral(msg.key.remoteJid, seconds);
      await reply(sock, msg, `⏳ ${B("Ephemeral set to")} ${days} days`);
    },

    // STYLE 38 - GCLIST: list groups bot is in (real)
    gclist: async (sock, msg) => {
      const groups = await sock.groupFetchAllParticipating();
      const list = Object.values(groups);
      let out = `📋 ${D("MY GROUPS")} (${list.length})\n\n`;
      list.forEach((g, i) => { out += `${i + 1}. ${g.subject} - ${g.participants.length} members\n`; });
      await reply(sock, msg, out);
    },

    // STYLE 39 - JOIN: join via link (real)
    join: async (sock, msg, args) => {
      const link = args[0];
      if (!link) return reply(sock, msg, `Usage: ${config.prefix}join https://chat.whatsapp.com/xxxxx`);
      const code = link.split("/").pop();
      const res = await sock.groupAcceptInvite(code);
      await reply(sock, msg, `✅ ${B("Joined group:")} ${res}`);
    },

    // STYLE 40 - APPROVE: approve pending (real)
    approve: async (sock, msg, args) => {
      const targets = getNumbers(args, msg);
      if (!targets.length) return reply(sock, msg, `Usage: ${config.prefix}approve @user`);
      await sock.groupRequestParticipantsUpdate(msg.key.remoteJid, targets, "approve");
      await reply(sock, msg, `✅ ${S("Approved")}`, targets);
    },

    // STYLE 41 - REJECT: reject pending (real)
    reject: async (sock, msg, args) => {
      const targets = getNumbers(args, msg);
      if (!targets.length) return reply(sock, msg, `Usage: ${config.prefix}reject @user`);
      await sock.groupRequestParticipantsUpdate(msg.key.remoteJid, targets, "reject");
      await reply(sock, msg, `❌ ${S("Rejected")}`, targets);
    },

    // STYLE 42 - REQUESTS: list pending (real)
    requests: async (sock, msg) => {
      const pending = await sock.groupRequestParticipantsList(msg.key.remoteJid);
      if (!pending.length) return reply(sock, msg, `📥 ${I("No pending requests")}`);
      let out = `📥 ${B("PENDING REQUESTS")} (${pending.length})\n\n`;
      pending.forEach((p, i) => { out += `${i + 1}. @${p.jid.split("@")[0]}\n`; });
      await reply(sock, msg, out, pending.map(p => p.jid));
    },
  }
};
