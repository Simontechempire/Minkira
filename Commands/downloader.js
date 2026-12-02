// Commands/downloader.js - DOWNLOADER - Real Downloader
// Needs: npm i yt-dlp-exec
// TikTok = TikWM (no key), YouTube = yt-dlp (real), FB/IG/X = Cobalt (no key)

const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const ytdlp = require("yt-dlp-exec");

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
function isUrl(t) { return /^https?:\/\//i.test(t); }
async function cobaltDownload(url) {
  const res = await fetch("https://api.cobalt.tools/api/json", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({ url, downloadMode: "auto", filenameStyle: "basic", videoQuality: "720" })
  });
  const j = await res.json();
  if (j.status === "error") throw new Error(j.text || "Cobalt failed");
  if (j.status === "stream") return j.url;
  if (j.status === "redirect") return j.url;
  if (j.picker) return j.picker[0].url;
  throw new Error("No video found");
}

module.exports = {
  category: "DOWNLOADER",
  commands: {

    // 1 - YTMP3: real via yt-dlp
    ytmp3: async (sock, msg, args) => {
      const url = args[0];
      if (!url || !isUrl(url)) return reply(sock, msg, `Usage: .ytmp3 https://youtube.com/watch?v=xxx`);
      await reply(sock, msg, `🎵 ${I("Downloading MP3...")}`);
      try {
        const outPath = path.join(__dirname, `../temp-${Date.now()}.mp3`);
        await ytdlp(url, { extractAudio: true, audioFormat: "mp3", audioQuality: 0, output: outPath, noPlaylist: true });
        const buf = fs.readFileSync(outPath);
        await sock.sendMessage(msg.key.remoteJid, { audio: buf, mimetype: "audio/mpeg", fileName: "audio.mp3" }, { quoted: msg });
        fs.unlinkSync(outPath);
      } catch (e) { await reply(sock, msg, `❌ ${B("YTMP3 Failed:")} ${e.message}`); }
    },

    // 2 - YTMP4: real via yt-dlp
    ytmp4: async (sock, msg, args) => {
      const url = args[0];
      if (!url || !isUrl(url)) return reply(sock, msg, `Usage: .ytmp4 https://youtube.com/watch?v=xxx`);
      await reply(sock, msg, `🎬 ${I("Downloading MP4...")}`);
      try {
        const outPath = path.join(__dirname, `../temp-${Date.now()}.mp4`);
        await ytdlp(url, { format: "mp4[height<=720]/best[height<=720]", output: outPath, noPlaylist: true });
        const buf = fs.readFileSync(outPath);
        await sock.sendMessage(msg.key.remoteJid, { video: buf, caption: `🎬 ${B("YT VIDEO")}`, fileName: "video.mp4" }, { quoted: msg });
        fs.unlinkSync(outPath);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 3 - YT: alias - auto detect audio/video? Default video
    yt: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .yt https://youtube.com/watch?v=xxx\nUse .ytmp3 for audio, .ytmp4 for video`);
      await reply(sock, msg, `🎬 ${I("Downloading... Use .ytmp3 for audio")}`);
      try {
        const outPath = path.join(__dirname, `../temp-${Date.now()}.mp4`);
        await ytdlp(url, { format: "mp4[height<=720]/best[height<=720]", output: outPath, noPlaylist: true });
        const buf = fs.readFileSync(outPath);
        await sock.sendMessage(msg.key.remoteJid, { video: buf, fileName: "video.mp4" }, { quoted: msg });
        fs.unlinkSync(outPath);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 4 - PLAY: search + download MP3 via yt-dlp ytsearch
    play: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .play Asake Lonely At The Top`);
      await reply(sock, msg, `🎵 ${I("Searching & downloading:")} ${q}`);
      try {
        const outPath = path.join(__dirname, `../temp-${Date.now()}.mp3`);
        await ytdlp(`ytsearch1:${q}`, { extractAudio: true, audioFormat: "mp3", audioQuality: 0, output: outPath, noPlaylist: true });
        const buf = fs.readFileSync(outPath);
        await sock.sendMessage(msg.key.remoteJid, { audio: buf, mimetype: "audio/mpeg", fileName: `${q}.mp3` }, { quoted: msg });
        fs.unlinkSync(outPath);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 5 - SONG: alias
    song: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .song Burna Boy City Boys`);
      await reply(sock, msg, `🎵 ${I("Downloading song...")}`);
      try {
        const outPath = path.join(__dirname, `../temp-${Date.now()}.mp3`);
        await ytdlp(`ytsearch1:${q}`, { extractAudio: true, audioFormat: "mp3", audioQuality: 0, output: outPath, noPlaylist: true });
        const buf = fs.readFileSync(outPath);
        await sock.sendMessage(msg.key.remoteJid, { audio: buf, mimetype: "audio/mpeg", fileName: `${q}.mp3` }, { quoted: msg });
        fs.unlinkSync(outPath);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 6 - VIDEO: search + download video
    video: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .video Funny cats`);
      await reply(sock, msg, `🎬 ${I("Downloading video...")}`);
      try {
        const outPath = path.join(__dirname, `../temp-${Date.now()}.mp4`);
        await ytdlp(`ytsearch1:${q}`, { format: "mp4[height<=720]/best[height<=720]", output: outPath, noPlaylist: true });
        const buf = fs.readFileSync(outPath);
        await sock.sendMessage(msg.key.remoteJid, { video: buf, fileName: `${q}.mp4` }, { quoted: msg });
        fs.unlinkSync(outPath);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 7 - TIKTOK: real via TikWM (no watermark)
    tiktok: async (sock, msg, args) => {
      const url = args[0];
      if (!url || !isUrl(url)) return reply(sock, msg, `Usage: .tiktok https://www.tiktok.com/@user/video/xxx`);
      await reply(sock, msg, `🎵 ${I("Downloading TikTok...")}`);
      try {
        const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`);
        const j = await res.json();
        const d = j.data;
        if (!d?.play) return reply(sock, msg, `❌ TikTok not found`);
        await sock.sendMessage(msg.key.remoteJid, { video: { url: d.play }, caption: `🎵 ${B("TIKTOK")}\n👤 @${d.author?.unique_id}\n❤️ ${d.digg_count} | 💬 ${d.comment_count}\n📝 ${d.title || ""}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 8 - TT alias
    tt: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .tt https://tiktok.com/...`);
      try {
        const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`);
        const j = await res.json();
        await sock.sendMessage(msg.key.remoteJid, { video: { url: j.data.play }, caption: `🎵 ${B("TIKTOK")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 9 - TIKTOK MP3: TikTok audio only
    tiktokmp3: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .tiktokmp3 https://tiktok.com/...`);
      try {
        const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`);
        const j = await res.json();
        await sock.sendMessage(msg.key.remoteJid, { audio: { url: j.data.music }, mimetype: "audio/mpeg" }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 10 - TIKTOK IMAGE: TikTok photo / cover
    tiktokimg: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .tiktokimg https://tiktok.com/...`);
      try {
        const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`);
        const j = await res.json();
        await sock.sendMessage(msg.key.remoteJid, { image: { url: j.data.cover }, caption: `🎵 ${B("TIKTOK COVER")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 11 - INSTAGRAM: real via Cobalt
    insta: async (sock, msg, args) => {
      const url = args[0];
      if (!url || !isUrl(url)) return reply(sock, msg, `Usage: .insta https://instagram.com/reel/xxx`);
      await reply(sock, msg, `📸 ${I("Downloading Instagram...")}`);
      try {
        const dl = await cobaltDownload(url);
        await sock.sendMessage(msg.key.remoteJid, { video: { url: dl }, caption: `📸 ${B("INSTAGRAM")}` }, { quoted: msg });
      } catch (e) { await reply(sock, msg, `❌ ${e.message}\n${I("Try public reel / post")}`); }
    },

    // 12 - IG alias
    ig: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .ig https://instagram.com/reel/xxx`);
      try { const dl = await cobaltDownload(url); await sock.sendMessage(msg.key.remoteJid, { video: { url: dl }, caption: `📸 ${B("IG")}` }, { quoted: msg }); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 13 - FACEBOOK: real via Cobalt
    fb: async (sock, msg, args) => {
      const url = args[0];
      if (!url || !isUrl(url)) return reply(sock, msg, `Usage: .fb https://facebook.com/...`);
      await reply(sock, msg, `📘 ${I("Downloading Facebook...")}`);
      try { const dl = await cobaltDownload(url); await sock.sendMessage(msg.key.remoteJid, { video: { url: dl }, caption: `📘 ${B("FACEBOOK")}` }, { quoted: msg }); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 14 - FACEBOOK alias
    facebook: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .facebook https://facebook.com/...`);
      try { const dl = await cobaltDownload(url); await sock.sendMessage(msg.key.remoteJid, { video: { url: dl } }, { quoted: msg }); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 15 - TWITTER / X: real via Cobalt
    twitter: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .twitter https://x.com/...`);
      try { const dl = await cobaltDownload(url); await sock.sendMessage(msg.key.remoteJid, { video: { url: dl }, caption: `🐦 ${B("TWITTER / X")}` }, { quoted: msg }); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 16 - X alias
    x: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .x https://x.com/...`);
      try { const dl = await cobaltDownload(url); await sock.sendMessage(msg.key.remoteJid, { video: { url: dl } }, { quoted: msg }); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 17 - PINTEREST: real via Cobalt
    pinterest: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .pinterest https://pin.it/...`);
      try { const dl = await cobaltDownload(url); await sock.sendMessage(msg.key.remoteJid, { image: { url: dl }, caption: `📌 ${B("PINTEREST")}` }, { quoted: msg }); } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 18 - YOUTUBE SEARCH INFO: real via yt-dlp --dump-json (no download, just info)
    ytinfo: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .ytinfo https://youtube.com/watch?v=xxx`);
      try {
        const info = await ytdlp(url, { dumpSingleJson: true, noPlaylist: true });
        await reply(sock, msg, `🎬 ${B("YT INFO")}\n\n📌 ${info.title}\n👤 ${info.uploader}\n⏱️ ${Math.floor((info.duration || 0) / 60)}:${String((info.duration || 0) % 60).padStart(2, "0")}\n👁️ ${info.view_count} views\n👍 ${info.like_count} likes\n📅 ${info.upload_date}`);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 19 - YT SEARCH: search YouTube via yt-dlp
    ytsearch: async (sock, msg, args) => {
      const q = args.join(" ");
      if (!q) return reply(sock, msg, `Usage: .ytsearch Asake`);
      try {
        const info = await ytdlp(`ytsearch5:${q}`, { dumpSingleJson: true, noPlaylist: true });
        let out = `🔍 ${D("YT SEARCH")}: ${q}\n\n`;
        const entries = info.entries || [info];
        entries.slice(0, 5).forEach((v, i) => { out += `${i + 1}. ${v.title}\n   👤 ${v.uploader} | ⏱️ ${Math.floor((v.duration || 0) / 60)} min\n   🔗 ${v.webpage_url}\n\n`; });
        await reply(sock, msg, out);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },

    // 20 - SPOTIFY: search + download via yt-dlp (Spotify URL -> YouTube search by title)
    spotify: async (sock, msg, args) => {
      const url = args[0];
      if (!url) return reply(sock, msg, `Usage: .spotify https://open.spotify.com/track/xxx`);
      await reply(sock, msg, `🎧 ${I("Downloading Spotify (via YouTube search)...")}`);
      try {
        // Get Spotify title via oEmbed (no key)
        const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
        const j = await res.json();
        const title = j.title || url;
        const outPath = path.join(__dirname, `../temp-${Date.now()}.mp3`);
        await ytdlp(`ytsearch1:${title}`, { extractAudio: true, audioFormat: "mp3", audioQuality: 0, output: outPath, noPlaylist: true });
        const buf = fs.readFileSync(outPath);
        await sock.sendMessage(msg.key.remoteJid, { audio: buf, mimetype: "audio/mpeg", fileName: `${title}.mp3` }, { quoted: msg });
        fs.unlinkSync(outPath);
      } catch (e) { await reply(sock, msg, `❌ ${e.message}`); }
    },
  }
};
