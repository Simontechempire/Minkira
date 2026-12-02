const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const pino = require("pino");
const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
const { handleCommand } = require("./commands");
const { setBotProfile, followChannel } = require("./function");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const sessions = new Map(); // sessionId → sock
let isStarting = false;

async function startSession(sessionId = "main") {
  if (sessions.has(sessionId)) return sessions.get(sessionId);

  if (isStarting) {
    // Wait if another session is starting
    while (isStarting) await new Promise(r => setTimeout(r, 400));
    if (sessions.has(sessionId)) return sessions.get(sessionId);
  }

  isStarting = true;

  try {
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
      const { connection, lastDisconnect } = update;

      if (connection === "open") {
        console.log(`✅ [${sessionId}] Connected as`, sock.user?.id);
        sessions.set(sessionId, sock);

        // Set profile picture + follow channel only once
        try {
          await setBotProfile(sock);
          await followChannel(sock);
        } catch (e) {
          console.log("Post-connect tasks error:", e.message);
        }
      }

      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = code !== DisconnectReason.loggedOut;

        console.log(`❌ [${sessionId}] Closed. Reconnect:`, shouldReconnect);
        sessions.delete(sessionId);

        if (shouldReconnect) {
          setTimeout(() => startSession(sessionId), 3000);
        }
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

      // Prevent reply loops
      if (
        text.startsWith("❌") ||
        text.startsWith("⏳") ||
        text.startsWith("Pong") ||
        text.startsWith("✅") ||
        text.startsWith("Order Complete")
      ) return;

      await handleCommand(sock, msg, text, sessionId);
    });

    // Give the socket a moment to initialize
    await new Promise(r => setTimeout(r, 1500));

    sessions.set(sessionId, sock);
    isStarting = false;
    return sock;

  } catch (err) {
    isStarting = false;
    console.error("startSession error:", err.message);
    throw err;
  }
}

// ========== PAIRING ENDPOINT (Reliable method) ==========
app.post("/pair", async (req, res) => {
  try {
    const number = (req.body.number || "").replace(/[^0-9]/g, "");
    if (!number) return res.json({ error: "Number required" });

    const sessionId = number;

    // Start or get existing session
    let sock = sessions.get(sessionId);
    if (!sock) {
      sock = await startSession(sessionId);
    }

    // Wait a bit more to make sure socket is ready
    await new Promise(r => setTimeout(r, 2000));

    if (!sock.authState.creds.registered) {
      const code = await sock.requestPairingCode(number);
      console.log(`🔐 Pairing code for ${number}: ${code}`);
      return res.json({ success: true, code, sessionId });
    } else {
      return res.json({ success: true, message: "Already registered", sessionId });
    }
  } catch (e) {
    console.error("Pair error:", e.message);
    res.json({ error: e.message });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start
(async () => {
  await fs.ensureDir(config.sessionDir);

  // Optional: start main session automatically
  // await startSession("main");

  app.listen(config.port, () => {
    console.log(`🚀 Dashboard running on http://localhost:${config.port}`);
  });
})();
