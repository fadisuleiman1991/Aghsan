import { allowedMediaExtensions } from "../../shared/files/media-kind";
export { maxMediaBytes, mediaKind } from "../../shared/files/media-kind";

export { identifyMedia } from "../../shared/files/identify-media";
export function mediaFilename(value: string | undefined, mime: string) {
  return (
    value
      ?.toWellFormed()
      .replace(/[\x00-\x1f\x7f/\\]/g, "_")
      .trim()
      .slice(0, 160)
      .toWellFormed() || "attachment." + (allowedMediaExtensions.get(mime) || "bin")
  );
}
export function mediaDisposition(name: string, inline: boolean) {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return (
    (inline ? "inline" : "attachment") +
    '; filename="' +
    ascii +
    "\"; filename*=UTF-8''" +
    encodeURIComponent(name).replace(
      /[!'()*]/g,
      (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
    )
  );
}
export function mediaRange(header: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || size < 1) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end)
    return null;
  return { offset: start, length: end - start + 1 };
}
