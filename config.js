require("dotenv").config();

module.exports = {
  botName: process.env.BOT_NAME || "Minkira",
  ownerName: process.env.OWNER_NAME || "Faceless",

  // Your old owner - kept
  ownerNumber: (process.env.OWNER_NUMBER || "2348071569915").split(","),

  // ===== MINKIRA FIX: MAIN OWNER =====
  // Main Owner = you. Has all power over ALL sessions.
  // Mat is owner of HIS session only, not Main Owner.
  // You can put more than 1 Main Owner, separated by comma in .env: MAIN_OWNER=2348071569915,23480...
  mainOwner: (process.env.MAIN_OWNER || process.env.OWNER_NUMBER || "2348071569915").split(",").map(n => n.trim()).filter(Boolean),

  // ===== MINKIRA FIX: BANNED USERS =====
  // Main Owner bans with .ban <number> - it adds here in memory.
  // Put numbers here to ban forever: "23480...,23480..."
  // Banned user cannot use ANY session.
  bannedNumbers: (process.env.BANNED_NUMBERS || "").split(",").map(n => n.trim()).filter(Boolean),

  prefix: process.env.PREFIX || ".",
  sessionDir: process.env.SESSION_DIR || "./sessions",
  port: parseInt(process.env.PORT) || 3000,
  profilePic: process.env.PROFILE_PIC || "https://i.postimg.cc/XvfKDpCV/file-00000000f0a081f4b2317f3292ed0b18.png",
  channelInvite: process.env.CHANNEL_INVITE || "0029Vb9WJqQA89MqERzbHG0n",
  groqApiKey: process.env.GROQ_API_KEY || "",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  mode: process.env.MODE || "public",
  react: {
    wait: "⏳",
    done: "💀"
  }
};
