import { termsRequired } from "../../infrastructure/cloudflare/moderation-safety";
import { z } from "zod";
import { canWrite, fail, reply, user } from "../../infrastructure/cloudflare/server";
import { archiveByteLimit, decodeLibraryArchive } from "../../domain/library/library-archive";
import {
  archivePreview,
  exportLibrary,
  importLibrary,
  libraryExportFields,
} from "../library-archive-service";
import { messages } from "../../shared/i18n/translations";

const selectionId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const selectionSchema = z
  .object({ folders: z.array(selectionId).max(600), trees: z.array(selectionId).max(600) })
  .nullable();

async function readLimited(r: Request, max: number) {
  if (Number(r.headers.get("content-length") || 0) > max || !r.body)
    throw Error(messages.libraryArchiveTooLarge);
  const reader = r.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) {
        await reader.cancel();
        throw Error(messages.libraryArchiveTooLarge);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

export async function POST(r: Request) {
  if (r.headers.get("origin") !== new URL(r.url).origin) return fail(messages.forbiddenOrigin, 403);
  const u = await user(r);
  if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
  const action = new URL(r.url).searchParams.get("action");
  const contentType = r.headers.get("content-type") || "";
  try {
    if (
      (action === "export" || action === "fields") &&
      contentType.startsWith("application/json")
    ) {
      const selection = selectionSchema.parse(
        JSON.parse(new TextDecoder().decode(await readLimited(r, 130000))),
      );
      if (action === "fields") return reply(await libraryExportFields(u!.id, selection));
      const bytes = await exportLibrary(u!.id, selection);
      return new Response(new Blob([Uint8Array.from(bytes)], { type: "application/zip" }), {
        headers: {
          "Content-Disposition": 'attachment; filename="aghsan-library.zip"',
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (action === "preview" && contentType === "application/zip") {
      return reply(archivePreview(decodeLibraryArchive(await readLimited(r, archiveByteLimit))));
    }
    if (action === "import" && contentType.startsWith("multipart/form-data;")) {
      const terms=await termsRequired(u!.id);if(terms)return terms;
      const raw = await readLimited(r, archiveByteLimit + 135000);
      const form = await new Response(raw, { headers: { "Content-Type": contentType } }).formData();
      const file = form.get("archive"),
        selected = form.get("selection");
      if (!(file instanceof File) || typeof selected !== "string")
        return fail(messages.invalidLibraryArchive);
      const selection = selectionSchema.parse(JSON.parse(selected));
      const data = decodeLibraryArchive(new Uint8Array(await file.arrayBuffer()));
      return reply(await importLibrary(u!, data, selection, form.get("matchFolders") === "1"), 201);
    }
    return fail(messages.invalidOperation);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === messages.libraryArchiveTooLarge || msg === messages.libraryArchiveServerLimit) return fail(msg, 413);
    if (
      [
        messages.invalidLibraryArchive,
        messages.libraryArchiveEmptySelection,
        messages.libraryArchiveMissingAttachment,
        messages.thisTreeExceeds12MbSplitIt,
      ].some((x) => x === msg)
    )
      return fail(msg);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return fail(messages.invalidLibraryArchive);
    return fail(messages.couldNotCompleteTheOperation, 500);
  }
}
