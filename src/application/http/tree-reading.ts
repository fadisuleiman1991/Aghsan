import { readImageAttachments } from "../tree-image-attachments";
import { readLibraryNames } from "../../infrastructure/cloudflare/library-name-storage";
import { db, fail, reply, treeJson, user } from "../../infrastructure/cloudflare/server";
import { treeAccess, type TreeAccessRow } from "../../infrastructure/cloudflare/tree-access";
import { messages } from "../../shared/i18n/translations";

export async function GET(r: Request) {
  const id = new URL(r.url).searchParams.get("id");
  const u = await user(r);
  const t = await db()
    .prepare("SELECT * FROM trees WHERE id=?")
    .bind(id || "")
    .first<TreeAccessRow>();
  const access = t && (await treeAccess(t, u));
  if (!t || !access) return fail(messages.treeUnavailable, 404);
  const [content, localized] = await Promise.all([
    treeJson(t, t.owner === u?.id),
    t.owner === u?.id ? readLibraryNames(t.owner) : undefined,
  ]);
  const imageAttachments = await readImageAttachments(content.nodes).catch(() => undefined);
  return reply({
    ...content,
    collaborationAccess: access,
    imageAttachments,
    localizedName: localized?.("tree", t.id),
  });
}
