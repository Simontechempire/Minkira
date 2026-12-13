// Commands/videoediting.js - VIDEO EDITING - 20 Commands - REAL FFMPEG ONLY
// Usage: Reply to a video with command, e.g. reply to video with .vmute
// Needs: ffmpeg installed + npm install fluent-ffmpeg

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const ffmpeg = require("fluent-ffmpeg");

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB real limit, WhatsApp limit

// Fail fast if ffmpeg is missing - no fake processing
try {
  execSync("ffmpeg -version", { stdio: "ignore" });
} catch {
  console.error("[VIDEO EDIT] ffmpeg NOT installed. Run: pkg install ffmpeg OR apt install ffmpeg");
}

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function getVideoMessage(msg) {
  const m = msg.message;
  if (!m) return null;
  if (m.videoMessage) return m.videoMessage;
  const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage;
  if (quoted?.videoMessage) return quoted.videoMessage;
  return null;
}

async function downloadVideo(vMsg) {
  const stream = await downloadContentFromMessage(vMsg, "video");
  let buf = Buffer.from([]);
  for await (const c of stream) {
    buf = Buffer.concat([buf, c]);
    if (buf.length > MAX_VIDEO_BYTES) throw new Error("Video too large. Max 50MB.");
  }
  if (buf.length === 0) throw new Error("Downloaded video is empty.");
  return buf;
}

function tmpPath(ext) {
  const dir = path.join(__dirname, "../database/tmp_video");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${Date.now()}_${Math.floor(Math.random() * 9999)}.${ext}`);
}

function runFfmpeg(input, output, build) {
  return new Promise((resolve, reject) => {
    let cmd = ffmpeg(input).output(output);
    cmd = build(cmd);
    cmd.on("end", () => resolve(true)).on("error", (e) => reject(new Error(e.message))).run();
  });
}

// Build atempo chain for any speed 0.25 - 4, no guessing
function atempoChain(speed) {
  if (speed >= 0.5 && speed <= 2.0) return `atempo=${speed}`;
  if (speed < 0.5) {
    // e.g 0.25 = 0.5 * 0.5
    const steps = [];
    let s = speed;
    while (s < 0.5) { steps.push("atempo=0.5"); s = s / 0.5; }
    steps.push(`atempo=${s}`);
    return steps.join(",");
  }
  // > 2.0, e.g 4 = 2.0 * 2.0
  const steps = [];
  let s = speed;
  while (s > 2.0) { steps.push("atempo=2.0"); s = s / 2.0; }
  steps.push(`atempo=${s}`);
  return steps.join(",");
}

function getFontPath() {
  const candidates = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/system/fonts/DroidSans-Bold.ttf",
    "/data/data/com.termux/files/usr/share/fonts/DejaVuSans-Bold.ttf",
    path.join(__dirname, "../assets/DejaVuSans-Bold.ttf"),
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return null;
}

function requireNumber(value, name, min, max) {
  const n = Number(value);
  if (value === undefined || value === "" || Number.isNaN(n)) {
    throw new Error(`${name} is required. Example: ${name} must be a number.`);
  }
  if (n < min || n > max) throw new Error(`${name} must be between ${min} and ${max}. You sent: ${value}`);
  return n;
}

async function editVideo(sock, msg, args, mode) {
  let input = null, output = null;
  try {
    const vMsg = getVideoMessage(msg);
    if (!vMsg) return reply(sock, msg, "Reply to a video with this command.\nExample: Reply to video with .vmute");

    await reply(sock, msg, "Processing video, please wait...");
    const buf = await downloadVideo(vMsg);
    input = tmpPath("mp4");
    fs.writeFileSync(input, buf);

    const isAudio = mode === "vmp3";
    const isGif = mode === "vgif";
    output = tmpPath(isAudio ? "mp3" : isGif ? "gif" : "mp4");

    if (mode === "vtrim") {
      if (args.length < 2) throw new Error("Usage: .vtrim <start> <duration>\nExample: .vtrim 0 10");
      const start = requireNumber(args[0], "Start", 0, 3600);
      const dur = requireNumber(args[1], "Duration", 1, 300);
      await runFfmpeg(input, output, (c) => c.setStartTime(start).setDuration(dur).videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vmute") {
      await runFfmpeg(input, output, (c) => c.noAudio().videoCodec("libx264"));
    }
    else if (mode === "vvolume") {
      if (args.length < 1) throw new Error("Usage: .vvolume <0.1-5>\nExample: .vvolume 2");
      const vol = requireNumber(args[0], "Volume", 0.1, 5);
      await runFfmpeg(input, output, (c) => c.audioFilter(`volume=${vol}`).videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vspeed") {
      if (args.length < 1) throw new Error("Usage: .vspeed <0.25-4>\nExample: .vspeed 2 or .vspeed 0.5");
      const s = requireNumber(args[0], "Speed", 0.25, 4);
      await runFfmpeg(input, output, (c) => c.videoFilter(`setpts=${1 / s}*PTS`).audioFilter(atempoChain(s)).videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vslow") {
      await runFfmpeg(input, output, (c) => c.videoFilter("setpts=2*PTS").audioFilter("atempo=0.5").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vfast") {
      await runFfmpeg(input, output, (c) => c.videoFilter("setpts=0.5*PTS").audioFilter("atempo=2.0").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vgray") {
      await runFfmpeg(input, output, (c) => c.videoFilter("hue=s=0").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vsepia") {
      await runFfmpeg(input, output, (c) => c.videoFilter("colorbalance=rs=0.3:gs=-0.1:bs=-0.4,hue=s=0.6").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vblur") {
      await runFfmpeg(input, output, (c) => c.videoFilter("boxblur=10:5").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vbright") {
      await runFfmpeg(input, output, (c) => c.videoFilter("eq=brightness=0.3").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vdark") {
      await runFfmpeg(input, output, (c) => c.videoFilter("eq=brightness=-0.3").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vflip") {
      if (args.length < 1) throw new Error("Usage: .vflip <left|up>\nExample: .vflip up");
      const dir = String(args[0]).toLowerCase();
      if (!["left", "up", "vertical", "horizontal"].includes(dir)) throw new Error("Usage: .vflip <left|up>");
      const filter = (dir === "up" || dir === "vertical") ? "vflip" : "hflip";
      await runFfmpeg(input, output, (c) => c.videoFilter(filter).videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vrotate") {
      if (args.length < 1) throw new Error("Usage: .vrotate <90|180|270>\nExample: .vrotate 90");
      const deg = requireNumber(args[0], "Rotate", 0, 360);
      if (![90, 180, 270].includes(deg)) throw new Error("Rotate must be 90, 180 or 270. You sent: " + deg);
      let filter = "transpose=1";
      if (deg === 180) filter = "hflip,vflip";
      if (deg === 270) filter = "transpose=2";
      await runFfmpeg(input, output, (c) => c.videoFilter(filter).videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vcrop") {
      await runFfmpeg(input, output, (c) => c.videoFilter("crop=iw*0.8:ih*0.8").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vresize") {
      if (args.length < 1) throw new Error("Usage: .vresize <width>\nExample: .vresize 480");
      const w = requireNumber(args[0], "Width", 144, 1920);
      await runFfmpeg(input, output, (c) => c.size(`${w}x?`).videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vgif") {
      await runFfmpeg(input, output, (c) => c.noAudio().videoFilter("fps=10,scale=320:-1:flags=lanczos").outputOptions(["-loop", "0"]));
    }
    else if (mode === "vmp3") {
      await runFfmpeg(input, output, (c) => c.noVideo().audioCodec("libmp3lame"));
    }
    else if (mode === "vreverse") {
      await runFfmpeg(input, output, (c) => c.videoFilter("reverse").audioFilter("areverse").videoCodec("libx264").audioCodec("aac"));
    }
    else if (mode === "vtext") {
      const text = args.join(" ").trim();
      if (!text) throw new Error("Usage: .vtext <text>\nExample: .vtext Hello Baby");
      const font = getFontPath();
      if (!font) throw new Error("Font not found for .vtext. Install DejaVuSans-Bold.ttf in assets/ or install ffmpeg fonts.");
      const safe = text.replace(/'/g, "").replace(/:/g, " ").replace(/\n/g, " ").slice(0, 50);
      await runFfmpeg(input, output, (c) => c.videoFilter(`drawtext=text='${safe}':fontfile=${font}:fontsize=40:fontcolor=white:x=(w-text_w)/2:y=20:box=1:boxcolor=black@0.5`).videoCodec("libx264").audioCodec("aac"));
    }
    else {
      throw new Error("Unknown video mode: " + mode);
    }

    if (!fs.existsSync(output) || fs.statSync(output).size === 0) throw new Error("FFmpeg finished but output file is empty.");

    if (isAudio) {
      await sock.sendMessage(msg.key.remoteJid, { audio: fs.readFileSync(output), mimetype: "audio/mp4", ptt: false }, { quoted: msg });
    } else if (isGif) {
      await sock.sendMessage(msg.key.remoteJid, { video: fs.readFileSync(output), gifPlayback: true, caption: "GIF created." }, { quoted: msg });
    } else {
      await sock.sendMessage(msg.key.remoteJid, { video: fs.readFileSync(output), caption: "Video edited." }, { quoted: msg });
    }

  } catch (e) {
    console.log('[VIDEO EDIT ERROR]', e.message);
    await reply(sock, msg, `Failed: ${e.message}`);
  } finally {
    try { if (input && fs.existsSync(input)) fs.unlinkSync(input); } catch {}
    try { if (output && fs.existsSync(output)) fs.unlinkSync(output); } catch {}
  }
}

function menuText() {
  return `VIDEO EDITING - 20 COMMANDS\n\nReply to a video with any command:\n\n01. .video - Show this menu\n02. .vtrim 0 10 - Trim from 0s for 10s\n03. .vmute - Remove audio\n04. .vvolume 2 - Change volume (0.1-5)\n05. .vspeed 2 - Speed (0.25-4)\n06. .vslow - Slow motion 0.5x\n07. .vfast - Fast 2x\n08. .vgray - Black and white\n09. .vsepia - Sepia\n10. .vblur - Blur\n11. .vbright - Brighter\n12. .vdark - Darker\n13. .vflip up - Flip, .vflip left for horizontal\n14. .vrotate 90 - Rotate 90/180/270\n15. .vcrop - Crop center\n16. .vresize 480 - Resize width (144-1920)\n17. .vgif - Convert to GIF\n18. .vmp3 - Extract audio to MP3\n19. .vreverse - Reverse video\n20. .vtext Hello - Add text on video`;
}

module.exports = {
  name: "videoediting",
  category: "VIDEO EDITING",
  commands: {
    video: async (sock, msg) => reply(sock, msg, menuText()),
    vtrim: async (sock, msg, args) => editVideo(sock, msg, args, "vtrim"),
    vmute: async (sock, msg, args) => editVideo(sock, msg, args, "vmute"),
    vvolume: async (sock, msg, args) => editVideo(sock, msg, args, "vvolume"),
    vspeed: async (sock, msg, args) => editVideo(sock, msg, args, "vspeed"),
    vslow: async (sock, msg, args) => editVideo(sock, msg, args, "vslow"),
    vfast: async (sock, msg, args) => editVideo(sock, msg, args, "vfast"),
    vgray: async (sock, msg, args) => editVideo(sock, msg, args, "vgray"),
    vsepia: async (sock, msg, args) => editVideo(sock, msg, args, "vsepia"),
    vblur: async (sock, msg, args) => editVideo(sock, msg, args, "vblur"),
    vbright: async (sock, msg, args) => editVideo(sock, msg, args, "vbright"),
    vdark: async (sock, msg, args) => editVideo(sock, msg, args, "vdark"),
    vflip: async (sock, msg, args) => editVideo(sock, msg, args, "vflip"),
    vrotate: async (sock, msg, args) => editVideo(sock, msg, args, "vrotate"),
    vcrop: async (sock, msg, args) => editVideo(sock, msg, args, "vcrop"),
    vresize: async (sock, msg, args) => editVideo(sock, msg, args, "vresize"),
    vgif: async (sock, msg, args) => editVideo(sock, msg, args, "vgif"),
    vmp3: async (sock, msg, args) => editVideo(sock, msg, args, "vmp3"),
    vreverse: async (sock, msg, args) => editVideo(sock, msg, args, "vreverse"),
    vtext: async (sock, msg, args) => editVideo(sock, msg, args, "vtext"),
  }
};
