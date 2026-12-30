export function identifyMedia(bytes: Uint8Array, claimed = "") {
  const has = (text: string, start = 0) =>
    text.length + start <= bytes.length &&
    [...text].every((c, i) => bytes[start + i] === c.charCodeAt(0));
  if (bytes[0] === 137 && has("PNG\r\n\x1a\n", 1)) return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (has("RIFF") && has("WEBP", 8)) return "image/webp";
  if (has("GIF87a") || has("GIF89a")) return "image/gif";
  if (has("%PDF-")) return "application/pdf";
  if (has("ftyp", 4)) {
    if (has("avif", 8) || has("avis", 8)) return "image/avif";
    if (
      ["isom", "iso2", "mp41", "mp42", "avc1", "M4V ", "dash", "MSNV", "qt  "].some((brand) =>
        has(brand, 8),
      )
    )
      return "video/mp4";
  }
  if (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3 &&
    new TextDecoder().decode(bytes.subarray(0, 64)).includes("webm")
  )
    return "video/webm";
  if (has("OggS") && claimed === "video/ogg") return "video/ogg";
  if (has("OggS")) return "audio/ogg";
  if (has("RIFF") && has("WAVE", 8)) return "audio/wav";
  if (has("ID3") || (bytes[0] === 255 && (bytes[1] & 0xe6) === 0xe2 && claimed === "audio/mpeg"))
    return "audio/mpeg";
  return "application/octet-stream";
}
