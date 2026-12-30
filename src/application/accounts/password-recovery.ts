import { issueToken, mailReady, prepareAccountToken } from "./account";
import { db } from "../../infrastructure/cloudflare/server";
import { accountAvailableSql, suspensionKey } from "../../infrastructure/cloudflare/account-access";
import {
  recoveryRequestKey,
  recoveryRequestLifetime,
} from "../../infrastructure/cloudflare/recovery-settings";
import { isLanguage } from "../../shared/i18n/locales";

const lease = 5 * 60_000;
const retryDelay = 60_000;
export type RecoveryRequest = {
  status: "pending" | "sending" | "sent" | "manual";
  language: string;
  requestedAt: number;
  lastAttemptedAt?: number;
  administratorInitiated?: boolean;
};

export function readRecoveryRequest(value: string | null, now: number): RecoveryRequest | null {
  try {
    const record = JSON.parse(value ?? "null") as RecoveryRequest | null;
    if (
      !record ||
      !["pending", "sending", "sent", "manual"].includes(record.status) ||
      !Number.isFinite(record.requestedAt) ||
      record.requestedAt < now - recoveryRequestLifetime
    )
      return null;
    return record;
  } catch {
    return null;
  }
}

export const liveRecoveryTokenSql =
  "EXISTS (SELECT 1 FROM account_tokens t WHERE t.user_id=u.id AND t.purpose='reset' AND t.used IS NULL AND t.expires>?)";

export async function requestPasswordRecovery(email: string, origin: string, language: unknown) {
  const account = await db()
    .prepare(
      "SELECT u.id,u.email,u.role," +
        accountAvailableSql +
        " AS available FROM users AS u WHERE u.email=?",
    )
    .bind(suspensionKey, email)
    .first<{ id: string; email: string; role: string; available: number }>();
  if (!account) return;
  const lang = isLanguage(language) ? language : "ar";
  if (account.role === "admin") {
    // Preserve the administrator's existing self-service route without exposing an inbox item.
    if (account.available && mailReady()) await issueToken(account, "reset", origin, lang);
    return;
  }
  if (account.role !== "user") return;
  const now = Date.now();
  const marker: RecoveryRequest = { status: "pending", language: lang, requestedAt: now };
  // Keep the first request while active. Refresh an old request without replacing an in-flight delivery.
  await db()
    .prepare(
      `INSERT INTO user_preferences(owner,key,value,updated)
    SELECT u.id,?,?,? FROM users AS u WHERE u.id=? AND u.role='user'
    ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated
    WHERE user_preferences.updated <= ? OR CASE WHEN json_valid(user_preferences.value)
      THEN json_extract(user_preferences.value,'$.status') IN ('sent','manual') ELSE 1 END`,
    )
    .bind(
      recoveryRequestKey,
      JSON.stringify(marker),
      now,
      account.id,
      now - recoveryRequestLifetime,
    )
    .run();
  if (account.available && mailReady()) await sendTrackedRecoveryLink(account.id, origin);
}

function loadRequestAndEligibility(id: string, now: number) {
  return db()
    .prepare(
      `SELECT u.id,u.email,p.value, ${accountAvailableSql} AS available, ${liveRecoveryTokenSql} AS live
    FROM users u LEFT JOIN user_preferences p ON p.owner=u.id AND p.key=?
    WHERE u.id=? AND u.role='user' AND u.id<>'administrator'`,
    )
    .bind(suspensionKey, now, recoveryRequestKey, id)
    .first<{
      id: string;
      email: string;
      value: string | null;
      available: number;
      live: number;
    }>();
}

// Claim only the exact row we read, and only while the intended account remains eligible.
function claimRecovery(
  id: string,
  address: string,
  previous: string | null,
  claimed: string,
  now: number,
) {
  return db()
    .prepare(
      `INSERT INTO user_preferences(owner,key,value,updated)
      SELECT u.id,?,?,? FROM users u WHERE u.id=? AND u.email=? AND u.role='user'
        AND u.id<>'administrator' AND ${accountAvailableSql}
        AND (SELECT value FROM user_preferences WHERE owner=u.id AND key=?) IS ?
      ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated`,
    )
    .bind(
      recoveryRequestKey,
      claimed,
      now,
      id,
      address,
      suspensionKey,
      recoveryRequestKey,
      previous,
    );
}

export async function sendTrackedRecoveryLink(
  id: string,
  origin: string,
  administratorLanguage?: string,
): Promise<"sent" | "missing" | "suspended" | "busy" | "live" | "unconfigured" | "failed"> {
  if (!mailReady()) return "unconfigured";
  const now = Date.now();
  const row = await loadRequestAndEligibility(id, now);
  const current = row && readRecoveryRequest(row.value, now);
  const administratorInitiated = administratorLanguage !== undefined;
  if (!row || (!current && !administratorInitiated)) return "missing";
  if (!row.available) return "suspended";
  const elapsed = now - (current?.lastAttemptedAt ?? 0);
  if (current?.status === "sending" && elapsed < lease) return "busy";
  if (row.live && !administratorInitiated) return "live";
  if (current?.status === "pending" && elapsed < retryDelay) return "busy";

  const language = current?.language ?? administratorLanguage ?? "ar";
  const record = current ?? {
    status: "pending" as const,
    language,
    requestedAt: now,
    administratorInitiated: true,
  };
  const claimed = JSON.stringify({
    ...record,
    status: "sending",
    lastAttemptedAt: now,
    reservation: crypto.randomUUID(),
  });
  const result = await claimRecovery(id, row.email, row.value, claimed, now).run();
  if (!result.meta.changes) return "busy";
  let sent = false;
  try {
    await issueToken(row, "reset", origin, language, { key: recoveryRequestKey, value: claimed });
    sent = true;
  } catch {
    /* Do not reveal provider details. A previous link remains valid on failure. */
  }
  if (!sent && !current) {
    await db()
      .prepare("DELETE FROM user_preferences WHERE owner=? AND key=? AND value=?")
      .bind(id, recoveryRequestKey, claimed)
      .run();
  } else {
    await db()
      .prepare("UPDATE user_preferences SET value=?,updated=? WHERE owner=? AND key=? AND value=?")
      .bind(
        JSON.stringify({
          ...record,
          status: sent ? "sent" : record.status === "sending" ? "pending" : record.status,
          lastAttemptedAt: now,
        }),
        Date.now(),
        id,
        recoveryRequestKey,
        claimed,
      )
      .run();
  }
  return sent ? "sent" : "failed";
}

type ManualRecoveryResult =
  | { status: "created"; url: string; expires: number }
  | { status: "missing" | "suspended" | "busy" | "mailConfigured" };

/** Rotate the one-time link atomically without changing credentials or sessions. */
export async function prepareManualRecoveryLink(
  id: string,
  origin: string,
  startedAt = Date.now(),
): Promise<ManualRecoveryResult> {
  if (mailReady()) return { status: "mailConfigured" };
  const now = Date.now();
  const row = await loadRequestAndEligibility(id, now);
  const current = row && readRecoveryRequest(row.value, now);
  if (!row) return { status: "missing" };
  if (!row.available) return { status: "suspended" };
  if (current?.status === "sending" && now - (current.lastAttemptedAt ?? 0) < lease)
    return { status: "busy" };

  // A concurrent request may reach its first DB read only after the winning
  // request has rotated the link. Treat that stale caller as busy rather than
  // invalidating a link which has just been returned to the administrator.
  if (current?.status === "manual" && row.live && (current.lastAttemptedAt ?? 0) >= startedAt)
    return { status: "busy" };

  const token = await prepareAccountToken("reset", origin, now);
  const issuedAt = Date.now();
  const claimed = JSON.stringify({
    language: current?.language ?? "ar",
    requestedAt: current?.requestedAt ?? now,
    status: "manual",
    lastAttemptedAt: issuedAt,
    reservation: crypto.randomUUID(),
  });
  const hasClaim = "EXISTS (SELECT 1 FROM user_preferences WHERE owner=? AND key=? AND value=?)";
  const result = await db().batch([
    claimRecovery(id, row.email, row.value, claimed, issuedAt),
    db()
      .prepare(
        `DELETE FROM account_tokens WHERE user_id=? AND purpose='reset' AND used IS NULL AND ${hasClaim}`,
      )
      .bind(id, id, recoveryRequestKey, claimed),
    db()
      .prepare(
        `INSERT INTO account_tokens(token,user_id,purpose,expires,used)
      SELECT ?,?,'reset',?,NULL WHERE ${hasClaim}`,
      )
      .bind(token.hash, id, token.expires, id, recoveryRequestKey, claimed),
  ]);
  if (!result[0].meta.changes || !result[2].meta.changes) return { status: "busy" };
  return { status: "created", url: token.url, expires: token.expires };
}
