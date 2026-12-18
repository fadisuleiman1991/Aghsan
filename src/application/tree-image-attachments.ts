import { db } from "../infrastructure/cloudflare/server";
import { mediaKind } from "../infrastructure/cloudflare/media-files";

/** Only a rendering hint for an already accessible tree. The media route
 * continues to enforce access and to serve the original bytes. */
export async function readImageAttachments(nodes: { image: string }[]) {
  const ids = new Set<string>();
  for (const { image } of nodes) {
    const id = /^\/api\/media\?id=([a-f0-9-]{36})$/.exec(image)?.[1];
    if (id) ids.add(id);
  }
  if (!ids.size) return undefined;
  const rows = await db()
    .prepare("SELECT m.id, m.mime FROM json_each(?) AS refs JOIN media AS m ON m.id = refs.value")
    .bind(JSON.stringify([...ids]))
    .all<{ id: string; mime: string }>();
  const images: Record<string, true> = {};
  for (const { id, mime } of rows.results) {
    if (mediaKind(mime) === "image") images["/api/media?id=" + id] = true;
  }
  return images;
}
