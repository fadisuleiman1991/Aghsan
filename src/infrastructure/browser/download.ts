import { maxMediaBytes } from "../../shared/files/media-kind";

export function download(data: Blob, name: string) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}

/** Read the original UTF-8 upload name without accepting path separators. */
export function downloadFilename(disposition: string, fallback = ""): string {
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  let value = "";
  try { if (encoded) value = decodeURIComponent(encoded); } catch {}
  value ||= disposition.match(/filename="([^"\r\n]+)"/i)?.[1] || fallback;
  return value.replace(/[\\/\u0000-\u001f\u007f]/g, "_").trim();
}

/** A blob download uses the same native file bridge as tree exports. An HTTP
 * anchor alone is not handled by installed Android WebViews. Keep cookies,
 * original bytes and filename, and reject oversized or failed responses. */
export async function downloadReference(src: string, fallback: string, expectedMime?: string) {
  if (!src.startsWith("/") || src.startsWith("//") || src.includes("\\")) throw Error("Invalid file reference");
  const response = await fetch(src, { credentials: "same-origin", redirect: "error" });
  if (!response.ok || Number(response.headers.get("content-length")) > maxMediaBytes) throw Error("File unavailable");
  const blob = await response.blob();
  if (!blob.size || blob.size > maxMediaBytes || (expectedMime && blob.type !== expectedMime)) throw Error("Invalid file size");
  const name = downloadFilename(response.headers.get("content-disposition") || "", fallback) || "attachment";
  download(blob, name);
}
