import { messages } from "../../shared/i18n/translations";
import { canWrite, db, fail, reply, safe, user } from "../../infrastructure/cloudflare/server";
import {
  canonicalLanguagePackCode,
  languagePackKeyPrefix,
  languagePackLimits,
  validateLanguagePack,
  validateLanguagePackData,
} from "../../shared/i18n/language-packs";
import { boundedJSON } from "../../infrastructure/ai/tree-translation";

const findPack = "SELECT value FROM user_preferences WHERE owner=? AND key=?";
const packKeys = "key GLOB 'language-pack:*'";
const invalid = () => fail(messages.languagePackInvalid, 400);

function parsePack(value: string) {
  try {
    return validateLanguagePack(JSON.parse(value));
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const account = await user(request);
    if (!account || !canWrite(account)) return fail(messages.signInFirst, 401);
    const rows = await db()
      .prepare(
        `SELECT key,value FROM user_preferences WHERE owner=? AND ${packKeys} ORDER BY key LIMIT ?`,
      )
      .bind(account.id, languagePackLimits.packs)
      .all<{ key: string; value: string }>();
    return reply({
      packs: rows.results.flatMap(({ key, value }) => {
        const pack = parsePack(value);
        return pack && key === languagePackKeyPrefix + pack.code ? [pack] : [];
      }),
    });
  } catch {
    return fail(messages.languagePackFailed, 500);
  }
}

export async function POST(request: Request) {
  try {
    safe(request);
  } catch (e) {
    if (e instanceof Error && e.message === messages.requestOriginForbidden)
      return fail(messages.requestOriginForbidden, 403);
    return invalid();
  }
  try {
    const account = await user(request);
    if (!account || !canWrite(account)) return fail(messages.signInFirst, 401);
    let value: unknown;
    try {
      value = await boundedJSON(request, languagePackLimits.bytes + 1_000);
    } catch {
      return invalid();
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
    const body = value as Record<string, unknown>;

    if (body.action === "install") {
      if (Object.keys(body).some((key) => key !== "action" && key !== "pack")) return invalid();
      const pack = validateLanguagePack(body.pack);
      if (!pack) return invalid();
      const key = languagePackKeyPrefix + pack.code;
      // Count and insert in one statement so simultaneous installs cannot bypass the limit.
      const saved = await db()
        .prepare(
          `
        INSERT INTO user_preferences(owner,key,value,updated)
        SELECT ?,?,?,?
        WHERE EXISTS(SELECT 1 FROM user_preferences WHERE owner=? AND key=?)
          OR (SELECT COUNT(*) FROM user_preferences WHERE owner=? AND ${packKeys}) < ?
        ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated
      `,
        )
        .bind(
          account.id,
          key,
          JSON.stringify(pack),
          Date.now(),
          account.id,
          key,
          account.id,
          languagePackLimits.packs,
        )
        .run();
      return saved.meta.changes ? reply({ ok: true, pack }) : fail(messages.languagePackLimit, 409);
    }

    const code = canonicalLanguagePackCode(body.code);
    if (!code) return invalid();
    const key = languagePackKeyPrefix + code;
    if (body.action === "remove") {
      if (Object.keys(body).some((key) => key !== "action" && key !== "code")) return invalid();
      await db()
        .prepare("DELETE FROM user_preferences WHERE owner=? AND key=?")
        .bind(account.id, key)
        .run();
      return reply({ ok: true });
    }
    if (body.action === "data") {
      if (Object.keys(body).some((key) => !["action", "code", "data"].includes(key)))
        return invalid();
      const data = validateLanguagePackData(body.data);
      if (!data) return invalid();
      for (let attempt = 0; attempt < 3; attempt++) {
        const prior = await db().prepare(findPack).bind(account.id, key).first<{ value: string }>();
        const original = prior && parsePack(prior.value);
        if (!prior || !original || original.code !== code)
          return fail(messages.languagePackFailed, 404);
        const pack = validateLanguagePack({ ...original, data: { ...original.data, ...data } });
        if (!pack) return invalid();
        // Compare and swap: preserve concurrent replacement and never create a missing pack.
        const updated = await db()
          .prepare(
            "UPDATE user_preferences SET value=?,updated=? WHERE owner=? AND key=? AND value=?",
          )
          .bind(JSON.stringify(pack), Date.now(), account.id, key, prior.value)
          .run();
        if (updated.meta.changes) return reply({ ok: true, pack });
      }
      return fail(messages.languagePackFailed, 409);
    }
    return invalid();
  } catch {
    return fail(messages.languagePackFailed, 500);
  }
}
