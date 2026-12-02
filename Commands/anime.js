// Commands/anime.js - ANIME - Real Anime Commands
// APIs: Jikan v4 (MyAnimeList), Waifu.pics, AnimeChan - all free, no key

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
async function sendWaifu(sock, msg, category, label) {
  const res = await fetch(`https://api.waifu.pics/sfw/${category}`);
  const j = await res.json();
  if (!j.url) return reply(sock, msg, `❌ No image found`);
  await sock.sendMessage(msg.key.remoteJid, { image: { url: j.url }, caption: `✨ ${B(label)}` }, { quoted: msg });
}
function cleanSynopsis(s) {
  if (!s) return "No synopsis";
  return s.replace(/\[Written by.*?\]/g, "").trim().slice(0, 500);
}

module.exports = {
  category: "ANIME",
  commands: {

    // 1 - ANIME: real search via Jikan (MyAnimeList)
    anime: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .anime Naruto`);
      const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=1`);
      const j = await res.json();
      const a = j.data?.[0];
      if (!a) return reply(sock, msg, `❌ Anime not found: ${q}`);
      const text = `🎌 ${B("ANIME")}\n\n📌 ${B("Title:")} ${a.title}\n🇯🇵 ${B("Japanese:")} ${a.title_japanese || "N/A"}\n⭐ ${B("Score:")} ${a.score || "N/A"} (${a.scored_by || 0} votes)\n📺 ${B("Episodes:")} ${a.episodes || "N/A"}\n📅 ${B("Aired:")} ${a.aired?.string || "N/A"}\n🏷️ ${B("Genres:")} ${(a.genres || []).map(g => g.name).join(", ") || "N/A"}\n🏢 ${B("Studio:")} ${(a.studios || []).map(s => s.name).join(", ") || "N/A"}\n🔞 ${B("Rating:")} ${a.rating || "N/A"}\n\n📖 ${cleanSynopsis(a.synopsis)}`;
      await sock.sendMessage(msg.key.remoteJid, { image: { url: a.images.jpg.large_image_url }, caption: text }, { quoted: msg });
    },

    // 2 - ANIMESEARCH: 3 results
    animesearch: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .animesearch One Piece`);
      const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=3`);
      const j = await res.json();
      if (!j.data?.length) return reply(sock, msg, `❌ Not found`);
      let out = `🎌 ${D("ANIME SEARCH")}: ${q}\n\n`;
      j.data.forEach((a, i) => { out += `${i + 1}. ${a.title} ⭐ ${a.score || "N/A"} | ${a.episodes || "?"} eps\n`; });
      await reply(sock, msg, out);
    },

    // 3 - MANGA: real manga search via Jikan
    manga: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .manga One Piece`);
      const res = await fetch(`https://api.jikan.moe/v4/manga?q=${encodeURIComponent(q)}&limit=1`);
      const j = await res.json();
      const a = j.data?.[0];
      if (!a) return reply(sock, msg, `❌ Manga not found`);
      const text = `📚 ${B("MANGA")}\n\n📌 ${a.title}\n⭐ Score: ${a.score || "N/A"}\n📖 Chapters: ${a.chapters || "N/A"} | Volumes: ${a.volumes || "N/A"}\n📅 ${a.published?.string || "N/A"}\n🏷️ ${(a.genres || []).map(g => g.name).join(", ")}\n\n${cleanSynopsis(a.synopsis)}`;
      await sock.sendMessage(msg.key.remoteJid, { image: { url: a.images.jpg.large_image_url }, caption: text }, { quoted: msg });
    },

    // 4 - CHARACTER: real character search
    character: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .character Naruto`);
      const res = await fetch(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&limit=1`);
      const j = await res.json();
      const c = j.data?.[0];
      if (!c) return reply(sock, msg, `❌ Character not found`);
      await sock.sendMessage(msg.key.remoteJid, { image: { url: c.images.jpg.image_url }, caption: `👤 ${B("CHARACTER")}\n\nName: ${c.name}\nKanji: ${c.name_kanji || "N/A"}\n❤️ Favorites: ${c.favorites}\n\n${(c.about || "No info").slice(0, 500)}` }, { quoted: msg });
    },

    // 5 - TOPANIME: real top anime list
    topanime: async (sock, msg) => {
      const res = await fetch(`https://api.jikan.moe/v4/top/anime?limit=10`);
      const j = await res.json();
      let out = `🏆 ${D("TOP ANIME")}\n\n`;
      j.data.forEach((a, i) => { out += `${i + 1}. ${a.title} ⭐ ${a.score}\n`; });
      await reply(sock, msg, out);
    },

    // 6 - TOPMANGA
    topmanga: async (sock, msg) => {
      const res = await fetch(`https://api.jikan.moe/v4/top/manga?limit=10`);
      const j = await res.json();
      let out = `🏆 ${D("TOP MANGA")}\n\n`;
      j.data.forEach((a, i) => { out += `${i + 1}. ${a.title} ⭐ ${a.score}\n`; });
      await reply(sock, msg, out);
    },

    // 7 - SEASON: current season anime (real)
    season: async (sock, msg) => {
      const res = await fetch(`https://api.jikan.moe/v4/seasons/now?limit=10`);
      const j = await res.json();
      let out = `📺 ${B("THIS SEASON")}\n\n`;
      j.data.forEach((a, i) => { out += `${i + 1}. ${a.title} ⭐ ${a.score || "N/A"}\n`; });
      await reply(sock, msg, out);
    },

    // 8 - ANIMEQUOTE: real AnimeChan
    animequote: async (sock, msg) => {
      const res = await fetch(`https://api.animechan.io/v1/quotes/random`);
      const j = await res.json();
      const q = j.data;
      await reply(sock, msg, `💬 ${B("ANIME QUOTE")}\n\n"${q.content}"\n\n— ${q.character.name} (${q.anime.name})`);
    },

    // 9 - WAIFU: real Waifu.pics
    waifu: async (sock, msg) => sendWaifu(sock, msg, "waifu", "WAIFU"),
    // 10 - NEKO
    neko: async (sock, msg) => sendWaifu(sock, msg, "neko", "NEKO"),
    // 11 - SHINOBU
    shinobu: async (sock, msg) => sendWaifu(sock, msg, "shinobu", "SHINOBU"),
    // 12 - MEGUMIN
    megumin: async (sock, msg) => sendWaifu(sock, msg, "megumin", "MEGUMIN"),
    // 13 - HUSbANDO / BULly etc - waifu.pics categories
    bully: async (sock, msg) => sendWaifu(sock, msg, "bully", "BULLY"),
    // 14 - CUDDLE
    cuddle: async (sock, msg) => sendWaifu(sock, msg, "cuddle", "CUDDLE"),
    // 15 - CRY
    cry: async (sock, msg) => sendWaifu(sock, msg, "cry", "CRY"),
    // 16 - HUG
    hug: async (sock, msg) => sendWaifu(sock, msg, "hug", "HUG"),
    // 17 - AWO
    awoo: async (sock, msg) => sendWaifu(sock, msg, "awoo", "AWOO"),
    // 18 - KISS
    kiss: async (sock, msg) => sendWaifu(sock, msg, "kiss", "KISS"),
    // 19 - LICK
    lick: async (sock, msg) => sendWaifu(sock, msg, "lick", "LICK"),
    // 20 - PAT
    pat: async (sock, msg) => sendWaifu(sock, msg, "pat", "PAT"),
    // 21 - SMUG
    smug: async (sock, msg) => sendWaifu(sock, msg, "smug", "SMUG"),
    // 22 - BONK
    bonk: async (sock, msg) => sendWaifu(sock, msg, "bonk", "BONK"),
    // 23 - YEET
    yeet: async (sock, msg) => sendWaifu(sock, msg, "yeet", "YEET"),
    // 24 - BLUSH
    blush: async (sock, msg) => sendWaifu(sock, msg, "blush", "BLUSH"),
    // 25 - SMILE
    smile: async (sock, msg) => sendWaifu(sock, msg, "smile", "SMILE"),
    // 26 - WAVE
    wave: async (sock, msg) => sendWaifu(sock, msg, "wave", "WAVE"),
    // 27 - HIGHFIVE
    highfive: async (sock, msg) => sendWaifu(sock, msg, "highfive", "HIGHFIVE"),
    // 28 - HANDHOLD
    handhold: async (sock, msg) => sendWaifu(sock, msg, "handhold", "HANDHOLD"),
    // 29 - NOM
    nom: async (sock, msg) => sendWaifu(sock, msg, "nom", "NOM"),
    // 30 - BITE
    bite: async (sock, msg) => sendWaifu(sock, msg, "bite", "BITE"),
    // 31 - SLAP
    slap: async (sock, msg) => sendWaifu(sock, msg, "slap", "SLAP"),
    // 32 - KILL
    kill: async (sock, msg) => sendWaifu(sock, msg, "kill", "KILL"),
    // 33 - KICK
    kick: async (sock, msg) => sendWaifu(sock, msg, "kick", "KICK"),
    // 34 - HAPPY
    happy: async (sock, msg) => sendWaifu(sock, msg, "happy", "HAPPY"),
    // 35 - WINK
    wink: async (sock, msg) => sendWaifu(sock, msg, "wink", "WINK"),
    // 36 - POKE
    poke: async (sock, msg) => sendWaifu(sock, msg, "poke", "POKE"),
    // 37 - DANCE
    dance: async (sock, msg) => sendWaifu(sock, msg, "dance", "DANCE"),
    // 38 - CRINGE
    cringe: async (sock, msg) => sendWaifu(sock, msg, "cringe", "CRINGE"),
  }
};
