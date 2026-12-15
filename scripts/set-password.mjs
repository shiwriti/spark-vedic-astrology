#!/usr/bin/env node
// Create an account or reset its password in D1. Run: npm run set-password:local | set-password:remote
//   Options: --user=NAME (otherwise asked first), --admin (make the account an admin).
//   The very first account is always an admin. Use this to recover access if you forget your password.
// The password never leaves this machine: scrypt runs here and only SHA-256(scrypt(password)) is stored.
// Resetting rotates that user's session version, which signs out their existing sessions.
import { scrypt } from "../web/static/vendor/noble-hashes/scrypt.js";
import { webcrypto as crypto, createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import readline from "node:readline";

const target = process.argv.includes("--remote") ? "--remote" : "--local";
const N = 2 ** 15, r = 8, p = 1;

const piped = !process.stdin.isTTY;
let pipedLines = null;
async function ask(prompt) {
  if (piped) {
    if (!pipedLines) { let s = ""; for await (const c of process.stdin) s += c; pipedLines = s.split(/\r?\n/); }
    return pipedLines.shift() ?? "";
  }
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = s => { if (s.includes(prompt)) process.stdout.write(prompt); };
    rl.question(prompt, a => { rl.close(); process.stdout.write("\n"); resolve(a); });
  });
}

const userArg = process.argv.find(a => a.startsWith("--user="));
const user = (userArg ? userArg.slice(7) : await ask("Username: ")).trim().toLowerCase();
// Same rule as the API. It also guarantees the name is safe inside the SQL string literal below.
if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(user)) { console.error("Username must be 3 to 32 letters, digits, dots, dashes or underscores."); process.exit(1); }
const admin = process.argv.includes("--admin");

const pw = await ask("New password (min 10 chars): ");
if (pw.length < 10 || pw.length > 256) { console.error("Password must be 10–256 characters."); process.exit(1); }
if ((await ask("Repeat password: ")) !== pw) { console.error("Passwords do not match."); process.exit(1); }

const salt = crypto.getRandomValues(new Uint8Array(16));
const dk = scrypt(new TextEncoder().encode(pw.normalize("NFC")), salt, { N, r, p, dkLen: 32 });
const verifier = createHash("sha256").update(dk).digest("base64");
const stored = `scrypt-c$${N}$${r}$${p}$${Buffer.from(salt).toString("base64")}$${verifier}`;
const version = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");

// Values are base64/base64url only, so they cannot break out of the SQL string literals.
if (!/^[A-Za-z0-9+/=$-]+$/.test(stored) || !/^[A-Za-z0-9_-]+$/.test(version)) process.exit(1);
const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
const sql = [
  `INSERT INTO users (username, password, version, is_admin, created_at) ` +
    `SELECT '${user}', '${stored}', '${version}', ${admin ? 1 : "CASE WHEN EXISTS (SELECT 1 FROM users) THEN 0 ELSE 1 END"}, '${now}' WHERE true ` +
    `ON CONFLICT(username) DO UPDATE SET password = excluded.password, version = excluded.version${admin ? ", is_admin = 1" : ""}`,
  `DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = '${user}')`,
  "DELETE FROM login_fails",
].join("; ");

const res = spawnSync("npx", ["wrangler", "d1", "execute", "spark-vedic-db", target, "--command", sql],
  { stdio: ["inherit", "ignore", "inherit"] });
if (res.status !== 0) { console.error("wrangler failed. Is the database created and migrated?"); process.exit(1); }
console.log(`Password set for ${user} (${target.slice(2)}). Their sessions were signed out.`);
