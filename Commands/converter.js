// Commands/converter.js - CONVERTER - Real Media Converter
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const os = require("os");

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
function getQuoted(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;
  return { quotedMessage: ctx.quotedMessage, stanzaId: ctx.stanzaId, participant: ctx.participant };
}
async function downloadQuotedOrSelf(msg, typeWanted) {
  // Returns { buffer, type, mimetype }
  const q = getQuoted(msg);
  const source = q ? q.quotedMessage : msg.message;
  const m = source;
  let content = null, type = null;
  if (m.imageMessage) { content = m.imageMessage; type = "image"; }
  else if (m.videoMessage) { content = m.videoMessage; type = "video"; }
  else if (m.stickerMessage) { content = m.stickerMessage; type = "sticker"; }
  else if (m.audioMessage) { content = m.audioMessage; type = "audio"; }
  else if (m.documentMessage) { content = m.documentMessage; type = "document"; }
  else if (m.pttMessage) { content = m.pttMessage; type = "audio"; }
  if (!content) return null;
  const stream = await downloadContentFromMessage(content, type === "sticker" ? "sticker" : type);
  let buffer = Buffer.from([]);
  for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
  return { buffer, type, mimetype: content.mimetype || "", fileName: content.fileName || "" };
}
function tmpFile(ext) { return path.join(os.tmpdir(), `conv_${Date.now()}_${Math.floor(Math.random() * 9999)}.${ext}`); }
function runFFmpeg(input, output, args) {
  return new Promise((resolve, reject) => {
    exec(`ffmpeg -y -i "${input}" ${args} "${output}"`, (err) => {
      if (err) reject(err); else resolve(output);
    });
  });
}
async function toWebp(buffer) {
  // Try sharp, fallback to ffmpeg
  try {
    const sharp = require("sharp");
    return await sharp(buffer).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
  } catch {
    const inp = tmpFile("png"); const out = tmpFile("webp");
    fs.writeFileSync(inp, buffer);
    await runFFmpeg(inp, out, `-vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000" -lossless 0`);
    const res = fs.readFileSync(out);
    try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
    return res;
  }
}

module.exports = {
  category: "CONVERTER",
  commands: {

    // 1 - STICKER: image/video -> sticker (real)
    sticker: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg, "sticker");
      if (!dl) return reply(sock, msg, `Send / reply to an image or video with .sticker`);
      if (dl.type === "image") {
        const webp = await toWebp(dl.buffer);
        await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
      } else if (dl.type === "video") {
        const inp = tmpFile("mp4"); const out = tmpFile("webp");
        fs.writeFileSync(inp, dl.buffer);
        await runFFmpeg(inp, out, `-vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2" -t 6 -loop 0`);
        const webp = fs.readFileSync(out);
        await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
        try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
      } else return reply(sock, msg, `❌ Only image / video can become sticker`);
    },

    // 2 - S: alias
    s: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "image") return reply(sock, msg, `Reply to image with .s`);
      const webp = await toWebp(dl.buffer);
      await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
    },

    // 3 - TOIMG: sticker -> image (real)
    toimg: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl) return reply(sock, msg, `Reply to a sticker with .toimg`);
      if (dl.type === "sticker") {
        // Webp to PNG via sharp / ffmpeg
        try {
          const sharp = require("sharp");
          const png = await sharp(dl.buffer).png().toBuffer();
          await sock.sendMessage(msg.key.remoteJid, { image: png, caption: `🖼️ ${B("Sticker to Image")}` }, { quoted: msg });
        } catch {
          const inp = tmpFile("webp"); const out = tmpFile("png");
          fs.writeFileSync(inp, dl.buffer);
          await runFFmpeg(inp, out, ``);
          await sock.sendMessage(msg.key.remoteJid, { image: fs.readFileSync(out) }, { quoted: msg });
          try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
        }
      } else if (dl.type === "image") {
        await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer }, { quoted: msg });
      } else return reply(sock, msg, `❌ Reply to a sticker`);
    },

    // 4 - TOIMAGE alias
    toimage: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "sticker") return reply(sock, msg, `Reply to sticker with .toimage`);
      try {
        const sharp = require("sharp");
        const png = await sharp(dl.buffer).png().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: png }, { quoted: msg });
      } catch {
        const inp = tmpFile("webp"); const out = tmpFile("png");
        fs.writeFileSync(inp, dl.buffer); await runFFmpeg(inp, out, ``);
        await sock.sendMessage(msg.key.remoteJid, { image: fs.readFileSync(out) }, { quoted: msg });
      }
    },

    // 5 - TOMP3: video / audio -> mp3 (real ffmpeg)
    tomp3: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || (dl.type !== "video" && dl.type !== "audio")) return reply(sock, msg, `Reply to a video / audio with .tomp3`);
      const inp = tmpFile(dl.type === "video" ? "mp4" : "ogg"); const out = tmpFile("mp3");
      fs.writeFileSync(inp, dl.buffer);
      await runFFmpeg(inp, out, `-vn -codec:a libmp3lame -q:a 2`);
      await sock.sendMessage(msg.key.remoteJid, { audio: fs.readFileSync(out), mimetype: "audio/mpeg" }, { quoted: msg });
      try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
    },

    // 6 - TOAUDIO alias
    toaudio: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "video") return reply(sock, msg, `Reply to video with .toaudio`);
      const inp = tmpFile("mp4"); const out = tmpFile("mp3");
      fs.writeFileSync(inp, dl.buffer);
      await runFFmpeg(inp, out, `-vn -codec:a libmp3lame`);
      await sock.sendMessage(msg.key.remoteJid, { audio: fs.readFileSync(out), mimetype: "audio/mpeg" }, { quoted: msg });
      try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
    },

    // 7 - TOVN: audio / video -> voice note (real - ptt:true)
    tovn: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || (dl.type !== "audio" && dl.type !== "video")) return reply(sock, msg, `Reply to audio / video with .tovn`);
      if (dl.type === "audio") {
        await sock.sendMessage(msg.key.remoteJid, { audio: dl.buffer, mimetype: "audio/mp4", ptt: true }, { quoted: msg });
      } else {
        const inp = tmpFile("mp4"); const out = tmpFile("ogg");
        fs.writeFileSync(inp, dl.buffer);
        await runFFmpeg(inp, out, `-vn -c:a libopus`);
        await sock.sendMessage(msg.key.remoteJid, { audio: fs.readFileSync(out), mimetype: "audio/ogg; codecs=opus", ptt: true }, { quoted: msg });
        try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
      }
    },

    // 8 - TOVOICE alias
    tovoice: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl) return reply(sock, msg, `Reply to audio with .tovoice`);
      await sock.sendMessage(msg.key.remoteJid, { audio: dl.buffer, mimetype: "audio/mp4", ptt: true }, { quoted: msg });
    },

    // 9 - TOMP4: sticker / gif -> mp4 (real ffmpeg)
    tomp4: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl) return reply(sock, msg, `Reply to sticker / video with .tomp4`);
      if (dl.type === "video") { await sock.sendMessage(msg.key.remoteJid, { video: dl.buffer }, { quoted: msg }); return; }
      const inp = tmpFile("webp"); const out = tmpFile("mp4");
      fs.writeFileSync(inp, dl.buffer);
      await runFFmpeg(inp, out, `-vf "scale=512:512" -c:v libx264 -pix_fmt yuv420p -t 3`);
      await sock.sendMessage(msg.key.remoteJid, { video: fs.readFileSync(out) }, { quoted: msg });
      try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
    },

    // 10 - TOVIDEO alias
    tovideo: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "sticker") return reply(sock, msg, `Reply to sticker with .tovideo`);
      const inp = tmpFile("webp"); const out = tmpFile("mp4");
      fs.writeFileSync(inp, dl.buffer);
      await runFFmpeg(inp, out, `-vf "scale=512:512" -c:v libx264 -pix_fmt yuv420p -t 3`);
      await sock.sendMessage(msg.key.remoteJid, { video: fs.readFileSync(out) }, { quoted: msg });
      try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
    },

    // 11 - TOGIF: video -> gif (real ffmpeg)
    togif: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "video") return reply(sock, msg, `Reply to video with .togif`);
      const inp = tmpFile("mp4"); const out = tmpFile("gif");
      fs.writeFileSync(inp, dl.buffer);
      await runFFmpeg(inp, out, `-vf "fps=10,scale=320:-1:flags=lanczos" -t 5`);
      await sock.sendMessage(msg.key.remoteJid, { video: fs.readFileSync(out), gifPlayback: true, caption: `🎞️ ${S("Video to GIF")}` }, { quoted: msg });
      try { fs.unlinkSync(inp); fs.unlinkSync(out); } catch {}
    },

    // 12 - TOWEBP: image -> webp (real sharp)
    towebp: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "image") return reply(sock, msg, `Reply to image with .towebp`);
      const webp = await toWebp(dl.buffer);
      await sock.sendMessage(msg.key.remoteJid, { document: webp, fileName: "image.webp", mimetype: "image/webp" }, { quoted: msg });
    },

    // 13 - TOPNG: sticker / webp -> png
    topng: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl) return reply(sock, msg, `Reply to sticker / image with .topng`);
      try {
        const sharp = require("sharp");
        const png = await sharp(dl.buffer).png().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: png, caption: `🖼️ ${M("PNG")}` }, { quoted: msg });
      } catch {
        await reply(sock, msg, `❌ Sharp not installed - install sharp: npm i sharp`);
      }
    },

    // 14 - TOJPG: image -> jpg
    tojpg: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "image") return reply(sock, msg, `Reply to image with .tojpg`);
      try {
        const sharp = require("sharp");
        const jpg = await sharp(dl.buffer).jpeg().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { image: jpg, caption: `🖼️ ${D("JPG")}` }, { quoted: msg });
      } catch {
        await sock.sendMessage(msg.key.remoteJid, { image: dl.buffer }, { quoted: msg });
      }
    },

    // 15 - TODOC: media -> document (real - sends same buffer as doc)
    todoc: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl) return reply(sock, msg, `Reply to any media with .todoc`);
      const ext = dl.type === "image" ? "jpg" : dl.type === "video" ? "mp4" : dl.type === "audio" ? "mp3" : "webp";
      await sock.sendMessage(msg.key.remoteJid, { document: dl.buffer, fileName: `file.${ext}`, mimetype: dl.mimetype || "application/octet-stream" }, { quoted: msg });
    },

    // 16 - TODOCUMENT alias
    todocument: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl) return reply(sock, msg, `Reply to media with .todocument`);
      await sock.sendMessage(msg.key.remoteJid, { document: dl.buffer, fileName: `file.${dl.type}` }, { quoted: msg });
    },

    // 17 - TOMPT3 typo alias - real tomp3
    tomp33: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "video") return reply(sock, msg, `Reply to video with .tomp3`);
      const inp = tmpFile("mp4"); const out = tmpFile("mp3");
      fs.writeFileSync(inp, dl.buffer);
      await runFFmpeg(inp, out, `-vn -codec:a libmp3lame`);
      await sock.sendMessage(msg.key.remoteJid, { audio: fs.readFileSync(out), mimetype: "audio/mpeg" }, { quoted: msg });
    },

    // 18 - STICKER CROP: sticker with crop - real sharp
    stickercrop: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "image") return reply(sock, msg, `Reply to image with .stickercrop`);
      try {
        const sharp = require("sharp");
        const webp = await sharp(dl.buffer).resize(512, 512, { fit: "cover" }).webp().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ Need sharp`); }
    },

    // 19 - CIRCLE STICKER: real - circular crop via sharp
    circlesticker: async (sock, msg) => {
      const dl = await downloadQuotedOrSelf(msg);
      if (!dl || dl.type !== "image") return reply(sock, msg, `Reply to image with .circlesticker`);
      try {
        const sharp = require("sharp");
        const size = 512;
        const circle = Buffer.from(`<svg><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" /></svg>`);
        const webp = await sharp(dl.buffer).resize(size, size, { fit: "cover" }).composite([{ input: circle, blend: "dest-in" }]).webp().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ Need sharp`); }
    },

    // 20 - EMOJI STICKER: text -> sticker (real - uses canvas via sharp svg)
    emojisticker: async (sock, msg, args) => {
      const emoji = args[0];
      if (!emoji) return reply(sock, msg, `Usage: .emojisticker 😂`);
      try {
        const sharp = require("sharp");
        const svg = `<svg width="512" height="512"><text x="256" y="340" font-size="300" text-anchor="middle">${emoji}</text></svg>`;
        const webp = await sharp(Buffer.from(svg)).webp().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ Need sharp`); }
    },

    // 21 - TEXT STICKER: text -> sticker (real svg)
    textsticker: async (sock, msg, args) => {
      const text = args.join(" ");
      if (!text) return reply(sock, msg, `Usage: .textsticker Hello`);
      try {
        const sharp = require("sharp");
        const svg = `<svg width="512" height="512"><rect width="512" height="512" fill="white"/><text x="256" y="256" font-size="48" font-family="sans-serif" font-weight="bold" text-anchor="middle" fill="black">${text.slice(0, 30)}</text></svg>`;
        const webp = await sharp(Buffer.from(svg)).webp().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ Need sharp`); }
    },
  }
};
