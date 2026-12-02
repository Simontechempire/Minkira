const config = require("./config");
const { fancy } = require("./function");

function mainMenu(uptime = "Online") {
  return `
╭━━━━━━━━━━━━━━━━━━━━━━╮
⚡ ${fancy("YUE YING")} ⚡
╰━━━━━━━━━━━━━━━━━━━━━━╯

✦
${fancy("Faceless")}

┌─「 ⚙️ ${fancy("SYSTEM INFO")} 」
│ 👑 ${fancy("Owner")}    : ${fancy(config.ownerName)}
│ ⏱️ ${fancy("Uptime")}   : ${fancy(uptime)}
│ 🔰 ${fancy("Prefix")}   : ${config.prefix}
│ 🌍 ${fancy("Mode")}     : ${fancy(config.mode)}
│ 📚 ${fancy("Commands")} : ${fancy("500")}
│ 📂 ${fancy("Categories")}: ${fancy("17")}
└━━━━━━━━━━━━━━━━━━

┌─「 📌 ${fancy("COMMAND CATEGORIES")} 」
│
│ ⚡ ${fancy("MAIN & BOT")}       ┊ 31
│ 👥 ${fancy("GROUP")}            ┊ 39
│ 🛡️ ${fancy("ANTI & PROTECTION")}┊ 11
│ 📡 ${fancy("STATUS")}           ┊ 11
│ ♻️ ${fancy("RECOVERY")}         ┊ 4
│ 🎮 ${fancy("GAMES")}            ┊ 26
│ 💰 ${fancy("ECONOMY")}          ┊ 14
│ 📥 ${fancy("DOWNLOADER")}       ┊ 13
│ 🔄 ${fancy("CONVERTER")}        ┊ 22
│ 🧰 ${fancy("TOOLS")}            ┊ 93
│ 🎭 ${fancy("FUN")}              ┊ 98
│ 🤖 ${fancy("AI")}               ┊ 68
│ 🔤 ${fancy("FONT")}             ┊ 5
│ 🎬 ${fancy("MEDIA")}            ┊ 9
│ 🌸 ${fancy("ANIME")}            ┊ 39
│ 🔎 ${fancy("SEARCH")}           ┊ 15
│ 🖼️ ${fancy("IMAGE")}            ┊ 2
│
└━━━━━━━━━━━━━━━━━━

┌─「 📖 ${fancy("HOW TO USE")} 」
│
│ ➤ ${fancy("Open category")}:
│    ${config.prefix}menu <category>
│
│ ➤ ${fancy("Example")}:
│    ${config.prefix}menu group
│    ${config.prefix}menu ai
│    ${config.prefix}menu tools
│
└━━━━━━━━━━━━━━━━━━

   ✦ ${fancy("POWERED BY MINKIRA")} ✦
      𝙎𝙈𝘼𝙍𝙏 • 𝙁𝘼𝙎𝙏 • 𝙋𝙊𝙒𝙀𝙍𝙁𝙐𝙇
`.trim();
}

module.exports = { mainMenu };
