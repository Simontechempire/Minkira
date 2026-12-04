const fs = require("fs");
const path = require("path");

// Collect all commands from all files in this folder
const allCommands = {};

for (const file of fs.readdirSync(__dirname)) {
  if (!file.endsWith(".js") || file === "index.js" || file === "anti.js") continue;
  try {
    const loaded = require(path.join(__dirname, file));
    // Support: module.exports = { cmd1, cmd2 } OR module.exports.cmds = {}
    const cmds = loaded.commands || loaded.cmds || loaded;
    if (typeof cmds === "object") {
      for (const [name, fn] of Object.entries(cmds)) {
        allCommands[name.toLowerCase()] = fn;
      }
    }
    console.log(`✅ Loaded Commands/${file}`);
  } catch(e) {
    console.log(`❌ Failed Commands/${file}:`, e.message);
  }
}

async function handleCommand(sock, msg, text, sessionId) {
  const cmdName = text.trim().split(" ")[0].toLowerCase().replace(/^\./, "");
  const args = text.trim().split(" ").slice(1);
  const fn = allCommands[cmdName] || allCommands["." + cmdName];
  if (!fn) return;
  try {
    await fn(sock, msg, args, text, sessionId);
  } catch(e) {
    console.log(`Command ${cmdName} error:`, e.message);
  }
}

module.exports = { handleCommand, commands: allCommands };
