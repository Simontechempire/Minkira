// Commands/photoedit.js - PHOTO EDITING - 20 Commands
// Usage: Reply to a photo with command, e.g. reply to photo with .blur
// Needs: npm install sharp

const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function getImageMessage(msg) {
  const m = msg.message;
  if (!m) return null;
  if (m.imageMessage) return m.imageMessage;
  const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage;
  if (quoted?.imageMessage) return quoted.imageMessage;
  // If user sent photo with caption .blur - msg itself is image
  if (m.imageMessage) return m.imageMessage;
  return null;
}

async function downloadImage(imgMsg) {
  const stream = await downloadContentFromMessage(imgMsg, "image");
  let buf = Buffer.from([]);
  for await (const c of stream) buf = Buffer.concat([buf, c]);
  return buf;
}

async function sendEdited(sock, msg, buffer, caption) {
  await sock.sendMessage(msg.key.remoteJid, { image: buffer, caption }, { quoted: msg });
}

// Core edit - one function, real sharp operations
async function editPhoto(sock, msg, args, mode) {
  try {
    const imgMsg = getImageMessage(msg);
    if (!imgMsg) return reply(sock, msg, "Reply to a photo with this command.\nExample: Reply to photo with .blur");

    const input = await downloadImage(imgMsg);
    const sharp = require("sharp");
    let pipeline = sharp(input);
    let caption = "";

    // 02 Blur
    if (mode === "blur") { pipeline = pipeline.blur(8); caption = "Blur applied."; }
    // 03 Brighten
    if (mode === "brighten") { pipeline = pipeline.modulate({ brightness: 1.5 }); caption = "Brightness increased."; }
    // 04 Darken
    if (mode === "darken") { pipeline = pipeline.modulate({ brightness: 0.6 }); caption = "Darkness applied."; }
    // 05 Grayscale
    if (mode === "grayscale") { pipeline = pipeline.grayscale(); caption = "Black and white applied."; }
    // 06 Invert
    if (mode === "invert") { pipeline = pipeline.negate(); caption = "Colors inverted."; }
    // 07 Sepia - real sepia via tint + grayscale
    if (mode === "sepia") {
      pipeline = pipeline.grayscale().tint({ r: 112, g: 66, b: 20 }).modulate({ brightness: 1.05, saturation: 0.7 });
      caption = "Sepia applied.";
    }
    // 08 Sharpen
    if (mode === "sharpen") { pipeline = pipeline.sharpen(5, 1, 2); caption = "Sharpen applied."; }
    // 09 Pixelate - resize small then resize big with nearest
    if (mode === "pixelate") {
      const meta = await sharp(input).metadata();
      const w = meta.width || 800; const h = meta.height || 800;
      const smallW = Math.max(20, Math.floor(w / 20));
      const smallH = Math.max(20, Math.floor(h / 20));
      pipeline = pipeline.resize(smallW, smallH, { kernel: "nearest" }).resize(w, h, { kernel: "nearest" });
      caption = "Pixelate applied.";
    }
    // 10 Cartoon - posterize + edge boost via sharpen + saturation
    if (mode === "cartoon") {
      pipeline = pipeline.modulate({ saturation: 1.8, brightness: 1.05 }).sharpen(3, 1, 3).median(2);
      caption = "Cartoon effect applied.";
    }
    // 11 Sketch - grayscale + invert + blur blend approximated with grayscale + edge
    if (mode === "sketch") {
      // Pencil sketch: grayscale + high contrast + invert
      pipeline = pipeline.grayscale().modulate({ brightness: 1.2 }).linear(1.5, -30).sharpen(2, 1, 1);
      caption = "Pencil sketch applied.";
    }
    // 12 Oil - median + blur + saturation = painting look
    if (mode === "oil") {
      pipeline = pipeline.median(4).blur(0.5).modulate({ saturation: 1.4, brightness: 1.05 });
      caption = "Oil painting applied.";
    }
    // 13 Vintage - warm tint + low saturation + vignette via modulate
    if (mode === "vintage") {
      pipeline = pipeline.modulate({ saturation: 0.7, brightness: 1.05, hue: 10 }).tint({ r: 255, g: 220, b: 180 });
      caption = "Vintage applied.";
    }
    // 14 Neon - high saturation + high contrast + bright
    if (mode === "neon") {
      pipeline = pipeline.modulate({ saturation: 2.2, brightness: 1.2, hue: 15 }).linear(1.3, -20);
      caption = "Neon applied.";
    }
    // 15 Glow - blur overlay simulated with blur + bright
    if (mode === "glow") {
      pipeline = pipeline.blur(1).modulate({ brightness: 1.25, saturation: 1.2 });
      caption = "Glow applied.";
    }
    // 16 Crop - center crop 80%
    if (mode === "crop") {
      const meta = await sharp(input).metadata();
      const w = meta.width || 800; const h = meta.height || 800;
      const cw = Math.floor(w * 0.8); const ch = Math.floor(h * 0.8);
      const left = Math.floor((w - cw) / 2); const top = Math.floor((h - ch) / 2);
      pipeline = pipeline.extract({ left, top, width: cw, height: ch });
      caption = "Cropped to center 80%.";
    }
    // 17 Resize - .resize 500 or .resize 500 500
    if (mode === "resize") {
      const w = parseInt(args[0], 10) || 800;
      const h = parseInt(args[1], 10) || null;
      pipeline = h ? pipeline.resize(w, h) : pipeline.resize(w);
      caption = `Resized to ${w}${h ? "x" + h : " width"}.`;
    }
    // 18 Rotate - .rotate 90
    if (mode === "rotate") {
      const deg = parseInt(args[0], 10) || 90;
      pipeline = pipeline.rotate(deg);
      caption = `Rotated ${deg} degrees.`;
    }
    // 19 Flip - .flip left / .flip up ; default left-right
    if (mode === "flip") {
      const dir = String(args[0] || "left").toLowerCase();
      if (dir === "up" || dir === "vertical" || dir === "v") pipeline = pipeline.flip();
      else pipeline = pipeline.flop();
      caption = dir === "up" || dir === "vertical" || dir === "v" ? "Flipped vertically." : "Flipped horizontally.";
    }
    // 20 Border - white frame 20px + optional color: .border black / red / blue
    if (mode === "border") {
      const colorName = String(args[0] || "white").toLowerCase();
      const colors = { white: "#ffffff", black: "#000000", red: "#ff0000", blue: "#0000ff", green: "#00ff00", yellow: "#ffff00", pink: "#ff69b4" };
      const col = colors[colorName] || "#ffffff";
      pipeline = pipeline.extend({ top: 20, bottom: 20, left: 20, right: 20, background: col });
      caption = `Border added: ${colorName}.`;
    }

    const out = await pipeline.jpeg({ quality: 90 }).toBuffer();
    await sendEdited(sock, msg, out, caption);
  } catch (e) {
    console.log('[PHOTO EDIT ERROR]', e.message);
    await reply(sock, msg, `Failed to edit photo: ${e.message}`);
  }
}

function menuText() {
  return `PHOTO EDITING - 20 COMMANDS\n\nReply to a photo with any command:\n\n01. .photo - Show this menu\n02. .blur - Blur photo\n03. .brighten - Make brighter\n04. .darken - Make darker\n05. .grayscale - Black and white\n06. .invert - Invert colors\n07. .sepia - Sepia effect\n08. .sharpen - Sharpen\n09. .pixelate - Pixelate\n10. .cartoon - Cartoon effect\n11. .sketch - Pencil sketch\n12. .oil - Oil painting\n13. .vintage - Vintage effect\n14. .neon - Neon effect\n15. .glow - Glow effect\n16. .crop - Crop center\n17. .resize 500 - Resize, e.g. .resize 500 500\n18. .rotate 90 - Rotate, e.g. .rotate 90\n19. .flip - Flip, .flip up for vertical\n20. .border - Add border, .border black / red / blue`;
}

module.exports = {
  name: "photoedit",
  category: "PHOTO EDITING",
  commands: {
    photo: async (sock, msg) => reply(sock, msg, menuText()),
    blur: async (sock, msg, args) => editPhoto(sock, msg, args, "blur"),
    brighten: async (sock, msg, args) => editPhoto(sock, msg, args, "brighten"),
    darken: async (sock, msg, args) => editPhoto(sock, msg, args, "darken"),
    grayscale: async (sock, msg, args) => editPhoto(sock, msg, args, "grayscale"),
    invert: async (sock, msg, args) => editPhoto(sock, msg, args, "invert"),
    sepia: async (sock, msg, args) => editPhoto(sock, msg, args, "sepia"),
    sharpen: async (sock, msg, args) => editPhoto(sock, msg, args, "sharpen"),
    pixelate: async (sock, msg, args) => editPhoto(sock, msg, args, "pixelate"),
    cartoon: async (sock, msg, args) => editPhoto(sock, msg, args, "cartoon"),
    sketch: async (sock, msg, args) => editPhoto(sock, msg, args, "sketch"),
    oil: async (sock, msg, args) => editPhoto(sock, msg, args, "oil"),
    vintage: async (sock, msg, args) => editPhoto(sock, msg, args, "vintage"),
    neon: async (sock, msg, args) => editPhoto(sock, msg, args, "neon"),
    glow: async (sock, msg, args) => editPhoto(sock, msg, args, "glow"),
    crop: async (sock, msg, args) => editPhoto(sock, msg, args, "crop"),
    resize: async (sock, msg, args) => editPhoto(sock, msg, args, "resize"),
    rotate: async (sock, msg, args) => editPhoto(sock, msg, args, "rotate"),
    flip: async (sock, msg, args) => editPhoto(sock, msg, args, "flip"),
    border: async (sock, msg, args) => editPhoto(sock, msg, args, "border"),
  }
};
