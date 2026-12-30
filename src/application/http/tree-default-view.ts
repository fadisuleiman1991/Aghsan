import { db, fail, ownerTree, reply, safe, user } from "../../infrastructure/cloudflare/server";
import { parseSharedDefaultView, sharedDefaultViewKey } from "../../shared/preferences/shared-default-view";
import { messages } from "../../shared/i18n/translations";

export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!u) return fail(messages.signInFirst,401);
    const b = await r.json() as {treeId?: string; view?: unknown};
    if (typeof b.treeId !== "string") return fail(messages.unableToSavePreferences);
    const tree = await ownerTree(b.treeId,u);
    if (!tree) return fail(messages.treeUnavailable,403);
    const view = parseSharedDefaultView(b.view);
    // Guard the write itself as well as the preceding lookup.
    await db().prepare("INSERT INTO user_preferences(owner,key,value,updated) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=?) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated")
      .bind(u.id,sharedDefaultViewKey(tree.id),JSON.stringify(view),Date.now(),tree.id,u.id).run();
    return reply({ok:true});
  } catch {
    return fail(messages.unableToSavePreferences);
  }
}
