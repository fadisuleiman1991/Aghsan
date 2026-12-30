import { accountMailReady, sendAccountEmail } from "../../infrastructure/email/send-account-email";
import { messages } from "../../shared/i18n/translations";
import { translateText } from "../../shared/i18n/i18n";
import { isLanguage } from "../../shared/i18n/locales";
import { db, random, digest } from "../../infrastructure/cloudflare/server";
export const mailReady = accountMailReady;
export async function throttle(key: string, max = 5, minutes = 15) {
  const k = await digest("rate:" + key);
  const now = Date.now();
  const old = await db().prepare("SELECT * FROM login_attempts WHERE key=?").bind(k).first<any>();
  if (old && old.expires > now && old.count >= max) throw Error(messages.tooManyAttempts);
  await db()
    .prepare(
      "INSERT INTO login_attempts(key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END",
    )
    .bind(k, now + minutes * 60000, now, now)
    .run();
}
export async function prepareAccountToken(
  purpose: "verify" | "reset",
  origin: string,
  now = Date.now(),
) {
  const token = random();
  return {
    hash: await digest(token),
    expires: now + (purpose === "verify" ? 86400000 : 1800000),
    url: origin + "/#" + purpose + "=" + token,
  };
}
type TokenClaim = { key: string; value: string };
export async function issueToken(
  account: { id: string; email: string },
  purpose: "verify" | "reset",
  origin: string,
  language = "ar",
  claim?: TokenClaim,
) {
  if (!mailReady()) throw Error(messages.emailDeliveryIsNotConfiguredConnectAn);
  const { hash, expires, url } = await prepareAccountToken(purpose, origin);
  const claimSql = "EXISTS (SELECT 1 FROM user_preferences WHERE owner=? AND key=? AND value=?)";
  const claimArgs = claim ? [account.id, claim.key, claim.value] : [];
  const inserted = await db()
    .prepare(
      `INSERT INTO account_tokens(token,user_id,purpose,expires,used)
   SELECT ?,?,?,?,NULL WHERE EXISTS(SELECT 1 FROM users WHERE id=? AND email=?) ${claim ? "AND " + claimSql : ""}`,
    )
    .bind(hash, account.id, purpose, expires, account.id, account.email, ...claimArgs)
    .run();
  if (!inserted.meta.changes) throw Error(messages.adminRecoveryUnavailable);
  const lang = isLanguage(language) ? language : "ar";
  const title = translateText(
    purpose === "verify" ? messages.verifyYourAghsanEmail : messages.resetYourAghsanPassword,
    lang,
  );
  const text =
    title + "\n\n" + url + "\n\n" +
    (purpose === "reset" ? translateText(messages.resetLinkSingleUseLifetime, lang) + "\n\n" : "") +
    translateText(messages.ignoreThisEmailIfYouDidNot, lang);

  try {
    const response = await sendAccountEmail(account.email, title, text, hash);
    if (!response.ok) throw Error(messages.emailSendFailed);
    const retireOld = db()
      .prepare(
        `DELETE FROM account_tokens WHERE user_id=? AND purpose=? AND token<>? AND used IS NULL
     ${claim ? "AND " + claimSql : ""}`,
      )
      .bind(account.id, purpose, hash, ...claimArgs);
    if (claim) {
      await db().batch([
        retireOld,
        db()
          .prepare(`DELETE FROM account_tokens WHERE token=? AND used IS NULL AND NOT ${claimSql}`)
          .bind(hash, ...claimArgs),
      ]);
    } else await retireOld.run();
  } catch (error) {
    await db()
      .prepare("DELETE FROM account_tokens WHERE token=? AND used IS NULL")
      .bind(hash)
      .run();
    throw error;
  }
}
