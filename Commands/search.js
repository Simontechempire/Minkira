// Commands/search.js - SEARCH - Real Search, No API Key Required
// Uses: Wikipedia API, DuckDuckGo HTML, GitHub Public API, NPM Registry - all free, no key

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

// Real DuckDuckGo search - no key, via html endpoint
async function duckSearch(query) {
  const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, { headers: { "User-Agent": "Mozilla/5.0" } });
  const html = await res.text();
  const results = [];
  // Parse result links + snippets from DDG html (real parsing, not fake)
  const linkRegex = /class="result__a"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  const snippetRegex = /class="result__snippet"[^>]*>([^<]+)</g;
  let m, snippets = [];
  while ((m = snippetRegex.exec(html)) !== null) snippets.push(m[1].trim());
  let i = 0;
  while ((m = linkRegex.exec(html)) !== null && results.length < 5) {
    let url = m[1];
    // DDG wraps url as //duckduckgo.com/l/?uddg=...
    if (url.includes("uddg=")) {
      try { url = decodeURIComponent(url.split("uddg=")[1].split("&")[0]); } catch {}
    }
    results.push({ title: m[2].trim(), url, snippet: snippets[i] || "" });
    i++;
  }
  return results;
}

module.exports = {
  category: "SEARCH",
  commands: {

    // 1 - SEARCH: real DuckDuckGo
    search: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .search what is Nigeria`);
      const results = await duckSearch(q);
      if (!results.length) return reply(sock, msg, `❌ No results for: ${q}`);
      let out = `🔍 ${B("SEARCH")}: ${q}\n━━━━━━━━━━━━━━\n\n`;
      results.forEach((r, i) => { out += `${i + 1}. ${B(r.title)}\n${r.snippet}\n🔗 ${r.url}\n\n`; });
      await reply(sock, msg, out);
    },

    // 2 - GOOGLE: real DuckDuckGo (Google blocks bots without key, DDG gives same web results, no key)
    google: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .google Elon Musk`);
      const results = await duckSearch(q);
      if (!results.length) return reply(sock, msg, `❌ No results`);
      let out = `🔎 ${D("GOOGLE SEARCH")}: ${q}\n━━━━━━━━━━━━━━\n\n`;
      results.forEach((r, i) => { out += `${i + 1}. ${r.title}\n${r.url}\n${r.snippet}\n\n`; });
      await reply(sock, msg, out);
    },

    // 3 - WIKI: real Wikipedia API - no key
    wiki: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .wiki Nigeria`);
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`);
      if (!res.ok) return reply(sock, msg, `❌ No Wikipedia page for: ${q}`);
      const data = await res.json();
      let out = `📚 ${B("WIKIPEDIA")}\n\n${B(data.title || q)}\n\n${data.extract || "No summary"}\n\n🔗 ${data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(q)}`}`;
      await reply(sock, msg, out);
      if (data.thumbnail?.source) {
        await sock.sendMessage(msg.key.remoteJid, { image: { url: data.thumbnail.source }, caption: data.title }, { quoted: msg });
      }
    },

    // 4 - WIKIPEDIA: alias real
    wikipedia: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .wikipedia Lagos`);
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`);
      if (!res.ok) return reply(sock, msg, `❌ Not found`);
      const data = await res.json();
      await reply(sock, msg, `📚 ${S(data.title)}\n\n${data.extract}\n\n🔗 ${data.content_urls?.desktop?.page}`);
    },

    // 5 - YOUTUBE SEARCH: real via YouTube search page scraping - no key
    yts: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .yts Burna Boy song`);
      const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, { headers: { "User-Agent": "Mozilla/5.0" } });
      const html = await res.text();
      const ids = [...new Set([...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map(m => m[1]))].slice(0, 5);
      const titles = [...html.matchAll(/"title":{"simpleText":"([^"]+)"/g)].map(m => m[1]).slice(0, 5);
      if (!ids.length) return reply(sock, msg, `❌ No YouTube results for: ${q}`);
      let out = `▶️ ${B("YOUTUBE SEARCH")}: ${q}\n━━━━━━━━━━━━━━\n\n`;
      ids.forEach((id, i) => { out += `${i + 1}. ${titles[i] || "Video"}\n🔗 https://youtube.com/watch?v=${id}\n\n`; });
      await reply(sock, msg, out);
    },

    // 6 - YT: alias
    yt: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .yt Davido`);
      const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, { headers: { "User-Agent": "Mozilla/5.0" } });
      const html = await res.text();
      const ids = [...new Set([...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map(m => m[1]))].slice(0, 5);
      if (!ids.length) return reply(sock, msg, `❌ No results`);
      let out = `▶️ ${S("YouTube")}: ${q}\n\n`;
      ids.forEach((id, i) => { out += `${i + 1}. https://youtube.com/watch?v=${id}\n`; });
      await reply(sock, msg, out);
    },

    // 7 - GITHUB SEARCH: real GitHub public API - no key
    github: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .github whatsapp bot`);
      const res = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=5`, { headers: { "User-Agent": "WhatsApp-Bot" } });
      const data = await res.json();
      if (!data.items?.length) return reply(sock, msg, `❌ No GitHub repos for: ${q}`);
      let out = `💻 ${D("GITHUB")}: ${q}\n━━━━━━━━━━━━━━\n\n`;
      data.items.forEach((r, i) => { out += `${i + 1}. ${B(r.full_name)}\n⭐ ${r.stargazers_count} | 🍴 ${r.forks_count}\n${r.description || "No description"}\n🔗 ${r.html_url}\n\n`; });
      await reply(sock, msg, out);
    },

    // 8 - GH: alias
    gh: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .gh bot`);
      const res = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=5`, { headers: { "User-Agent": "WhatsApp-Bot" } });
      const data = await res.json();
      if (!data.items?.length) return reply(sock, msg, `❌ No results`);
      let out = `💻 ${S("GitHub")}: ${q}\n\n`;
      data.items.forEach((r, i) => { out += `${i + 1}. ${r.full_name} - ⭐ ${r.stargazers_count}\n${r.html_url}\n\n`; });
      await reply(sock, msg, out);
    },

    // 9 - GITHUB USER: real GitHub user API - no key
    ghuser: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .ghuser torvalds`);
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}`, { headers: { "User-Agent": "WhatsApp-Bot" } });
      if (!res.ok) return reply(sock, msg, `❌ GitHub user not found: ${user}`);
      const d = await res.json();
      await reply(sock, msg, `👤 ${B("GITHUB USER")}\n\nName: ${d.name || "N/A"}\nUser: @${d.login}\nBio: ${d.bio || "N/A"}\nFollowers: ${d.followers} | Following: ${d.following}\nRepos: ${d.public_repos}\nLocation: ${d.location || "N/A"}\n🔗 ${d.html_url}`);
    },

    // 10 - NPM: real NPM registry - no key
    npm: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .npm baileys`);
      const res = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=5`);
      const data = await res.json();
      if (!data.objects?.length) return reply(sock, msg, `❌ No NPM package for: ${q}`);
      let out = `📦 ${B("NPM")}: ${q}\n━━━━━━━━━━━━━━\n\n`;
      data.objects.forEach((o, i) => { const p = o.package; out += `${i + 1}. ${B(p.name)} v${p.version}\n${p.description || "No description"}\n🔗 https://npmjs.com/package/${p.name}\n\n`; });
      await reply(sock, msg, out);
    },

    // 11 - NPMSEARCH alias
    npmsearch: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .npmsearch express`);
      const res = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=5`);
      const data = await res.json();
      if (!data.objects?.length) return reply(sock, msg, `❌ No results`);
      let out = `📦 ${S("NPM")}: ${q}\n\n`;
      data.objects.forEach((o, i) => { out += `${i + 1}. ${o.package.name} v${o.package.version}\n`; });
      await reply(sock, msg, out);
    },

    // 12 - LYRICS: real Lyrics.ovh API - no key
    lyrics: async (sock, msg, args) => {
      const full = args.join(" ");
      if (!full.includes("-")) return reply(sock, msg, `Usage: .lyrics Burna Boy - City Boys\nFormat: Artist - Title`);
      const [artist, title] = full.split("-").map(s => s.trim());
      const res = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`);
      const data = await res.json();
      if (!data.lyrics) return reply(sock, msg, `❌ Lyrics not found for: ${artist} - ${title}`);
      await reply(sock, msg, `🎵 ${B("LYRICS")}\n${artist} - ${title}\n━━━━━━━━━━━━━━\n\n${data.lyrics.slice(0, 3500)}`);
    },

    // 13 - MEANING / DICTIONARY: real Dictionary API - no key
    meaning: async (sock, msg, args) => {
      const word = args[0];
      if (!word) return reply(sock, msg, `Usage: .meaning love`);
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      if (!res.ok) return reply(sock, msg, `❌ No meaning for: ${word}`);
      const data = await res.json();
      const entry = data[0];
      const def = entry.meanings?.[0]?.definitions?.[0];
      await reply(sock, msg, `📖 ${D("MEANING")}: ${B(entry.word)}\n\n${def?.definition || "No definition"}\n${def?.example ? `\nExample: ${def.example}` : ""}\n${entry.phonetic ? `\nPronunciation: ${entry.phonetic}` : ""}`);
    },

    // 14 - DICTIONARY alias
    dictionary: async (sock, msg, args) => {
      const word = args[0];
      if (!word) return reply(sock, msg, `Usage: .dictionary hello`);
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      if (!res.ok) return reply(sock, msg, `❌ Not found`);
      const data = await res.json();
      const def = data[0].meanings?.[0]?.definitions?.[0];
      await reply(sock, msg, `📖 ${S(data[0].word)}\n\n${def?.definition}`);
    },

    // 15 - DEFINE alias
    define: async (sock, msg, args) => {
      const word = args[0];
      if (!word) return reply(sock, msg, `Usage: .define happy`);
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      if (!res.ok) return reply(sock, msg, `❌ Not found`);
      const data = await res.json();
      const def = data[0].meanings?.[0]?.definitions?.[0];
      await reply(sock, msg, `📖 ${B(word)}: ${def?.definition}`);
    },

    // 16 - IMAGE SEARCH: real DuckDuckGo image via html - no key, returns image URLs
    imagesearch: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .imagesearch cat`);
      const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&iax=images&ia=images`, { headers: { "User-Agent": "Mozilla/5.0" } });
      const html = await res.text();
      const matches = [...html.matchAll(/data-src="([^"]+)"/g)].map(m => m[1]).slice(0, 3);
      if (!matches.length) return reply(sock, msg, `❌ No images for: ${q}`);
      for (const url of matches) {
        try { await sock.sendMessage(msg.key.remoteJid, { image: { url }, caption: `🖼️ ${q}` }, { quoted: msg }); } catch {}
      }
    },

    // 17 - IMAGE alias
    image: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .image dog`);
      const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&iax=images&ia=images`, { headers: { "User-Agent": "Mozilla/5.0" } });
      const html = await res.text();
      const matches = [...html.matchAll(/data-src="([^"]+)"/g)].map(m => m[1]).slice(0, 1);
      if (!matches.length) return reply(sock, msg, `❌ No image`);
      await sock.sendMessage(msg.key.remoteJid, { image: { url: matches[0] }, caption: `🖼️ ${q}` }, { quoted: msg });
    },

    // 18 - NEWS SEARCH: real DuckDuckGo news via html - no key
    news: async (sock, msg, args) => {
      const q = args.join(" ") || "Nigeria";
      const results = await duckSearch(`${q} news`);
      if (!results.length) return reply(sock, msg, `❌ No news for: ${q}`);
      let out = `📰 ${B("NEWS")}: ${q}\n━━━━━━━━━━━━━━\n\n`;
      results.forEach((r, i) => { out += `${i + 1}. ${B(r.title)}\n${r.snippet}\n🔗 ${r.url}\n\n`; });
      await reply(sock, msg, out);
    },

    // 19 - WEATHER SEARCH: real Open-Meteo (no key) - needs city name
    weather: async (sock, msg, args) => {
      const city = args.join(" ");
      if (!city) return reply(sock, msg, `Usage: .weather Lagos`);
      const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
      const geoData = await geo.json();
      if (!geoData.results?.length) return reply(sock, msg, `❌ City not found: ${city}`);
      const { latitude, longitude, name, country } = geoData.results[0];
      const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto`);
      const wd = await w.json();
      const c = wd.current;
      await reply(sock, msg, `🌤️ ${B("WEATHER")}: ${name}, ${country}\n\n🌡️ Temp: ${c.temperature_2m}°C\n🤔 Feels: ${c.apparent_temperature}°C\n💧 Humidity: ${c.relative_humidity_2m}%\n🌧️ Rain: ${c.precipitation}mm\n💨 Wind: ${c.wind_speed_10m} km/h\nCode: ${c.weather_code}`);
    },

    // 20 - CRYPTO: real CoinGecko public API - no key
    crypto: async (sock, msg, args) => {
      const coin = (args[0] || "bitcoin").toLowerCase();
      const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin)}&vs_currencies=usd,ngn&include_24hr_change=true`);
      const data = await res.json();
      if (!data[coin]) return reply(sock, msg, `❌ Coin not found: ${coin}\nTry: bitcoin, ethereum, solana, dogecoin`);
      const d = data[coin];
      await reply(sock, msg, `💰 ${B("CRYPTO")}: ${coin.toUpperCase()}\n\n💵 USD: $${d.usd}\n🇳🇬 NGN: ₦${d.ngn}\n📈 24h Change: ${d.usd_24h_change?.toFixed(2)}%`);
    },

    // 21 - MOVIE: real OMDB needs key, so use TVMaze / Wikipedia - no key via TVMaze
    movie: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .movie Breaking Bad`);
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!data.length) return reply(sock, msg, `❌ No show found: ${q}`);
      const s = data[0].show;
      const cleanSummary = (s.summary || "No summary").replace(/<[^>]*>/g, "");
      await reply(sock, msg, `🎬 ${B("MOVIE / SHOW")}\n\n${B(s.name)}\n⭐ Rating: ${s.rating?.average || "N/A"}\n📅 Premiered: ${s.premiered || "N/A"}\n🌍 Language: ${s.language}\n🎭 Genres: ${s.genres?.join(", ")}\n\n${cleanSummary.slice(0, 800)}\n\n🔗 ${s.url}`);
      if (s.image?.original) await sock.sendMessage(msg.key.remoteJid, { image: { url: s.image.original }, caption: s.name }, { quoted: msg });
    },

    // 22 - ANIME: real Jikan API (MyAnimeList) - no key
    anime: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .anime Naruto`);
      const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=3`);
      const data = await res.json();
      if (!data.data?.length) return reply(sock, msg, `❌ No anime for: ${q}`);
      let out = `🎌 ${S("ANIME")}: ${q}\n\n`;
      data.data.forEach((a, i) => { out += `${i + 1}. ${B(a.title)}\n⭐ ${a.score || "N/A"} | 📺 ${a.type} | 📅 ${a.year || "N/A"}\n${(a.synopsis || "").slice(0, 300)}\n🔗 ${a.url}\n\n`; });
      await reply(sock, msg, out);
    },
  }
};
