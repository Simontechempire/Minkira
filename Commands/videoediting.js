// Commands/videoediting.js - VIDEO EDITING - 20 Commands
// Usage: Reply to a video with command, e.g. reply to video with .vmute
// Needs: ffmpeg installed + npm install fluent-ffmpeg

const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const ffmpeg = require("fluent-ffmpeg");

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
  for await (const c of stream) buf = Buffer.concat([buf, c]);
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
    cmd.on("end", () => resolve(true)).on("error", (e) => reject(e)).run();
  });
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

    // Output type
    const isAudio = mode === "vmp3";
    const isGif = mode === "vgif";
    output = tmpPath(isAudio ? "mp3" : isGif ? "gif" : "mp4");

    // 02 Trim - .vtrim 0 10
    if (mode === "vtrim") {
      const start = parseFloat(args[0]) || 0;
      const dur = parseFloat(args[1]) || 10;
      await runFfmpeg(input, output, (c) => c.setStartTime(start).setDuration(dur).videoCodec("libx264").audioCodec("aac"));
    }
    // 03 Mute
    if (mode === "vmute") {
      await runFfmpeg(input, output, (c) => c.noAudio().videoCodec("libx264"));
    }
    // 04 Volume - .vvolume 2
    if (mode === "vvolume") {
      const vol = parseFloat(args[0]) || 1;
      await runFfmpeg(input, output, (c) => c.audioFilter(`volume=${vol}`).videoCodec("libx264").audioCodec("aac"));
    }
    // 05 Speed - .vspeed 2 / .vspeed 0.5
    if (mode === "vspeed") {
      const s = parseFloat(args[0]) || 1;
      await runFfmpeg(input, output, (c) => c.videoFilter(`setpts=${1 / s}*PTS`).audioFilter(`atempo=${s}`).videoCodec("libx264").audioCodec("aac"));
    }
    // 06 Slow 0.5x
    if (mode === "vslow") {
      await runFfmpeg(input, output, (c) => c.videoFilter("setpts=2*PTS").audioFilter("atempo=0.5").videoCodec("libx264").audioCodec("aac"));
    }
    // 07 Fast 2x
    if (mode === "vfast") {
      await runFfmpeg(input, output, (c) => c.videoFilter("setpts=0.5*PTS").audioFilter("atempo=2.0").videoCodec("libx264").audioCodec("aac"));
    }
    // 08 Gray
    if (mode === "vgray") {
      await runFfmpeg(input, output, (c) => c.videoFilter("hue=s=0").videoCodec("libx264").audioCodec("aac"));
    }
    // 09 Sepia
    if (mode === "vsepia") {
      await runFfmpeg(input, output, (c) => c.videoFilter("colorbalance=rs=0.3:gs=-0.1:bs=-0.4,hue=s=0.6").videoCodec("libx264").audioCodec("aac"));
    }
    // 10 Blur
    if (mode === "vblur") {
      await runFfmpeg(input, output, (c) => c.videoFilter("boxblur=10:5").videoCodec("libx264").audioCodec("aac"));
    }
    // 11 Bright
    if (mode === "vbright") {
      await runFfmpeg(input, output, (c) => c.videoFilter("eq=brightness=0.3").videoCodec("libx264").audioCodec("aac"));
    }
    // 12 Dark
    if (mode === "vdark") {
      await runFfmpeg(input, output, (c) => c.videoFilter("eq=brightness=-0.3").videoCodec("libx264").audioCodec("aac"));
    }
    // 13 Flip - .vflip / .vflip up
    if (mode === "vflip") {
      const dir = String(args[0] || "left").toLowerCase();
      const filter = dir === "up" || dir === "vertical" ? "vflip" : "hflip";
      await runFfmpeg(input, output, (c) => c.videoFilter(filter).videoCodec("libx264").audioCodec("aac"));
    }
    // 14 Rotate - .vrotate 90
    if (mode === "vrotate") {
      const deg = parseInt(args[0], 10) || 90;
      let filter = "transpose=1";
      if (deg === 180) filter = "hflip,vflip";
      if (deg === 270) filter = "transpose=2";
      await runFfmpeg(input, output, (c) => c.videoFilter(filter).videoCodec("libx264").audioCodec("aac"));
    }
    // 15 Crop center
    if (mode === "vcrop") {
      await runFfmpeg(input, output, (c) => c.videoFilter("crop=iw*0.8:ih*0.8").videoCodec("libx264").audioCodec("aac"));
    }
    // 16 Resize - .vresize 480
    if (mode === "vresize") {
      const w = parseInt(args[0], 10) || 480;
      await runFfmpeg(input, output, (c) => c.size(`${w}x?`).videoCodec("libx264").audioCodec("aac"));
    }
    // 17 GIF
    if (mode === "vgif") {
      await runFfmpeg(input, output, (c) => c.noAudio().videoFilter("fps=10,scale=320:-1:flags=lanczos").outputOptions(["-loop", "0"]));
    }
    // 18 MP3
    if (mode === "vmp3") {
      await runFfmpeg(input, output, (c) => c.noVideo().audioCodec("libmp3lame"));
    }
    // 19 Reverse
    if (mode === "vreverse") {
      await runFfmpeg(input, output, (c) => c.videoFilter("reverse").audioFilter("areverse").videoCodec("libx264").audioCodec("aac"));
    }
    // 20 Text - .vtext Hello
    if (mode === "vtext") {
      const text = args.join(" ").trim() || "MINKIRA";
      const safe = text.replace(/'/g, "").replace(/:/g, " ").slice(0, 50);
      await runFfmpeg(input, output, (c) => c.videoFilter(`drawtext=text='${safe}':fontsize=40:fontcolor=white:x=(w-text_w)/2:y=20:box=1:boxcolor=black@0.5`).videoCodec("libx264").audioCodec("aac"));
    }

    if (isAudio) {
      await sock.sendMessage(msg.key.remoteJid, { audio: fs.readFileSync(output), mimetype: "audio/mp4", ptt: false }, { quoted: msg });
    } else if (isGif) {
      await sock.sendMessage(msg.key.remoteJid, { video: fs.readFileSync(output), gifPlayback: true, caption: "GIF created." }, { quoted: msg });
    } else {
      await sock.sendMessage(msg.key.remoteJid, { video: fs.readFileSync(output), caption: "Video edited." }, { quoted: msg });
    }

  } catch (e) {
    console.log('[VIDEO EDIT ERROR]', e.message);
    await reply(sock, msg, `Failed to edit video: ${e.message}\n\nMake sure ffmpeg is installed on your server.`);
  } finally {
    try { if (input && fs.existsSync(input)) fs.unlinkSync(input); } catch {}
    try { if (output && fs.existsSync(output)) fs.unlinkSync(output); } catch {}
  }
}

function menuText() {
  return `VIDEO EDITING - 20 COMMANDS\n\nReply to a video with any command:\n\n01. .video - Show this menu\n02. .vtrim 0 10 - Trim from 0s for 10s\n03. .vmute - Remove audio\n04. .vvolume 2 - Change volume\n05. .vspeed 2 - Speed, e.g. .vspeed 0.5\n06. .vslow - Slow motion 0.5x\n07. .vfast - Fast 2x\n08. .vgray - Black and white\n09. .vsepia - Sepia\n10. .vblur - Blur\n11. .vbright - Brighter\n12. .vdark - Darker\n13. .vflip - Flip, .vflip up for vertical\n14. .vrotate 90 - Rotate\n15. .vcrop - Crop center\n16. .vresize 480 - Resize width\n17. .vgif - Convert to GIF\n18. .vmp3 - Extract audio to MP3\n19. .vreverse - Reverse video\n20. .vtext Hello - Add text on video`;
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
