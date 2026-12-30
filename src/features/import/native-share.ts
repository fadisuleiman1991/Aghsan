import { identifyMedia } from "../../shared/files/identify-media";
import { allowedMediaExtensions, maxMediaBytes } from "../../shared/files/media-kind";
import { canonicalListName, duplicateListName } from "../../domain/trees/unique-list-name";
import type { ArchiveMedia } from "./data-import-zip";
import { messages } from "../../shared/i18n/translations";

export type NativeSharedFile = { id: string; name: string; mime: string; size: number };
export type NativeShareHost = Window & {
  __aghsanIncomingLinks?: unknown;
  __aghsanIncomingFiles?: unknown;
  aghsanReadSharedFile?: (metadata: NativeSharedFile) => Promise<File>;
  aghsanReleaseSharedFile?: (id: string) => void;
};
export const maxSharedBytes = 32 * 1024 * 1024;
export const maxSharedFiles = 8;

/** An anonymous explicit share may wait for the first login. Once an account
 * is known, the queue belongs to it and must not cross a session boundary. */
export function nativeShareCrossedAccount(previous: string | null, current: string | null) {
  return previous !== null && previous !== current;
}

export function incomingNativeFiles(value: unknown): NativeSharedFile[] {
  if (!Array.isArray(value)) return [];
  const files: NativeSharedFile[] = [];
  let total = 0;
  for (const file of value) {
    if (!file || typeof file.id !== "string" || !/^[a-f0-9-]{36}$/.test(file.id) ||
        typeof file.name !== "string" || !file.name.trim() || file.name.length > 180 || /[\\/\u0000-\u001f]/.test(file.name) ||
        typeof file.mime !== "string" || file.mime.length > 100 || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > maxSharedBytes ||
        files.some(previous => previous.id === file.id)) continue;
    if (files.length >= maxSharedFiles || total + file.size > maxSharedBytes) break;
    files.push({ id:file.id, name:file.name, mime:file.mime, size:file.size });
    total += file.size;
  }
  return files;
}

/** Metadata is just a routing hint. A batch still verifies every selected byte
 * signature when its user explicitly asks for a preview. Document formats
 * needing their own parser/options remain in the ordinary one-file workflow. */
export function nativeMediaCandidate(file: NativeSharedFile) {
  const mime = file.mime.split(";")[0].trim().toLowerCase();
  const ext = file.name.split(".").at(-1)?.toLowerCase();
  return allowedMediaExtensions.has(mime) || ext === "jpeg" || [...allowedMediaExtensions.values()].some(value => value === ext);
}
export function nextNativeShareFiles(queued: readonly NativeSharedFile[]) {
  if (!queued.length) return [];
  return nativeMediaCandidate(queued[0]) ? queued.filter(nativeMediaCandidate) : [queued[0]];
}

export type SharedMediaSelection = { file: NativeSharedFile; title: string; selected: boolean };
const sharedTitle = (name: string) => name.replace(/\.[^.]+$/, "").trim() || name;
export function sharedMediaSelections(files: readonly NativeSharedFile[]): SharedMediaSelection[] {
  const seen = new Set<string>();
  return files.map(file => {
    const base = sharedTitle(file.name);
    let title = base, suffix = 2;
    while (seen.has(canonicalListName(title))) title = base + " (" + suffix++ + ")";
    seen.add(canonicalListName(title));
    return { file, title, selected: true };
  });
}

export async function readNativeSharedFile(metadata: NativeSharedFile, reader: NonNullable<NativeShareHost["aghsanReadSharedFile"]>) {
  let file: File;
  try { file = await reader(metadata); } catch { throw Error(messages.sharedFileReadError); }
  if (!(file instanceof File) || file.size !== metadata.size || file.name !== metadata.name) throw Error(messages.sharedFileReadError);
  return file;
}

/** A synthetic local manifest and byte-checked originals use the existing
 * archive-media import path without building, re-reading or uploading a ZIP.
 * The native 32 MiB/8-file bounds and individual 16 MiB media bound still apply. */
export async function sharedMediaBatchForImport(rows: readonly SharedMediaSelection[], reader: NonNullable<NativeShareHost["aghsanReadSharedFile"]>) {
  const selections = rows.filter(row => row.selected);
  const metadata = selections.map(row => row.file);
  if (!selections.length || incomingNativeFiles(metadata).length !== metadata.length) throw Error(messages.sharedFileReadError);
  const names = selections.map(row => row.title.trim());
  if (names.some(name => !name || name.length > 200) || duplicateListName(names)) throw Error(messages.sharedMediaNamesInvalid);
  const archiveMedia: ArchiveMedia = Object.create(null);
  const records = [];
  for (const [index, row] of selections.entries()) {
    if (row.file.size > maxMediaBytes) throw Error(messages.sharedFileMediaLimit + " / " + row.file.name);
    let file: File;
    try { file = await readNativeSharedFile(row.file, reader); }
    catch { throw Error(messages.sharedFileReadError + " / " + row.file.name); }
    const mime = identifyMedia(new Uint8Array(await file.slice(0, 64).arrayBuffer()), row.file.mime);
    if (!allowedMediaExtensions.has(mime)) throw Error(messages.sharedMediaUnsupported + " / " + row.file.name);
    const url = "/api/media?id=" + crypto.randomUUID();
    archiveMedia[url] = new File([file], file.name, {type:mime,lastModified:file.lastModified});
    records.push({name:names[index],image:url});
  }
  return {file:new File([JSON.stringify(records)], "shared-media.json", {type:"application/json"}), format:"json" as const, archiveMedia};
}

/** Media stays an original attachment rather than silently becoming OCR text.
 * Other supported files go through exactly the same document parser as picker imports.
 * This function is local only; the existing ZIP import uploads bytes after confirmation. */
const explicitSharedFormats = ["zip","json","yaml","txt","csv","tsv","pdf","image","word","excel"] as const;
export type SharedFileImportFormat = "auto" | (typeof explicitSharedFormats)[number];
export async function sharedFileForImport(file: File, selectedFormat = "auto"): Promise<{ file: File; title: string; format: SharedFileImportFormat }> {
  if (file.size < 1 || file.size > maxSharedBytes) throw Error(messages.sharedFileReadError);
  const title = sharedTitle(file.name);
  // Deliberately choosing an import type (e.g. photo OCR) keeps the existing
  // parser path available; Auto preserves supported media as original files.
  const explicit = explicitSharedFormats.find(format=>format===selectedFormat);
  if (explicit) return { file, title, format: explicit };
  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const mime = identifyMedia(header, file.type);
  if (!allowedMediaExtensions.has(mime)) {
    const { detectFormat } = await import("./import-source");
    if (!detectFormat(file.name, file.type) && !/\.zip$/i.test(file.name)) throw Error(messages.chooseFileTypeManually);
    return { file, title, format: "auto" };
  }
  if (file.size > maxMediaBytes) throw Error(messages.sharedFileMediaLimit);
  const { zipSync, strToU8 } = await import("fflate");
  const filename = file.name.normalize("NFC").replace(/[\\/\u0000-\u001f]/g, "_");
  const basename = filename && filename !== "." && filename !== ".." ? filename : "shared-file." + allowedMediaExtensions.get(mime);
  const path = "media/" + basename;
  const zip = zipSync({"data.json": strToU8(JSON.stringify([{name: title, image: "file:" + path}])), [path]: new Uint8Array(await file.arrayBuffer())}, { level: 0 });
  return { file: new File([new Uint8Array(zip)], "shared-media.zip", { type: "application/zip" }), title, format: "zip" };
}
