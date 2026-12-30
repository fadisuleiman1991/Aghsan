import {sqlFoldSearchText,sqlSearchQuery} from "../../infrastructure/cloudflare/search-sql";
import { mailReady, throttle } from "../accounts/account";
import {
  liveRecoveryTokenSql,
  prepareManualRecoveryLink,
  readRecoveryRequest,
  sendTrackedRecoveryLink,
} from "../accounts/password-recovery";
import {
  recoveryRequestKey,
  recoveryRequestLifetime,
} from "../../infrastructure/cloudflare/recovery-settings";
import {
  displayProfileKey,
  normalizeDisplayProfile,
} from "../../shared/accounts/display-profile";
import { readAuditActor } from "../../infrastructure/cloudflare/audit-actor";
import { suspensionKey } from "../../infrastructure/cloudflare/account-access";
import { canWrite, db, fail, reply, safe, user } from "../../infrastructure/cloudflare/server";
import { isLanguage } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";

const pageSize = 25;
const columns = `FROM users u
  LEFT JOIN user_preferences profile ON profile.owner=u.id AND profile.key=?
  LEFT JOIN user_preferences restriction ON restriction.owner=u.id AND restriction.key=?
  LEFT JOIN user_preferences recovery ON recovery.owner=u.id AND recovery.key=?`;
const awaitingRecovery = (value: string) => `CASE WHEN json_valid(${value}) THEN
  json_extract(${value},'$.status') IN ('pending','sending') AND
  coalesce(json_extract(${value},'$.administratorInitiated'),0) = 0 AND
  json_extract(${value},'$.requestedAt') >= ? ELSE 0 END`;
const profileNames=`CASE WHEN json_valid(profile.value) THEN
    coalesce(json_extract(profile.value,'$.primaryName'),'') || ' ' || coalesce(json_extract(profile.value,'$.arabicName'),'')
  ELSE '' END`;
const match = `(CASE WHEN ? = 1 THEN 1 WHEN ? = '' THEN 0 ELSE instr(${sqlFoldSearchText("u.email")}, ?) > 0 OR instr(${sqlFoldSearchText(profileNames)}, ?) > 0 END)`;

type Row = {
  id: string;
  email: string;
  role: string;
  email_verified: number;
  created: number;
  profile: string | null;
  suspended: number;
  recovery: string | null;
  live_recovery: number;
};

export async function GET(request: Request) {
  const account = await user(request);
  if (account?.role !== "admin" || !canWrite(account))
    return fail(messages.administratorsOnly, 403);
  const params = new URL(request.url).searchParams;
  const now = Date.now();
  const recoveryCount = db()
    .prepare(
      `SELECT COUNT(*) AS pending FROM user_preferences p JOIN users u ON u.id=p.owner
    WHERE p.key=? AND u.role='user' AND ${awaitingRecovery("p.value")}`,
    )
    .bind(recoveryRequestKey, now - recoveryRequestLifetime);
  if (params.get("summary") === "1") {
    const count = await recoveryCount.first<{ pending: number }>();
    return reply({ recoveryRequests: count?.pending ?? 0 });
  }
  const rawQuery=(params.get("q") || "").trim().slice(0,254);
  const {query,folds}=sqlSearchQuery(rawQuery);
  const page = Number(params.get("page") ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000)
    return fail(messages.invalidOperation);
  const bindings = [displayProfileKey, suspensionKey, recoveryRequestKey, rawQuery?0:1, query, folds, query, folds, query];
  const [accounts, summary, requests] = await db().batch<
    Row | { total: number } | { pending: number }
  >([
    db()
      .prepare(
        `SELECT u.id,u.email,u.role,u.email_verified,u.created,
      profile.value AS profile, restriction.owner IS NOT NULL AS suspended, recovery.value AS recovery,
      ${liveRecoveryTokenSql} AS live_recovery
      ${columns} WHERE ${match}
      ORDER BY (u.role='user' AND ${awaitingRecovery("recovery.value")}) DESC,
        u.created DESC, u.id LIMIT ? OFFSET ?`,
      )
      .bind(now, ...bindings, now - recoveryRequestLifetime, pageSize, (page - 1) * pageSize),
    db()
      .prepare(`SELECT COUNT(*) AS total ${columns} WHERE ${match}`)
      .bind(...bindings),
    recoveryCount,
  ]);
  const users = await Promise.all(
    (accounts.results as Row[]).map(async (record) => {
      let profile = null;
      try {
        if (record.profile) profile = normalizeDisplayProfile(JSON.parse(record.profile));
      } catch {
        /* Older records may not have a usable display profile. */
      }
      const fallback =
        record.id === "administrator" && !profile ? await readAuditActor(record.id) : undefined;
      const recovery = record.role === "user" ? readRecoveryRequest(record.recovery, now) : null;
      return {
        id: record.id,
        displayName: profile?.primaryName ?? fallback?.primaryName ?? "",
        arabicName:
          (profile?.followLanguage ? profile.arabicName : undefined) ?? fallback?.arabicName ?? "",
        email: record.email,
        role: record.role,
        emailVerified: !!record.email_verified,
        created: record.created,
        suspended: !!record.suspended,
        ...(recovery
          ? {
              recovery: {
                requestedAt: recovery.requestedAt,
                needsAttention:
                  !recovery.administratorInitiated &&
                  (recovery.status === "pending" || recovery.status === "sending"),
                linkActive: recovery.status !== "sending" && !!record.live_recovery,
                ...(recovery.status === "manual" ? { manual: true } : {}),
              },
            }
          : {}),
        protected:
          record.id === account.id || record.role !== "user" || record.id === "administrator",
      };
    }),
  );
  const total = (summary.results[0] as { total: number }).total;
  return reply({
    users,
    page,
    total,
    pageSize,
    recoveryRequests: (requests.results[0] as { pending: number }).pending,
    emailEnabled: mailReady(),
  });
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const account = await user(request);
  if (account?.role !== "admin" || !canWrite(account))
    return fail(messages.administratorsOnly, 403);
  try {
    safe(request);
  } catch {
    return fail(messages.invalidOperation, 400);
  }
  const input = (await request.json().catch(() => null)) as {
    id?: unknown;
    action?: unknown;
    identityVerified?: unknown;
    language?: unknown;
  } | null;
  if (
    !input ||
    typeof input.id !== "string" ||
    !input.id ||
    input.id.length > 100 ||
    typeof input.action !== "string" ||
    !["suspend", "reactivate", "revoke", "sendRecovery", "manualRecovery"].includes(input.action)
  )
    return fail(messages.invalidOperation);
  const target = await db()
    .prepare("SELECT id,role FROM users WHERE id=?")
    .bind(input.id)
    .first<{ id: string; role: string }>();
  if (!target) return fail(messages.adminUserAccountMissing, 404);
  if (target.id === account.id || target.id === "administrator" || target.role !== "user")
    return fail(messages.adminUserProtected, 403);
  if (input.action === "manualRecovery") {
    if (input.identityVerified !== true) return fail(messages.adminRecoveryVerifyFirst);
    try {
      await throttle("admin-manual-recovery:" + account.id + ":" + target.id, 4);
      const result = await prepareManualRecoveryLink(target.id, new URL(request.url).origin, startedAt);
      switch (result.status) {
        case "created":
          return reply({ recoveryLink: result.url, expires: result.expires });
        case "mailConfigured":
          return fail(messages.adminRecoveryUseConfiguredEmail, 409);
        case "busy":
          return fail(messages.adminRecoveryBusy, 429);
        default:
          return fail(messages.adminRecoveryUnavailable, 409);
      }
    } catch (error) {
      return error instanceof Error && error.message === messages.tooManyAttempts
        ? fail(messages.tooManyAttempts, 429)
        : fail(messages.couldNotCompleteTheOperation, 500);
    }
  }
  if (input.action === "sendRecovery") {
    try {
      await throttle("admin-recovery:" + account.id + ":" + target.id, 4);
      const status = await sendTrackedRecoveryLink(
        target.id,
        new URL(request.url).origin,
        isLanguage(input.language) ? input.language : "ar",
      );
      switch (status) {
        case "sent":
          return reply({ ok: true });
        case "unconfigured":
          return fail(messages.emailDeliveryIsNotConfiguredConnectAn, 503);
        case "busy":
          return fail(messages.adminRecoveryBusy, 429);
        case "live":
          return fail(messages.adminRecoveryLinkStillActive, 409);
        case "failed":
          return fail(messages.emailSendFailed, 502);
        default:
          return fail(messages.adminRecoveryUnavailable, 409);
      }
    } catch (error) {
      return error instanceof Error && error.message === messages.tooManyAttempts
        ? fail(messages.tooManyAttempts, 429)
        : fail(messages.couldNotCompleteTheOperation, 500);
    }
  }
  const roleGuard = "EXISTS (SELECT 1 FROM users WHERE id=? AND role='user')";
  const revoke = db()
    .prepare("DELETE FROM sessions WHERE user_id=? AND " + roleGuard)
    .bind(target.id, target.id);
  if (input.action === "suspend") {
    await db().batch([
      db()
        .prepare(
          `INSERT INTO user_preferences (owner,key,value,updated)
        SELECT ?,?,'true',? WHERE ${roleGuard} ON CONFLICT(owner,key) DO NOTHING`,
        )
        .bind(target.id, suspensionKey, Date.now(), target.id),
      revoke,
    ]);
  } else if (input.action === "reactivate") {
    await db()
      .prepare("DELETE FROM user_preferences WHERE owner=? AND key=? AND " + roleGuard)
      .bind(target.id, suspensionKey, target.id)
      .run();
  } else {
    await revoke.run();
  }
  return reply({ ok: true });
}
