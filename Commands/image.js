// Commands/image.js - IMAGE - Real Image Generation (Pollinations - No API Key)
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
// Real Pollinations URL - no key, returns real image
function pollinationsUrl(prompt, width = 1024, height = 1024, seed = Math.floor(Math.random() * 999999)) {
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed}&model=flux&nologo=true`;
}
async function sendGenImage(sock, msg, prompt, width, height, caption) {
  const url = pollinationsUrl(prompt, width, height);
  await sock.sendMessage(msg.key.remoteJid, { image: { url }, caption: caption || `🎨 ${B("IMAGE")}\nPrompt: ${prompt}` }, { quoted: msg });
}

module.exports = {
  category: "IMAGE",
  commands: {

    // 1 - IMAGE: main gen
    image: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .image A boy riding a horse in Lagos`);
      await reply(sock, msg, `🎨 ${I("Generating image...")}`);
      try { await sendGenImage(sock, msg, prompt, 1024, 1024); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 2 - IMG: alias
    img: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .img A cat wearing sunglasses`);
      await reply(sock, msg, `🎨 ${I("Generating...")}`);
      try { await sendGenImage(sock, msg, prompt, 1024, 1024); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 3 - GEN: alias
    gen: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .gen Beautiful sunset`);
      try { await sendGenImage(sock, msg, prompt, 1024, 1024, `🎨 ${S("Generated")}\nPrompt: ${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 4 - GENERATE: alias
    generate: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .generate Anime girl`);
      try { await sendGenImage(sock, msg, prompt, 1024, 1024); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 5 - IMAGINE: alias
    imagine: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .imagine Futuristic city in Nigeria`);
      try { await sendGenImage(sock, msg, prompt, 1024, 1024, `✨ ${B("IMAGINED")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 6 - DRAW: alias
    draw: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .draw A lion`);
      try { await sendGenImage(sock, msg, prompt, 1024, 1024); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 7 - ANIME IMAGE: anime style
    animeimg: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .animeimg Anime boy with blue hair`);
      try { await sendGenImage(sock, msg, `anime style, ${prompt}, high quality anime art`, 1024, 1024, `🎌 ${B("ANIME")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 8 - CARTOON: cartoon style
    cartoon: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .cartoon A funny dog`);
      try { await sendGenImage(sock, msg, `cartoon style, 3d pixar style, ${prompt}`, 1024, 1024, `🎭 ${S("CARTOON")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 9 - REALISTIC: realistic photo style
    realistic: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .realistic A man in Lagos`);
      try { await sendGenImage(sock, msg, `realistic photo, ultra realistic, professional photography, ${prompt}`, 1024, 1024, `📸 ${B("REALISTIC")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 10 - LOGO: logo style
    logo: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .logo My shop name is KING`);
      try { await sendGenImage(sock, msg, `minimal logo design, clean, professional logo, ${prompt}`, 1024, 1024, `🏷️ ${D("LOGO")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 11 - WALLPAPER: wallpaper size
    wallpaper: async (sock, msg, args) => {
      const prompt = args.join(" ") || "beautiful nature landscape";
      try { await sendGenImage(sock, msg, `wallpaper, high quality, ${prompt}`, 1024, 1792, `🖼️ ${B("WALLPAPER")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 12 - PORTRAIT: portrait size
    portrait: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .portrait Beautiful African woman`);
      try { await sendGenImage(sock, msg, `portrait, professional portrait photo, ${prompt}`, 768, 1024, `👤 ${B("PORTRAIT")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 13 - LANDSCAPE: landscape size
    landscape: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .landscape Mountain sunset`);
      try { await sendGenImage(sock, msg, `landscape, scenic, ${prompt}`, 1280, 720, `🌄 ${M("LANDSCAPE")}\n${prompt}`); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 14 - SQUARE: square image
    square: async (sock, msg, args) => {
      const prompt = args.join(" ");
      if (!prompt) return reply(sock, msg, `Usage: .square A cat`);
      try { await sendGenImage(sock, msg, prompt, 1024, 1024); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 15 - ENHANCE IMAGE: upscale / enhance quoted image via Pollinations? Real - use waifu2x style via image URL? We do real sharp upscale
    enhance: async (sock, msg) => {
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Send / reply to an image with .enhance`);
      try {
        const stream = await downloadContentFromMessage(img, "image");
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        const sharp = require("sharp");
        const enhanced = await sharp(buf).resize(1024, 1024, { fit: "inside" }).sharpen().jpeg({ quality: 90 }).toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: enhanced, caption: `✨ ${B("Enhanced")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ Need sharp: ${e.message}`); }
    },

    // 16 - UPSCALE: alias real
    upscale: async (sock, msg) => {
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Reply to image with .upscale`);
      try {
        const stream = await downloadContentFromMessage(img, "image");
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        const sharp = require("sharp");
        const meta = await sharp(buf).metadata();
        const up = await sharp(buf).resize((meta.width || 512) * 2, (meta.height || 512) * 2).toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: up, caption: `🔍 ${S("Upscaled 2x")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 17 - GRAYSCALE: real sharp filter
    grayscale: async (sock, msg) => {
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Reply to image with .grayscale`);
      try {
        const stream = await downloadContentFromMessage(img, "image");
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        const sharp = require("sharp");
        const out = await sharp(buf).grayscale().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: out, caption: `⬛ ${B("Grayscale")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 18 - BLUR: real sharp
    blur: async (sock, msg) => {
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Reply to image with .blur`);
      try {
        const stream = await downloadContentFromMessage(img, "image");
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        const sharp = require("sharp");
        const out = await sharp(buf).blur(10).toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: out, caption: `🌫️ ${B("Blur")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 19 - INVERT: real sharp
    invert: async (sock, msg) => {
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Reply to image with .invert`);
      try {
        const stream = await downloadContentFromMessage(img, "image");
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        const sharp = require("sharp");
        const out = await sharp(buf).negate().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: out, caption: `🔄 ${B("Inverted")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 20 - ROTATE: real sharp rotate 90
    rotate: async (sock, msg, args) => {
      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) return reply(sock, msg, `Reply to image with .rotate 90`);
      const deg = parseInt(args[0]) || 90;
      try {
        const stream = await downloadContentFromMessage(img, "image");
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        const sharp = require("sharp");
        const out = await sharp(buf).rotate(deg).toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: out, caption: `🔄 ${B("Rotated")} ${deg}°` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },
  }
};
