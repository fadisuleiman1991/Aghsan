import { messages } from "../../shared/i18n/translations";
import { env } from "cloudflare:workers";
import { db, user, canWrite, fail, reply } from "../../infrastructure/cloudflare/server";
import { identifyMedia, maxMediaBytes, mediaDisposition, mediaFilename, mediaKind, mediaRange } from "../../infrastructure/cloudflare/media-files";

export async function POST(r: Request) {
  const u = await user(r);
  if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
  if (r.headers.get("origin") !== new URL(r.url).origin) return fail(messages.forbiddenOrigin, 403);
  if (Number(r.headers.get("content-length") || 0) > maxMediaBytes + 65536)
    return fail(messages.attachmentTooLarge, 413);
  let file: FormDataEntryValue | null;
  try { file = (await r.formData()).get("file"); }
  catch { return fail(messages.chooseAttachment); }
  if (!(file instanceof File) || !file.size) return fail(messages.chooseAttachment);
  if (file.size > maxMediaBytes) return fail(messages.attachmentTooLarge, 413);
  const mime = identifyMedia(new Uint8Array(await file.slice(0, 128).arrayBuffer()), file.type);
  const id = crypto.randomUUID();
  await env.BUCKET!.put(id, file, {
    httpMetadata: { contentType: mime },
    customMetadata: { filename: mediaFilename(file.name, mime) },
  });
  await db().prepare("INSERT INTO media(id,owner,mime) VALUES (?,?,?)").bind(id, u!.id, mime).run();
  return reply({ url: "/api/media?id=" + id });
}

async function serve(r: Request, head: boolean) {
  const url = new URL(r.url), id = url.searchParams.get("id") || "";
  if (!/^[a-f0-9-]{36}$/.test(id)) return fail(messages.notFound, 404);
  const m = await db().prepare("SELECT * FROM media WHERE id=?").bind(id).first<{ owner: string; mime: string }>();
  if (!m) return fail(messages.notFound, 404);
  const u = await user(r);
  if (u?.id !== m.owner) {
    const publicRef = await db().prepare("SELECT id FROM trees WHERE (visibility='public' OR owner=?) AND (instr(media_refs,?)>0 OR (data NOT LIKE '@chunks:%' AND instr(data,?)>0)) LIMIT 1")
      .bind(u?.id || "", id, "/api/media?id=" + id).first();
    if (!publicRef) return fail(messages.notAllowed, 403);
  }
  const bucket = env.BUCKET!, rangeHeader = head ? null : r.headers.get("range");
  const metadata = head || rangeHeader ? await bucket.head(id) : null;
  if ((head || rangeHeader) && !metadata) return fail(messages.notFound, 404);
  const range = metadata && rangeHeader ? mediaRange(rangeHeader, metadata.size) : null;
  if (rangeHeader && !range)
    return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + metadata!.size } });
  const file = head ? null : await bucket.get(id, range ? { range } : undefined);
  const info = metadata || file;
  if (!info || (!head && !file)) return fail(messages.notFound, 404);
  const kind = mediaKind(m.mime), mime = kind === "file" ? "application/octet-stream" : m.mime;
  const headers = new Headers({
    "Content-Type": mime,
    "Content-Disposition": mediaDisposition(mediaFilename(info.customMetadata?.filename, mime), kind !== "file" && !url.searchParams.has("download")),
    "Content-Length": String(range?.length ?? info.size),
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=300",
  });
  if (range) headers.set("Content-Range", `bytes ${range.offset}-${range.offset + range.length - 1}/${info.size}`);
  return new Response(file?.body || null, { status: range ? 206 : 200, headers });
}
export const GET = (r: Request) => serve(r, false);
export const HEAD = (r: Request) => serve(r, true);
