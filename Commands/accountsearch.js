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

// Helper: scrape OpenGraph from public profile page (Facebook / IG / Twitter)
async function scrapeOG(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36" } });
  const html = await res.text();
  const get = (prop) => {
    const m = html.match(new RegExp(`<meta property="og:${prop}" content="([^"]+)"`)) || html.match(new RegExp(`<meta name="${prop}" content="([^"]+)"`));
    return m ? m[1].replace(/&amp;/g, "&").replace(/&#x27;/g, "'") : null;
  };
  const desc = get("description");
  return { title: get("title"), image: get("image"), desc };
}

module.exports = {
  category: "ACCOUNT SEARCH",
  commands: {

    // ===== 1 - FACEBOOK =====
    // Usage: .fb Mark Zuckerberg / .fb davido
    fb: async (sock, msg, args) => {
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .fb Mark Zuckerberg\nExample: .fb Davido`);
      const slug = name.toLowerCase().replace(/\s+/g, "");
      const url = `https://www.facebook.com/${slug}`;
      try {
        const og = await scrapeOG(url);
        // Facebook public page also has more data in html, try to extract followers
        const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
        const html = await res.text();
        const followers = (html.match(/([\d,.]+[KM]?)\s*followers/i) || [])[1] || "N/A";
        const following = (html.match(/([\d,.]+[KM]?)\s*following/i) || [])[1] || "N/A";
        const caption = `📘 ${B("FACEBOOK ACCOUNT")}\n\n👤 ${B("Name:")} ${og.title || name}\n🔗 ${B("Link:")} ${url}\n📝 ${B("Bio:")} ${og.desc || "No public bio"}\n\n👥 ${B("Followers:")} ${followers}\n👤 ${B("Following:")} ${following}\n📅 ${B("Join Date:")} Check profile > About > Joined (Facebook hides this for privacy)\n\n${B("Note:")} Facebook only shows full followers/posts if profile is Public. If private, only pfp + name will show.`;
        if (og.image) {
          await sock.sendMessage(msg.key.remoteJid, { image: { url: og.image }, caption }, { quoted: msg });
        } else {
          await reply(sock, msg, caption + `\n\n❌ No public pfp found - profile may be private or name wrong. Try exact username, e.g .fb davido`);
        }
      } catch (e) { await reply(sock, msg, `❌ Facebook not found: ${name}\nTry exact username. Example: .fb cristiano`); }
    },

    // ===== 2 - FACEBOOK alias =====
    facebook: async (sock, msg, args) => {
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .facebook Davido`);
      const slug = name.toLowerCase().replace(/\s+/g, "");
      const url = `https://www.facebook.com/${slug}`;
      const og = await scrapeOG(url).catch(() => ({}));
      const caption = `📘 ${B("FACEBOOK")}\n\n👤 Name: ${og.title || name}\n🔗 Link: ${url}\n📝 Bio: ${og.desc || "N/A"}`;
      if (og.image) await sock.sendMessage(msg.key.remoteJid, { image: { url: og.image }, caption }, { quoted: msg });
      else await reply(sock, msg, caption + `\n❌ PFP not found - private profile`);
    },

    // ===== 3 - INSTAGRAM =====
    ig: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .ig cristiano`);
      try {
        const res = await fetch(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${user}`, { headers: { "User-Agent": "Instagram 219.0.0.12.117 Android", "X-IG-App-ID": "936619743392459" } });
        const j = await res.json();
        const u = j.data?.user;
        if (!u) throw new Error("not found");
        const caption = `📸 ${B("INSTAGRAM")}\n\n👤 ${B("Name:")} ${u.full_name}\n🔗 @${u.username} - https://instagram.com/${user}\n📝 ${B("Bio:")} ${u.biography || "N/A"}\n\n👥 ${B("Followers:")} ${u.follower_count?.toLocaleString()}\n👤 ${B("Following:")} ${u.following_count?.toLocaleString()}\n📸 ${B("Posts:")} ${u.media_count?.toLocaleString()}\n✅ ${B("Verified:")} ${u.is_verified ? "Yes" : "No"}\n🔒 ${B("Private:")} ${u.is_private ? "Yes" : "No"}`;
        await sock.sendMessage(msg.key.remoteJid, { image: { url: u.profile_pic_url_hd || u.profile_pic_url }, caption }, { quoted: msg });
      } catch {
        // Fallback OG scrape
        const og = await scrapeOG(`https://www.instagram.com/${user}/`).catch(() => ({}));
        if (og.image) await sock.sendMessage(msg.key.remoteJid, { image: { url: og.image }, caption: `📸 ${B("INSTAGRAM")} @${user}\n${og.title || ""}\n${og.desc || ""}\nhttps://instagram.com/${user}` }, { quoted: msg });
        else await reply(sock, msg, `❌ Instagram not found: @${user}`);
      }
    },

    // ===== 4 - TIKTOK (REAL API - TikWM) =====
    tiktok: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .tiktok khaby.lame`);
      try {
        const res = await fetch(`https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(user)}`);
        const j = await res.json();
        const u = j.data?.user;
        if (!u) throw new Error("not found");
        const s = j.data?.stats || {};
        const caption = `🎵 ${B("TIKTOK")}\n\n👤 ${B("Name:")} ${u.nickname}\n🔗 @${u.unique_id} - https://tiktok.com/@${user}\n📝 ${B("Bio:")} ${u.signature || "N/A"}\n\n👥 ${B("Followers:")} ${(s.followerCount || 0).toLocaleString()}\n👤 ${B("Following:")} ${(s.followingCount || 0).toLocaleString()}\n❤️ ${B("Likes:")} ${(s.heartCount || 0).toLocaleString()}\n🎬 ${B("Videos:")} ${(s.videoCount || 0).toLocaleString()}\n✅ ${B("Verified:")} ${u.verified ? "Yes" : "No"}`;
        await sock.sendMessage(msg.key.remoteJid, { image: { url: u.avatarLarger }, caption }, { quoted: msg });
      } catch { await reply(sock, msg, `❌ TikTok not found: @${user}`); }
    },

    // ===== 5 - TWITTER / X =====
    twitter: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .twitter elonmusk`);
      const og = await scrapeOG(`https://x.com/${user}`).catch(() => ({}));
      const caption = `𝕏 ${B("TWITTER / X")}\n\n👤 @${user}\n🔗 https://x.com/${user}\n📝 ${og.desc || og.title || "No bio found"}\n\n👥 Followers / Following / Posts: Twitter hides this without login - open link to see full numbers.\n📅 Join Date: Check profile > Joined`;
      if (og.image) await sock.sendMessage(msg.key.remoteJid, { image: { url: og.image }, caption }, { quoted: msg });
      else await reply(sock, msg, caption);
    },

    // ===== 6 - GITHUB (FULL REAL DATA) =====
    github: async (sock, msg, args) => {
      const user = args[0]?.replace("@", "");
      if (!user) return reply(sock, msg, `Usage: .github octocat`);
      const res = await fetch(`https://api.github.com/users/${user}`);
      const j = await res.json();
      if (j.message) return reply(sock, msg, `❌ GitHub not found`);
      const caption = `🐙 ${B("GITHUB")}\n\n👤 ${B("Name:")} ${j.name || j.login}\n🔗 @${j.login} - ${j.html_url}\n📝 ${B("Bio:")} ${j.bio || "N/A"}\n\n👥 ${B("Followers:")} ${j.followers.toLocaleString()}\n👤 ${B("Following:")} ${j.following.toLocaleString()}\n📦 ${B("Repos:")} ${j.public_repos}\n📅 ${B("Joined:")} ${new Date(j.created_at).toDateString()}\n📍 ${j.location || "N/A"}`;
      await sock.sendMessage(msg.key.remoteJid, { image: { url: j.avatar_url }, caption }, { quoted: msg });
    },

    // ===== 7 - SEARCH ALL - try all platforms at once =====
    searchacc: async (sock, msg, args) => {
      const name = args.join(" ");
      if (!name) return reply(sock, msg, `Usage: .searchacc Davido\nThis will give you links for all platforms`);
      await reply(sock, msg, `🔍 ${B("ACCOUNT SEARCH")} - ${name}\n\n📘 Facebook: https://facebook.com/${name.replace(/\s/g, "").toLowerCase()}\n📸 Instagram: https://instagram.com/${name.replace(/\s/g, "").toLowerCase()}\n🎵 TikTok: https://tiktok.com/@${name.replace(/\s/g, "").toLowerCase()}\n𝕏 Twitter: https://x.com/${name.replace(/\s/g, "").toLowerCase()}\n🐙 GitHub: https://github.com/${name.replace(/\s/g, "").toLowerCase()}\n\nUse .fb / .ig / .tiktok / .twitter / .github with exact username to get pfp + followers.`);
    },

  }
};
