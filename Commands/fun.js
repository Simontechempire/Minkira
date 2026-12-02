// Commands/fun.js - FUN - Real Fun Commands
// APIs: JokeAPI, UselessFacts, Meme-API, Quotable - all free, no key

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
function getTargetName(msg, args) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (ctx?.mentionedJid?.[0]) return ctx.mentionedJid[0].split("@")[0];
  if (ctx?.participant) return ctx.participant.split("@")[0];
  if (args[0]) return args[0].replace(/[^0-9a-zA-Z]/g, "");
  return (msg.key.participant || msg.key.remoteJid).split("@")[0];
}
function hashPercent(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % 101;
}

module.exports = {
  category: "FUN",
  commands: {

    // 1 - JOKE: real JokeAPI
    joke: async (sock, msg) => {
      const res = await fetch("https://v2.jokeapi.dev/joke/Any?blacklistFlags=nsfw,racist,sexist,explicit&type=single");
      const j = await res.json();
      await reply(sock, msg, `😂 ${B("JOKE")}\n\n${j.joke || "No joke found"}`);
    },

    // 2 - JOKE2: two-part joke
    joke2: async (sock, msg) => {
      const res = await fetch("https://v2.jokeapi.dev/joke/Any?blacklistFlags=nsfw,racist,sexist,explicit&type=twopart");
      const j = await res.json();
      await reply(sock, msg, `😂 ${S("JOKE")}\n\n${j.setup}\n\n${j.delivery}`);
    },

    // 3 - DARK JOKE: real JokeAPI dark
    darkjoke: async (sock, msg) => {
      const res = await fetch("https://v2.jokeapi.dev/joke/Dark?blacklistFlags=nsfw,racist,sexist,explicit&type=single");
      const j = await res.json();
      await reply(sock, msg, `🌑 ${B("DARK JOKE")}\n\n${j.joke}`);
    },

    // 4 - MEME: real meme-api
    meme: async (sock, msg) => {
      const res = await fetch("https://meme-api.com/gimme");
      const j = await res.json();
      if (!j.url) return reply(sock, msg, `❌ No meme found`);
      await sock.sendMessage(msg.key.remoteJid, { image: { url: j.url }, caption: `😂 ${B("MEME")}\n${j.title}\n👍 ${j.ups} upvotes` }, { quoted: msg });
    },

    // 5 - MEMES: 3 memes
    memes: async (sock, msg) => {
      const res = await fetch("https://meme-api.com/gimme/3");
      const j = await res.json();
      for (const m of (j.memes || []).slice(0, 3)) {
        await sock.sendMessage(msg.key.remoteJid, { image: { url: m.url }, caption: `😂 ${m.title}` });
      }
    },

    // 6 - FACT: real UselessFacts
    fact: async (sock, msg) => {
      const res = await fetch("https://uselessfacts.jsph.pl/api/v2/facts/random");
      const j = await res.json();
      await reply(sock, msg, `🧠 ${B("FACT")}\n\n${j.text}`);
    },

    // 7 - FACTS: alias
    facts: async (sock, msg) => {
      const res = await fetch("https://uselessfacts.jsph.pl/api/v2/facts/random");
      const j = await res.json();
      await reply(sock, msg, `🧠 ${D("DID YOU KNOW?")}\n\n${j.text}`);
    },

    // 8 - QUOTE: real Quotable
    quote: async (sock, msg) => {
      const res = await fetch("https://api.quotable.io/random");
      const j = await res.json();
      await reply(sock, msg, `💬 ${B("QUOTE")}\n\n"${j.content}"\n\n— ${j.author}`);
    },

    // 9 - QUOTES alias
    quotes: async (sock, msg) => {
      const res = await fetch("https://api.quotable.io/random");
      const j = await res.json();
      await reply(sock, msg, `💬 ${S(j.content)}\n\n— ${j.author}`);
    },

    // 10 - 8BALL: real random answer from list (not fake API)
    eightball: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .8ball Will I pass?`);
      const answers = ["Yes ✅", "No ❌", "Maybe 🤔", "Definitely 💯", "Ask again later 🔮", "Without a doubt! 🔥", "Don't count on it 😅", "It is certain ✨", "Very doubtful 😬", "Yes, in time ⏳"];
      const pick = answers[Math.floor(Math.random() * answers.length)];
      await reply(sock, msg, `🎱 ${B("8BALL")}\nQ: ${q}\nA: ${pick}`);
    },

    // 11 - 8BALL alias
    ball: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .ball Am I smart?`);
      const answers = ["Yes ✅", "No ❌", "Maybe 🤔", "Definitely 💯", "Ask again 🔮"];
      await reply(sock, msg, `🎱 ${answers[Math.floor(Math.random() * answers.length)]}`);
    },

    // 12 - SHIP: real hash-based (same names = same % every time)
    ship: async (sock, msg, args) => {
      const ctx = msg.message?.extendedTextMessage?.contextInfo;
      const mentioned = ctx?.mentionedJid || [];
      let name1, name2;
      if (mentioned.length >= 2) { name1 = mentioned[0].split("@")[0]; name2 = mentioned[1].split("@")[0]; }
      else if (mentioned.length === 1) { name1 = (msg.key.participant || msg.key.remoteJid).split("@")[0]; name2 = mentioned[0].split("@")[0]; }
      else if (args.length >= 2) { name1 = args[0]; name2 = args[1]; }
      else return reply(sock, msg, `Usage: .ship @user1 @user2\nOr .ship John Mary`);
      const pct = hashPercent(name1 + name2);
      const bar = "❤️".repeat(Math.ceil(pct / 20)) + "🤍".repeat(5 - Math.ceil(pct / 20));
      const verdict = pct >= 80 ? "Perfect match! 💍" : pct >= 60 ? "Good match! 💕" : pct >= 40 ? "Maybe... 🤔" : "Not really 😅";
      await reply(sock, msg, `💘 ${B("SHIP")}\n\n@${name1} ❤️ @${name2}\n\n${bar} ${pct}%\n\n${verdict}`);
    },

    // 13 - LOVE: love % (hash-based)
    love: async (sock, msg, args) => {
      const name = getTargetName(msg, args);
      const me = (msg.key.participant || msg.key.remoteJid).split("@")[0];
      const pct = hashPercent(me + name);
      await reply(sock, msg, `💖 ${B("LOVE METER")}\nYou ❤️ @${name}\n\n${pct}%\n${pct >= 70 ? "True love! 💍" : pct >= 40 ? "Could work 💕" : "Just friends 😅"}`);
    },

    // 14 - GAY: gay % (hash-based, same every time)
    gay: async (sock, msg, args) => {
      const name = getTargetName(msg, args);
      const pct = hashPercent(name + "gay");
      await reply(sock, msg, `🏳️‍🌈 ${B("GAY METER")}\n@${name} is ${pct}% gay 😂`);
    },

    // 15 - STUPID: stupid % (hash)
    stupid: async (sock, msg, args) => {
      const name = getTargetName(msg, args);
      const pct = hashPercent(name + "stupid");
      await reply(sock, msg, `🤪 ${B("STUPID METER")}\n@${name} is ${pct}% stupid 😂`);
    },

    // 16 - SMART: smart %
    smart: async (sock, msg, args) => {
      const name = getTargetName(msg, args);
      const pct = hashPercent(name + "smart");
      await reply(sock, msg, `🧠 ${B("SMART METER")}\n@${name} is ${pct}% smart ✨`);
    },

    // 17 - BEAUTIFUL: beauty %
    beautiful: async (sock, msg, args) => {
      const name = getTargetName(msg, args);
      const pct = hashPercent(name + "beautiful");
      await reply(sock, msg, `😍 ${B("BEAUTY METER")}\n@${name} is ${pct}% beautiful ✨`);
    },

    // 18 - COINFLIP: real random
    coinflip: async (sock, msg) => {
      const result = Math.random() < 0.5 ? "Heads 🪙" : "Tails 🪙";
      await reply(sock, msg, `🪙 ${B("COINFLIP")}\n\n${result}`);
    },

    // 19 - DICE: real random dice
    dice: async (sock, msg) => {
      const roll = Math.floor(Math.random() * 6) + 1;
      const faces = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
      await reply(sock, msg, `🎲 ${B("DICE")}\n\n${faces[roll]} You rolled ${roll}`);
    },

    // 20 - ROLL: roll with max
    roll: async (sock, msg, args) => {
      const max = parseInt(args[0]) || 100;
      const roll = Math.floor(Math.random() * max) + 1;
      await reply(sock, msg, `🎲 ${B("ROLL")} 1-${max}\n\nYou got: ${B(String(roll))}`);
    },

    // 21 - TRUTH: real truth list
    truth: async (sock, msg) => {
      const truths = [
        "What is your biggest secret?",
        "Who is your crush?",
        "What is the most embarrassing thing you did?",
        "Have you ever lied to your best friend?",
        "What is one thing you hate about yourself?",
        "Who was your first crush?",
        "Have you ever cheated in an exam?",
        "What is your biggest fear?",
        "Have you ever stolen something?",
        "What is the worst lie you told your parents?"
      ];
      await reply(sock, msg, `😇 ${S("TRUTH")}\n\n${truths[Math.floor(Math.random() * truths.length)]}`);
    },

    // 22 - DARE: real dare list
    dare: async (sock, msg) => {
      const dares = [
        "Send 'I love you' to the last person you chatted with",
        "Dance for 10 seconds and send video",
        "Change your profile pic to a funny face for 1 hour",
        "Text your crush 'Hi' right now",
        "Sing a song and send voice note",
        "Do 10 push-ups",
        "Send a selfie with a funny face",
        "Call your best friend and say you miss them",
        "Eat a spoon of pepper (if you dare)",
        "Speak in a funny accent for next 5 messages"
      ];
      await reply(sock, msg, `😈 ${B("DARE")}\n\n${dares[Math.floor(Math.random() * dares.length)]}`);
    },

    // 23 - RIDDLE: real riddle list with answer hidden? We give riddle, user asks .riddleanswer
    riddle: async (sock, msg) => {
      const riddles = [
        { q: "What has keys but can't open locks?", a: "A piano" },
        { q: "What has a face and two hands but no arms or legs?", a: "A clock" },
        { q: "What gets wetter the more it dries?", a: "A towel" },
        { q: "What has a neck but no head?", a: "A bottle" },
        { q: "What can you catch but never throw?", a: "A cold" },
        { q: "What has many teeth but can't bite?", a: "A comb" },
        { q: "What goes up but never comes down?", a: "Your age" },
        { q: "What has one eye but can't see?", a: "A needle" }
      ];
      const r = riddles[Math.floor(Math.random() * riddles.length)];
      if (!global.__riddle) global.__riddle = new Map();
      global.__riddle.set(msg.key.remoteJid, r.a);
      await reply(sock, msg, `🧩 ${D("RIDDLE")}\n\n${r.q}\n\nReply .riddleanswer to see answer`);
    },

    // 24 - RIDDLEANSWER
    riddleanswer: async (sock, msg) => {
      const ans = global.__riddle?.get(msg.key.remoteJid);
      if (!ans) return reply(sock, msg, `No riddle yet. Use .riddle first`);
      await reply(sock, msg, `🧩 ${B("RIDDLE ANSWER")}\n\n${ans}`);
    },

    // 25 - PICKUP: pickup line (real list)
    pickup: async (sock, msg) => {
      const lines = [
        "Are you WiFi? Because I'm really feeling the connection.",
        "Do you have a map? I keep getting lost in your eyes.",
        "Are you a magician? Because whenever I look at you, everyone else disappears.",
        "Is your name Google? Because you have everything I've been searching for.",
        "Are you tired? Because you've been running through my mind all day."
      ];
      await reply(sock, msg, `💘 ${B("PICKUP LINE")}\n\n${lines[Math.floor(Math.random() * lines.length)]}`);
    },

    // 26 - COMPLIMENT: real compliment
    compliment: async (sock, msg, args) => {
      const name = getTargetName(msg, args);
      const comps = ["You have a great smile 😊", "You are really smart 🧠", "You make everyone happy ✨", "You are so kind 💖", "You look amazing today 😍", "You are a great friend 🤝"];
      await reply(sock, msg, `💖 ${B("COMPLIMENT")} for @${name}\n\n${comps[Math.floor(Math.random() * comps.length)]}`);
    },

    // 27 - INSULT: playful roast (clean)
    roast: async (sock, msg, args) => {
      const name = getTargetName(msg, args);
      const roasts = [
        "You are so slow, you make a snail look fast 🐌",
        "Your brain is like WiFi - weak signal 😂",
        "You are the reason the instructions have pictures 📖",
        "If laziness was a job, you'd be CEO 😴",
        "You have the personality of a wet sock 🧦"
      ];
      await reply(sock, msg, `🔥 ${B("ROAST")} for @${name}\n\n${roasts[Math.floor(Math.random() * roasts.length)]}`);
    },

    // 28 - DOG: real dog image API (no key)
    dog: async (sock, msg) => {
      const res = await fetch("https://dog.ceo/api/breeds/image/random");
      const j = await res.json();
      await sock.sendMessage(msg.key.remoteJid, { image: { url: j.message }, caption: `🐶 ${B("DOG")}` }, { quoted: msg });
    },

    // 29 - CAT: real cat API
    cat: async (sock, msg) => {
      const res = await fetch("https://api.thecatapi.com/v1/images/search");
      const j = await res.json();
      await sock.sendMessage(msg.key.remoteJid, { image: { url: j[0].url }, caption: `🐱 ${B("CAT")}` }, { quoted: msg });
    },

    // 30 - ANIMAL FACT: real cat fact
    catfact: async (sock, msg) => {
      const res = await fetch("https://catfact.ninja/fact");
      const j = await res.json();
      await reply(sock, msg, `🐱 ${B("CAT FACT")}\n\n${j.fact}`);
    },

    // 31 - DOGFACT
    dogfact: async (sock, msg) => {
      const res = await fetch("https://dogapi.dog/api/v2/facts?limit=1");
      const j = await res.json();
      await reply(sock, msg, `🐶 ${B("DOG FACT")}\n\n${j.data?.[0]?.attributes?.body || "Dogs are loyal!"}`);
    },
  }
};
