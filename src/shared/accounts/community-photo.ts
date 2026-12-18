/** Only accept a bounded JPEG with a valid frame header, as produced by the avatar canvas. */
export function validCommunityPhoto(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 180000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value))
    return false;
  try {
    const bytes = atob(value);
    const get = (index: number) => bytes.charCodeAt(index);
    const short = (index: number) => (get(index) << 8) | get(index + 1);
    if (bytes.length < 24 || short(0) !== 0xffd8 || short(bytes.length - 2) !== 0xffd9)
      return false;
    let frame = false;
    for (let offset = 2; offset + 4 < bytes.length; ) {
      if (get(offset++) !== 0xff) return false;
      while (get(offset) === 0xff) offset++;
      const marker = get(offset++);
      const length = short(offset);
      if (length < 2 || offset + length > bytes.length - 2) return false;
      // Do not accept GPS/EXIF, IPTC, or text comments from a direct upload.
      if (marker === 0xe1 || marker === 0xed || marker === 0xfe) return false;
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        const height = short(offset + 3),
          width = short(offset + 5);
        if (
          frame ||
          length < 8 ||
          get(offset + 2) !== 8 ||
          height < 1 ||
          width < 1 ||
          height > 256 ||
          width > 256
        )
          return false;
        frame = true;
      }
      if (marker === 0xda) return frame && length >= 6;
      offset += length;
    }
  } catch {
    /* Invalid base64 or malformed bytes. */
  }
  return false;
}
