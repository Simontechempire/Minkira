require("dotenv").config();

module.exports = {
  botName: process.env.BOT_NAME || "Minkira",
  ownerName: process.env.OWNER_NAME || "Faceless",
  ownerNumber: (process.env.OWNER_NUMBER || "2348071569915").split(","),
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
