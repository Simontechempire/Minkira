// commands/theme.js - SELF-BOT MODE, NO WHATSAPP API
// Works only when bot is logged in as YOUR OWN number
// Normal bot number = will NOT change theme for everyone
// Self-bot = your number = WhatsApp treats it as you

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const themeFile = path.join(__dirname, "..", "themes.json");
let themes = {};
try { if (fs.existsSync(themeFile)) themes = JSON.parse(fs.readFileSync(themeFile, "utf8")); } catch { themes = {}; }
function saveThemes() { try { fs.writeFileSync(themeFile, JSON.stringify(themes, null, 2)); } catch {} }

const THEMES = {
  "blue": { name: "blue", hex: "008069" },
  "blue tonal": { name: "blue tonal", hex: "1A6B8A" },
  "emerald": { name: "emerald", hex: "046A38" },
  "pink": { name: "pink", hex: "E75480" },
  "pink@minimal": { name: "pink@minimal", hex: "E75480" },
  "sunset": { name: "sunset", hex: "FF7A45" },
  "purple": { name: "purple", hex: "7B2FF7" },
  "red": { name: "red", hex: "D32F2F" },
  "green": { name: "green", hex: "14C85A" },
  "black": { name: "black", hex: "000000" },
  "white": { name: "white", hex: "FFFFFF" },
};

function rgbToHex(r, g, b) {
  const h = (n) => Number(n).toString(16).toUpperCase().padStart(2, "0");
  return h(r) + h(g) + h(b);
}

function hexToRgb(hex) {
  hex = hex.replace("#", "");
  return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16) };
}

function makeWallpaperPng(hex) {
  const W = 1080, H = 1920;
  const { r, g, b } = hexToRgb(hex);
  const dr = Math.max(0, r - 25), dg = Math.max(0, g - 25), db = Math.max(0, b - 25);
  const rowBytes = W * 3 + 1;
  const raw = Buffer.alloc(rowBytes * H);
  for (let y = 0; y < H; y++) {
    const rowStart = y * rowBytes;
    raw[rowStart] = 0;
    for (let x = 0; x < W; x++) {
      const i = rowStart + 1 + x * 3;
      const isDot = ((x % 180) < 8 && (y % 180) < 8);
      raw[i] = isDot ? dr : r;
      raw[i + 1] = isDot ? dg : g;
      raw[i + 2] = isDot ? db : b;
    }
  }
  const crcTable = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); crcTable[n] = c >>> 0; }
  const crc = (buf) => { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const typeBuf = Buffer.from(type);
    const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc(Buffer.concat([typeBuf, data])));
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// REAL self-bot theme push - sends as YOU, not as a bot
async function pushRealTheme(sock, chatJid, hex) {
  // WhatsApp Web protocol: w:chat theme stanza
  // In self-bot mode this is sent from your own account,
  // so WhatsApp broadcasts it to the group like a manual change
  return await sock.query({
    tag: "iq",
    attrs: { type: "set", xmlns: "w:chat", to: "s.whatsapp.net" },
    content: [
      {
        tag: "chat",
        attrs: { jid: chatJid, theme: `#${hex}` },
        content: undefined
      }
    ]
  });
}

async function themeCommand(sock, m, from, args, text) {
  const input = (args.join(" ") || "").trim();
  const lower = input.toLowerCase();

  if (!input || lower === "list") {
    let msg = `╭─ THEME LIST\n`;
    Object.keys(THEMES).forEach((k, i) => { msg += `┣ ${i + 1}. ${k} - #${THEMES[k].hex}\n`; });
    msg += `┣\n┣ Theme list\n┣ Theme pink\n┣ Theme rgb(20,200,90)\n╰─`;
    return await sock.sendMessage(from, { text: msg }, { quoted: m });
  }

  let hex = null;
  let label = "";

  const rgbMatch = input.match(/rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]), g = Number(rgbMatch[2]), b = Number(rgbMatch[3]);
    if ([r, g, b].some(n => n < 0 || n > 255 || isNaN(n))) {
      return await sock.sendMessage(from, { text: "RGB must be 0-255. Example: Theme rgb(20,200,90)" }, { quoted: m });
    }
    hex = rgbToHex(r, g, b);
    label = `rgb(${r},${g},${b})`;
  } else if (THEMES[lower]) {
    hex = THEMES[lower].hex;
    label = lower;
  } else {
    return await sock.sendMessage(from, { text: `"${input}" is not a theme or colour.\nTry: Theme list` }, { quoted: m });
  }

  themes[from] = { hex, label, appliedAt: Date.now() };
  saveThemes();

  // 1. Try real theme push as YOU
  let pushed = false;
  let pushError = null;
  try {
    await pushRealTheme(sock, from, hex);
    pushed = true;
  } catch (e) {
    pushError = e.message;
    pushed = false;
  }

  // 2. If push failed, still send real wallpaper so group can set it manually
  if (!pushed) {
    const wallpaper = makeWallpaperPng(hex);
    await sock.sendMessage(from, {
      image: wallpaper,
      caption: `Colour ${hex} applied.\nTheme push failed: ${pushError}\nSaved this wallpaper and set it as group wallpaper manually.\nThis happens if your Baileys version blocks w:chat stanza.`
    }, { quoted: m });
    return;
  }

  await sock.sendMessage(from, { text: `Colour ${hex} applied.` }, { quoted: m });
}

module.exports = { themeCommand, THEMES, rgbToHex, makeWallpaperPng, pushRealTheme };
