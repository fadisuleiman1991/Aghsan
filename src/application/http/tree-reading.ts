import { readImageAttachments } from "../tree-image-attachments";
import { readLibraryNames } from "../../infrastructure/cloudflare/library-name-storage";
import { db, fail, reply, treeJson, user } from "../../infrastructure/cloudflare/server";
import { treeAccess, type TreeAccessRow } from "../../infrastructure/cloudflare/tree-access";
import { parseSharedDefaultView, sharedDefaultViewKey } from "../../shared/preferences/shared-default-view";
import { messages } from "../../shared/i18n/translations";

export async function GET(r: Request) {
  const id = new URL(r.url).searchParams.get("id");
  if (id === "system-code") return fail(messages.treeUnavailable, 404);
  const u = await user(r);
  const t = await db()
    .prepare("SELECT * FROM trees WHERE id=?")
    .bind(id || "")
    .first<TreeAccessRow & {version:number;data:string;property_schema:string|null;archived:number}>();
  const access = t && (await treeAccess(t, u));
  if (!t || !access) return fail(messages.treeUnavailable, 404);
  const [content, localized] = await Promise.all([
    treeJson(t, t.owner === u?.id),
    t.owner === u?.id ? readLibraryNames(t.owner) : undefined,
  ]);
  const defaultRow = await db().prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?")
    .bind(t.owner,sharedDefaultViewKey(t.id)).first<{value:string}>();
  let sharedDefaultView;
  try { if(defaultRow) sharedDefaultView = parseSharedDefaultView(JSON.parse(defaultRow.value)); } catch {}
  const imageAttachments = await readImageAttachments(content.nodes).catch(() => undefined);
  // Group/direct membership, ownership and revision may change while chunks,
  // view preferences or attachment metadata are being loaded. A fresh
  // authorization is required before releasing the full payload.
  const current=await db().prepare("SELECT * FROM trees WHERE id=?").bind(t.id)
    .first<typeof t>();
  const freshUser=u?await user(r):null;
  if(!current||current.version!==t.version||current.data!==t.data||current.property_schema!==t.property_schema||
     current.owner!==t.owner||current.archived!==t.archived||await treeAccess(current,freshUser)!==access)
    return fail(messages.treeUnavailable,404);
  return reply({
    ...content,
    collaborationAccess: access,
    sharedDefaultView,
    imageAttachments,
    localizedName: localized?.("tree", t.id),
  });
}
