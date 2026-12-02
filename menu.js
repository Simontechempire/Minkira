const config = require("./config");
const { fancy } = require("./function");

function mainMenu(uptime = "Online") {
  return `
╭━━━━━━. ━━━━━.   ━━━━╮
⚡ ${fancy("YUE YING")} ⚡
╰━━━━━. ━━━━━━.   ━━━━╯

✦
${fancy("Faceless")}

┌─「 ⚙️ ${fancy("SYSTEM INFO")} 」
│ 👑 ${fancy("Owner")}    : ${fancy(config.ownerName)}
│ ⏱️ ${fancy("Uptime")}   : ${fancy(uptime)}
│ 🔰 ${fancy("Prefix")}   : ${config.prefix}
│ 🌍 ${fancy("Mode")}     : ${fancy(config.mode)}
│ 📚 ${fancy("Commands")} : ${fancy("200")}
│ 📂 ${fancy("Categories")}: ${fancy("17")}
└━━━━━━━━━━━━━━━━━━

┌─「 📌 ${fancy("COMMAND CATEGORIES")} 」
│
│ ⚡ ${fancy("MAIN & BOT")}       ┊ 15
│ 👥 ${fancy("GROUP")}            ┊ 25
│ 🛡️ ${fancy("ANTI & PROTECTION")}┊ 8
│ 📡 ${fancy("STATUS")}           ┊ 6
│ ♻️ ${fancy("RECOVERY")}         ┊ 3
│ 🎮 ${fancy("GAMES")}            ┊ 18
│ 💰 ${fancy("ECONOMY")}          ┊ 12
│ 📥 ${fancy("DOWNLOADER")}       ┊ 10
│ 🔄 ${fancy("CONVERTER")}        ┊ 12
│ 🧰 ${fancy("TOOLS")}            ┊ 30
│ 🎭 ${fancy("FUN")}              ┊ 25
│ 🤖 ${fancy("AI")}               ┊ 15
│ 🔤 ${fancy("FONT")}             ┊ 5
│ 🎬 ${fancy("MEDIA")}            ┊ 5
│ 🌸 ${fancy("ANIME")}            ┊ 5
│ 🔎 ${fancy("SEARCH")}           ┊ 4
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

// ============================================================
// ALLMENU - ALL 500 IN ONE PANEL - SAME UI STYLE
// ============================================================
function allMenu(uptime = "Online") {
  const p = config.prefix;
  return `
╭━━━━━━━━━━━━━━━━━━━━━━╮
⚡ ${fancy("YUE YING")} ⚡
╰━━━━━━━━━━━━━━━━━━━━━━╯

✦
${fancy("Faceless")}

┌─「 ⚙️ ${fancy("SYSTEM INFO")} 」
│ 👑 ${fancy("Owner")}    : ${fancy(config.ownerName)}
│ ⏱️ ${fancy("Uptime")}   : ${fancy(uptime)}
│ 🔰 ${fancy("Prefix")}   : ${p}
│ 🌍 ${fancy("Mode")}     : ${fancy(config.mode)}
│ 📚 ${fancy("Commands")} : ${fancy("500")}
│ 📂 ${fancy("Categories")}: ${fancy("17")}
└━━━━━━━━━━━━━━━━━━

┌─「 ⚡ ${fancy("MAIN & BOT")} ┊ 31 」
│ ${p}menu ${p}allmenu ${p}menu2 ${p}help ${p}ping
│ ${p}speed ${p}uptime ${p}runtime ${p}owner
│ ${p}botinfo ${p}info ${p}alive ${p}support
│ ${p}repo ${p}sc ${p}donate ${p}list ${p}totalcmd
│ ${p}mode ${p}setprefix ${p}setmode ${p}setname
│ ${p}setbio ${p}setpfp ${p}setstatus ${p}restart
│ ${p}shutdown ${p}update ${p}broadcast ${p}bcgroup
│ ${p}bcall ${p}jid ${p}id ${p}delete ${p}vv ${p}vvv
└━━━━━━━━━━━━━━━━━━

┌─「 👥 ${fancy("GROUP")} ┊ 39 」
│ ${p}groupinfo ${p}ginfo ${p}members ${p}admins
│ ${p}tagall ${p}tag ${p}hidetag ${p}tagadmin
│ ${p}kick ${p}add ${p}remove ${p}promote ${p}demote
│ ${p}open ${p}close ${p}mute ${p}unmute ${p}lock
│ ${p}unlock ${p}link ${p}revoke ${p}invite
│ ${p}setname ${p}setdesc ${p}setppgc ${p}leave
│ ${p}kickall ${p}promoteall ${p}demoteall ${p}welcome
│ ${p}goodbye ${p}setwelcome ${p}setgoodbye ${p}poll
│ ${p}vote ${p}groupsetting ${p}editinfo ${p}ephemeral
│ ${p}disappear ${p}grouplist ${p}mygroups
└━━━━━━━━━━━━━━━━━━

┌─「 🛡️ ${fancy("ANTI & PROTECTION")} ┊ 11 」
│ ${p}antilink ${p}antibadword ${p}antispam
│ ${p}antiflood ${p}antisticker ${p}antiforeign
│ ${p}antiviewonce ${p}antidelete ${p}anticall
│ ${p}antipromote ${p}antidemote
└━━━━━━━━━━━━━━━━━━

┌─「 📡 ${fancy("STATUS")} ┊ 11 」
│ ${p}status ${p}savestatus ${p}statusdl
│ ${p}viewstatus ${p}autoview ${p}autolike
│ ${p}statusreact ${p}statussaver ${p}poststatus
│ ${p}delstatus ${p}allstatus
└━━━━━━━━━━━━━━━━━━

┌─「 ♻️ ${fancy("RECOVERY")} ┊ 4 」
│ ${p}vv ${p}vvv ${p}antidelete ${p}recover
└━━━━━━━━━━━━━━━━━━

┌─「 🎮 ${fancy("GAMES")} ┊ 26 」
│ ${p}tictactoe ${p}ttt ${p}chess ${p}rps ${p}dice
│ ${p}coinflip ${p}slot ${p}blackjack ${p}poker
│ ${p}quiz ${p}trivia ${p}riddle ${p}math ${p}wordle
│ ${p}hangman ${p}truth ${p}dare ${p}wouldyou
│ ${p}8ball ${p}ship ${p}love ${p}gay ${p}simp
│ ${p}top ${p}leaderboard ${p}neverhave
└━━━━━━━━━━━━━━━━━━

┌─「 💰 ${fancy("ECONOMY")} ┊ 14 」
│ ${p}balance ${p}bal ${p}daily ${p}weekly ${p}work
│ ${p}beg ${p}rob ${p}give ${p}pay ${p}deposit
│ ${p}withdraw ${p}bank ${p}shop ${p}buy ${p}sell
└━━━━━━━━━━━━━━━━━━

┌─「 📥 ${fancy("DOWNLOADER")} ┊ 13 」
│ ${p}play ${p}song ${p}video ${p}ytmp3 ${p}ytmp4
│ ${p}tiktok ${p}igdl ${p}fbdl ${p}twitterdl
│ ${p}apkdl ${p}pinterest ${p}mediafire ${p}gdrive
└━━━━━━━━━━━━━━━━━━

┌─「 🔄 ${fancy("CONVERTER")} ┊ 22 」
│ ${p}sticker ${p}s ${p}toimg ${p}tovideo ${p}toaudio
│ ${p}tomp3 ${p}tomp4 ${p}togif ${p}tourl ${p}ttp
│ ${p}attp ${p}emojimix ${p}removebg ${p}enhance
│ ${p}blur ${p}circle ${p}square ${p}rotate ${p}flip
│ ${p}compress ${p}bass ${p}slow ${p}fast ${p}reverse
└━━━━━━━━━━━━━━━━━━

┌─「 🧰 ${fancy("TOOLS")} ┊ 93 」
│ ${p}calc ${p}qr ${p}qrcode ${p}shorturl ${p}tinyurl
│ ${p}weather ${p}time ${p}date ${p}translate ${p}trt
│ ${p}define ${p}meaning ${p}wikipedia ${p}wiki
│ ${p}screenshot ${p}ss ${p}ipinfo ${p}whois
│ ${p}pastebin ${p}paste ${p}base64 ${p}encode
│ ${p}decode ${p}binary ${p}hex ${p}reverse
│ ${p}password ${p}genpass ${p}uuid ${p}color
│ ${p}currency ${p}convert ${p}unit ${p}bmi
│ ${p}age ${p}countdown ${p}timer ${p}reminder
│ ${p}poll ${p}vote ${p}tts ${p}speak ${p}say
│ ${p}lyrics ${p}shazam ${p}identify ${p}ocr
│ ${p}readqr ${p}scanqr ${p}getpp ${p}getbio
│ ${p}jid ${p}vcard ${p}contact ${p}savecontact
│ ${p}forward ${p}fancy ${p}style ${p}smalltext
│ ${p}bold ${p}italic ${p}monospace ${p}strikethrough
│ ${p}uppercase ${p}lowercase ${p}capitalize
│ ${p}repeat ${p}random ${p}pick ${p}choose ${p}flipcoin
│ ${p}joke ${p}fact ${p}quote ${p}advice ${p}meme
│ ${p}news ${p}covid ${p}crypto ${p}stock ${p}football
│ ${p}horoscope ${p}zodiac ${p}compatibility
│ ${p}screenshotweb ${p}webshot ${p}tiny
│ ${p}tempmail ${p}gmail ${p}fakeinfo ${p}fakename
│ ${p}phoneinfo ${p}track ${p}location ${p}timezone
│ ${p}translatevoice ${p}img2text ${p}pdf ${p}topdf
└━━━━━━━━━━━━━━━━━━

┌─「 🎭 ${fancy("FUN")} ┊ 98 」
│ ${p}joke ${p}meme ${p}roast ${p}compliment ${p}insult
│ ${p}pickup ${p}flirt ${p}truth ${p}dare ${p}wouldyou
│ ${p}neverhave ${p}ship ${p}love ${p}crush ${p}gay
│ ${p}lesbian ${p}simp ${p}sexy ${p}hot ${p}cute
│ ${p}beautiful ${p}ugly ${p}smart ${p}dumb ${p}rich
│ ${p}poor ${p}lucky ${p}unlucky ${p}happy ${p}sad
│ ${p}angry ${p}bored ${p}sleepy ${p}hungry ${p}thirsty
│ ${p}kiss ${p}hug ${p}slap ${p}pat ${p}poke ${p}punch
│ ${p}kickfun ${p}bite ${p}lick ${p}cuddle ${p}dance
│ ${p}sing ${p}rap ${p}poem ${p}story ${p}jumpscare
│ ${p}fakehack ${p}hack ${p}wasted ${p}jail ${p}rip
│ ${p}dead ${p}alive ${p}ghost ${p}zombie ${p}vampire
│ ${p}witch ${p}wizard ${p}superhero ${p}villain
│ ${p}animechar ${p}waifu ${p}husbando ${p}cat ${p}dog
│ ${p}bird ${p}fish ${p}lion ${p}tiger ${p}bear
│ ${p}monkey ${p}snake ${p}factfun ${p}darkjoke
│ ${p}dadjoke ${p}knock ${p}rhyme ${p}tongue
│ ${p}riddlefun ${p}quizfun ${p}guess ${p}magic
│ ${p}fortune ${p}tarot ${p}crystal ${p}dream
│ ${p}nightmare ${p}horror ${p}creepy ${p}emoji
│ ${p}emojify ${p}bigtext ${p}ascii ${p}art
└━━━━━━━━━━━━━━━━━━

┌─「 🤖 ${fancy("AI")} ┊ 68 」
│ ${p}ai ${p}gpt ${p}gpt4 ${p}chatgpt ${p}gemini
│ ${p}claude ${p}llama ${p}mistral ${p}copilot
│ ${p}blackbox ${p}metaai ${p}openai ${p}deepseek
│ ${p}imagine ${p}draw ${p}dalle ${p}midjourney
│ ${p}flux ${p}stable ${p}artai ${p}animeai
│ ${p}aivoice ${p}aitts ${p}aisong ${p}aimusic
│ ${p}aicode ${p}codeai ${p}debug ${p}explain
│ ${p}summarize ${p}rewrite ${p}paraphrase
│ ${p}translateai ${p}grammar ${p}essay ${p}letter
│ ${p}cv ${p}resume ${p}business ${p}marketing
│ ${p}aistory ${p}aipoem ${p}aijoke ${p}airoast
│ ${p}aifriend ${p}aigf ${p}aibf ${p}aitherapist
│ ${p}aidoctor ${p}ailawyer ${p}aiteacher
│ ${p}aimath ${p}aiscience ${p}aihistory
│ ${p}aiimage ${p}imgai ${p}enhanceai ${p}upscaleai
│ ${p}removebgai ${p}faceai ${p}cartoonai
│ ${p}aiquiz ${p}aitrivia ${p}aigame ${p}airiddle
│ ${p}aifilter ${p}aiprompt ${p}aichat ${p}ask
│ ${p}askai ${p}chat ${p}talk ${p}assistant
└━━━━━━━━━━━━━━━━━━

┌─「 🔤 ${fancy("FONT")} ┊ 5 」
│ ${p}font ${p}fancy1 ${p}fancy2 ${p}fancy3 ${p}fancy4
└━━━━━━━━━━━━━━━━━━

┌─「 🎬 ${fancy("MEDIA")} ┊ 9 」
│ ${p}media ${p}photo ${p}video ${p}audio ${p}gif
│ ${p}stickerpack ${p}wallpaper ${p}ringtone ${p}sound
└━━━━━━━━━━━━━━━━━━

┌─「 🌸 ${fancy("ANIME")} ┊ 39 」
│ ${p}waifu ${p}neko ${p}shinobu ${p}megumin ${p}loli
│ ${p}hug ${p}kiss ${p}pat ${p}slap ${p}cuddle ${p}wink
│ ${p}blush ${p}cry ${p}smile ${p}dance ${p}poke
│ ${p}anime ${p}manga ${p}character ${p}quoteanime
│ ${p}animesearch ${p}animetop ${p}animewall
│ ${p}cosplay ${p}fanart ${p}aesthetic ${p}kawaii
│ ${p}naruto ${p}onepiece ${p}bleach ${p}demonslayer
│ ${p}jujutsu ${p}chainsaw ${p}spyfamily ${p}attack
│ ${p}deathnote ${p}dragonball ${p}pokemon ${p}digimon
└━━━━━━━━━━━━━━━━━━

┌─「 🔎 ${fancy("SEARCH")} ┊ 15 」
│ ${p}google ${p}image ${p}imagesearch ${p}youtube
│ ${p}ytsearch ${p}tiktoksearch ${p}igsearch
│ ${p}pinterestsearch ${p}spotify ${p}musicsearch
│ ${p}moviesearch ${p}animesearch ${p}booksearch
│ ${p}github ${p}playstore
└━━━━━━━━━━━━━━━━━━

┌─「 🖼️ ${fancy("IMAGE")} ┊ 2 」
│ ${p}image ${p}img
└━━━━━━━━━━━━━━━━━━

   ✦ ${fancy("POWERED BY MINKIRA")} ✦
      𝙎𝙈𝘼𝙍𝙏 • 𝙁𝘼𝙎𝙏 • 𝙋𝙊𝙒𝙀𝙍𝙁𝙐𝙇
`.trim();
}

// ============================================================
// MENU2 - SINGLE CATEGORY MENU - .menu <category> / .menu2 <category>
// ============================================================
function menu2(category = "", uptime = "Online") {
  const p = config.prefix;
  const c = (category || "").toLowerCase().trim();
  const cats = {
    main: `⚡ ${fancy("MAIN & BOT")} ┊ 31\n│ ${p}menu ${p}allmenu ${p}menu2 ${p}help ${p}ping ${p}speed ${p}uptime ${p}runtime ${p}owner ${p}botinfo ${p}info ${p}alive ${p}support ${p}repo ${p}sc ${p}donate ${p}list ${p}totalcmd ${p}mode ${p}setprefix ${p}setmode ${p}setname ${p}setbio ${p}setpfp ${p}setstatus ${p}restart ${p}shutdown ${p}update ${p}broadcast ${p}bcgroup ${p}bcall ${p}jid ${p}id ${p}delete ${p}vv ${p}vvv`,
    group: `👥 ${fancy("GROUP")} ┊ 39\n│ ${p}groupinfo ${p}ginfo ${p}members ${p}admins ${p}tagall ${p}tag ${p}hidetag ${p}tagadmin ${p}kick ${p}add ${p}remove ${p}promote ${p}demote ${p}open ${p}close ${p}mute ${p}unmute ${p}lock ${p}unlock ${p}link ${p}revoke ${p}invite ${p}setname ${p}setdesc ${p}setppgc ${p}leave ${p}kickall ${p}promoteall ${p}demoteall ${p}welcome ${p}goodbye ${p}setwelcome ${p}setgoodbye ${p}poll ${p}vote ${p}groupsetting ${p}editinfo ${p}ephemeral ${p}disappear ${p}grouplist ${p}mygroups`,
    anti: `🛡️ ${fancy("ANTI & PROTECTION")} ┊ 11\n│ ${p}antilink ${p}antibadword ${p}antispam ${p}antiflood ${p}antisticker ${p}antiforeign ${p}antiviewonce ${p}antidelete ${p}anticall ${p}antipromote ${p}antidemote`,
    status: `📡 ${fancy("STATUS")} ┊ 11\n│ ${p}status ${p}savestatus ${p}statusdl ${p}viewstatus ${p}autoview ${p}autolike ${p}statusreact ${p}statussaver ${p}poststatus ${p}delstatus ${p}allstatus`,
    recovery: `♻️ ${fancy("RECOVERY")} ┊ 4\n│ ${p}vv ${p}vvv ${p}antidelete ${p}recover`,
    games: `🎮 ${fancy("GAMES")} ┊ 26\n│ ${p}tictactoe ${p}ttt ${p}chess ${p}rps ${p}dice ${p}coinflip ${p}slot ${p}blackjack ${p}poker ${p}quiz ${p}trivia ${p}riddle ${p}math ${p}wordle ${p}hangman ${p}truth ${p}dare ${p}wouldyou ${p}8ball ${p}ship ${p}love ${p}gay ${p}simp ${p}top ${p}leaderboard ${p}neverhave`,
    economy: `💰 ${fancy("ECONOMY")} ┊ 14\n│ ${p}balance ${p}bal ${p}daily ${p}weekly ${p}work ${p}beg ${p}rob ${p}give ${p}pay ${p}deposit ${p}withdraw ${p}bank ${p}shop ${p}buy ${p}sell`,
    downloader: `📥 ${fancy("DOWNLOADER")} ┊ 13\n│ ${p}play ${p}song ${p}video ${p}ytmp3 ${p}ytmp4 ${p}tiktok ${p}igdl ${p}fbdl ${p}twitterdl ${p}apkdl ${p}pinterest ${p}mediafire ${p}gdrive`,
    converter: `🔄 ${fancy("CONVERTER")} ┊ 22\n│ ${p}sticker ${p}s ${p}toimg ${p}tovideo ${p}toaudio ${p}tomp3 ${p}tomp4 ${p}togif ${p}tourl ${p}ttp ${p}attp ${p}emojimix ${p}removebg ${p}enhance ${p}blur ${p}circle ${p}square ${p}rotate ${p}flip ${p}compress ${p}bass ${p}slow ${p}fast ${p}reverse`,
    tools: `🧰 ${fancy("TOOLS")} ┊ 93\n│ ${p}calc ${p}qr ${p}qrcode ${p}shorturl ${p}tinyurl ${p}weather ${p}time ${p}date ${p}translate ${p}trt ${p}define ${p}meaning ${p}wikipedia ${p}wiki ${p}screenshot ${p}ss ${p}ipinfo ${p}whois ${p}pastebin ${p}paste ${p}base64 ${p}encode ${p}decode ${p}binary ${p}hex ${p}reverse ${p}password ${p}genpass ${p}uuid ${p}color ${p}currency ${p}convert ${p}unit ${p}bmi ${p}age ${p}countdown ${p}timer ${p}reminder ${p}poll ${p}vote ${p}tts ${p}speak ${p}say ${p}lyrics ${p}shazam ${p}identify ${p}ocr ${p}readqr ${p}scanqr ${p}getpp ${p}getbio ${p}jid ${p}vcard ${p}contact ${p}savecontact ${p}forward ${p}fancy ${p}style ${p}smalltext ${p}bold ${p}italic ${p}monospace ${p}strikethrough ${p}uppercase ${p}lowercase ${p}capitalize ${p}repeat ${p}random ${p}pick ${p}choose ${p}flipcoin ${p}joke ${p}fact ${p}quote ${p}advice ${p}meme ${p}news ${p}covid ${p}crypto ${p}stock ${p}football ${p}horoscope ${p}zodiac ${p}compatibility ${p}screenshotweb ${p}webshot ${p}tiny ${p}tempmail ${p}gmail ${p}fakeinfo ${p}fakename ${p}phoneinfo ${p}track ${p}location ${p}timezone ${p}translatevoice ${p}img2text ${p}pdf ${p}topdf`,
    fun: `🎭 ${fancy("FUN")} ┊ 98\n│ ${p}joke ${p}meme ${p}roast ${p}compliment ${p}insult ${p}pickup ${p}flirt ${p}truth ${p}dare ${p}wouldyou ${p}neverhave ${p}ship ${p}love ${p}crush ${p}gay ${p}lesbian ${p}simp ${p}sexy ${p}hot ${p}cute ${p}beautiful ${p}ugly ${p}smart ${p}dumb ${p}rich ${p}poor ${p}lucky ${p}unlucky ${p}happy ${p}sad ${p}angry ${p}bored ${p}sleepy ${p}hungry ${p}thirsty ${p}kiss ${p}hug ${p}slap ${p}pat ${p}poke ${p}punch ${p}kickfun ${p}bite ${p}lick ${p}cuddle ${p}dance ${p}sing ${p}rap ${p}poem ${p}story ${p}jumpscare ${p}fakehack ${p}hack ${p}wasted ${p}jail ${p}rip ${p}dead ${p}alive ${p}ghost ${p}zombie ${p}vampire ${p}witch ${p}wizard ${p}superhero ${p}villain ${p}animechar ${p}waifu ${p}husbando ${p}cat ${p}dog ${p}bird ${p}fish ${p}lion ${p}tiger ${p}bear ${p}monkey ${p}snake ${p}factfun ${p}darkjoke ${p}dadjoke ${p}knock ${p}rhyme ${p}tongue ${p}riddlefun ${p}quizfun ${p}guess ${p}magic ${p}fortune ${p}tarot ${p}crystal ${p}dream ${p}nightmare ${p}horror ${p}creepy ${p}emoji ${p}emojify ${p}bigtext ${p}ascii ${p}art`,
    ai: `🤖 ${fancy("AI")} ┊ 68\n│ ${p}ai ${p}gpt ${p}gpt4 ${p}chatgpt ${p}gemini ${p}claude ${p}llama ${p}mistral ${p}copilot ${p}blackbox ${p}metaai ${p}openai ${p}deepseek ${p}imagine ${p}draw ${p}dalle ${p}midjourney ${p}flux ${p}stable ${p}artai ${p}animeai ${p}aivoice ${p}aitts ${p}aisong ${p}aimusic ${p}aicode ${p}codeai ${p}debug ${p}explain ${p}summarize ${p}rewrite ${p}paraphrase ${p}translateai ${p}grammar ${p}essay ${p}letter ${p}cv ${p}resume ${p}business ${p}marketing ${p}aistory ${p}aipoem ${p}aijoke ${p}airoast ${p}aifriend ${p}aigf ${p}aibf ${p}aitherapist ${p}aidoctor ${p}ailawyer ${p}aiteacher ${p}aimath ${p}aiscience ${p}aihistory ${p}aiimage ${p}imgai ${p}enhanceai ${p}upscaleai ${p}removebgai ${p}faceai ${p}cartoonai ${p}aiquiz ${p}aitrivia ${p}aigame ${p}airiddle ${p}aifilter ${p}aiprompt ${p}aichat ${p}ask ${p}askai ${p}chat ${p}talk ${p}assistant`,
    font: `🔤 ${fancy("FONT")} ┊ 5\n│ ${p}font ${p}fancy1 ${p}fancy2 ${p}fancy3 ${p}fancy4`,
    media: `🎬 ${fancy("MEDIA")} ┊ 9\n│ ${p}media ${p}photo ${p}video ${p}audio ${p}gif ${p}stickerpack ${p}wallpaper ${p}ringtone ${p}sound`,
    anime: `🌸 ${fancy("ANIME")} ┊ 39\n│ ${p}waifu ${p}neko ${p}shinobu ${p}megumin ${p}loli ${p}hug ${p}kiss ${p}pat ${p}slap ${p}cuddle ${p}wink ${p}blush ${p}cry ${p}smile ${p}dance ${p}poke ${p}anime ${p}manga ${p}character ${p}quoteanime ${p}animesearch ${p}animetop ${p}animewall ${p}cosplay ${p}fanart ${p}aesthetic ${p}kawaii ${p}naruto ${p}onepiece ${p}bleach ${p}demonslayer ${p}jujutsu ${p}chainsaw ${p}spyfamily ${p}attack ${p}deathnote ${p}dragonball ${p}pokemon ${p}digimon`,
    search: `🔎 ${fancy("SEARCH")} ┊ 15\n│ ${p}google ${p}image ${p}imagesearch ${p}youtube ${p}ytsearch ${p}tiktoksearch ${p}igsearch ${p}pinterestsearch ${p}spotify ${p}musicsearch ${p}moviesearch ${p}animesearch ${p}booksearch ${p}github ${p}playstore`,
    image: `🖼️ ${fancy("IMAGE")} ┊ 2\n│ ${p}image ${p}img`,
  };
  const key = c === "main" || c === "bot" ? "main" : c === "protection" ? "anti" : c === "download" ? "downloader" : c === "convert" ? "converter" : c;
  if (!cats[key]) {
    return `❌ Category not found: ${c}\n\nAvailable: main, group, anti, status, recovery, games, economy, downloader, converter, tools, fun, ai, font, media, anime, search, image\n\nExample: ${p}menu group\n${p}menu2 ai\n${p}allmenu`;
  }
  return `
╭━━━━━━━━━━━━━━━━━━━━━━╮
⚡ ${fancy("YUE YING")} ⚡
╰━━━━━━━━━━━━━━━━━━━━━━╯

┌─「 ${cats[key].split("\n")[0]} 」
${cats[key].split("\n").slice(1).join("\n")}
└━━━━━━━━━━━━━━━━━━

┌─「 📖 ${fancy("HOW TO USE")} 」
│ ${p}allmenu - ${fancy("All 500")}
│ ${p}menu - ${fancy("Categories")}
│ ${p}menu2 <category>
└━━━━━━━━━━━━━━━━━━

   ✦ ${fancy("POWERED BY MINKIRA")} ✦
      𝙎𝙈𝘼𝙍𝙏 • 𝙁𝘼𝙎𝙏 • 𝙋𝙊𝙒𝙀𝙍𝙁𝙐𝙇
`.trim();
}

module.exports = { mainMenu, allMenu, menu2 };
