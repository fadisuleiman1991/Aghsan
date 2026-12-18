export const maxMediaBytes = 16 * 1024 * 1024;

export const allowedMediaExtensions: ReadonlyMap<string, string> = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["image/avif", "avif"],
  ["video/mp4", "mp4"],
  ["video/webm", "webm"],
  ["video/ogg", "ogv"],
  ["audio/mpeg", "mp3"],
  ["audio/ogg", "ogg"],
  ["audio/wav", "wav"],
  ["application/pdf", "pdf"],
]);
export type MediaKind = "image" | "video" | "audio" | "pdf" | "file";
export function mediaKind(mime: string): MediaKind {
  if (!allowedMediaExtensions.has(mime)) return "file";
  if (mime === "application/pdf") return "pdf";
  return mime.split("/")[0] as MediaKind;
}
