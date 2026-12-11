// Prompt for AGHSAN_BOOTSTRAP_PASSWORD in your shell without displaying it.
import { randomBytes, pbkdf2Sync } from "node:crypto";
const email = process.env.AGHSAN_BOOTSTRAP_EMAIL?.trim();
const password = process.env.AGHSAN_BOOTSTRAP_PASSWORD;
if (!email || !/^[^\s@=;#"'\\\x60]+@[^\s@=;#"'\\\x60]+\.[^\s@=;#"'\\\x60]+$/.test(email) ||
    !password || password.length < 12 || password.length > 128) {
  throw Error("Set a valid AGHSAN_BOOTSTRAP_EMAIL and a 12–128 character AGHSAN_BOOTSTRAP_PASSWORD.");
}
const newHex = () => randomBytes(32).toString("hex");
const salt = newHex();
console.log([
  "ADMIN_EMAIL=" + email,
  "ADMIN_PASSWORD_SALT=" + salt,
  "ADMIN_PASSWORD_HASH=" + pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex"),
  "AUTH_PEPPER=" + newHex(),
].join("\n"));
