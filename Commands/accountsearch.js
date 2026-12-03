// Commands/account.js - ACCOUNT SEARCH - Real Social Media Account Search
// APIs: TikWM (TikTok), GitHub API, Jikan-style public endpoints - free, no key
// Facebook/Instagram use public profile page scrape - no login needed

function fancy(text, style = "bold") {
  if (!text) return text;
  const dBold = { "0": "𝟎", "1": "𝟏", "2": "𝟐", "3": "𝟑", "4": "𝟒", "5": "𝟓", "6": "𝟔", "7": "𝟕", "8": "𝟖", "9": "𝟗" };
  return text.split("").map(ch => {
    if (/[0-9]/.test(ch)) return dBold[ch] || ch;
    if (!/[a-zA-Z]/.test(ch)) return ch;
    const base = ch.toLowerCase(); const isUpper = ch !== base; const idx = base.charCodeAt(0) - 97;
    const offsets = { bold: [119808, 119834], italic: [119860, 119886], script: [119964, 119990], mono: [120016, 120042], double: [120068, 120094] };
    const o = offsets[style] || offsets.bold;
    if (style === "script" && base === "h") return isUpper ? "ℋ" : "𝒽";
    try { return String.fromCodePoint((isUpper ? o[1] : o[0]) + idx); } catch { return ch; }
  }).join("");
}
const B = (t) => fancy(t, "bold");
const S = (t) => fancy(t, "script");
const D = (t) => fancy(t, "double");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function cleanStr(s) {
  if (!s) return s;
  return String(s).replace(/\\u0026/g, "&").replace(/\\n/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim();
}

// Helper: scrape OpenGraph from public profile page (Facebook / IG / Twitter)
async function scrapeOG(url) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1", "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9" } });
    const html = await res.text();
    if (html.includes("Log in to Facebook") || html.includes("Log Into Facebook") || html.length < 500) return { title: null, image: null, desc: null, blocked: true };
    const get = (prop) => {
      const m = html.match(new RegExp(`<meta property="og:${prop}" content="([^"]+)"`)) || html.match(new RegExp(`<meta name="${prop}" content="([^"]+)"`));
      return m ? cleanStr(m[1]) : null;
    };
    return { title: get("title"), image: get("image"), desc: get("description"), blocked: false, html };
  } catch { return { title: null, image: null, desc: null, blocked: true }; }
}

module.exports = {
  category: "ACCOUNT SEARCH",
  commands: {

    // ===== 1 - FACEBOOK =====
    fb: async (sock, msg, args) => {
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .fb Mark Zuckerberg\nExample: .fb Davido`);
      const slug = name.toLowerCase().replace(/\s+/g, "");
      // FIXED: Use mbasic - normal facebook.com blocks bots and returns login page
      const urls = [`https://mbasic.facebook.com/${slug}`, `https://www.facebook.com/${slug}`];
      try {
        let found = null;
        for (const url of urls) {
          const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36" } });
          const html = await res.text();
          if (html.includes("Log in") && html.length < 20000) continue;
          const titleM = html.match(/<title>([^<]+)<\/title>/);
          const imgM = html.match(/"profile_pic[^"]*":"([^"]+)"/) || html.match(/og:image" content="([^"]+)"/) || html.match(/<img[^>]+src="([^"]+)"[^>]*alt="[^"]*profile/i);
          const followers = (html.match(/([\d,.]+[KM]?)\s*followers/i) || [])[1] || "N/A";
          const following = (html.match(/([\d,.]+[KM]?)\s*following/i) || [])[1] || "N/A";
          if (titleM || imgM) { found = { title: titleM ? cleanStr(titleM[1]) : name, image: imgM ? cleanStr(imgM[1]) : null, followers, following, url }; break; }
        }
        if (!found) {
          // Last fallback - still give link, don't say not found if username looks valid
          return reply(sock, msg, `📘 ${B("FACEBOOK ACCOUNT")}\n\n👤 ${B("Name:")} ${name}\n🔗 ${B("Link:")} https://facebook.com/${slug}\n\n⚠️ Facebook blocks bots, so pfp/followers cannot be fetched directly.\nOpen the link above to see full profile.\n\nTry exact username, e.g .fb davido`);
        }
        const caption = `📘 ${B("FACEBOOK ACCOUNT")}\n\n👤 ${B("Name:")} ${found.title}\n🔗 ${B("Link:")} https://facebook.com/${slug}\n📝 ${B("Bio:")} Public profile - open link for bio\n\n👥 ${B("Followers:")} ${found.followers}\n👤 ${B("Following:")} ${found.following}\n\n${B("Note:")} Facebook only shows full followers/posts if profile is Public.`;
        if (found.image) await sock.sendMessage(msg.key.remoteJid, { image: { url: found.image }, caption }, { quoted: msg });
        else await reply(sock, msg, caption);
      } catch (e) { await reply(sock, msg, `❌ Facebook not found: ${name}\nTry exact username. Example: .fb cristiano`); }
    },

    // ===== 2 - FACEBOOK alias =====
    facebook: async (sock, msg, args) => {
      return module.exports.commands.fb(sock, msg, args);
    },

    // ===== 3 - INSTAGRAM - FIXED =====
    ig: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .ig cristiano`);
      try {
        let u = null;
        // Try 1: web_profile_info with correct headers
        try {
          const res = await fetch(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(user)}`, { headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15", "X-IG-App-ID": "936619743392459", "Accept": "*/*" } });
          const j = await res.json().catch(() => ({}));
          if (j.data?.user) u = j.data.user;
        } catch {}
        // Try 2: __a=1 page JSON - FIXED: parse from HTML
        if (!u) {
          const res = await fetch(`https://www.instagram.com/${user}/?__a=1&__d=dis`, { headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15", "X-Requested-With": "XMLHttpRequest" } });
          const text = await res.text();
          if (text.includes("Login") && text.length < 5000) throw new Error("blocked");
          const getJ = (k) => { const m = text.match(new RegExp(`"${k}":"([^"]*)"`)); return m ? cleanStr(m[1]) : null; };
          const getN = (k) => { const m = text.match(new RegExp(`"${k}":\\{"count":(\\d+)\\}`)); return m ? Number(m[1]) : null; };
          const pic = getJ("profile_pic_url_hd") || getJ("profile_pic_url");
          const full = getJ("full_name");
          if (pic || full) {
            u = { full_name: full || user, username: user, biography: getJ("biography") || "N/A", follower_count: getN("edge_followed_by"), following_count: getN("edge_follow"), media_count: null, is_verified: text.includes('"is_verified":true'), is_private: text.includes('"is_private":true'), profile_pic_url_hd: pic, profile_pic_url: pic };
          }
        }
        // Try 3: OG scrape
        if (!u) {
          const og = await scrapeOG(`https://www.instagram.com/${user}/`);
          if (og.image) { await sock.sendMessage(msg.key.remoteJid, { image: { url: og.image }, caption: `📸 ${B("INSTAGRAM")} @${user}\n${og.title || ""}\n${og.desc || ""}\nhttps://instagram.com/${user}` }, { quoted: msg }); return; }
          throw new Error("not found");
        }
        const caption = `📸 ${B("INSTAGRAM")}\n\n👤 ${B("Name:")} ${u.full_name || u.username}\n🔗 @${u.username || user} - https://instagram.com/${user}\n📝 ${B("Bio:")} ${u.biography || "N/A"}\n\n👥 ${B("Followers:")} ${u.follower_count != null ? u.follower_count.toLocaleString() : "N/A"}\n👤 ${B("Following:")} ${u.following_count != null ? u.following_count.toLocaleString() : "N/A"}\n📸 ${B("Posts:")} ${u.media_count != null ? u.media_count.toLocaleString() : "N/A"}\n✅ ${B("Verified:")} ${u.is_verified ? "Yes" : "No"}\n🔒 ${B("Private:")} ${u.is_private ? "Yes" : "No"}`;
        if (u.profile_pic_url_hd || u.profile_pic_url) await sock.sendMessage(msg.key.remoteJid, { image: { url: u.profile_pic_url_hd || u.profile_pic_url }, caption }, { quoted: msg });
        else await reply(sock, msg, caption);
      } catch {
        await reply(sock, msg, `❌ Instagram not found: @${user}\nTry exact username. Example: .ig cristiano`);
      }
    },

    // ===== 4 - TIKTOK (REAL API - TikWM + Backup) =====
    tiktok: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .tiktok khaby.lame`);
      try {
        let j = null;
        const urls = [`https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(user)}`, `https://api.tikwm.com/api/user/info?unique_id=${encodeURIComponent(user)}`, `https://tikwm.com/api/user/info?unique_id=${encodeURIComponent(user)}`];
        for (const u of urls) {
          try { const r = await fetch(u); j = await r.json(); if (j.data?.user) break; } catch {}
        }
        const u = j?.data?.user;
        if (!u) throw new Error("not found");
        const s = j.data?.stats || {};
        const caption = `🎵 ${B("TIKTOK")}\n\n👤 ${B("Name:")} ${u.nickname}\n🔗 @${u.unique_id} - https://tiktok.com/@${user}\n📝 ${B("Bio:")} ${u.signature || "N/A"}\n\n👥 ${B("Followers:")} ${(s.followerCount || 0).toLocaleString()}\n👤 ${B("Following:")} ${(s.followingCount || 0).toLocaleString()}\n❤️ ${B("Likes:")} ${(s.heartCount || 0).toLocaleString()}\n🎬 ${B("Videos:")} ${(s.videoCount || 0).toLocaleString()}\n✅ ${B("Verified:")} ${u.verified ? "Yes" : "No"}`;
        await sock.sendMessage(msg.key.remoteJid, { image: { url: u.avatarLarger }, caption }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ TikTok not found: @${user}\nCheck spelling, use exact username like .tiktok khaby.lame`); }
    },

    // ===== 5 - TWITTER / X - FIXED =====
    twitter: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .twitter elonmusk`);
      try {
        // FIXED: Use syndication API for real follower count, not OG which is blocked
        let followers = "N/A", name = user, bio = "N/A", pic = null;
        try {
          const r = await fetch(`https://cdn.syndication.twimg.com/widgets/followbutton/info.json?screen_names=${encodeURIComponent(user)}`);
          const j = await r.json();
          if (j[0]) { followers = j[0].followers_count?.toLocaleString() || "N/A"; name = j[0].name || user; pic = j[0].profile_image_url_https; }
        } catch {}
        const og = await scrapeOG(`https://x.com/${user}`).catch(() => ({}));
        if (og.image) pic = pic || og.image;
        if (og.desc) bio = og.desc;
        if (og.title) name = og.title;
        const caption = `𝕏 ${B("TWITTER / X")}\n\n👤 ${B("Name:")} ${name}\n🔗 @${user} - https://x.com/${user}\n📝 ${B("Bio:")} ${bio}\n\n👥 ${B("Followers:")} ${followers}\n📅 ${B("Join Date:")} Check profile > Joined`;
        if (pic) await sock.sendMessage(msg.key.remoteJid, { image: { url: pic }, caption }, { quoted: msg });
        else await reply(sock, msg, caption);
      } catch { await reply(sock, msg, `❌ Twitter not found: @${user}`); }
    },

    // ===== 6 - GITHUB (FULL REAL DATA) =====
    github: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .github octocat`);
      try {
        const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}`, { headers: { "User-Agent": "MINKIRA-Bot" } });
        const j = await res.json();
        if (j.message === "Not Found" || !j.login) return reply(sock, msg, `❌ GitHub not found: @${user}`);
        const caption = `🐙 ${B("GITHUB")}\n\n👤 ${B("Name:")} ${j.name || j.login}\n🔗 @${j.login} - ${j.html_url}\n📝 ${B("Bio:")} ${j.bio || "N/A"}\n\n👥 ${B("Followers:")} ${j.followers.toLocaleString()}\n👤 ${B("Following:")} ${j.following.toLocaleString()}\n📦 ${B("Repos:")} ${j.public_repos}\n📅 ${B("Joined:")} ${new Date(j.created_at).toDateString()}\n📍 ${j.location || "N/A"}`;
        await sock.sendMessage(msg.key.remoteJid, { image: { url: j.avatar_url }, caption }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ GitHub not found: @${user}`); }
    },

    // ===== 7 - SEARCH ALL - try all platforms at once =====
    searchacc: async (sock, msg, args) => {
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .searchacc Davido\nThis will give you links for all platforms`);
      await reply(sock, msg, `🔍 ${B("ACCOUNT SEARCH")} - ${name}\n\n📘 Facebook: https://facebook.com/${name.replace(/\s/g, "").toLowerCase()}\n📸 Instagram: https://instagram.com/${name.replace(/\s/g, "").toLowerCase()}\n🎵 TikTok: https://tiktok.com/@${name.replace(/\s/g, "").toLowerCase()}\n𝕏 Twitter: https://x.com/${name.replace(/\s/g, "").toLowerCase()}\n🐙 GitHub: https://github.com/${name.replace(/\s/g, "").toLowerCase()}\n\nUse .fb / .ig / .tiktok / .twitter / .github with exact username to get pfp + followers.`);
    },

  }
};
