import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";

const records = new Map(), objects = new Map(), published = new Set();
let failRecord = false;
globalThis.__env = {
  AUTH_PEPPER: "test",
  DB: { prepare(sql) { return { bind(...args) { return {
    async first() {
      if (sql.includes("FROM accepted_terms")) return { accepted: 1 }; // fixture has accepted current terms
      if (sql.includes("FROM sessions")) return { id: "owner", must_change: 0 };
      if (sql.includes("FROM media")) return records.get(args[0]);
      if (sql.includes("FROM trees")) return published.has(args[1]) ? { id: "public" } : null;
      throw new Error(sql);
    },
    async run() {
      if (!sql.startsWith("INSERT INTO media")) throw new Error(sql);
      if (failRecord) throw new Error("test database failure");
      records.set(args[0], { owner: args[1], mime: args[2] });
    },
  }; } }; } },
  BUCKET: {
    async put(id, file, { customMetadata }) {
      assert.ok(file instanceof Uint8Array, "send explicit bytes, not the multipart File");
      const bytes = file.slice();
      objects.set(id, { size: bytes.length, bytes, customMetadata });
    },
    async head(id) { return objects.get(id); },
    async get(id, options) {
      const m = objects.get(id), r = options?.range;
      if (!m) return null;
      return { ...m, body: r ? m.bytes.slice(r.offset, r.offset + r.length) : m.bytes };
    },
  },
};
registerHooks({ resolve(specifier, context, next) {
  if (specifier === "cloudflare:workers") return {
    url: "data:text/javascript,export const env=globalThis.__env", shortCircuit: true,
  };
  if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
    const url = new URL(specifier + ".ts", context.parentURL);
    if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
  }
  return next(specifier, context);
}});
const { identifyMedia, mediaKind, mediaFilename, mediaDisposition, mediaRange } = await import("../src/infrastructure/cloudflare/media-files.ts");
const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0));

test("format detection preserves images and safely treats unknown active content as downloads", () => {
  assert.equal(identifyMedia(bytes("\x89PNG\r\n\x1a\n")), "image/png");
  assert.equal(identifyMedia(bytes("GIF89a")), "image/gif");
  assert.equal(identifyMedia(bytes("%PDF-1.6")), "application/pdf");
  assert.equal(identifyMedia(bytes("\0\0\0\x20ftypmp42")), "video/mp4");
  assert.equal(identifyMedia(bytes("<svg xmlns='http://www.w3.org/2000/svg'/>"), "image/svg+xml"), "application/octet-stream");
  assert.equal(identifyMedia(bytes("<!DOCTYPE html>"), "video/mp4"), "application/octet-stream");
  assert.equal(mediaKind("image/svg+xml"), "file");
  assert.equal(mediaKind("application/pdf"), "pdf");
  assert.equal(mediaKind("video/mp4"), "video");
  assert.equal(mediaKind("image/jpeg"), "image");
});

test("sanitizes filename and preserves its localized form in download headers", () => {
  const name = mediaFilename("عقد\n\"/\\.pdf", "application/pdf");
  const header = mediaDisposition(name, false);
  assert.match(header, /^attachment; filename="[^"]+"; filename\*=UTF-8''/);
  assert.equal(decodeURIComponent(header.split("''")[1]), 'عقد_"__.pdf');
  assert.equal(mediaFilename(undefined, "image/png"), "attachment.png");
});

test("handles single media byte ranges without exposing out-of-range data", () => {
  assert.deepEqual(mediaRange("bytes=3-5", 10), { offset: 3, length: 3 });
  assert.deepEqual(mediaRange("bytes=6-", 10), { offset: 6, length: 4 });
  assert.deepEqual(mediaRange("bytes=-3", 10), { offset: 7, length: 3 });
  assert.deepEqual(mediaRange("bytes=6-30", 10), { offset: 6, length: 4 });
  for (const header of ["bytes=10-", "bytes=-0", "bytes=-", "bytes=7-2", "bytes=0-1,4-5"])
    assert.equal(mediaRange(header, 10), null);
});

test("owner can attach a video and seek; anonymous read requires a public reference", async () => {
  const { POST, HEAD, GET } = await import("../app/api/media/route.ts");
  const origin = "https://aghsan.example.test", cookie = { Cookie: "tree_session=" + "a".repeat(64) };
  const upload = (file, headers) => {
    const body = new FormData();
    body.append("file", file);
    return POST(new Request(origin + "/api/media", { method: "POST", headers, body }));
  };
  const video = new File([bytes("\0\0\0\x20ftypmp42abcdefghijklmnop")], "فيديو.mp4", { type: "video/mp4" });
  assert.equal((await upload(video, { Origin: origin })).status, 401);
  assert.equal((await upload(video, { ...cookie, Origin: "https://other.example.test" })).status, 403);
  const added = await upload(video, { ...cookie, Origin: origin });
  assert.equal(added.status, 200);
  const { url } = await added.json();
  assert.equal((await GET(new Request(origin + url))).status, 403);
  assert.equal((await HEAD(new Request(origin + url, { method: "HEAD" }))).status, 403);
  const head = await HEAD(new Request(origin + url, { method: "HEAD", headers: cookie }));
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-type"), "video/mp4");
  assert.match(head.headers.get("content-disposition"), /^inline;/);
  assert.equal(head.body, null);
  const response = await GET(new Request(origin + url, { headers: { ...cookie, Range: "bytes=4-7" } }));
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), `bytes 4-7/${video.size}`);
  assert.equal(response.headers.get("content-length"), "4");
  assert.equal(await response.text(), "ftyp");
  published.add(new URL(origin + url).searchParams.get("id"));
  assert.equal((await GET(new Request(origin + url))).status, 200);
  const forced = await GET(new Request(origin + url + "&download=1", { headers: cookie }));
  assert.match(forced.headers.get("content-disposition"), /^attachment;/);
  const unsafe = await upload(new File(["<html>not an image</html>"], "anything.html", { type: "image/png" }), { ...cookie, Origin: origin });
  const doc = await GET(new Request(origin + (await unsafe.json()).url, { headers: cookie }));
  assert.equal(doc.headers.get("content-type"), "application/octet-stream");
  assert.equal(doc.headers.get("x-content-type-options"), "nosniff");
  assert.match(doc.headers.get("content-disposition"), /^attachment;/);
});

test("node attachment uploads handle empty upstream responses, login, and size errors without a JSON exception", async () => {
  const { uploadNodeAttachment } = await import("../src/features/tree-editor/node-form/upload-node-attachment.ts");
  const { messages } = await import("../src/shared/i18n/translations.ts");
  const file = new File(["sample"], "مرفق.txt", { type: "text/plain" });
  const errors = [
    [new Response(null, { status: 204 }), messages.nodeAttachmentUploadFailed],
    [new Response("<html>Bad gateway</html>", { status: 502 }), messages.nodeAttachmentUploadFailed],
    [new Response(null, { status: 413 }), messages.attachmentTooLarge],
    [new Response(null, { status: 401 }), messages.pleaseLogIn],
    ...[messages.nodeAttachmentStorageUnavailable, messages.nodeAttachmentStorageNotConfigured, messages.nodeAttachmentRecordUnavailable]
      .map(error => [Response.json({error}, {status: 503}), error]),
  ];
  for (const [response, message] of errors) {
    await assert.rejects(uploadNodeAttachment(file, async () => response), {message});
  }
  await assert.rejects(uploadNodeAttachment(file, async () => { throw new TypeError("fetch failed"); }),
    {message: messages.nodeAttachmentUploadFailed});
  await assert.rejects(uploadNodeAttachment(new File([], "empty.txt"), () => assert.fail("request sent for empty file")),
    {message: messages.chooseAttachment});
  await assert.rejects(uploadNodeAttachment(new File([new Uint8Array(16 * 1024 * 1024 + 1)], "large.bin"),
    () => assert.fail("request sent for oversized file")), {message: messages.attachmentTooLarge});
  const url = "/api/media?id=ab89aead-b59c-4377-9c0e-afc2bd0c1a14";
  assert.equal(await uploadNodeAttachment(file, async (path, init) => {
    assert.equal(path, "/api/media");
    assert.equal(init.method, "POST");
    assert.equal(init.body.get("file").name, "مرفق.txt");
    return Response.json({ url });
  }), url);
});

test("node attachment storage failure returns a localized JSON error without writing metadata", async () => {
  const { POST } = await import("../app/api/media/route.ts");
  const { messages } = await import("../src/shared/i18n/translations.ts");
  const origin = "https://aghsan.example.test";
  const cookie = "tree_session=" + "a".repeat(64);
  const oldPut = globalThis.__env.BUCKET.put;
  globalThis.__env.BUCKET.put = async () => { throw new Error("test storage failure"); };
  const count = records.size;
  try {
    const body = new FormData();
    body.append("file", new File(["sample"], "attachment.txt"));
    const response = await POST(new Request(origin + "/api/media", {method:"POST", headers:{Origin:origin,Cookie:cookie}, body}));
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {error:messages.nodeAttachmentStorageUnavailable});
    assert.equal(records.size, count);
  } finally {
    globalThis.__env.BUCKET.put = oldPut;
  }
});

test("missing bucket and failed media metadata writes are distinguished", async () => {
  const { POST } = await import("../app/api/media/route.ts");
  const { messages } = await import("../src/shared/i18n/translations.ts");
  const origin = "https://aghsan.example.test";
  const cookie = "tree_session=" + "a".repeat(64);
  const upload = () => {
    const body = new FormData();
    body.append("file", new File(["sample"], "مرفق.txt"));
    return POST(new Request(origin + "/api/media", {method:"POST", headers:{Origin:origin,Cookie:cookie}, body}));
  };
  const bucket = globalThis.__env.BUCKET;
  try {
    globalThis.__env.BUCKET = undefined;
    const unavailable = await upload();
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), {error:messages.nodeAttachmentStorageNotConfigured});
  } finally { globalThis.__env.BUCKET = bucket; }
  try {
    failRecord = true;
    const databaseError = await upload();
    assert.equal(databaseError.status, 503);
    assert.deepEqual(await databaseError.json(), {error:messages.nodeAttachmentRecordUnavailable});
  } finally { failRecord = false; }
});
