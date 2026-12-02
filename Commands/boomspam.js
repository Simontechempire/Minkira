// Commands/boomspam.js - ONE FILE - .boom + .spam + .hidetag - ANY NUMBER
async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

async function doBoomSpam(sock, msg, args) {
  const jid = msg.key.remoteJid;
  if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");

  const sender = msg.key.participant || msg.key.remoteJid;
  try {
    const meta = await sock.groupMetadata(jid);
    const me = meta.participants.find(p => p.id === sender);
    if (!me?.admin) return reply(sock, msg, "❌ Only admin can use this");
  } catch {}

  // .boom 100 hello OR .spam 50 hello - ANY NUMBER
  const count = parseInt(args[0]);
  if (!count || isNaN(count)) return reply(sock, msg, "Usage:\n.boom 5 hello\n.spam 100 hello\n.spam 1000 hello");
  if (count < 1) return reply(sock, msg, "❌ Count must be 1 or more");

  const text = args.slice(1).join(" ");
  if (!text) return reply(sock, msg, "Usage:\n.boom 100 hello\n.spam 100 hello");

  const meta = await sock.groupMetadata(jid);
  const mentions = meta.participants.map(p => p.id);

  for (let i = 0; i < count; i++) {
    await sock.sendMessage(jid, { text: text, mentions: mentions });
    await new Promise(r => setTimeout(r, 300));
  }
}

async function doHidetag(sock, msg, args) {
  const jid = msg.key.remoteJid;
  if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");

  const sender = msg.key.participant || msg.key.remoteJid;
  try {
    const meta = await sock.groupMetadata(jid);
    const me = meta.participants.find(p => p.id === sender);
    if (!me?.admin) return reply(sock, msg, "❌ Only admin can use .hidetag");
  } catch {}

  // .hidetag hello everyone - 1x message, tags all hidden
  const text = args.join(" ");
  if (!text) return reply(sock, msg, "Usage: .hidetag hello everyone");

  const meta = await sock.groupMetadata(jid);
  const mentions = meta.participants.map(p => p.id);

  await sock.sendMessage(jid, { text: text, mentions: mentions });
}

module.exports = {
  category: "BOOM / SPAM / HIDETAG",
  commands: {
    boom: async (sock, msg, args) => { await doBoomSpam(sock, msg, args); },
    spam: async (sock, msg, args) => { await doBoomSpam(sock, msg, args); },
    hidetag: async (sock, msg, args) => { await doHidetag(sock, msg, args); },
    // alias - same as hidetag
    htag: async (sock, msg, args) => { await doHidetag(sock, msg, args); },
    tagall: async (sock, msg, args) => { await doHidetag(sock, msg, args); },
  }
};
