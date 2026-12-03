// Commands/botsettings2.js - BOT SETTINGS 2
// 22 Commands - Real settings, saved to file

const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

const DB_PATH = path.join(__dirname, "../database/botsettings2.json");

const DEFAULTS = {
  botname: "MINKIRA",
  prefix: ".",
  mode: "public", // public / self / private / private2
  read: false,
  typing: true,
  recording: false,
  online: true,
  call: false, // true = auto reject calls
  d: false, // anti-delete
  edit: false, // anti-edit
  react: false,
  bio: "",
  status: "",
  owner: "",
};

function loadDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULTS, null, 2));
    const data = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
    return { ...DEFAULTS, ...data };
  } catch { return { ...DEFAULTS }; }
}
function saveDB(db) { try { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); } catch {} }
function get(key) { return loadDB()[key]; }
function set(key, val) { const db = loadDB(); db[key] = val; saveDB(db); return val; }

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function onOff(v) { return v ? "ON" : "OFF"; }

function formatSettings() {
  const s = loadDB();
  return `BOT SETTINGS 2\n\n` +
`01. Bot Name: ${s.botname}\n` +
`02. Prefix: ${s.prefix}\n` +
`03. Mode: ${String(s.mode).toUpperCase()}\n` +
`04. Public: ${s.mode === "public" ? "ACTIVE" : "OFF"}\n` +
`05. Private: ${s.mode === "private" ? "ACTIVE" : "OFF"}\n` +
`06. Self: ${s.mode === "self" ? "ACTIVE" : "OFF"}\n` +
`07. Private2: ${s.mode === "private2" ? "ACTIVE" : "OFF"}\n` +
`08. Read: ${onOff(s.read)}\n` +
`09. Typing: ${onOff(s.typing)}\n` +
`10. Recording: ${onOff(s.recording)}\n` +
`11. Online: ${onOff(s.online)}\n` +
`12. Call Reject: ${onOff(s.call)}\n` +
`13. Anti-Delete (.d): ${onOff(s.d)}\n` +
`14. Anti-Edit: ${onOff(s.edit)}\n` +
`15. Auto-React: ${onOff(s.react)}\n` +
`16. Bio: ${s.bio || "Not set"}\n` +
`17. Status: ${s.status || "Not set"}\n` +
`18. Owner: ${s.owner || "Not set"}\n\n` +
`Use: .settings2 to view\nUse: .resetsettings to reset all`;
}

// Toggle helper - .read on / .read off / .read (shows current)
async function toggleCmd(sock, msg, args, key, label) {
  const raw = String(args?.[0] || "").toLowerCase().trim();
  if (raw === "on" || raw === "enable" || raw === "1") { set(key, true); return reply(sock, msg, `${label} is now ON`); }
  if (raw === "off" || raw === "disable" || raw === "0") { set(key, false); return reply(sock, msg, `${label} is now OFF`); }
  return reply(sock, msg, `${label}: ${onOff(get(key))}\n\nUsage: .${key === "d" ? "d" : key} on\nUsage: .${key === "d" ? "d" : key} off`);
}

async function setMode(sock, msg, mode) {
  set("mode", mode);
  const texts = {
    public: "Mode set to PUBLIC\nEveryone can use bot.",
    private: "Mode set to PRIVATE\nOnly owner can use bot.",
    self: "Mode set to SELF\nOnly owner. Bot will not respond to others at all.",
    private2: "Mode set to PRIVATE2\nOnly owner + sudo can use commands. Anti features still work.",
  };
  return reply(sock, msg, texts[mode]);
}

module.exports = {
  name: "botsettings2",
  category: "SETTINGS",
  getSettings: loadDB,
  getSetting: get,
  setSetting: set,

  commands: {
    // 1. .settings2
    settings2: async (sock, msg) => {
      return reply(sock, msg, formatSettings());
    },

    // 2. .botname2
    botname2: async (sock, msg, args) => {
      const name = args.join(" ").trim();
      if (!name) return reply(sock, msg, `Current bot name: ${get("botname")}\n\nUsage: .botname2 MINKIRA`);
      set("botname", name);
      return reply(sock, msg, `Bot name set to: ${name}`);
    },

    // 3. .setprefix
    setprefix: async (sock, msg, args) => {
      const p = String(args[0] || "").trim();
      if (!p) return reply(sock, msg, `Current prefix: ${get("prefix")}\n\nUsage: .setprefix !`);
      if (p.length > 2) return reply(sock, msg, "Prefix must be 1 or 2 characters.");
      set("prefix", p);
      return reply(sock, msg, `Prefix set to: ${p}\n\nExample: ${p}settings2`);
    },

    // 4. .mode
    mode: async (sock, msg, args) => {
      const m = String(args[0] || "").toLowerCase().trim();
      if (["public", "private", "self", "private2"].includes(m)) return setMode(sock, msg, m);
      return reply(sock, msg, `Current mode: ${String(get("mode")).toUpperCase()}\n\nUsage: .mode public\nUsage: .mode private\nUsage: .mode self\nUsage: .mode private2`);
    },

    // 5. .public
    public: async (sock, msg) => { return setMode(sock, msg, "public"); },

    // 6. .private
    private: async (sock, msg) => { return setMode(sock, msg, "private"); },

    // 7. .read
    read: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "read", "Auto Read"); },

    // 8. .typing
    typing: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "typing", "Typing Indicator"); },

    // 9. .recording
    recording: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "recording", "Recording Indicator"); },

    // 10. .online
    online: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "online", "Always Online"); },

    // 11. .call
    call: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "call", "Auto Reject Calls"); },

    // 12. .d - Anti-Delete
    d: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "d", "Anti-Delete"); },

    // 13. .edit - Anti-Edit
    edit: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "edit", "Anti-Edit"); },

    // 14. .react
    react: async (sock, msg, args) => { return toggleCmd(sock, msg, args, "react", "Auto-React"); },

    // 15. .bio - Show bio
    bio: async (sock, msg) => {
      try {
        const me = sock.user?.id;
        const bio = await sock.fetchStatus(me);
        return reply(sock, msg, `Bot Bio:\n${bio?.status || get("bio") || "Not set"}`);
      } catch {
        return reply(sock, msg, `Bot Bio:\n${get("bio") || "Not set"}`);
      }
    },

    // 16. .setbio
    setbio: async (sock, msg, args) => {
      const bio = args.join(" ").trim();
      if (!bio) return reply(sock, msg, "Usage: .setbio Your bio here");
      try {
        await sock.updateProfileStatus(bio);
        set("bio", bio);
        return reply(sock, msg, `Bio updated to:\n${bio}`);
      } catch (e) {
        return reply(sock, msg, `Failed to update bio: ${e.message}`);
      }
    },

    // 17. .setstatus
    setstatus: async (sock, msg, args) => {
      const status = args.join(" ").trim();
      if (!status) return reply(sock, msg, "Usage: .setstatus Your status here");
      try {
        await sock.updateProfileStatus(status);
        set("status", status);
        return reply(sock, msg, `Status updated to:\n${status}`);
      } catch (e) {
        return reply(sock, msg, `Failed to update status: ${e.message}`);
      }
    },

    // 18. .setprofile - Reply to image or send image with caption .setprofile
    setprofile: async (sock, msg) => {
      try {
        const m = msg.message;
        let imgMsg = m.imageMessage;
        // If replying to image
        const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage;
        if (!imgMsg && quoted?.imageMessage) imgMsg = quoted.imageMessage;
        if (!imgMsg) return reply(sock, msg, "Send an image with caption .setprofile\nOr reply to an image with .setprofile");
        const stream = await downloadContentFromMessage(imgMsg, "image");
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        await sock.updateProfilePicture(sock.user.id, buf);
        return reply(sock, msg, "Profile picture updated.");
      } catch (e) {
        return reply(sock, msg, `Failed to update profile picture: ${e.message}`);
      }
    },

    // 19. .setowner
    setowner: async (sock, msg, args) => {
      const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      let num = mentioned ? mentioned.split("@")[0] : String(args[0] || "").replace(/[^0-9]/g, "");
      if (!num) return reply(sock, msg, "Usage: .setowner @user\nOr: .setowner 2348012345678");
      set("owner", num);
      return reply(sock, msg, `Owner set to: ${num}`);
    },

    // 20. .resetsettings
    resetsettings: async (sock, msg) => {
      saveDB({ ...DEFAULTS });
      return reply(sock, msg, "All settings reset to default.\n\n" + formatSettings());
    },

    // 21. .self
    self: async (sock, msg) => { return setMode(sock, msg, "self"); },

    // 22. .private2
    private2: async (sock, msg) => { return setMode(sock, msg, "private2"); },
  }
};
