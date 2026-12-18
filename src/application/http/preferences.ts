import { communityPreferenceGlob } from "../../infrastructure/cloudflare/community-settings";
import { recoveryRequestKey } from "../../infrastructure/cloudflare/recovery-settings";
import { suspensionKey } from "../../infrastructure/cloudflare/account-access";
import { messages } from "../../shared/i18n/translations";
import { config, db, user, safe, reply, fail } from "../../infrastructure/cloudflare/server";
import {
  validPreferenceKey,
  validatePreferenceValue,
} from "../../shared/preferences/preference-keys";
import {
  displayProfileKey,
  normalizeDisplayProfile,
} from "../../shared/accounts/display-profile";

export async function GET(r: Request) {
  const u = await user(r);
  if (!u) return reply({ owner: null, values: {} });
  const rows = await db()
    .prepare(
      "SELECT key,value FROM user_preferences WHERE owner=? AND key NOT IN ('meta:library',?,?) AND key NOT GLOB 'language-pack:*' AND key NOT GLOB 'library-name:*' AND key NOT GLOB ?",
    )
    .bind(u.id, suspensionKey, recoveryRequestKey, communityPreferenceGlob)
    .all<any>();
  const values = Object.fromEntries(rows.results.map((v) => [v.key, JSON.parse(v.value)]));
  // The optional site-owner default is a runtime secret, visible only to the
  // signed-in administrator. A saved account profile always takes precedence.
  if (u.id === "administrator" && u.role === "admin" && values[displayProfileKey] === undefined) {
    const env = config();
    if (
      u.email === String(env.ADMIN_EMAIL || "").toLowerCase() &&
      env.AGS_SITE_OWNER_DISPLAY_PROFILE
    ) {
      try {
        const profile = normalizeDisplayProfile(JSON.parse(env.AGS_SITE_OWNER_DISPLAY_PROFILE));
        if (profile) values[displayProfileKey] = profile;
      } catch {
        // Ignore invalid optional site configuration; do not prevent sign-in.
      }
    }
  }
  return reply({ owner: u.id, values });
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
        .prepare(
          "DELETE FROM user_preferences WHERE owner=? AND key NOT IN ('meta:library','account:displayProfile',?,?) AND key NOT GLOB 'language-pack:*' AND key NOT GLOB 'library-name:*' AND key NOT GLOB ?",
        )
        .bind(u.id, suspensionKey, recoveryRequestKey, communityPreferenceGlob)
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
