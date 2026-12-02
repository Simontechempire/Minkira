// pair.js - PAIRING - Real Baileys Pairing Code
// RUN THIS ALONE: node pair.js
// It will ask your number, then give you 8-digit code to enter in WhatsApp

const readline = require("readline");
const fs = require("fs");
const path = require("path");
const pino = require("pino");
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
function ask(q) { return new Promise(res => rl.question(q, res)); }

async function start() {
  console.log("\n=================================");
  console.log("  🤖 BOT PAIRING CODE");
  console.log("=================================\n");
  console.log("1. Open WhatsApp on your BOT number phone");
  console.log("2. Go to: Settings > Linked Devices > Link a Device");
  console.log("3. Tap 'Link with phone number instead'");
  console.log("4. Enter the 8-digit code this script gives you\n");

  let number = await ask("📱 Enter BOT WhatsApp number (with country code, e.g 2348012345678): ");
  number = number.replace(/[^0-9]/g, "");
  if (!number || number.length < 10) { console.log("❌ Invalid number"); process.exit(1); }

  const authPath = path.join(__dirname, "session");
  const { state, saveCreds } = await useMultiFileAuthState(authPath);

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    browser: ["Ubuntu", "Chrome", "20.0.04"],
    printQRInTerminal: false,
  });
  sock.ev.on("creds.update", saveCreds);

  // If already connected, no need for code
  if (sock.authState.creds.registered) {
    console.log("\n✅ Already paired! Session exists in /session folder");
    console.log("Just run: node index.js");
    process.exit(0);
  }

  // Real pairing code request
  try {
    console.log("\n⏳ Requesting pairing code...");
    const code = await sock.requestPairingCode(number);
    console.log("\n=================================");
    console.log(`  🔑 YOUR PAIRING CODE: ${code}`);
    console.log("=================================");
    console.log("\n👉 Go to WhatsApp > Linked Devices > Link with phone number");
    console.log(`👉 Enter code: ${code}`);
    console.log("👉 You have 60 seconds\n");
  } catch (e) {
    console.log("❌ Failed to get code:", e.message);
    console.log("Try again in 1 minute, or delete /session folder and retry");
    process.exit(1);
  }

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "open") {
      console.log("\n✅ PAIRED SUCCESSFULLY!");
      console.log("Session saved to /session folder");
      console.log("Now run: node index.js");
      rl.close();
      process.exit(0);
    }
    if (connection === "close") {
      const reason = lastDisconnect?.error?.output?.statusCode;
      if (reason === DisconnectReason.loggedOut) {
        console.log("❌ Logged out. Delete /session and run node pair.js again");
        process.exit(1);
      }
    }
  });
}

start();
