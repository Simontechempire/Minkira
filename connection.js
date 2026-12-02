const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const pino = require("pino");
const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
const { handleCommand } = require("./commands");
const { setBotProfile, followChannel } = require("./function");

const sessions = new Map(); // multi-device sessions
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function startSession(sessionId = "main") {
  const sessionPath = path.join(config.sessionDir, sessionId);
  await fs.ensureDir(sessionPath);

  const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    browser: Browsers.ubuntu("Chrome"),
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: true
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (connection === "open") {
      console.log(`✅ [${sessionId}] Connected as`, sock.user?.id);
      sessions.set(sessionId, sock);

      // Set profile picture
      await setBotProfile(sock);

      // Follow the channel
      await followChannel(sock);
    }

    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      console.log(`❌ [${sessionId}] Closed. Reconnect:`, shouldReconnect);
      if (shouldReconnect) startSession(sessionId);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message.imageMessage?.caption ||
      "";

    await handleCommand(sock, msg, text, sessionId);
  });

  return sock;
}

// ========== DASHBOARD PAIRING API ==========
app.post("/pair", async (req, res) => {
  try {
    const { number } = req.body;
    if (!number) return res.json({ error: "Number required" });

    const clean = number.replace(/\D/g, "");
    const sessionId = clean;

    // Start a new session for this number
    const sock = await startSession(sessionId);

    // Request pairing code
    if (!sock.authState.creds.registered) {
      const code = await sock.requestPairingCode(clean);
      return res.json({ success: true, code, sessionId });
    } else {
      return res.json({ success: true, message: "Already registered", sessionId });
    }
  } catch (e) {
    res.json({ error: e.message });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start main session + server
(async () => {
  await fs.ensureDir(config.sessionDir);
  await startSession("main");          // main owner session
  app.listen(config.port, () => {
    console.log(`🚀 Dashboard: http://localhost:${config.port}`);
  });
})();
