import { unzipSync, zipSync } from "fflate";

// Office previews may be opened from ordinary user uploads. Normalize a
// bounded ZIP before handing it to the Office readers; never expand the
// original ZIP a second time with a different interpretation of its headers.
export function boundedOfficePreview(bytes: ArrayBuffer, kind: "word" | "sheet"): ArrayBuffer {
  let total = 0,
    count = 0;
  const seen = new Set<string>();
  const entries = unzipSync(new Uint8Array(bytes), {
    filter({ name, size, originalSize, compression }) {
      if (
        ++count > 1500 ||
        !Number.isSafeInteger(originalSize) ||
        originalSize < 0 ||
        originalSize > 12 * 1024 * 1024 ||
        (total += originalSize) > 24 * 1024 * 1024 ||
        !Number.isSafeInteger(size) ||
        size < 0 ||
        size > bytes.byteLength ||
        (compression === 0 && size !== originalSize) ||
        (compression !== 0 && compression !== 8) ||
        name.startsWith("/") ||
        /[\\\x00]/.test(name) ||
        /(?:^|\/)(?:\.\.|__proto__|constructor|prototype)(?:\/|$)/i.test(name) ||
        seen.has(name)
      )
        throw Error("Unsupported Office archive");
      seen.add(name);
      return !name.endsWith("/");
    },
  });
  const required = kind === "word" ? "word/document.xml" : "xl/workbook.xml";
  if (!Object.hasOwn(entries, "[Content_Types].xml") || !Object.hasOwn(entries, required))
    throw Error("Not an Office document");
  // Level zero avoids unnecessary CPU. File names and data are written afresh.
  return new Uint8Array(zipSync(entries, { level: 0 })).buffer;
}
