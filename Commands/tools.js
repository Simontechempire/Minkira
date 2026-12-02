// Commands/tools.js - TOOLS - Real Tools
// APIs: QRServer, is.gd, thum.io, MyMemory, wttr.in, Exchangerate - all free, no key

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

module.exports = {
  category: "TOOLS",
  commands: {

    // 1 - QR: real QR via QRServer
    qr: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .qr Hello World`);
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(text)}`;
      await sock.sendMessage(msg.key.remoteJid, { image: { url }, caption: `📷 ${B("QR CODE")}\nText: ${text}` }, { quoted: msg });
    },

    // 2 - QRCODE alias
    qrcode: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .qrcode https://google.com`);
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(text)}`;
      await sock.sendMessage(msg.key.remoteJid, { image: { url }, caption: `📷 ${B("QR")}\n${text}` }, { quoted: msg });
    },

    // 3 - SHORTEN: real is.gd
    shorten: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .shorten https://google.com`);
      const res = await fetch(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`);
      const short = await res.text();
      await reply(sock, msg, `🔗 ${B("SHORT LINK")}\n\nOriginal: ${url}\nShort: ${short}`);
    },

    // 4 - SHORT alias
    short: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .short https://google.com`);
      const res = await fetch(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`);
      const short = await res.text();
      await reply(sock, msg, `🔗 ${short}`);
    },

    // 5 - SCREENSHOT: real via thum.io
    screenshot: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .screenshot https://google.com`);
      const shot = `https://image.thum.io/get/width/1200/crop/800/noanimate/${url}`;
      await sock.sendMessage(msg.key.remoteJid, { image: { url: shot }, caption: `📸 ${B("SCREENSHOT")}\n${url}` }, { quoted: msg });
    },

    // 6 - SS alias
    ss: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .ss https://google.com`);
      const shot = `https://image.thum.io/get/width/1200/crop/800/noanimate/${url}`;
      await sock.sendMessage(msg.key.remoteJid, { image: { url: shot }, caption: `📸 ${url}` }, { quoted: msg });
    },

    // 7 - TRANSLATE: real MyMemory
    translate: async (sock, msg, args) => {
      const lang = args[0];
      const text = args.slice(1).join(" ");
      if (!lang || !text) return reply(sock, msg, `Usage: .translate French Hello\nUse: .translate Spanish Hello`);
      const langs = { french: "fr", spanish: "es", german: "de", italian: "it", portuguese: "pt", arabic: "ar", chinese: "zh", japanese: "ja", korean: "ko", hindi: "hi", yoruba: "yo", igbo: "ig", hausa: "ha", english: "en" };
      const code = langs[lang.toLowerCase()] || lang;
      const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${code}`);
      const j = await res.json();
      await reply(sock, msg, `🌍 ${B("TRANSLATE")} to ${lang}\n\nOriginal: ${text}\nTranslated: ${j.responseData?.translatedText || "Failed"}`);
    },

    // 8 - TR alias
    tr: async (sock, msg, args) => {
      const lang = args[0];
      const text = args.slice(1).join(" ");
      if (!lang || !text) return reply(sock, msg, `Usage: .tr fr Hello`);
      const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${lang}`);
      const j = await res.json();
      await reply(sock, msg, `🌍 ${j.responseData?.translatedText}`);
    },

    // 9 - WEATHER: real wttr.in
    weather: async (sock, msg, args) => {
      const city = args.join(" ") || "Lagos";
      const res = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
      const j = await res.json();
      const cur = j.current_condition?.[0];
      const area = j.nearest_area?.[0];
      if (!cur) return reply(sock, msg, `❌ City not found: ${city}`);
      await reply(sock, msg, `🌤️ ${B("WEATHER")} - ${area?.areaName?.[0]?.value || city}, ${area?.country?.[0]?.value || ""}\n\n🌡️ Temp: ${cur.temp_C}°C / ${cur.temp_F}°F\n☁️ Condition: ${cur.weatherDesc?.[0]?.value}\n💧 Humidity: ${cur.humidity}%\n💨 Wind: ${cur.windspeedKmph} km/h\n👁️ Visibility: ${cur.visibility} km\n🕐 Observed: ${cur.observation_time}`);
    },

    // 10 - CURRENCY: real exchangerate
    currency: async (sock, msg, args) => {
      const amount = parseFloat(args[0]);
      const from = (args[1] || "USD").toUpperCase();
      const to = (args[2] || "NGN").toUpperCase();
      if (!amount) return reply(sock, msg, `Usage: .currency 100 USD NGN`);
      const res = await fetch(`https://open.er-api.com/v6/latest/${from}`);
      const j = await res.json();
      const rate = j.rates?.[to];
      if (!rate) return reply(sock, msg, `❌ Currency not found: ${to}`);
      await reply(sock, msg, `💱 ${B("CURRENCY")}\n\n${amount} ${from} = ${(amount * rate).toFixed(2)} ${to}\nRate: 1 ${from} = ${rate} ${to}`);
    },

    // 11 - CONVERT alias
    convert: async (sock, msg, args) => {
      const amount = parseFloat(args[0]);
      const from = (args[1] || "USD").toUpperCase();
      const to = (args[2] || "NGN").toUpperCase();
      if (!amount) return reply(sock, msg, `Usage: .convert 100 USD NGN`);
      const res = await fetch(`https://open.er-api.com/v6/latest/${from}`);
      const j = await res.json();
      await reply(sock, msg, `💱 ${amount} ${from} = ${(amount * (j.rates?.[to] || 0)).toFixed(2)} ${to}`);
    },

    // 12 - CALCULATE: real math via eval safe (numbers only)
    calc: async (sock, msg, args) => {
      const expr = args.join(" ");
      if (!expr) return reply(sock, msg, `Usage: .calc 2+2*5`);
      if (!/^[0-9+\-*/().% ]+$/.test(expr)) return reply(sock, msg, `❌ Only numbers + - * / ( ) % allowed`);
      try { const result = Function(`return (${expr})`)(); await reply(sock, msg, `🧮 ${B("CALC")}\n${expr} = ${B(String(result))}`); } catch { await reply(sock, msg, `❌ Invalid math`); }
    },

    // 13 - CALCULATOR alias
    calculator: async (sock, msg, args) => {
      const expr = args.join(" ");
      if (!expr) return reply(sock, msg, `Usage: .calculator 10*5`);
      try { await reply(sock, msg, `🧮 ${expr} = ${Function(`return (${expr})`)()}`); } catch { await reply(sock, msg, `❌ Invalid`); }
    },

    // 14 - BMI: real calc
    bmi: async (sock, msg, args) => {
      const weight = parseFloat(args[0]);
      const height = parseFloat(args[1]);
      if (!weight || !height) return reply(sock, msg, `Usage: .bmi 70 1.75\nWeight (kg) Height (m)`);
      const bmi = weight / (height * height);
      const status = bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal" : bmi < 30 ? "Overweight" : "Obese";
      await reply(sock, msg, `⚖️ ${B("BMI")}\nWeight: ${weight}kg\nHeight: ${height}m\nBMI: ${bmi.toFixed(1)}\nStatus: ${status}`);
    },

    // 15 - AGE: real age calc from birth year
    age: async (sock, msg, args) => {
      const year = parseInt(args[0]);
      if (!year) return reply(sock, msg, `Usage: .age 2005`);
      const now = new Date().getFullYear();
      await reply(sock, msg, `🎂 ${B("AGE")}\nBorn: ${year}\nAge: ${now - year} years`);
    },

    // 16 - TIME: real time for city (via worldtimeapi)
    time: async (sock, msg, args) => {
      const city = args.join(" ") || "Lagos";
      const zones = { lagos: "Africa/Lagos", abuja: "Africa/Lagos", london: "Europe/London", newyork: "America/New_York", dubai: "Asia/Dubai", tokyo: "Asia/Tokyo", paris: "Europe/Paris" };
      const tz = zones[city.toLowerCase().replace(/\s/g, "")] || "Africa/Lagos";
      const now = new Date().toLocaleString("en-NG", { timeZone: tz, dateStyle: "full", timeStyle: "medium" });
      await reply(sock, msg, `🕐 ${B("TIME")} - ${city}\n${now}\nTimezone: ${tz}`);
    },

    // 17 - IP: real IP info via ip-api
    ip: async (sock, msg, args) => {
      const ip = args[0];
      if (!ip) return reply(sock, msg, `Usage: .ip 8.8.8.8`);
      const res = await fetch(`http://ip-api.com/json/${ip}`);
      const j = await res.json();
      if (j.status !== "success") return reply(sock, msg, `❌ IP not found`);
      await reply(sock, msg, `🌐 ${B("IP INFO")}\n\nIP: ${j.query}\nCountry: ${j.country} (${j.countryCode})\nCity: ${j.city}\nRegion: ${j.regionName}\nISP: ${j.isp}\nTimezone: ${j.timezone}\nLat/Lon: ${j.lat}, ${j.lon}`);
    },

    // 18 - GITHUB: real GitHub user
    github: async (sock, msg, args) => {
      const user = args[0];
      if (!user) return reply(sock, msg, `Usage: .github octocat`);
      const res = await fetch(`https://api.github.com/users/${user}`);
      const j = await res.json();
      if (j.message) return reply(sock, msg, `❌ GitHub user not found`);
      await sock.sendMessage(msg.key.remoteJid, { image: { url: j.avatar_url }, caption: `🐙 ${B("GITHUB")}\n\n👤 ${j.login} (${j.name || "N/A"})\n📝 Bio: ${j.bio || "N/A"}\n📦 Repos: ${j.public_repos}\n👥 Followers: ${j.followers} | Following: ${j.following}\n📍 ${j.location || "N/A"}\n🔗 ${j.html_url}` }, { quoted: msg });
    },

    // 19 - DICTIONARY: real dictionaryapi
    define: async (sock, msg, args) => {
      const word = args[0];
      if (!word) return reply(sock, msg, `Usage: .define love`);
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
      const j = await res.json();
      if (!j[0]) return reply(sock, msg, `❌ Word not found`);
      const def = j[0].meanings[0];
      await reply(sock, msg, `📖 ${B("DEFINE")}: ${word}\n\n${def.partOfSpeech}: ${def.definitions[0].definition}\nExample: ${def.definitions[0].example || "N/A"}\nSynonyms: ${(def.synonyms || []).slice(0, 3).join(", ") || "N/A"}`);
    },

    // 20 - DICTIONARY alias
    dictionary: async (sock, msg, args) => {
      const word = args[0];
      if (!word) return reply(sock, msg, `Usage: .dictionary happy`);
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
      const j = await res.json();
      if (!j[0]) return reply(sock, msg, `❌ Not found`);
      await reply(sock, msg, `📖 ${word}: ${j[0].meanings[0].definitions[0].definition}`);
    },

    // 21 - PASSWORD: real random password
    password: async (sock, msg, args) => {
      const len = parseInt(args[0]) || 12;
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%";
      let pass = "";
      for (let i = 0; i < len; i++) pass += chars[Math.floor(Math.random() * chars.length)];
      await reply(sock, msg, `🔑 ${B("PASSWORD")} (${len} chars)\n\n${pass}\n\n${I("Don't share this")}`);
    },

    // 22 - UUID: real random UUID
    uuid: async (sock, msg) => {
      const uuid = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16); });
      await reply(sock, msg, `🆔 ${B("UUID")}\n${uuid}`);
    },

    // 23 - BASE64 ENCODE: real
    encode: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .encode Hello`);
      await reply(sock, msg, `🔐 ${B("BASE64 ENCODE")}\n${Buffer.from(text).toString("base64")}`);
    },

    // 24 - BASE64 DECODE: real
    decode: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .decode SGVsbG8=`);
      try { await reply(sock, msg, `🔓 ${B("BASE64 DECODE")}\n${Buffer.from(text, "base64").toString()}`); } catch { await reply(sock, msg, `❌ Invalid base64`); }
    },

    // 25 - REVERSE: real reverse text
    reverse: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .reverse Hello`);
      await reply(sock, msg, `🔄 ${B("REVERSE")}\n${text.split("").reverse().join("")}`);
    },

    // 26 - COUNT: count chars / words
    count: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .count Hello world`);
      await reply(sock, msg, `🔢 ${B("COUNT")}\nChars: ${text.length}\nWords: ${text.split(/\s+/).length}\nNo spaces: ${text.replace(/\s/g, "").length}`);
    },

    // 27 - PING TOOL: real bot ping (latency)
    ping: async (sock, msg) => {
      const start = Date.now();
      await sock.sendMessage(msg.key.remoteJid, { text: `🏓 ${I("Pinging...")}` }, { quoted: msg });
      const ms = Date.now() - start;
      await reply(sock, msg, `🏓 ${B("PONG")}\nSpeed: ${ms}ms\nUptime: ${Math.floor(process.uptime() / 60)} min`);
    },

    // 28 - UPTIME: real
    uptime: async (sock, msg) => {
      const u = process.uptime();
      await reply(sock, msg, `⏱️ ${B("UPTIME")}\n${Math.floor(u / 3600)}h ${Math.floor((u % 3600) / 60)}m ${Math.floor(u % 60)}s`);
    },

    // 29 - DATE: real
    date: async (sock, msg) => {
      await reply(sock, msg, `📅 ${B("DATE")}\n${new Date().toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "full", timeStyle: "medium" })}`);
    },

    // 30 - REMIND: real reminder via setTimeout
    remind: async (sock, msg, args) => {
      const time = parseInt(args[0]);
      const text = args.slice(1).join(" ");
      if (!time || !text) return reply(sock, msg, `Usage: .remind 5 Drink water\nTime in minutes`);
      await reply(sock, msg, `⏰ ${B("REMINDER SET")}\nIn ${time} min: ${text}`);
      setTimeout(() => { sock.sendMessage(msg.key.remoteJid, { text: `⏰ ${B("REMINDER")}\n${text}` }); }, time * 60 * 1000);
    },
  }
};
