import * as cloudflare from "cloudflare:workers";
import { requestPasswordRecovery } from "../accounts/password-recovery";
import { recoveryRequestKey } from "../../infrastructure/cloudflare/recovery-settings";
import { messages } from "../../shared/i18n/translations";
import {
  db,
  user,
  reply,
  fail,
  safe,
  digest,
  random,
  hashPassword,
} from "../../infrastructure/cloudflare/server";
import { mailReady, issueToken, throttle } from "../accounts/account";
export async function GET(r: Request) {
  const u = await user(r);
  return reply({
    emailEnabled: mailReady(),
    verified: !!u?.email_verified,
    aiEnabled: !!(await import("../../infrastructure/cloudflare/server")).config().OPENAI_API_KEY,
  });
}
export async function POST(r: Request) {
  try {
    safe(r);
    const b: any = await r.json();
    const u = await user(r);
    const origin = new URL(r.url).origin;
    if (b.action === "sendVerification") {
      if (!u) return fail(messages.pleaseLogIn, 401);
      if (u.email_verified) return reply({ ok: true });
      await throttle("verify:" + u.id);
      await issueToken(u, "verify", origin, b.language);
      return reply({ ok: true });
    }
    if (b.action === "forgotPassword") {
      const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return fail(messages.invalidEmail);
      const ip = r.headers.get("cf-connecting-ip") || "unknown";
      await throttle("reset-ip:" + ip, 30);
      await throttle("reset:" + email + "|" + ip);
      // The Worker responds independently of provider latency and whether a matching account exists.
      const recovery = requestPasswordRecovery(email, origin, b.language).catch(() => {});
      if (typeof cloudflare.waitUntil === "function") cloudflare.waitUntil(recovery);
      else await recovery;
      return reply({ ok: true, message: messages.ifTheEmailIsRegisteredAReset });
    }
    if (
      !["verify", "reset"].includes(b.action) ||
      typeof b.token !== "string" ||
      !/^[a-f0-9]{64}$/.test(b.token)
    )
      return fail(messages.invalidLink);
    await throttle("consume:" + (r.headers.get("cf-connecting-ip") || "unknown"), 30);
    const token = await digest(b.token),
      claim = crypto.randomUUID(),
      now = Date.now();
    if (b.action === "verify") {
      const result = await db().batch([
        db()
          .prepare(
            "UPDATE account_tokens SET used=? WHERE token=? AND purpose='verify' AND used IS NULL AND expires>?",
          )
          .bind(claim, token, now),
        db()
          .prepare(
            "UPDATE users SET email_verified=1 WHERE id=(SELECT user_id FROM account_tokens WHERE token=? AND used=?)",
          )
          .bind(token, claim),
      ]);
      return result[0].meta.changes
        ? reply({ ok: true })
        : fail(messages.theLinkHasExpiredOrWasAlready, 410);
    }
    if (typeof b.password !== "string" || b.password.length < 12 || b.password.length > 128)
      return fail(messages.passwordLength);
    const salt = random(),
      hash = await hashPassword(b.password, salt);
    const result = await db().batch([
      db()
        .prepare(
          "UPDATE account_tokens SET used=? WHERE token=? AND purpose='reset' AND used IS NULL AND expires>?",
        )
        .bind(claim, token, now),
      db()
        .prepare(
          "UPDATE users SET salt=?,hash=?,must_change=0 WHERE id=(SELECT user_id FROM account_tokens WHERE token=? AND used=?)",
        )
        .bind(salt, hash, token, claim),
      db()
        .prepare(
          "DELETE FROM sessions WHERE user_id=(SELECT user_id FROM account_tokens WHERE token=? AND used=?)",
        )
        .bind(token, claim),
      db()
        .prepare(
          "DELETE FROM user_preferences WHERE key=? AND owner=(SELECT user_id FROM account_tokens WHERE token=? AND used=?)",
        )
        .bind(recoveryRequestKey, token, claim),
      db()
        .prepare(
          "DELETE FROM account_tokens WHERE purpose='reset' AND used IS NULL AND user_id=(SELECT user_id FROM account_tokens WHERE token=? AND used=?)",
        )
        .bind(token, claim),
    ]);
    return result[0].meta.changes
      ? reply({ ok: true }, 200, {
          "Set-Cookie": "tree_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
        })
      : fail(messages.theLinkHasExpiredOrWasAlready, 410);
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.requestFailed);
  }
}
