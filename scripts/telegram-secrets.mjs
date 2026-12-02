// Stores Telegram credentials as Cloudflare Worker secrets without printing them.
//
//   pnpm telegram:secrets
//
// Prompts for the BotFather token (input hidden), generates a strong webhook secret,
// and pipes both to `wrangler secret put` via stdin (never via argv or logs).
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import readline from "node:readline";

function ask(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? s : "*");
    rl.question(question, (a) => {
      rl.close();
      process.stdout.write("\n");
      resolve(a.trim());
    });
  });
}

function put(name, value) {
  const r = spawnSync("npx", ["wrangler", "secret", "put", name], { input: value, stdio: ["pipe", "inherit", "inherit"], shell: process.platform === "win32" });
  if (r.status !== 0) throw new Error(`wrangler secret put ${name} failed`);
}

const token = await ask("Telegram bot token from @BotFather: ");
if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(token)) {
  console.error("That doesn't look like a bot token (expected 123456:ABC...).");
  process.exit(1);
}
put("TELEGRAM_BOT_TOKEN", token);
put("TELEGRAM_WEBHOOK_SECRET", randomBytes(32).toString("base64url"));
console.log("✔ TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET stored as Cloudflare secrets.");
console.log("Next: set TELEGRAM_BOT_USERNAME in wrangler.jsonc vars, deploy, then press “Apply webhook” in /admin/telegram.");
