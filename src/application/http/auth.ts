import { suspensionKey } from "../../infrastructure/cloudflare/account-access";
import {
  displayProfileKey,
  normalizeDisplayProfile,
} from "../../shared/accounts/display-profile";
import { messages } from "../../shared/i18n/translations";
import { issueToken, mailReady } from "../accounts/account";
import {
  db,
  reply,
  fail,
  user,
  safe,
  ensureAdmin,
  hashPassword,
  random,
  session,
  digest,
} from "../../infrastructure/cloudflare/server";
export async function GET(r: Request) {
  return reply({ user: await user(r) });
}
export async function POST(r: Request) {
  try {
    safe(r);
    await ensureAdmin();
    const b: any = await r.json();
    const u = await user(r);
    if (b.action === "logout") {
      const token = r.headers.get("cookie")?.match(/tree_session=([a-f0-9]{64})/)?.[1];
      if (token)
        await db()
          .prepare("DELETE FROM sessions WHERE token=?")
          .bind(await digest(token))
          .run();
      return reply({ ok: true }, 200, {
        "Set-Cookie": "tree_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
      });
    }
    if (b.action === "password") {
      if (!u) return fail(messages.pleaseLogIn, 401);
      if (typeof b.password !== "string" || b.password.length < 12 || b.password.length > 128)
        return fail(messages.passwordLength);
      const record = await db().prepare("SELECT * FROM users WHERE id=?").bind(u.id).first<any>();
      if (
        typeof b.currentPassword !== "string" ||
        (await hashPassword(b.currentPassword, record.salt)) !== record.hash
      )
        return fail(messages.theCurrentPasswordIsIncorrect, 403);
      const salt = random();
      const hash = await hashPassword(b.password, salt);
      await db().batch([
        db()
          .prepare("UPDATE users SET salt=?,hash=?,must_change=0 WHERE id=?")
          .bind(salt, hash, u.id),
        db().prepare("DELETE FROM sessions WHERE user_id=?").bind(u.id),
      ]);
      return reply({ ok: true }, 200, { "Set-Cookie": await session(u.id) });
    }
    const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      typeof b.password !== "string" ||
      b.password.length < 12 ||
      b.password.length > 128
    )
      return fail(messages.invalidCredentialsFormat);
    if (!["login", "register"].includes(b.action)) return fail(messages.invalidOperation);
    const ip = r.headers.get("cf-connecting-ip") || "unknown";
    const key = await digest(email + "|" + ip);
    const now = Date.now();
    const attempt = await db()
      .prepare("SELECT count,expires FROM login_attempts WHERE key=?")
      .bind(key)
      .first<any>();
    if (attempt && attempt.expires > now && attempt.count >= 12)
      return fail(messages.tooManyLoginAttempts, 429);
    await db()
      .prepare(
        "INSERT INTO login_attempts(key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END",
      )
      .bind(key, now + 900000, now, now)
      .run();
    let account = await db().prepare("SELECT * FROM users WHERE email=?").bind(email).first<any>();
    if (b.action === "register") {
      if (account) return fail(messages.anAccountCannotBeCreatedWithThis);
      // Accept omitted names from older clients, but reject an explicitly blank/invalid value.
      const profile =
        b.displayName === undefined
          ? null
          : normalizeDisplayProfile({
              primaryName: b.displayName,
              arabicName: "",
              followLanguage: false,
            });
      if (b.displayName !== undefined && !profile) return fail(messages.registrationNameInvalid);
      const salt = random(),
        hash = await hashPassword(b.password, salt),
        id = crypto.randomUUID();
      const insert = db()
        .prepare(
          "INSERT INTO users(id,email,salt,hash,role,must_change,created) VALUES (?,?,?,?,'user',0,?)",
        )
        .bind(id, email, salt, hash, now);
      if (profile)
        await db().batch([
          insert,
          db()
            .prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?)")
            .bind(id, displayProfileKey, JSON.stringify(profile), now),
        ]);
      else await insert.run();
      account = { id, email, role: "user", must_change: 0, email_verified: 0 };
      if (mailReady())
        try {
          await issueToken(account, "verify", new URL(r.url).origin, b.language);
        } catch {
          /* Account creation succeeds; verification can be retried from account settings. */
        }
    } else {
      // A dummy derivation prevents fast responses for unknown emails.
      const actual = await hashPassword(b.password, account?.salt || "dummy-login-salt");
      if (!account || actual !== account.hash) return fail(messages.incorrectEmailOrPassword, 401);
      if (
        await db()
          .prepare("SELECT 1 FROM user_preferences WHERE owner=? AND key=?")
          .bind(account.id, suspensionKey)
          .first()
      )
        return fail(messages.adminAccountUnavailable, 403);
    }
    await db().prepare("DELETE FROM login_attempts WHERE key=?").bind(key).run();
    return reply(
      {
        user: {
          id: account.id,
          email: account.email,
          role: account.role,
          must_change: account.must_change,
          email_verified: account.email_verified,
        },
      },
      200,
      { "Set-Cookie": await session(account.id) },
    );
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.signInFailed);
  }
}
