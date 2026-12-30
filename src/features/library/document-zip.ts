import { unzipSync, zipSync } from "fflate";
import { catalog, messages } from "../../shared/i18n/translations";

export const documentZipLimit = 24 * 1024 * 1024;
const expandedLimit = 30 * 1024 * 1024;
const rootNames = new Set(Object.values(catalog.mainLibrary));
const filePattern = /\.(json|ya?ml|txt|docx|xlsx|pdf|jpe?g|png|webp)$/i;

export function safeDocumentName(value: string) {
  const clean =
    value
      .toWellFormed()
      .normalize("NFC")
      .replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, "_")
      .trim()
      .replace(/^[.]+|[. ]+$/g, "")
      .slice(0, 170)
      .toWellFormed() || "_";
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(clean) ? "_" + clean : clean;
}
function collisionKey(path: string) {
  return path.normalize("NFC").toLowerCase();
}
export function reserveDocumentName(
  name: string,
  parent: string,
  used: Set<string>,
  extensions: string[] = [""],
) {
  const stem = safeDocumentName(name);
  for (let i = 1; i <= 2000; i++) {
    const candidate = parent + (i === 1 ? stem : stem + " (" + i + ")");
    const keys = extensions.map((ext) => collisionKey(candidate + ext));
    if (keys.every((key) => !used.has(key))) {
      keys.forEach((key) => used.add(key));
      return candidate;
    }
  }
  throw Error(messages.libraryArchiveTooLarge);
}

export function readDocumentZip(bytes: Uint8Array, office = false) {
  if (bytes.length > documentZipLimit) throw Error(messages.libraryArchiveTooLarge);
  if (bytes.length < 22 || bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4)
    throw Error(messages.invalidLibraryArchive);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = bytes.length - 22;
  const min = Math.max(0, bytes.length - 65557);
  while (
    eocd >= min &&
    (view.getUint32(eocd, true) !== 0x06054b50 ||
      eocd + 22 + view.getUint16(eocd + 20, true) !== bytes.length)
  )
    eocd--;
  if (
    eocd < min ||
    view.getUint16(eocd + 4, true) !== 0 ||
    view.getUint16(eocd + 6, true) !== 0 ||
    view.getUint16(eocd + 8, true) !== view.getUint16(eocd + 10, true) ||
    view.getUint16(eocd + 10, true) > (office ? 1800 : 600) ||
    view.getUint32(eocd + 12, true) + view.getUint32(eocd + 16, true) !== eocd
  )
    throw Error(messages.invalidLibraryArchive);
  const known = new Map<string, number>();
  let total = 0;
  try {
    const files = unzipSync(bytes, {
      filter(entry) {
        const parts = entry.name.replace(/\/$/, "").split("/");
        if (
          parts.length > 40 ||
          entry.name.length > 2000 ||
          parts.some(
            (p) =>
              !p || p === "." || p === ".." || p === "__proto__" || /[\\:\x00-\x1f\x7f]/.test(p),
          ) ||
          known.has(entry.name) ||
          ![0, 8].includes(entry.compression) ||
          entry.size > bytes.length ||
          (entry.compression === 0 && entry.originalSize !== entry.size)
        )
          throw Error(messages.invalidLibraryArchive);
        known.set(entry.name, entry.originalSize);
        total += entry.originalSize;
        if (known.size > (office ? 1800 : 600) || total > expandedLimit)
          throw Error(messages.libraryArchiveTooLarge);
        return true;
      },
    });
    for (const [path, size] of known)
      if (files[path]?.length !== size) throw Error(messages.invalidLibraryArchive);
    return files;
  } catch (e) {
    if (e instanceof Error && e.message === messages.libraryArchiveTooLarge) throw e;
    throw Error(messages.invalidLibraryArchive);
  }
}

export function packageDocuments(entries: Record<string, Uint8Array>) {
  if (
    Object.keys(entries).length > 600 ||
    Object.values(entries).reduce((n, b) => n + b.length, 0) > expandedLimit
  )
    throw Error(messages.libraryArchiveTooLarge);
  const archive = zipSync(entries, { level: 4 });
  if (archive.length > documentZipLimit) throw Error(messages.libraryArchiveTooLarge);
  return archive;
}

export function documentZipLayout(files: Record<string, Uint8Array>, localizedRoot: string) {
  const keys = Object.keys(files);
  const accepted = keys.filter(
    (path) =>
      !path.split("/").some((part) => part.startsWith(".") || part === "__MACOSX") &&
      (path.endsWith("/") || filePattern.test(path)),
  );
  const top = new Set(accepted.map((path) => path.split("/")[0]));
  const first = [...top][0];
  let marked = false;
  try {
    const marker = JSON.parse(new TextDecoder().decode(files[first + "/.aghsan/archive.json"]));
    marked = marker.format === "aghsan-documents" && marker.version === 1;
  } catch {}
  const knownRoot =
    top.size === 1 &&
    (rootNames.has(first) || first === localizedRoot || marked) &&
    accepted.some((path) => path.startsWith(first + "/"));
  const prefix = knownRoot ? first + "/" : "";
  const folders = new Set<string>();
  const documents: { name: string; folder: string; path: string }[] = [];
  const wordFiles = new Set(
    marked ? accepted.filter((path) => /\.docx$/i.test(path)).map((path) => path.slice(0, -5)) : [],
  );
  for (const path of accepted) {
    const local = path.slice(prefix.length).replace(/\/$/, "");
    if (!local) continue;
    const parts = local.split("/");
    if (parts.some((part) => part.length > 200 || !part.trim()))
      throw Error(messages.invalidLibraryArchive);
    if (!path.endsWith("/")) {
      const name = parts.pop()!;
      // Word + PDF is a single tree export in Aghsan's own library layout.
      if (/\.pdf$/i.test(name) && wordFiles.has(path.slice(0, -4))) continue;
      documents.push({ name, folder: parts.join("/"), path });
    }
    for (let i = 1; i <= parts.length; i++) folders.add(parts.slice(0, i).join("/"));
  }
  if (!folders.size && !documents.length && !knownRoot) throw Error(messages.invalidLibraryArchive);
  return {
    folders: [...folders],
    documents,
    generated: marked,
    skipped: keys.some((path) => !accepted.includes(path) && !path.includes("/.aghsan/")),
    skippedPaths: keys.filter(path=>!accepted.includes(path)&&!path.includes("/.aghsan/")),
  };
}
