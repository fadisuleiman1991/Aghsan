const prefix = "aghsan-source:";

export function systemSourceReference(path: string) {
  return prefix + encodeURIComponent(path);
}

export function systemSourcePath(value: string) {
  if (!value.startsWith(prefix)) return null;
  try {
    return decodeURIComponent(value.slice(prefix.length));
  } catch {
    return "";
  }
}
