const config = require("./config");

function mainMenu(uptime = "Online") {
  return `
╭━━━━━━━━━━━━━━━━━━━━━━╮
⚡ YUE YING ⚡
╰━━━━━━━━━━━━━━━━━━━━━━╯

✦
Faceless

┌─「 ⚙️ SYSTEM INFO 」
│ 👑 Owner    : ${config.ownerName}
│ ⏱️ Uptime   : ${uptime}
│ 🔰 Prefix   : ${config.prefix}
│ 🌍 Mode     : ${config.mode}
│ 📚 Commands : 200
│ 📂 Categories: 17
└━━━━━━━━━━━━━━━━━━

┌─「 ⚡ MAIN & BOT - 15 」
│ .menu
│ .help
│ .ping
│ .uptime
│ .runtime
│ .owner
│ .botinfo
│ .speed
│ .alive
│ .info
│ .list
│ .support
│ .donate
│ .repo
│ .restart
└━━━━━━━━━━━━━━━━━━

┌─「 👥 GROUP - 25 」
│ .tagall
│ .hidetag
│ .kick
│ .add
│ .promote
│ .demote
│ .grouplink
│ .revoke
│ .setname
│ .setdesc
│ .groupinfo
│ .members
│ .admins
│ .open
│ .close
│ .mute
│ .unmute
│ .welcome
│ .goodbye
│ .antilink
│ .antibadword
│ .setwelcome
│ .setgoodbye
│ .leave
│ .grouplink
└━━━━━━━━━━━━━━━━━━

┌─「 🛡️ ANTI & PROTECTION - 8 」
│ .antilink
│ .antibot
│ .antispam
│ .antiviewonce
│ .antidelete
│ .antiporn
│ .antisticker
│ .antitag
└━━━━━━━━━━━━━━━━━━

┌─「 📡 STATUS - 6 」
│ .viewstatus
│ .savestatus
│ .statusdl
│ .status
│ .mystatus
│ .allstatus
└━━━━━━━━━━━━━━━━━━

┌─「 ♻️ RECOVERY - 3 」
│ .recover
│ .unban
│ .unblock
└━━━━━━━━━━━━━━━━━━

┌─「 🎮 GAMES - 18 」
│ .dice
│ .coin
│ .slot
│ .rps
│ .guess
│ .math
│ .trivia
│ .truth
│ .dare
│ .8ball
│ .riddle
│ .wordguess
│ .tictactoe
│ .mines
│ .roulette
│ .blackjack
│ .hangman
│ .quiz
└━━━━━━━━━━━━━━━━━━

┌─「 💰 ECONOMY - 12 」
│ .balance
│ .daily
│ .work
│ .rob
│ .pay
│ .bank
│ .deposit
│ .withdraw
│ .leaderboard
│ .shop
│ .buy
│ .sell
└━━━━━━━━━━━━━━━━━━

┌─「 📥 DOWNLOADER - 10 」
│ .ytmp3
│ .ytmp4
│ .tiktok
│ .ig
│ .fb
│ .twitter
│ .song
│ .video
│ .apk
│ .pinterest
└━━━━━━━━━━━━━━━━━━

┌─「 🔄 CONVERTER - 12 」
│ .sticker
│ .toimg
│ .toaudio
│ .tovideo
│ .tomp3
│ .tovoice
│ .tts
│ .qr
│ .shorten
│ .base64
│ .binary
│ .reverse
└━━━━━━━━━━━━━━━━━━

┌─「 🧰 TOOLS - 30 」
│ .weather
│ .time
│ .calc
│ .google
│ .wiki
│ .news
│ .lyrics
│ .dictionary
│ .ip
│ .phone
│ .whois
│ .screenshot
│ .ssweb
│ .paste
│ .remind
│ .timer
│ .note
│ .notes
│ .delnote
│ .todo
│ .poll
│ .vote
│ .count
│ .random
│ .password
│ .uuid
│ .color
│ .emoji
│ .id
│ .jid
└━━━━━━━━━━━━━━━━━━

┌─「 🎭 FUN - 25 」
│ .joke
│ .meme
│ .roast
│ .compliment
│ .ship
│ .love
│ .crush
│ .hug
│ .kiss
│ .slap
│ .pat
│ .poke
│ .dance
│ .sing
│ .rap
│ .story
│ .fact
│ .quote
│ .pickup
│ .tease
│ .flirt
│ .cry
│ .laugh
│ .sleep
│ .wake
└━━━━━━━━━━━━━━━━━━

┌─「 🤖 AI - 15 」
│ .ai
│ .gpt
│ .ask
│ .imagine
│ .chat
│ .summarize
│ .code
│ .fixcode
│ .explain
│ .poem
│ .storyai
│ .lyricsai
│ .translateai
│ .caption
│ .advice
└━━━━━━━━━━━━━━━━━━

┌─「 🔤 FONT - 5 」
│ .fancy
│ .font
│ .bold
│ .italic
│ .small
└━━━━━━━━━━━━━━━━━━

┌─「 🎬 MEDIA - 5 」
│ .play
│ .song2
│ .ringtone
│ .wallpaper
│ .sound
└━━━━━━━━━━━━━━━━━━

┌─「 🌸 ANIME - 5 」
│ .waifu
│ .neko
│ .anime
│ .manga
│ .character
└━━━━━━━━━━━━━━━━━━

┌─「 🔎 SEARCH - 4 」
│ .search
│ .image
│ .google2
│ .youtube
└━━━━━━━━━━━━━━━━━━

┌─「 🖼️ IMAGE - 2 」
│ .image
│ .art
└━━━━━━━━━━━━━━━━━━

   ✦ POWERED BY MINKIRA ✦
      SMART • FAST • POWERFUL
`.trim();
}

module.exports = { mainMenu };
