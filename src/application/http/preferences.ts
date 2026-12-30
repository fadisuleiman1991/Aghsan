import { assertNamedPreferenceChange,isNamedPreferenceKey } from "../../shared/preferences/named-preference-lists";
import { parsePortableSettings, portablePreferenceChanges } from "../../shared/preferences/portable-settings";
import { communityPreferenceGlob } from "../../infrastructure/cloudflare/community-settings";
import { recoveryRequestKey } from "../../infrastructure/cloudflare/recovery-settings";
import { suspensionKey } from "../../infrastructure/cloudflare/account-access";
import { parsePreferenceReset, preferenceAfterReset } from "../../shared/preferences/reset-preferences";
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
      "SELECT key,value FROM user_preferences WHERE owner=? AND key NOT IN ('meta:library',?,?) AND key NOT GLOB 'language-pack:*' AND key NOT GLOB 'library-name:*' AND key<>'internal:external-source-folder' AND key<>'internal:preview-demo-seed-v1' AND key NOT GLOB 'internal:shared-default-view:*' AND key NOT GLOB ?",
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
    if (b.action === "importSettings") {
      const treeId = b.treeId;
      if (treeId !== undefined && (typeof treeId !== "string" || !/^[a-zA-Z0-9_-]{1,140}$/.test(treeId))) return fail(messages.unableToSavePreferences);
      const bundle = parsePortableSettings(b.bundle, treeId === undefined ? "application" : "tree");
      if (b.mode !== "merge" && b.mode !== "replace") return fail(messages.unableToSavePreferences);
      const d = db();
      const rows = await d.prepare("SELECT key,value FROM user_preferences WHERE owner=?").bind(u.id).all<{key:string;value:string}>();
      const current = Object.fromEntries(rows.results.filter(row=>validPreferenceKey(row.key)).map(row=>[row.key,JSON.parse(row.value)]));
      const changes = portablePreferenceChanges(current,bundle,b.mode,treeId);
      const writes = Object.entries(changes).map(([key,value])=>{
        if (!validPreferenceKey(key)) throw Error(messages.unableToSavePreferences);
        return value === undefined
          ? d.prepare("DELETE FROM user_preferences WHERE owner=? AND key=?").bind(u.id,key)
          : d.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated").bind(u.id,key,validatePreferenceValue(value,key),Date.now());
      });
      if(writes.length) await d.batch(writes);
      return reply({ok:true, changes:Object.fromEntries(Object.entries(changes).map(([key,value])=>[key,value===undefined?null:value])), removed:Object.entries(changes).filter(([,value])=>value===undefined).map(([key])=>key)});
    }
    if (b.action === "resetTree" || b.action === "reset") {
      const treeId = b.action === "resetTree" ? b.treeId : undefined;
      if (b.action === "resetTree" && (typeof treeId !== "string" || !/^[a-zA-Z0-9_-]+$/.test(treeId)))
        return fail(messages.unableToSavePreferences);
      const selection = parsePreferenceReset(b.selection, treeId);
      if (!selection) return fail(messages.unableToSavePreferences);
      const selected = new Set(selection);
      const d = db();
      const rows = await d.prepare("SELECT key,value FROM user_preferences WHERE owner=?").bind(u.id).all<{key:string;value:string}>();
      const changes: Record<string, any> = {};
      const writes = rows.results.flatMap(row => {
        if (!validPreferenceKey(row.key)) return [];
        const old = JSON.parse(row.value);
        const next = preferenceAfterReset(row.key, old, selected, treeId);
        if (next === old || JSON.stringify(next) === JSON.stringify(old)) return [];
        changes[row.key] = next === undefined ? null : next;
        return [next === undefined
          ? d.prepare("DELETE FROM user_preferences WHERE owner=? AND key=?").bind(u.id,row.key)
          : d.prepare("UPDATE user_preferences SET value=?,updated=? WHERE owner=? AND key=?")
              .bind(validatePreferenceValue(next,row.key),Date.now(),u.id,row.key)];
      });
      if (writes.length) await d.batch(writes);
      return reply({ ok: true, changes });
    }
    if (!validPreferenceKey(b.key)) return fail(messages.unableToSavePreferences);
    const value = validatePreferenceValue(b.value, b.key);
    if(isNamedPreferenceKey(b.key)){
      const old=await db().prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?").bind(u.id,b.key).first<{value:string}>();
      assertNamedPreferenceChange(b.key,old?JSON.parse(old.value):undefined,JSON.parse(value));
    }
    await db()
      .prepare(
        "INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated",
      )
      .bind(u.id, b.key, value, Date.now())
      .run();
    return reply({ ok: true });
  } catch (error) {
    return fail(error instanceof Error&&error.message===messages.duplicateNamedEntry?messages.duplicateNamedEntry:messages.unableToSavePreferences);
  }
}
