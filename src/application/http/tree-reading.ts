import { readImageAttachments } from "../tree-image-attachments";
import { readLibraryNames } from "../../infrastructure/cloudflare/library-name-storage";
import { fail, readTree, reply, treeJson, user } from "../../infrastructure/cloudflare/server";
import { messages } from "../../shared/i18n/translations";

export async function GET(r: Request) {
  const id = new URL(r.url).searchParams.get("id");
  const u = await user(r);
  const t = await readTree(id || "", u);
  if (!t) return fail(messages.treeUnavailable, 404);
  const [content, localized] = await Promise.all([
    treeJson(t, t.owner === u?.id),
    t.owner === u?.id ? readLibraryNames(t.owner) : undefined,
  ]);
  const imageAttachments = t.visibility === "public" || t.owner === u?.id
    ? await readImageAttachments(content.nodes).catch(() => undefined)
    : undefined;
  return reply({ ...content, imageAttachments, localizedName: localized?.("tree", t.id) });
}
