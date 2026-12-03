
// Plugins/anti.js
// ANTI COMMAND HANDLER
// Baileys WhatsApp Bot

const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "../database");
const DATA_FILE = path.join(DATA_DIR, "anti-settings.json");

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadSettings() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    } catch {
        return {};
    }
}

function saveSettings(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

const settings = loadSettings();
const spamCache = new Map();

const COMMANDS = {
    antilink2: "link",
    antifake2: "fake",
    anticall2: "call",
    antispam2: "spam",
    antiviewonce2: "viewonce",
    antibadword2: "badword",
    antipromotion2: "promotion",
    antiforward2: "forward",
    antiphoto2: "photo",
    antivideo2: "video",
    antiaudio2: "audio",
    antidocument2: "document",
    antisticker2: "sticker",
    antireact2: "react"
};

function getSetting(chat, feature) {
    return settings[chat]?.[feature] === true;
}

function setSetting(chat, feature, value) {
    if (!settings[chat]) settings[chat] = {};
    settings[chat][feature] = value;
    saveSettings(settings);
}

async function getAdmins(sock, chat) {
    const metadata = await sock.groupMetadata(chat);
    return metadata.participants
        .filter(p => p.admin)
        .map(p => p.id);
}

function getContent(message) {
    let msg = message.message;
    if (!msg) return null;

    while (
        msg.ephemeralMessage ||
        msg.viewOnceMessage ||
        msg.viewOnceMessageV2 ||
        msg.documentWithCaptionMessage
    ) {
        msg =
            msg.ephemeralMessage?.message ||
            msg.viewOnceMessage?.message ||
            msg.viewOnceMessageV2?.message ||
            msg.documentWithCaptionMessage?.message ||
            msg;
    }

    return msg;
}

function getMediaType(message) {
    const msg = getContent(message);
    if (!msg) return null;

    if (msg.imageMessage) return "photo";
    if (msg.videoMessage) return "video";
    if (msg.audioMessage) return "audio";
    if (msg.documentMessage) return "document";
    if (msg.stickerMessage) return "sticker";

    return null;
}

function getMessageText(msg) {
    return [
        msg?.conversation,
        msg?.extendedTextMessage?.text,
        msg?.imageMessage?.caption,
        msg?.videoMessage?.caption,
        msg?.documentMessage?.caption
    ].filter(Boolean).join(" ");
}

async function deleteMessage(sock, chat, message) {
    if (!message.key?.id) return false;

    try {
        await sock.sendMessage(chat, {
            delete: message.key
        });
        return true;
    } catch (error) {
        console.error("Anti deletion error:", error.message);
        return false;
    }
}

async function enforce(sock, message, feature) {
    const chat = message.key.remoteJid;

    if (!chat?.endsWith("@g.us")) return false;
    if (!getSetting(chat, feature)) return false;

    const sender = message.key.participant;
    if (!sender) return false;

    try {
        const admins = await getAdmins(sock, chat);
        if (admins.includes(sender)) return false;

        return await deleteMessage(sock, chat, message);
    } catch (error) {
        console.error(`Anti ${feature}:`, error.message);
        return false;
    }
}

// COMMAND HANDLER
async function handleAntiCommand(sock, m, args, command) {
    const chat = m.key.remoteJid;
    const sender = m.key.participant || m.key.remoteJid;

    if (!chat?.endsWith("@g.us")) {
        return sock.sendMessage(chat, {
            text: "This command can only be used in groups."
        }, { quoted: m });
    }

    const feature = COMMANDS[command.toLowerCase()];
    if (!feature) return false;

    try {
        const metadata = await sock.groupMetadata(chat);
        const admins = metadata.participants
            .filter(p => p.admin)
            .map(p => p.id);

        const botJid = sock.user.id.split(":")[0] + "@s.whatsapp.net";
        const botAdmin = admins.some(jid =>
            jid.split(":")[0] === botJid.split(":")[0]
        );

        if (!admins.includes(sender)) {
            return sock.sendMessage(chat, {
                text: "Only group administrators can use this command."
            }, { quoted: m });
        }

        if (!botAdmin) {
            return sock.sendMessage(chat, {
                text: "The bot must be a group administrator to enforce anti rules."
            }, { quoted: m });
        }

        setSetting(chat, feature, true);

        return sock.sendMessage(chat, {
            text: `${command} has been activated successfully.`
        }, { quoted: m });

    } catch (error) {
        console.error(error);
        return sock.sendMessage(chat, {
            text: "Unable to activate this command."
        }, { quoted: m });
    }
}

// AUTOMATIC MESSAGE ENFORCEMENT
async function handleAntiMessage(sock, m) {
    const chat = m.key.remoteJid;

    if (!chat?.endsWith("@g.us") || m.key.fromMe) return;

    const sender = m.key.participant;
    if (!sender) return;

    const msg = getContent(m);
    if (!msg) return;

    const body = getMessageText(msg);

    // Anti Fake
    if (getSetting(chat, "fake")) {
        const number = sender.split("@")[0];

        if (!/^\d{10,15}$/.test(number)) {
            await enforce(sock, m, "fake");
            return;
        }
    }

    // Anti Spam
    if (getSetting(chat, "spam")) {
        const now = Date.now();
        const key = `${chat}:${sender}`;

        const history = (spamCache.get(key) || [])
            .filter(time => now - time < 5000);

        history.push(now);
        spamCache.set(key, history);

        if (history.length >= 6) {
            await enforce(sock, m, "spam");
            return;
        }
    }

    // Anti View Once
    if (getSetting(chat, "viewonce")) {
        const original = m.message || {};

        if (
            original.viewOnceMessage ||
            original.viewOnceMessageV2 ||
            original.viewOnceMessageV2Extension
        ) {
            await enforce(sock, m, "viewonce");
            return;
        }
    }

    // Anti Badword
    if (getSetting(chat, "badword")) {
        const badwords = settings[chat]?.badwords || [];

        if (badwords.some(word =>
            body.toLowerCase().includes(word.toLowerCase())
        )) {
            await enforce(sock, m, "badword");
            return;
        }
    }

    // Anti Link
    if (getSetting(chat, "link")) {
        const linkRegex =
            /(?:https?:\/\/|www\.|wa\.me\/|chat\.whatsapp\.com\/|t\.me\/|telegram\.me\/)/i;

        if (linkRegex.test(body)) {
            await enforce(sock, m, "link");
            return;
        }
    }

    // Anti Promotion
    if (getSetting(chat, "promotion")) {
        if (/https?:\/\/|www\.|t\.me\/|wa\.me\//i.test(body)) {
            await enforce(sock, m, "promotion");
            return;
        }
    }

    // Anti Forward
    if (getSetting(chat, "forward")) {
        const context = msg.extendedTextMessage?.contextInfo;

        if (context?.isForwarded) {
            await enforce(sock, m, "forward");
            return;
        }
    }

    // Anti Media
    const mediaType = getMediaType(m);

    if (mediaType && getSetting(chat, mediaType)) {
        await enforce(sock, m, mediaType);
        return;
    }

    // Anti React
    if (getSetting(chat, "react") && msg.reactionMessage) {
        await enforce(sock, m, "react");
    }
}

// CALL REJECTION
async function handleAntiCall(sock, call) {
    if (!getSetting("global", "call")) return;

    try {
        await sock.rejectCall(call.id, call.from);
    } catch (error) {
        console.error("Anti call error:", error.message);
    }
}

module.exports = {
    COMMANDS,
    settings,
    handleAntiCommand,
    handleAntiMessage,
    handleAntiCall,
    enforce,
    setSetting,
    getSetting
};
        
