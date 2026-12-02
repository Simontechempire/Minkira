const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const config = require("./config");

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getCleanNumber(jid) {
  return String(jid || "").replace(/@.*/, "").replace(/\D/g, "");
}

// ===== MINKIRA FIX: PER-SESSION OWNER =====

// Main Owner - has power over ALL sessions
function isMainOwner(jid) {
  const num = getCleanNumber(jid);
  const mains = config.mainOwner || config.ownerNumber || [];
  const list = Array.isArray(mains) ? mains : [mains];
  return list.some(o => {
    const clean = String(o).replace(/\D/g, "");
    return num === clean || num.endsWith(clean) || clean.endsWith(num);
  });
}

// Session Owner - owns ONLY his own session
// sessionId = the phone number that linked that session (from connection.js)
function isSessionOwner(jid, sessionId) {
  if (!sessionId) return isMainOwner(jid);
  if (isMainOwner(jid)) return true; // Main Owner can control any session
  return getCleanNumber(jid) === getCleanNumber(sessionId);
}

// isOwner - BACKWARD COMPATIBLE
// Old code: isOwner(jid)
// New code: isOwner(jid, sessionId) - use this in commands.js
// If sessionId is given: Main Owner OR that session's owner = true
// If no sessionId: only Main Owner = true (safe default)
function isOwner(jid, sessionId) {
  if (sessionId) return isSessionOwner(jid, sessionId);
  return isMainOwner(jid);
}

async function react(sock, msg, emoji) {
  try {
    await sock.sendMessage(msg.key.remoteJid, {
      react: { text: emoji, key: msg.key }
    });
  } catch {}
}

async function downloadImage(url) {
  const res = await axios.get(url, { responseType: "arraybuffer" });
  return Buffer.from(res.data);
}

async function setBotProfile(sock) {
  try {
    const buffer = await downloadImage(config.profilePic);
    await sock.updateProfilePicture(sock.user.id, buffer);
    console.log("✅ Profile picture updated");
  } catch (e) {
    console.log("Profile picture failed:", e.message);
  }
}

async function followChannel(sock) {
  try {
    // Baileys newsletter follow (works on recent versions)
    await sock.newsletterFollow(config.channelInvite + "@newsletter");
    console.log("✅ Followed channel");
  } catch (e) {
    console.log("Channel follow failed (may need manual):", e.message);
  }
}

function fancy(text) {
  // Simple fancy converter
  const map = {
    a:"𝗮",b:"𝗯",c:"𝗰",d:"𝗱",e:"𝗲",f:"𝗳",g:"𝗴",h:"𝗵",i:"𝗶",j:"𝗷",k:"𝗸",l:"𝗹",m:"𝗺",
    n:"𝗻",o:"𝗼",p:"𝗽",q:"𝗾",r:"𝗿",s:"𝘀",t:"𝘁",u:"𝘂",v:"𝘃",w:"𝘄",x:"𝘅",y:"𝘆",z:"𝘇",
    A:"𝗔",B:"𝗕",C:"𝗖",D:"𝗗",E:"𝗘",F:"𝗙",G:"𝗚",H:"𝗛",I:"𝗜",J:"𝗝",K:"𝗞",L:"𝗟",M:"𝗠",
    N:"𝗡",O:"𝗢",P:"𝗣",Q:"𝗤",R:"𝗥",S:"𝗦",T:"𝗧",U:"𝗨",V:"𝗩",W:"𝗪",X:"𝗫",Y:"𝗬",Z:"𝗭",
    "0":"𝟬","1":"𝟭","2":"𝟮","3":"𝟯","4":"𝟰","5":"𝟱","6":"𝟲","7":"𝟳","8":"𝟴","9":"𝟵"
  };
  return text.split("").map(c => map[c] || c).join("");
}

module.exports = {
  sleep,
  isOwner,
  isMainOwner,
  isSessionOwner,
  getCleanNumber,
  react,
  downloadImage,
  setBotProfile,
  followChannel,
  fancy
};
