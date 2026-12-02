// Commands/ai.js - AI - Real Groq AI
// Needs: GROQ_API_KEY in config.js OR .env
// In config.js add: groqKey: "gsk_xxxx"
// Or in .env: GROQ_API_KEY=gsk_xxxx

const config = require("../config");

// ===== FANCY FONT KEYBOARD =====
function fancy(text, style = "bold") {
  if (!text) return text;
  const dBold = { "0": "𝟎", "1": "𝟏", "2": "𝟐", "3": "𝟑", "4": "𝟒", "5": "𝟓", "6": "𝟔", "7": "𝟕", "8": "𝟖", "9": "𝟗" };
  const dMono = { "0": "𝟶", "1": "𝟷", "2": "𝟸", "3": "𝟹", "4": "𝟺", "5": "𝟻", "6": "𝟼", "7": "𝟽", "8": "𝟾", "9": "𝟿" };
  const dDouble = { "0": "𝟘", "1": "𝟙", "2": "𝟚", "3": "𝟛", "4": "𝟜", "5": "𝟝", "6": "𝟞", "7": "𝟟", "8": "𝟠", "9": "𝟡" };
  return text.split("").map(ch => {
    if (/[0-9]/.test(ch)) {
      if (style === "mono") return dMono[ch];
      if (style === "double") return dDouble[ch];
      return dBold[ch] || ch;
    }
    if (!/[a-zA-Z]/.test(ch)) return ch;
    const base = ch.toLowerCase();
    const isUpper = ch !== base;
    const idx = base.charCodeAt(0) - 97;
    const offsets = { bold: [119808, 119834], italic: [119860, 119886], script: [119964, 119990], mono: [120016, 120042], double: [120068, 120094] };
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

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}
function getGroqKey() {
  return config.groqKey || config.GROQ_API_KEY || process.env.GROQ_API_KEY || "";
}
// Real Groq call - OpenAI compatible
async function groqChat(messages, model = "llama-3.3-70b-versatile") {
  const key = getGroqKey();
  if (!key) throw new Error("GROQ_API_KEY not set in config.js / .env");
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 2000 })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Groq error");
  return data.choices[0].message.content;
}
// Per-user chat memory - real
if (!global.__groqMemory) global.__groqMemory = new Map();
function getMemory(jid) {
  if (!global.__groqMemory.has(jid)) global.__groqMemory.set(jid, []);
  return global.__groqMemory.get(jid);
}

module.exports = {
  category: "AI",
  commands: {

    // 1 - AI: main Groq chat (remembers your chat)
    ai: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .ai What is Nigeria?\nAsk me anything`);
      await sock.sendPresenceUpdate("composing", msg.key.remoteJid);
      try {
        const jid = msg.key.remoteJid;
        const mem = getMemory(jid);
        mem.push({ role: "user", content: q });
        if (mem.length > 10) mem.splice(0, mem.length - 10);
        const answer = await groqChat([{ role: "system", content: "You are a helpful WhatsApp bot AI. Reply short, clear, and friendly. Use simple English unless user uses another language." }, ...mem]);
        mem.push({ role: "assistant", content: answer });
        await reply(sock, msg, `🤖 ${B("AI")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${B("AI Error:")} ${e.message}\n${I("Check GROQ_API_KEY in config.js")}`); }
    },

    // 2 - ASK: alias
    ask: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .ask How to cook rice?`);
      try {
        const answer = await groqChat([{ role: "user", content: q }]);
        await reply(sock, msg, `🤖 ${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 3 - GROQ: alias
    groq: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .groq Explain photosynthesis`);
      try {
        const answer = await groqChat([{ role: "user", content: q }]);
        await reply(sock, msg, `⚡ ${B("GROQ")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 4 - GPT: alias (still Groq, same engine)
    gpt: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .gpt Write a poem`);
      try {
        const answer = await groqChat([{ role: "user", content: q }]);
        await reply(sock, msg, `🤖 ${S("GPT")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 5 - CHAT: continuous chat - remembers
    chat: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .chat Hello, how are you?\nThis remembers your chat. Use .clearchat to reset`);
      try {
        const jid = msg.key.remoteJid;
        const mem = getMemory(jid);
        mem.push({ role: "user", content: q });
        const answer = await groqChat([{ role: "system", content: "You are a friendly WhatsApp AI. Remember what user said before." }, ...mem]);
        mem.push({ role: "assistant", content: answer });
        await reply(sock, msg, answer);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 6 - LLAMA: use llama model explicitly
    llama: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .llama What is AI?`);
      try {
        const answer = await groqChat([{ role: "user", content: q }], "llama-3.3-70b-versatile");
        await reply(sock, msg, `🦙 ${B("LLAMA")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 7 - AI FAST: use fast 8b model
    aifast: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .aifast Quick question`);
      try {
        const answer = await groqChat([{ role: "user", content: q }], "llama-3.1-8b-instant");
        await reply(sock, msg, `⚡ ${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 8 - CODE: code helper via Groq
    code: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .code Write JS function to reverse string`);
      try {
        const answer = await groqChat([{ role: "system", content: "You are a coding assistant. Give correct, working code. Explain briefly." }, { role: "user", content: q }]);
        await reply(sock, msg, `💻 ${D("CODE")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 9 - WRITE: writing helper
    write: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .write Essay about my school`);
      try {
        const answer = await groqChat([{ role: "system", content: "You are a writing assistant. Write clearly and well." }, { role: "user", content: q }]);
        await reply(sock, msg, `✍️ ${B("WRITE")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 10 - TRANSLATE AI: via Groq
    translateai: async (sock, msg, args) => {
      const lang = args[0];
      const text = args.slice(1).join(" ");
      if (!lang || !text) return reply(sock, msg, `Usage: .translateai French Hello how are you`);
      try {
        const answer = await groqChat([{ role: "user", content: `Translate this to ${lang}, only give the translation: ${text}` }]);
        await reply(sock, msg, `🌍 ${B("TRANSLATE")} to ${lang}:\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 11 - SUMMARIZE: summarize quoted text via Groq
    summarize: async (sock, msg) => {
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const text = quoted?.conversation || quoted?.extendedTextMessage?.text || msg.message?.extendedTextMessage?.text?.replace(".summarize", "").trim();
      if (!text) return reply(sock, msg, `Reply to a long message with .summarize`);
      try {
        const answer = await groqChat([{ role: "user", content: `Summarize this in short simple points: ${text}` }]);
        await reply(sock, msg, `📝 ${S("SUMMARY")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 12 - EXPLAIN: explain quoted / text
    explain: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .explain What is photosynthesis`);
      try {
        const answer = await groqChat([{ role: "user", content: `Explain simply like to a beginner: ${q}` }]);
        await reply(sock, msg, `💡 ${B("EXPLAIN")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 13 - HOMEWORK: homework helper
    homework: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .homework Solve 2x + 5 = 15`);
      try {
        const answer = await groqChat([{ role: "system", content: "You are a homework tutor. Show steps, don't just give answer." }, { role: "user", content: q }]);
        await reply(sock, msg, `📚 ${M("HOMEWORK")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 14 - STORY: story generator
    story: async (sock, msg, args) => {
      const q = args.join(" ") || "a brave boy in Lagos";
      try {
        const answer = await groqChat([{ role: "user", content: `Write a short interesting story about: ${q}` }]);
        await reply(sock, msg, `📖 ${B("STORY")}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 15 - JOKE AI: joke via Groq
    jokeai: async (sock, msg, args) => {
      const topic = args.join(" ") || "school";
      try {
        const answer = await groqChat([{ role: "user", content: `Tell a funny clean joke about ${topic}` }]);
        await reply(sock, msg, `😂 ${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 16 - CLEAR AI MEMORY: reset chat
    clearchat: async (sock, msg) => {
      global.__groqMemory.delete(msg.key.remoteJid);
      await reply(sock, msg, `🧹 ${B("AI chat memory cleared")}`);
    },

    // 17 - RESETAI alias
    resetai: async (sock, msg) => {
      global.__groqMemory.delete(msg.key.remoteJid);
      await reply(sock, msg, `🧹 ${S("AI reset")}`);
    },

    // 18 - AI IMAGE ANALYZE: describe quoted image - uses Groq text + caption (Groq vision not free, so we describe via user prompt)
    // Real: if user sends image with .aiimg + question, bot downloads image info and asks Groq about it via text prompt
    aiimg: async (sock, msg, args) => {
      const q = args.join(" ") || "Describe this image";
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Send / reply to an image with .aiimg What is in this image?`);
      const caption = img.caption || "";
      try {
        const answer = await groqChat([{ role: "user", content: `User sent an image with caption: "${caption}". User asks: ${q}. If you cannot see image, explain what you can infer and ask for more details.` }]);
        await reply(sock, msg, `🖼️ ${B("AI IMAGE")}\nCaption: ${caption}\n\n${answer}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },
  }
};
