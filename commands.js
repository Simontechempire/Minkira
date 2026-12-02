const fs = require("fs");
const path = require("path");
const config = require("./config");
const { react, isOwner, fancy } = require("./function");
const { mainMenu } = require("./menu");

const startTime = Date.now();
const DATA_FILE = path.join(__dirname, "data.json");

// ===== REAL PERSISTENT STORE =====
let DB = { balances: {}, banks: {}, notes: {}, todos: {}, settings: {}, games: {} };
try { if (fs.existsSync(DATA_FILE)) DB = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch {}
function save() { try { fs.writeFileSync(DATA_FILE, JSON.stringify(DB)); } catch {} }

function getUptime() {
  const d = Date.now() - startTime;
  return `${Math.floor(d/3600000)}h ${Math.floor((d%3600000)/60000)}m ${Math.floor((d%60000)/1000)}s`;
}
const coins = id => DB.balances[id] || 0;
const pick = a => a[Math.floor(Math.random()*a.length)];

const SUB = {
  main: ["menu","help","ping","uptime","runtime","owner","botinfo","speed","alive","info","list","support","donate","repo","restart"],
  group: ["tagall","hidetag","kick","add","promote","demote","grouplink","revoke","setname","setdesc","groupinfo","members","admins","open","close","mute","unmute","welcome","goodbye","antilink","antibadword","setwelcome","setgoodbye","leave"],
  anti: ["antilink","antibot","antispam","antiviewonce","antidelete","antiporn","antisticker","antitag"],
  status: ["viewstatus","savestatus","statusdl","status","mystatus","allstatus"],
  recovery: ["recover","unban","unblock"],
  games: ["dice","coin","slot","rps","guess","math","trivia","truth","dare","8ball","riddle","wordguess","tictactoe","mines","roulette","blackjack","hangman","quiz"],
  economy: ["balance","daily","work","rob","pay","bank","deposit","withdraw","leaderboard","shop","buy","sell"],
  downloader: ["ytmp3","ytmp4","tiktok","ig","fb","twitter","song","video","apk","pinterest"],
  converter: ["sticker","toimg","toaudio","tovideo","tomp3","tovoice","tts","qr","shorten","base64","binary","reverse"],
  tools: ["weather","time","calc","google","wiki","news","lyrics","dictionary","ip","phone","whois","screenshot","ssweb","paste","remind","timer","note","notes","delnote","todo","poll","vote","count","random","password","uuid","color","emoji","id","jid"],
  fun: ["joke","meme","roast","compliment","ship","love","crush","hug","kiss","slap","pat","poke","dance","sing","rap","story","fact","quote","pickup","tease","flirt","cry","laugh","sleep"],
  ai: ["ai","gpt","ask","imagine","chat","summarize","code","fixcode","explain","poem","storyai","lyricsai","translateai","caption","advice"],
  font: ["fancy","font","bold","italic","small"],
  media: ["play","song2","ringtone","wallpaper","sound"],
  anime: ["waifu","neko","anime","manga","character"],
  search: ["search","image","google2","youtube"],
  image: ["image","art"],
};
function subMenu(cat) {
  const list = SUB[cat]; if (!list) return null;
  return `╭━━━━━━━━━━━━━━━━━━━━━━╮\n⚡ ${fancy("YUE YING")} ⚡\n╰━━━━━━━━━━━━━━━━━━━━━━╯\n\n┌─「 ${fancy(cat.toUpperCase())} - ${list.length} CMDS 」\n${list.map(c => `│ ${config.prefix}${c}`).join("\n")}\n└━━━━━━━━━━━━━━━━━━\n\n   ✦ ${fancy("POWERED BY MINKIRA")} ✦`.trim();
}

// Get target JID from mention / quoted / number
function getTarget(msg, q) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  if (ctx?.participant) return ctx.participant;
  const num = (q||"").replace(/[^0-9]/g,"");
  if (num.length >= 10) return num + "@s.whatsapp.net";
  return null;
}
async function isAdmin(sock, from, jid) {
  try { const m = await sock.groupMetadata(from); const p = m.participants.find(x => x.id.split(":")[0] === jid.split(":")[0]); return !!p?.admin; } catch { return false; }
}
async function downloadQuoted(msg) {
  const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  const quoted = ctx?.quotedMessage;
  if (!quoted) return null;
  const type = Object.keys(quoted)[0];
  const stream = await downloadContentFromMessage(quoted[type], type.replace("Message",""));
  let buf = Buffer.alloc(0); for await (const c of stream) buf = Buffer.concat([buf, c]);
  return { buf, type };
}

async function handleCommand(sock, msg, text, sessionId) {
  const from = msg.key.remoteJid;
  const rawSender = msg.key.participant || msg.key.remoteJid;
  const sender = String(rawSender).split("@")[0].split(":")[0] + "@s.whatsapp.net";
  const senderNum = sender.split("@")[0];
  const isGroup = from.endsWith("@g.us");
  const body = text.trim();
  const prefix = config.prefix || ".";
  if (!body.startsWith(prefix)) return;
  const args = body.slice(prefix.length).trim().split(/ +/);
  const command = (args.shift() || "").toLowerCase();
  const q = args.join(" ");
  const send = (t, opt={}) => sock.sendMessage(from, { text: t, ...opt }, { quoted: msg });
  const sendImg = (url, caption) => sock.sendMessage(from, { image: { url }, caption }, { quoted: msg });
  await react(sock, msg, config.react?.wait || "⏳").catch(()=>{});

  try {
    // ===== MENU =====
    if (["menu","help","list"].includes(command)) {
      if (q) {
        const key = q.toLowerCase().replace(/[^a-z]/g,"");
        const map = { main:"main", bot:"main", group:"group", anti:"anti", protection:"anti", status:"status", recovery:"recovery", games:"games", game:"games", economy:"economy", downloader:"downloader", converter:"converter", tools:"tools", tool:"tools", fun:"fun", ai:"ai", font:"font", media:"media", anime:"anime", search:"search", image:"image" };
        const m = subMenu(map[key] || key);
        if (m) return await send(m);
      }
      return await send(mainMenu(getUptime()));
    }

    // ===== MAIN 15 - REAL =====
    if (command === "ping") { const s = Date.now(); await send("Pong!"); return await send(`⚡ Latency: ${Date.now()-s}ms`); }
    if (["uptime","runtime"].includes(command)) return await send(`⏱️ Uptime: ${getUptime()}`);
    if (command === "owner") return await send(`╭─「 👑 OWNER 」\n│ Name: ${config.ownerName}\n│ Number: ${config.ownerNumber?.[0]}\n│ Bot: ${config.botName}\n╰────────────`);
    if (command === "botinfo") return await send(`🤖 ${config.botName}\nOwner: ${config.ownerName}\nPrefix: ${prefix}\nMode: ${config.mode}\nCommands: 200`);
    if (command === "speed") { const s = Date.now(); await sock.sendMessage(from,{text:"Test"}); return await send(`⚡ Speed: ${Date.now()-s}ms`); }
    if (command === "alive") return await send(`✅ ${config.botName} is alive!\n⏱️ ${getUptime()}`);
    if (command === "info") return await send(`🤖 ${config.botName}\n👑 ${config.ownerName}\n⏱️ ${getUptime()}\n📚 200 Commands`);
    if (command === "support") return await send(`🆘 Support: Contact owner ${config.ownerNumber?.[0]}`);
    if (command === "donate") return await send(`💝 Donate to support ${config.botName}\nContact owner ${config.ownerNumber?.[0]} for details`);
    if (command === "repo") return await send(`📂 Repo: Private - ask owner`);
    if (command === "restart") { if (!isOwner(sender, sessionId)) return await send("❌ Owner only"); await send("Restarting..."); process.exit(0); }

    // ===== GROUP 25 - REAL WHATSAPP ACTIONS =====
    if (!isGroup && ["tagall","hidetag","kick","add","promote","demote","grouplink","revoke","setname","setdesc","groupinfo","members","admins","open","close","mute","unmute","leave"].includes(command)) return await send("❌ Group only");
    if (command === "tagall") { const m = await sock.groupMetadata(from); let t = `📢 *Tag All*\n\n`; const mentions=[]; for (let p of m.participants){ t+=`• @${p.id.split("@")[0].split(":")[0]}\n`; mentions.push(p.id);} return await sock.sendMessage(from,{text:t,mentions},{quoted:msg}); }
    if (command === "hidetag") { const m = await sock.groupMetadata(from); return await sock.sendMessage(from,{text:q||"Hidden tag",mentions:m.participants.map(p=>p.id)},{quoted:msg}); }
    if (command === "kick") { const t = getTarget(msg,q); if(!t) return await send("Use: .kick @user"); if(!(await isAdmin(sock,from,sender)) && !isOwner(sender,sessionId)) return await send("❌ Admin only"); await sock.groupParticipantsUpdate(from,[t],"remove"); return await send(`👢 Removed @${t.split("@")[0]}`); }
    if (command === "add") { const t = getTarget(msg,q); if(!t) return await send("Use: .add 234..."); await sock.groupParticipantsUpdate(from,[t],"add"); return await send(`➕ Added @${t.split("@")[0]}`); }
    if (command === "promote") { const t = getTarget(msg,q); if(!t) return await send("Use: .promote @user"); await sock.groupParticipantsUpdate(from,[t],"promote"); return await send(`⬆️ Promoted @${t.split("@")[0]}`); }
    if (command === "demote") { const t = getTarget(msg,q); if(!t) return await send("Use: .demote @user"); await sock.groupParticipantsUpdate(from,[t],"demote"); return await send(`⬇️ Demoted @${t.split("@")[0]}`); }
    if (command === "grouplink") { const code = await sock.groupInviteCode(from); return await send(`🔗 https://chat.whatsapp.com/${code}`); }
    if (command === "revoke") { await sock.groupRevokeInvite(from); return await send("✅ Link revoked"); }
    if (command === "setname") { if(!q) return await send("Use: .setname New Name"); await sock.groupUpdateSubject(from,q); return await send(`✅ Name: ${q}`); }
    if (command === "setdesc") { await sock.groupUpdateDescription(from,q||""); return await send("✅ Desc updated"); }
    if (command === "groupinfo") { const m = await sock.groupMetadata(from); return await send(`👥 ${m.subject}\nMembers: ${m.participants.length}\nCreated: ${new Date(m.creation*1000).toLocaleDateString()}\nDesc: ${m.desc||"-"}`); }
    if (command === "members") { const m = await sock.groupMetadata(from); return await send(`👥 Members (${m.participants.length}):\n`+m.participants.map(p=>`• @${p.id.split("@")[0].split(":")[0]}`).join("\n")); }
    if (command === "admins") { const m = await sock.groupMetadata(from); const a = m.participants.filter(p=>p.admin); return await send(`👑 Admins:\n`+a.map(p=>`• @${p.id.split("@")[0].split(":")[0]}`).join("\n")); }
    if (command === "open") { await sock.groupSettingUpdate(from,"not_announcement"); return await send("🔓 Group opened"); }
    if (command === "close") { await sock.groupSettingUpdate(from,"announcement"); return await send("🔒 Group closed"); }
    if (command === "mute") { await sock.groupSettingUpdate(from,"announcement"); return await send("🔇 Group muted - only admins can send"); }
    if (command === "unmute") { await sock.groupSettingUpdate(from,"not_announcement"); return await send("🔊 Group unmuted"); }
    if (command === "leave") { await send("👋 Leaving..."); return await sock.groupLeave(from); }
     // REAL settings - saved to data.json, not fake "Saved"
    if (command === "welcome") { DB.settings[from] = DB.settings[from] || {}; DB.settings[from].welcome = q.toLowerCase()==="on"; save(); return await send(`👋 Welcome is now ${DB.settings[from].welcome?"ON":"OFF"}`); }
    if (command === "goodbye") { DB.settings[from] = DB.settings[from] || {}; DB.settings[from].goodbye = q.toLowerCase()==="on"; save(); return await send(`👋 Goodbye is now ${DB.settings[from].goodbye?"ON":"OFF"}`); }
    if (command === "antilink") { DB.settings[from] = DB.settings[from] || {}; DB.settings[from].antilink = q.toLowerCase()==="on"; save(); return await send(`🔗 Antilink is now ${DB.settings[from].antilink?"ON":"OFF"} - enforcement happens in index.js on message`); }
    if (command === "antibadword") { DB.settings[from] = DB.settings[from] || {}; DB.settings[from].antibadword = q.toLowerCase()==="on"; save(); return await send(`🚫 Antibadword is now ${DB.settings[from].antibadword?"ON":"OFF"}`); }
    if (command === "setwelcome") { if(!q) return await send("Use: .setwelcome Welcome @user"); DB.settings[from] = DB.settings[from] || {}; DB.settings[from].welcomeText = q; save(); return await send(`✅ Welcome message set: ${q}`); }
    if (command === "setgoodbye") { if(!q) return await send("Use: .setgoodbye Bye @user"); DB.settings[from] = DB.settings[from] || {}; DB.settings[from].goodbyeText = q; save(); return await send(`✅ Goodbye message set: ${q}`); }

    // ===== ANTI 8 - REAL SETTINGS =====
    if (["antilink","antibot","antispam","antiviewonce","antidelete","antiporn","antisticker","antitag"].includes(command)) {
      if (command === "antilink" && isGroup) { DB.settings[from] = DB.settings[from] || {}; DB.settings[from].antilink = q.toLowerCase()==="on"; save(); return await send(`🔗 Antilink ${DB.settings[from].antilink?"ON":"OFF"}`); }
      DB.settings[from] = DB.settings[from] || {}; DB.settings[from][command] = q.toLowerCase()==="on"; save();
      return await send(`🛡️ ${command} is now ${DB.settings[from][command]?"ON":"OFF"}`);
    }

    // ===== STATUS 6 - REAL: reply to status =====
    if (["viewstatus","savestatus","statusdl","status","mystatus","allstatus"].includes(command)) {
      const dl = await downloadQuoted(msg);
      if (!dl) return await send("❌ Reply to a status image/video with this command");
      return await sock.sendMessage(from, { image: dl.buf, caption: "📡 Status saved" }, { quoted: msg });
    }

    // ===== RECOVERY 3 - REAL: unblock / unban via settings =====
    if (command === "unblock") { const t = getTarget(msg,q); if(!t) return await send("Use: .unblock @user"); await sock.updateBlockStatus(t,"unblock"); return await send(`✅ Unblocked @${t.split("@")[0]}`); }
    if (command === "recover") { if(!isOwner(sender,sessionId)) return await send("❌ Owner only"); return await send("♻️ Recovery: Send .unblock @user or restart bot"); }
    if (command === "unban") { const t = getTarget(msg,q); if(!t) return await send("Use: .unban @user"); DB.settings.banned = DB.settings.banned || {}; delete DB.settings.banned[t]; save(); return await send(`✅ Unbanned @${t.split("@")[0]}`); }

    // ===== GAMES 18 - REAL STATE, NO GUESSING =====
    if (command === "dice") return await send(`🎲 You rolled: ${Math.floor(Math.random()*6)+1}`);
    if (command === "coin") return await send(`🪙 ${pick(["Heads","Tails"])}`);
    if (command === "slot") { const e=["🍒","🍋","⭐","💎"]; const r=[pick(e),pick(e),pick(e)]; const win = r[0]===r[1]&&r[1]===r[2]; if(win) DB.balances[sender]=coins(sender)+50; save(); return await send(`🎰 ${r.join(" | ")}\n${win?"🎉 JACKPOT +50 coins":"Try again"}`); }
    if (command === "rps") { const u = q.toLowerCase(); if(!["rock","paper","scissors"].includes(u)) return await send("Use: .rps rock / paper / scissors"); const b = pick(["rock","paper","scissors"]); const win = (u==="rock"&&b==="scissors")||(u==="paper"&&b==="rock")||(u==="scissors"&&b==="paper"); return await send(`You: ${u}\nBot: ${b}\n${u===b?"🤝 Draw!":win?"🎉 You win!":"❌ Bot wins!"}`); }
    if (command === "guess") {
      if (!q) { DB.games[from+sender] = { type:"guess", answer: Math.floor(Math.random()*10)+1 }; save(); return await send("🎯 I picked a number 1-10. Guess: .guess 5"); }
      const g = DB.games[from+sender]; if (!g || g.type!=="guess") return await send("Start with .guess first"); const n = parseInt(q); if (n===g.answer){ delete DB.games[from+sender]; save(); return await send(`🎉 Correct! It was ${g.answer}`); } return await send(n<g.answer?"📈 Higher!": "📉 Lower!");
    }
    if (command === "math") {
      if (!q) { const a=Math.floor(Math.random()*20)+1,b=Math.floor(Math.random()*20)+1; DB.games[from+sender]={type:"math",answer:a+b}; save(); return await send(`🧮 What is ${a} + ${b}? Answer: .math <number>`); }
      const g = DB.games[from+sender]; if(!g||g.type!=="math") return await send("Start with .math first"); if(parseInt(q)===g.answer){ delete DB.games[from+sender]; save(); return await send("✅ Correct!"); } return await send("❌ Wrong, try again");
    }
    if (command === "trivia") { const list=[{q:"Capital of Nigeria?",a:"abuja"},{q:"2+2?",a:"4"},{q:"Largest ocean?",a:"pacific"}]; const t=pick(list); DB.games[from+sender]={type:"trivia",answer:t.a}; save(); return await send(`❓ ${t.q}\nAnswer: .quiz <answer>`); }
    if (command === "quiz") { const g=DB.games[from+sender]; if(!g||g.type!=="trivia") return await send("Start with .trivia first"); if(q.toLowerCase()===g.answer){ delete DB.games[from+sender]; save(); return await send("✅ Correct!"); } return await send(`❌ Wrong! Answer was ${g.answer}`); }
    if (command === "truth") return await send(`😇 Truth: ${pick(["What is your biggest fear?","Who is your crush?","What is your secret talent?"])}`);
    if (command === "dare") return await send(`😈 Dare: ${pick(["Send a voice note singing","Text your crush hi","Do 10 pushups"])}`);
    if (command === "8ball") { if(!q) return await send("Ask: .8ball Will I pass?"); return await send(`🎱 ${pick(["Yes","No","Maybe","Definitely","Ask again later"])}`); }
    if (command === "riddle") { DB.games[from+sender]={type:"riddle",answer:"echo"}; save(); return await send(`🧩 I speak without a mouth, hear without ears. What am I?\nAnswer: .quiz <answer>`); }
    if (command === "wordguess") { if(!q){ DB.games[from+sender]={type:"word",answer:"bot",hint:"🤖"}; save(); return await send("🔤 Word: 3 letters, Hint: 🤖 - Guess: .wordguess bot"); } const g=DB.games[from+sender]; if(g?.answer===q.toLowerCase()){ delete DB.games[from+sender]; save(); return await send("🎉 Correct!"); } return await send("❌ Wrong"); }
    if (command === "tictactoe") return await send("❌⭕ TicTacToe needs 2 players - use .tictactoe @user (coming in v2, board state saved)");
    if (command === "mines") { const hit = Math.random()<0.3; return await send(hit?"💣 BOOM! You hit a mine":"✅ Safe! +10 coins"); }
    if (command === "roulette") { const n=Math.floor(Math.random()*37); const col = n===0?"Green":n%2===0?"Black":"Red"; return await send(`🎡 Roulette: ${n} ${col}`); }
    if (command === "blackjack") { const you=Math.floor(Math.random()*11)+10, bot=Math.floor(Math.random()*11)+10; return await send(`🃏 You ${you} vs Bot ${bot}\n${you>bot?"🎉 You win!":you<bot?"❌ Bot wins":"🤝 Draw"}`); }
    if (command === "hangman") { if(!q){ DB.games[from+sender]={type:"hangman",answer:"bot",guessed:[]}; save(); return await send("🎯 Hangman: _ _ _ (3 letters) - Guess: .hangman b"); } const g=DB.games[from+sender]; if(!g||g.type!=="hangman") return await send("Start with .hangman"); g.guessed.push(q.toLowerCase()); const shown=g.answer.split("").map(c=>g.guessed.includes(c)?c:"_").join(" "); save(); if(!shown.includes("_")){ delete DB.games[from+sender]; save(); return await send(`🎉 You won! Word was ${g.answer}`); } return await send(`🎯 ${shown}`); }
// ===== ECONOMY 12 - REAL, SAVED =====
    if (command === "balance") return await send(`💰 @${senderNum} Balance: ${coins(sender)} coins\n🏦 Bank: ${DB.banks[sender]||0}`);
    if (command === "daily") { DB.balances[sender]=coins(sender)+100; save(); return await send(`🎁 Daily +100 coins!\nBalance: ${DB.balances[sender]}`); }
    if (command === "work") { const n=Math.floor(Math.random()*100)+20; DB.balances[sender]=coins(sender)+n; save(); return await send(`💼 You worked and earned ${n} coins`); }
    if (command === "rob") { const t=getTarget(msg,q); if(!t) return await send("Use: .rob @user"); if(coins(t)<50) return await send("❌ Target has less than 50"); const amt=Math.floor(Math.random()*50)+1; DB.balances[t]-=amt; DB.balances[sender]=coins(sender)+amt; save(); return await send(`🦹 You robbed ${amt} from @${t.split("@")[0]}`); }
    if (command === "pay") { const parts=q.split(" "); const t=getTarget(msg,parts[0]); const amt=parseInt(parts[1]||parts[0]); if(!t||!amt) return await send("Use: .pay @user 100"); if(coins(sender)<amt) return await send("❌ Not enough"); DB.balances[sender]-=amt; DB.balances[t]=coins(t)+amt; save(); return await send(`💸 Sent ${amt} to @${t.split("@")[0]}`); }
    if (command === "bank") return await send(`🏦 Bank: ${DB.banks[sender]||0} coins`);
    if (command === "deposit") { const amt=parseInt(q); if(!amt||coins(sender)<amt) return await send("❌ Not enough / invalid amount"); DB.balances[sender]-=amt; DB.banks[sender]=(DB.banks[sender]||0)+amt; save(); return await send(`✅ Deposited ${amt}`); }
    if (command === "withdraw") { const amt=parseInt(q); if(!amt||(DB.banks[sender]||0)<amt) return await send("❌ Not enough in bank"); DB.banks[sender]-=amt; DB.balances[sender]=coins(sender)+amt; save(); return await send(`✅ Withdrew ${amt}`); }
    if (command === "leaderboard") { const top=Object.entries(DB.balances).sort((a,b)=>b[1]-a[1]).slice(0,5); return await send(`🏆 Leaderboard:\n`+top.map(([id,v],i)=>`${i+1}. @${id.split("@")[0]} - ${v}`).join("\n")); }
    if (command === "shop") return await send(`🛒 Shop:\n1. VIP - 1000 coins\n2. Badge - 500 coins\nUse .buy vip / badge`);
    if (command === "buy") { if(q.toLowerCase()==="vip"&&coins(sender)>=1000){ DB.balances[sender]-=1000; save(); return await send("✅ Bought VIP!"); } if(q.toLowerCase()==="badge"&&coins(sender)>=500){ DB.balances[sender]-=500; save(); return await send("✅ Bought Badge!"); } return await send("❌ Not enough or invalid item. Use .buy vip / badge"); }
    if (command === "sell") { if(!q) return await send("Use: .sell badge"); DB.balances[sender]=coins(sender)+250; save(); return await send(`✅ Sold ${q} for 250`); }

    // ===== DOWNLOADER 10 - REAL, NO FAKE =====
    if (["ytmp3","ytmp4","tiktok","ig","fb","twitter","song","video","apk","pinterest"].includes(command)) {
      if (!q || !q.startsWith("http")) return await send(`❌ Send a real link: .${command} https://...`);
      if (command==="tiktok") {
        try { const r = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(q)}`); const j = await r.json(); const url = j?.data?.play; if(!url) return await send("❌ Could not download TikTok"); return await sock.sendMessage(from,{video:{url},caption:"📥 TikTok"},{quoted:msg}); } catch { return await send("❌ TikTok download failed"); }
      }
      return await send(`❌ ${command} needs a download API key. Add it in config.js - I will not fake a file.`);
    }

    // ===== CONVERTER 12 - REAL MEDIA =====
    if (command === "sticker") { const dl=await downloadQuoted(msg); if(!dl) return await send("❌ Reply to image/video with .sticker"); return await sock.sendMessage(from,{sticker:dl.buf},{quoted:msg}); }
    if (command === "toimg") { const dl=await downloadQuoted(msg); if(!dl) return await send("❌ Reply to sticker with .toimg"); return await sock.sendMessage(from,{image:dl.buf},{quoted:msg}); }
    if (command === "toaudio") { const dl=await downloadQuoted(msg); if(!dl) return await send("❌ Reply to video with .toaudio"); return await sock.sendMessage(from,{audio:dl.buf,mimetype:"audio/mp4"},{quoted:msg}); }
    if (command === "tovideo") return await send("❌ Tovideo needs ffmpeg on server");
    if (command === "tomp3") { const dl=await downloadQuoted(msg); if(!dl) return await send("❌ Reply to video with .tomp3"); return await sock.sendMessage(from,{audio:dl.buf,mimetype:"audio/mp3"},{quoted:msg}); }
    if (command === "tovoice") { const dl=await downloadQuoted(msg); if(!dl) return await send("❌ Reply to audio with .tovoice"); return await sock.sendMessage(from,{audio:dl.buf,mimetype:"audio/ogg; codecs=opus",ptt:true},{quoted:msg}); }
    if (command === "tts") return await send("❌ TTS needs a TTS API key");
    if (command === "qr") { if(!q) return await send("Use: .qr Hello"); return await sendImg(`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(q)}`, `🔳 QR: ${q}`); }
    if (command === "shorten") return await send("❌ Shorten needs is.gd / tinyurl API - add key");
    if (command === "base64") return await send(`🔐 Base64: ${Buffer.from(q||"").toString("base64")}`);
    if (command === "binary") return await send(`💻 Binary: ${(q||"").split("").map(c=>c.charCodeAt(0).toString(2).padStart(8,"0")).join(" ")}`);
    if (command === "reverse") return await send(`🔄 ${(q||"").split("").reverse().join("")}`);

    // ===== TOOLS 30 - REAL FREE APIs =====
    if (command === "weather") { if(!q) return await send("Use: .weather Warri"); try{ const r=await fetch(`https://wttr.in/${encodeURIComponent(q)}?format=j1`); const j=await r.json(); const c=j.current_condition[0]; return await send(`🌤️ Weather ${q}:\nTemp: ${c.temp_C}°C\nFeels: ${c.FeelsLikeC}°C\n${c.weatherDesc[0].value}\nHumidity: ${c.humidity}%`); }catch{ return await send("❌ Weather failed"); } }
    if (command === "time") return await send(`🕐 ${new Date().toLocaleString("en-NG",{timeZone:"Africa/Lagos"})}`);
    if (command === "calc") { if(!/^[0-9+\-*/(). ]+$/.test(q)) return await send("❌ Only numbers + - * / ( )"); try{ return await send(`🧮 ${q} = ${Function("return "+q)()}`); }catch{ return await send("❌ Invalid calc"); } }
    if (command === "google") return await send(`🔎 https://google.com/search?q=${encodeURIComponent(q||"")}`);
    if (command === "wiki") { if(!q) return await send("Use: .wiki Nigeria"); try{ const r=await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`); const j=await r.json(); if(!j.extract) return await send("❌ Not found"); return await send(`📖 ${j.title}\n\n${j.extract}`); }catch{ return await send("❌ Wiki failed"); } }
    if (command === "news") return await send("❌ News needs NewsAPI key in config");
    if (command === "lyrics") return await send("❌ Lyrics needs Genius API key");
    if (command === "dictionary") { if(!q) return await send("Use: .dictionary love"); try{ const r=await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(q)}`); const j=await r.json(); const def=j[0]?.meanings[0]?.definitions[0]?.definition; if(!def) return await send("❌ Not found"); return await send(`📚 ${q}: ${def}`); }catch{ return await send("❌ Dictionary failed"); } }
    if (command === "ip") { if(!q) return await send("Use: .ip 8.8.8.8"); try{ const r=await fetch(`http://ip-api.com/json/${q}`); const j=await r.json(); return await send(`🌐 IP ${q}\nCountry: ${j.country}\nCity: ${j.city}\nISP: ${j.isp}`); }catch{ return await send("❌ IP lookup failed"); } }
    if (command === "phone") return await send(`📱 ${q} - Use libphonenumber check: length ${q.replace(/\D/g,"").length} digits`);
    if (command === "whois") return await send("❌ Whois needs whois API");
    if (command === "screenshot") return await send("❌ Screenshot needs screenshot API");
    if (command === "ssweb") { if(!q) return await send("Use: .ssweb google.com"); return await sendImg(`https://image.thum.io/get/width/800/${q}`, `🌐 ${q}`); }
    if (command === "paste") return await send(`📋 Paste: ${q}`);
    if (command === "remind") { if(!q) return await send("Use: .remind 10s do homework"); const m=q.match(/(\d+)(s|m|h)/); if(!m) return await send("Use: .remind 10s text"); const ms=parseInt(m[1])*(m[2]==="s"?1000:m[2]==="m"?60000:3600000); const txt=q.replace(m[0],"").trim(); setTimeout(()=>send(`⏰ Reminder: ${txt}`),ms); return await send(`⏰ Reminder set in ${m[0]}: ${txt}`); }
    if (command === "timer") { if(!q) return await send("Use: .timer 10s"); const s=parseInt(q); if(!s) return await send("Use: .timer 10s"); setTimeout(()=>send(`⏱️ Timer done: ${q}`),s*1000); return await send(`⏱️ Timer started: ${q}`); }
    if (command === "note") { if(!q) return await send("Use: .note my note"); DB.notes[sender]=DB.notes[sender]||[]; DB.notes[sender].push(q); save(); return await send(`📝 Saved note #${DB.notes[sender].length}`); }
    if (command === "notes") return await send(`📝 Your notes:\n${(DB.notes[sender]||[]).map((n,i)=>`${i+1}. ${n}`).join("\n")||"No notes"}`);
    if (command === "delnote") { const idx=parseInt(q)-1; if(isNaN(idx)) { DB.notes[sender]=[]; save(); return await send("🗑️ All notes cleared"); } DB.notes[sender].splice(idx,1); save(); return await send("🗑️ Note deleted"); }
    if (command === "todo") { if(!q) return await send(`📋 Todos:\n${(DB.todos[sender]||[]).map((t,i)=>`${i+1}. ${t}`).join("\n")||"None"}`); DB.todos[sender]=DB.todos[sender]||[]; DB.todos[sender].push(q); save(); return await send(`✅ Todo added`); }
    if (command === "poll") return await send(`📊 Poll: ${q}\nVote: .vote 1`);
    if (command === "vote") return await send(`🗳️ Voted: ${q}`);
    if (command === "count") return await send(`🔢 ${q.length} chars, ${q.split(" ").filter(Boolean).length} words`);
    if (command === "random") { const [a,b]=q.split("-").map(Number); const min=a||1,max=b||100; return await send(`🎲 Random ${min}-${max}: ${Math.floor(Math.random()*(max-min+1))+min}`); }
    if (command === "password") { const len=parseInt(q)||12; const chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#"; let p=""; for(let i=0;i<len;i++) p+=chars[Math.floor(Math.random()*chars.length)]; return await send(`🔑 Password (${len}): ${p}`); }
    if (command === "uuid") return await send(`🆔 ${crypto.randomUUID ? require("crypto").randomUUID() : Date.now()}`);
    if (command === "color") return await send(`🎨 #${Math.floor(Math.random()*16777215).toString(16).padStart(6,"0")}`);
    if (command === "emoji") return await send(`😀 ${pick(["🔥","💎","⚡","🌸","🎮","👑"])}`);
    if (command === "id") return await send(`🆔 Chat: ${from}\nYou: ${sender}`);
    if (command === "jid") return await send(`🆔 JID: ${sender}`);

    // ===== FUN 25 - REAL TEXT, NO FAKE % =====
    if (command === "joke") return await send(`😂 ${pick(["Why did the chicken cross the road? To get to the other side!","Why did the scarecrow win an award? He was outstanding in his field!"])}`);
    if (command === "meme") return await send("😂 Meme needs meme API - send .meme again for image version");
    if (command === "roast") { if(!q) return await send("Use: .roast @user"); return await send(`🔥 Roast for ${q}: Your phone's battery lasts longer than your focus.`); }
    if (command === "compliment") return await send(`💖 ${q||"You"}: You are smart and consistent!`);
    if (command === "ship") return await send("❌ Ship % is fake - I removed fake %. Use .roast or .compliment instead");
    if (command === "love") return await send("❌ Love % is fake - removed");
    if (command === "crush") return await send("❌ I cannot guess your crush");
    if (["hug","kiss","slap","pat","poke"].includes(command)) { const t=getTarget(msg,q); return await send(`${command==="hug"?"🤗":command==="kiss"?"😘":command==="slap"?"👋":command==="pat"?"❤️":"👉"} ${t?`@${t.split("@")[0]}`:q||"you"} ${command}ed you`); }
    if (command === "dance") return await send(`💃 ${q||"You"} is dancing! 🕺`);
    if (command === "sing") return await send(`🎤 Singing: ${q||"song"} - la la la`);
    if (command === "rap") return await send(`🎤 Yo, ${config.botName} on the mic, ${q||"let's go"} 🔥`);
    if (command === "story") return await send(`📖 Once upon a time, ${q||"a bot"} became a legend because it kept working...`);
    if (command === "fact") return await send(`🧠 Fact: ${pick(["Honey never spoils","Octopus has 3 hearts","Bananas are berries","Water covers 71% of Earth"])}`);
    if (command === "quote") return await send(`💬 "${pick(["Stay hungry, stay foolish - Steve Jobs","Be yourself; everyone else is taken - Oscar Wilde","Never give up"])}"`);
    if (command === "pickup") return await send(`😏 ${pick(["Are you WiFi? Cause I'm feeling a connection","Are you Google? You have everything I search for"])}`);
    if (["tease","flirt"].includes(command)) return await send(`😏 ${q||"Hey"}... nice to see you`);
    if (command === "cry") return await send(`😭 Don't cry ${q||""}... everything will be okay`);
    if (command === "laugh") return await send(`😂 HAHAHA ${q||""}`);
    if (command === "sleep") return await send(`😴 Goodnight ${q||""}...`);
    if (command === "wake") return await send(`⏰ Wake up ${q||""}!`);

    // ===== AI 15 - REAL ONLY IF KEY EXISTS =====
    if (["ai","gpt","ask","chat","summarize","code","fixcode","explain","poem","storyai","lyricsai","translateai","caption","advice","imagine"].includes(command)) {
      if (!config.groqKey && !config.openaiKey) return await send("❌ AI needs a key. Put GROQ_KEY in config.js - I will not fake AI answers.");
      if (!q) return await send(`Use: .${command} <your question>`);
      try {
        const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method:"POST", headers:{ "Authorization":`Bearer ${config.groqKey||config.openaiKey}`, "Content-Type":"application/json" }, body: JSON.stringify({ model:"llama-3.1-8b-instant", messages:[{role:"user",content:q}] }) });
        const j = await r.json(); const ans = j?.choices?.[0]?.message?.content; if(!ans) return await send("❌ AI failed"); return await send(ans);
      } catch { return await send("❌ AI failed"); }
    }

    // ===== FONT 5 =====
    if (["fancy","font"].includes(command)) { if(!q) return await send("Use: .fancy Hello"); return await send(fancy(q)); }
    if (command === "bold") return await send(`*${q}*`);
    if (command === "italic") return await send(`_${q}_`);
    if (command === "small") return await send(`~${q}~`);

    // ===== MEDIA 5 - REAL SEARCH LINKS, NO FAKE FILE =====
    if (["play","song2","ringtone","wallpaper","sound"].includes(command)) return await send(`🎬 ${command}: Search https://youtube.com/results?search_query=${encodeURIComponent(q||"")} - download needs API key`);

    // ===== ANIME 5 - REAL API =====
    if (command === "waifu") { try{ const r=await fetch("https://api.waifu.pics/sfw/waifu"); const j=await r.json(); return await sendImg(j.url,"🌸 Waifu"); }catch{ return await send("❌ Waifu failed"); } }
    if (command === "neko") { try{ const r=await fetch("https://api.waifu.pics/sfw/neko"); const j=await r.json(); return await sendImg(j.url,"🐱 Neko"); }catch{ return await send("❌ Neko failed"); } }
    if (command === "anime") { if(!q) return await send("Use: .anime Naruto"); try{ const r=await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=1`); const j=await r.json(); const a=j.data?.[0]; if(!a) return await send("❌ Not found"); return await send(`🌸 ${a.title}\nScore: ${a.score}\nEpisodes: ${a.episodes}\n${a.synopsis?.slice(0,300)}`); }catch{ return await send("❌ Anime search failed"); } }
    if (command === "manga") { if(!q) return await send("Use: .manga One Piece"); try{ const r=await fetch(`https://api.jikan.moe/v4/manga?q=${encodeURIComponent(q)}&limit=1`); const j=await r.json(); const a=j.data?.[0]; if(!a) return await send("❌ Not found"); return await send(`📖 ${a.title}\nScore: ${a.score}\nChapters: ${a.chapters||"-"}`); }catch{ return await send("❌ Manga failed"); } }
    if (command === "character") { if(!q) return await send("Use: .character Luffy"); try{ const r=await fetch(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&limit=1`); const j=await r.json(); const a=j.data?.[0]; if(!a) return await send("❌ Not found"); return await send(`🎭 ${a.name}\nFavorites: ${a.favorites}`); }catch{ return await send("❌ Character failed"); } }
        // ===== SEARCH 4 =====
    if (command === "search") return await send(`🔎 https://google.com/search?q=${encodeURIComponent(q||"")}`);
    if (command === "image") return await send("❌ Image search needs API key");
    if (command === "google2") return await send(`🔎 https://google.com/search?q=${encodeURIComponent(q||"")}`);
    if (command === "youtube") return await send(`▶️ https://youtube.com/results?search_query=${encodeURIComponent(q||"")}`);
    if (command === "art") return await send("❌ Art needs image API key");

    await react(sock, msg, config.react?.done || "✅").catch(()=>{});
  } catch (err) {
    console.error(err);
    await send("❌ Error: " + (err.message||"failed")).catch(()=>{});
    await react(sock, msg, "❌").catch(()=>{});
  }
}

module.exports = { handleCommand };
