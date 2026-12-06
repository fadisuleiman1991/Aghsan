export const maxMediaBytes = 16 * 1024 * 1024;

const allowed = new Map([
  ["image/png", "png"], ["image/jpeg", "jpg"], ["image/webp", "webp"],
  ["image/gif", "gif"], ["image/avif", "avif"],
  ["video/mp4", "mp4"], ["video/webm", "webm"], ["video/ogg", "ogv"],
  ["audio/mpeg", "mp3"], ["audio/ogg", "ogg"], ["audio/wav", "wav"],
  ["application/pdf", "pdf"],
]);
export type MediaKind = "image" | "video" | "audio" | "pdf" | "file";
export function mediaKind(mime: string): MediaKind {
  if (!allowed.has(mime)) return "file";
  if (mime === "application/pdf") return "pdf";
  return mime.split("/")[0] as MediaKind;
}
export function identifyMedia(bytes: Uint8Array, claimed = "") {
  const has = (text: string, start = 0) =>
    text.length + start <= bytes.length && [...text].every((c, i) => bytes[start + i] === c.charCodeAt(0));
  if (bytes[0] === 137 && has("PNG\r\n\x1a\n", 1)) return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (has("RIFF") && has("WEBP", 8)) return "image/webp";
  if (has("GIF87a") || has("GIF89a")) return "image/gif";
  if (has("%PDF-")) return "application/pdf";
  if (has("ftyp", 4)) {
    if (has("avif", 8) || has("avis", 8)) return "image/avif";
    if (["isom", "iso2", "mp41", "mp42", "avc1", "M4V ", "dash", "MSNV", "qt  "].some(brand => has(brand, 8))) return "video/mp4";
  }
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3 &&
      new TextDecoder().decode(bytes.subarray(0, 64)).includes("webm")) return "video/webm";
  if (has("OggS") && claimed === "video/ogg") return "video/ogg";
  if (has("OggS")) return "audio/ogg";
  if (has("RIFF") && has("WAVE", 8)) return "audio/wav";
  if (has("ID3") || (bytes[0] === 255 && (bytes[1] & 0xe6) === 0xe2 && claimed === "audio/mpeg")) return "audio/mpeg";
  return "application/octet-stream";
}
export function mediaFilename(value: string | undefined, mime: string) {
  return value?.toWellFormed().replace(/[\x00-\x1f\x7f/\\]/g, "_").trim().slice(0, 160).toWellFormed() ||
    ("attachment." + (allowed.get(mime) || "bin"));
}
export function mediaDisposition(name: string, inline: boolean) {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return (inline ? "inline" : "attachment") + '; filename="' + ascii + '"; filename*=UTF-8\'\'' +
    encodeURIComponent(name).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}
export function mediaRange(header: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || size < 1) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return null;
  return { offset: start, length: end - start + 1 };
}
