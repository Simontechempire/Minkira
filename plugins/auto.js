
// Plugins/auto.js
// WhatsApp Bot - Automatic Command Handler

const fs = require("fs");
const path = require("path");

const DB_DIR = path.join(__dirname, "../database");
const DB_FILE = path.join(DB_DIR, "auto-settings.json");

if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
}

function loadDB() {
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    } catch {
        return {};
    }
}

const database = loadDB();

function saveDB() {
    fs.writeFileSync(DB_FILE, JSON.stringify(database, null, 2));
}

const COMMANDS = [
    "autotyping",
    "autoseen",
    "autorecording",
    "autoreact",
    "autobio",
    "autostatusview",
    "autostatuslike",
    "autostatusreply",
    "autoread",
    "autoreply",
    "autogreet",
    "autowelcome",
    "autogoodbye",
    "autodownload",
    "autoblock"
];

const DEFAULTS = {
    autotyping: false,
    autoseen: false,
    autorecording: false,
    autoreact: false,
    autobio: false,
    autostatusview: false,
    autostatuslike: false,
    autostatusreply: false,
    autoread: false,
    autoreply: false,
    autogreet: false,
    autowelcome: false,
    autogoodbye: false,
    autodownload: false,
    autoblock: false
};

function getConfig(chat) {
    if (!database[chat]) {
        database[chat] = { ...DEFAULTS };
    }

    return database[chat];
}

function isEnabled(chat, command) {
    return getConfig(chat)[command] === true;
}

function getMessageText(message) {
    const msg = message.message || {};

    return (
        msg.conversation ||
        msg.extendedTextMessage?.text ||
        msg.imageMessage?.caption ||
        msg.videoMessage?.caption ||
        ""
    );
}

async function isAdmin(sock, chat, sender) {
    if (!chat.endsWith("@g.us")) return false;

    const metadata = await sock.groupMetadata(chat);

    return metadata.participants.some(
        p => p.id === sender && p.admin
    );
}

// REAL COMMAND HANDLER
async function handleAutoCommand(sock, m, args, command) {
    const chat = m.key.remoteJid;
    const sender = m.key.participant || m.key.remoteJid;

    command = command.toLowerCase();

    if (!COMMANDS.includes(command)) return false;

    if (chat.endsWith("@g.us")) {
        if (!await isAdmin(sock, chat, sender)) {
            return sock.sendMessage(chat, {
                text: "Only group administrators can use this command."
            }, { quoted: m });
        }
    }

    const option = (args[0] || "").toLowerCase();

    if (!["on", "off"].includes(option)) {
        return sock.sendMessage(chat, {
            text: `Usage: .${command} on/off`
        }, { quoted: m });
    }

    getConfig(chat)[command] = option === "on";
    saveDB();

    return sock.sendMessage(chat, {
        text: `${command} has been ${option === "on" ? "enabled" : "disabled"}.`
    }, { quoted: m });
}

// AUTOMATIC MESSAGE HANDLER
async function handleAutoMessage(sock, m) {
    if (!m.message || m.key.fromMe) return;

    const chat = m.key.remoteJid;
    const sender = m.key.participant || chat;
    const config = getConfig(chat);

    // Auto Seen / Read
    if (config.autoseen || config.autoread) {
        await sock.readMessages([m.key]);
    }

    // Auto Typing
    if (config.autotyping) {
        await sock.sendPresenceUpdate("composing", chat);
        await sock.sendPresenceUpdate("paused", chat);
    }

    // Auto Recording
    if (config.autorecording) {
        await sock.sendPresenceUpdate("recording", chat);
        await sock.sendPresenceUpdate("paused", chat);
    }

    // Auto Reply
    if (config.autoreply) {
        const text = getMessageText(m).toLowerCase();

        const replies = {
            hello: "Hello! How can I help you?",
            hi: "Hi! Welcome.",
            goodmorning: "Good morning!",
            goodnight: "Good night. Have a wonderful rest.",
            thanks: "You are welcome!"
        };

        if (replies[text]) {
            await sock.sendMessage(chat, {
                text: replies[text]
            }, { quoted: m });
        }
    }

    // Auto React
    if (config.autoreact) {
        await sock.sendMessage(chat, {
            react: {
                text: "❤️",
                key: m.key
            }
        });
    }

    // Auto Block
    if (config.autoblock && !chat.endsWith("@g.us")) {
        const blocked = database.blockedContacts || [];

        if (blocked.includes(sender)) {
            await sock.updateBlockStatus(sender, "block");
        }
    }
}

// GROUP MEMBER EVENTS
async function handleAutoParticipants(sock, update) {
    const chat = update.id;
    const config = getConfig(chat);

    for (const participant of update.participants || []) {
        if (update.action === "add") {
            if (config.autowelcome || config.autogreet) {
                await sock.sendMessage(chat, {
                    text: `Welcome @${participant.split("@")[0]}! We are glad to have you here.`,
                    mentions: [participant]
                });
            }
        }

        if (update.action === "remove") {
            if (config.autogoodbye) {
                await sock.sendMessage(chat, {
                    text: `Goodbye @${participant.split("@")[0]}.`,
                    mentions: [participant]
                });
            }
        }
    }
}

// STATUS EVENT HANDLER
async function handleAutoStatus(sock, m) {
    if (!m.key.remoteJid?.endsWith("@s.whatsapp.net")) return;

    const status = m.message;
    if (!status) return;

    const config = getConfig("global");

    if (config.autostatusview) {
        await sock.readMessages([m.key]);
    }

    if (config.autostatuslike) {
        await sock.sendMessage("status@broadcast", {
            react: {
                text: "❤️",
                key: m.key
            }
        });
    }

    if (config.autostatusreply) {
        await sock.sendMessage(m.key.remoteJid, {
            text: "Thanks for sharing your status!"
        });
    }
}

module.exports = {
    COMMANDS,
    DEFAULTS,
    database,
    getConfig,
    isEnabled,
    handleAutoCommand,
    handleAutoMessage,
    handleAutoParticipants,
    handleAutoStatus
};
  
