import { termsRequired } from "../../infrastructure/cloudflare/moderation-safety";
import { messages } from "../../shared/i18n/translations";
import { env } from "cloudflare:workers";
import { db, user, canWrite, fail, reply } from "../../infrastructure/cloudflare/server";
import {
  mediaReadableInTreeSql,
  treeMediaReferenceSql,
  scopedMediaReadGuard, scopedProposalOwnerMediaGuard,
} from "../../infrastructure/cloudflare/tree-media-access";
import {
  identifyMedia,
  maxMediaBytes,
  mediaDisposition,
  mediaFilename,
  mediaKind,
  mediaRange,
} from "../../infrastructure/cloudflare/media-files";

export async function POST(r: Request) {
  const u = await user(r);
  if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
  if (r.headers.get("origin") !== new URL(r.url).origin) return fail(messages.forbiddenOrigin, 403);
  const terms=await termsRequired(u!.id);if(terms)return terms;
  if (Number(r.headers.get("content-length") || 0) > maxMediaBytes + 65536)
    return fail(messages.attachmentTooLarge, 413);
  let file: FormDataEntryValue | null;
  try {
    file = (await r.formData()).get("file");
  } catch {
    return fail(messages.chooseAttachment);
  }
  if (!(file instanceof File) || !file.size) return fail(messages.chooseAttachment);
  if (file.size > maxMediaBytes) return fail(messages.attachmentTooLarge, 413);
  const bucket = env.BUCKET;
  if (!bucket) {
    console.error("[media] attachment storage binding missing");
    return fail(messages.nodeAttachmentStorageNotConfigured, 503);
  }
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return fail(messages.chooseAttachment);
  }
  const mime = identifyMedia(bytes.subarray(0, 128), file.type);
  const id = crypto.randomUUID();
  try {
    // Match the explicit byte uploads used by ZIP import and restore. The
    // file returned by the multipart parser need not be a storage-safe body.
    await bucket.put(id, bytes, {
      httpMetadata: { contentType: mime },
      customMetadata: { filename: mediaFilename(file.name, mime) },
    });
  } catch {
    console.error("[media] attachment object write failed");
    return fail(messages.nodeAttachmentStorageUnavailable, 503);
  }
  try {
    await db()
      .prepare("INSERT INTO media(id,owner,mime) VALUES (?,?,?)")
      .bind(id, u!.id, mime)
      .run();
  } catch {
    // A concurrent account erasure must not recreate its media. Only delete
    // this newly generated object when authoritative metadata proves both
    // the account tombstone and absence of the just-created media record.
    try {
      const erased=await db().prepare("SELECT user_id FROM account_erasure_jobs WHERE user_id=? AND NOT EXISTS(SELECT 1 FROM media WHERE id=?)").bind(u!.id,id).first();
      if(erased)await bucket.delete(id);
    } catch { /* an ambiguous database/storage failure is left for cleanup */ }
    console.error("[media] attachment metadata write failed");
    return fail(messages.nodeAttachmentRecordUnavailable, 503);
  }
  return reply({ url: "/api/media?id=" + id });
}

async function serve(r: Request, head: boolean) {
  const url = new URL(r.url),
    id = url.searchParams.get("id") || "";
  if (!/^[a-f0-9-]{36}$/.test(id)) return fail(messages.notFound, 404);
  const m = await db()
    .prepare("SELECT * FROM media WHERE id=?")
    .bind(id)
    .first<{ owner: string; mime: string }>();
  if (!m) return fail(messages.notFound, 404);
  const u = await user(r);
  let scopedGuard:(()=>Promise<boolean>)|null=null;
  if (u?.id !== m.owner) {
    const readableRef = await db()
      .prepare(
        `SELECT t.id FROM trees t
      WHERE ${mediaReadableInTreeSql("t", "?1")} AND ${treeMediaReferenceSql("t", "?2", "?3")}
      UNION ALL SELECT t.id FROM trees t JOIN tree_edit_proposals p ON p.tree_id=t.id
      WHERE t.owner=?1 AND instr(p.media_refs,?2)>0 LIMIT 1`,
      )
      .bind(u?.id || "", id, "/api/media?id=" + id)
      .first();
    if(!readableRef){
      if(canWrite(u))try{scopedGuard=await scopedMediaReadGuard(u!.id,id,url.searchParams.get("treeId"))??await scopedProposalOwnerMediaGuard(u!.id,id);}catch{/* deny on unexpected policy/data errors */}
      if(!scopedGuard)return fail(messages.notAllowed,403);
    }
  }
  const bucket = env.BUCKET!,
    rangeHeader = head ? null : r.headers.get("range");
  const metadata = head || rangeHeader ? await bucket.head(id) : null;
  if ((head || rangeHeader) && !metadata) return fail(messages.notFound, 404);
  const range = metadata && rangeHeader ? mediaRange(rangeHeader, metadata.size) : null;
  if (rangeHeader && !range){
    if(scopedGuard&&(!canWrite(await user(r))||!await scopedGuard().catch(()=>false)))return fail(messages.notAllowed,403);
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + metadata!.size, ...(scopedGuard?{"Cache-Control":"private, no-store"}:{}) },
    });
  }
  const file = head ? null : await bucket.get(id, range ? { range } : undefined);
  const info = metadata || file;
  if (!info || (!head && !file)) return fail(messages.notFound, 404);
  if(scopedGuard&&(!canWrite(await user(r))||!await scopedGuard().catch(()=>false)))return fail(messages.notAllowed,403);
  const kind = mediaKind(m.mime),
    mime = kind === "file" ? "application/octet-stream" : m.mime;
  const headers = new Headers({
    "Content-Type": mime,
    "Content-Disposition": mediaDisposition(
      mediaFilename(info.customMetadata?.filename, mime),
      kind !== "file" && !url.searchParams.has("download"),
    ),
    "Content-Length": String(range?.length ?? info.size),
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": scopedGuard?"private, no-store":"private, max-age=300",
  });
  if (range)
    headers.set(
      "Content-Range",
      `bytes ${range.offset}-${range.offset + range.length - 1}/${info.size}`,
    );
  return new Response(file?.body || null, { status: range ? 206 : 200, headers });
}
export const GET = (r: Request) => serve(r, false);
export const HEAD = (r: Request) => serve(r, true);
