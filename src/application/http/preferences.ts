import { messages } from "../../shared/i18n/translations";
import { db, user, safe, reply, fail } from "../../infrastructure/cloudflare/server";
import {
  validPreferenceKey,
  validatePreferenceValue,
} from "../../features/preferences/preference-keys";
export async function GET(r: Request) {
  const u = await user(r);
  if (!u) return reply({ owner: null, values: {} });
  const rows = await db()
    .prepare("SELECT key,value FROM user_preferences WHERE owner=? AND key<>'meta:library' AND key NOT GLOB 'language-pack:*'")
    .bind(u.id)
    .all<any>();
  return reply({
    owner: u.id,
    values: Object.fromEntries(
      rows.results.map((v) => [v.key, JSON.parse(v.value)]),
    ),
  });
}
export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!u) return fail(messages.signInFirst, 401);
    const b: any = await r.json();
    if (b.owner !== u.id) return fail(messages.unableToSavePreferences, 409);
    if (b.action === "resetTree") {
      if (typeof b.treeId !== "string" || !/^[a-zA-Z0-9_-]+$/.test(b.treeId))
        return fail(messages.unableToSavePreferences);
      const prefix = "tree:" + b.treeId + ":";
      await db()
        .prepare("DELETE FROM user_preferences WHERE owner=? AND substr(key,1,?)=?")
        .bind(u.id, prefix.length, prefix)
        .run();
      return reply({ ok: true });
    }
    if (b.action === "reset") {
      await db()
        .prepare("DELETE FROM user_preferences WHERE owner=? AND key<>'meta:library' AND key NOT GLOB 'language-pack:*'")
        .bind(u.id)
        .run();
      return reply({ ok: true });
    }
    if (!validPreferenceKey(b.key)) return fail(messages.unableToSavePreferences);
    const value = validatePreferenceValue(b.value, b.key);
    await db()
      .prepare(
        "INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated",
      )
      .bind(u.id, b.key, value, Date.now())
      .run();
    return reply({ ok: true });
  } catch {
    return fail(messages.unableToSavePreferences);
  }
}
