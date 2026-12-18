import { catalog } from "./translations";

export type LanguagePack = {
  code: string;
  name: string;
  direction: "ltr" | "rtl";
  messages: Record<string, string>;
  data?: Record<string, string>;
};

export const languagePackLimits = {
  packs: 6,
  bytes: 250_000,
  dataKeys: 400,
  textChars: 10_000,
} as const;

export const languagePackKeyPrefix = "language-pack:";

export function canonicalLanguagePackCode(value: unknown): string | null {
  if (
    typeof value !== "string" ||
    value.length > 35 ||
    !/^[a-z]{2,8}(?:-[a-z0-9]{2,8})*$/i.test(value)
  )
    return null;
  try {
    const [code] = Intl.getCanonicalLocales(value);
    return code && !["ar", "en", "de"].includes(code) ? code : null;
  } catch {
    return null;
  }
}

function plainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

function safeKey(key: string) {
  return key !== "__proto__" && key !== "constructor" && key !== "prototype";
}

function validText(value: unknown): value is string {
  return (
    typeof value === "string" && value.length <= languagePackLimits.textChars && !!value.trim()
  );
}

function placeholders(text: string) {
  return (text.match(/\{\d+\}/g) || []).sort().join(",");
}

export function validateLanguagePackData(value: unknown): Record<string, string> | null {
  if (!plainObject(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > languagePackLimits.dataKeys) return null;
  const safe: Record<string, string> = Object.create(null);
  for (const [source, text] of entries) {
    if (!safeKey(source) || !validText(source) || !validText(text)) return null;
    safe[source] = text;
  }
  return new TextEncoder().encode(JSON.stringify(safe)).byteLength <= languagePackLimits.bytes
    ? safe
    : null;
}

export function validateLanguagePack(value: unknown): LanguagePack | null {
  if (
    !plainObject(value) ||
    Object.keys(value).some(
      (key) => !["code", "name", "direction", "messages", "data"].includes(key),
    )
  )
    return null;
  const code = canonicalLanguagePackCode(value.code);
  if (
    !code ||
    typeof value.name !== "string" ||
    value.name.length > 100 ||
    !value.name.trim() ||
    (value.direction !== "rtl" && value.direction !== "ltr") ||
    !plainObject(value.messages)
  )
    return null;
  const localized: Record<string, string> = Object.create(null);
  for (const [key, text] of Object.entries(value.messages)) {
    if (!safeKey(key) || !Object.hasOwn(catalog, key) || !validText(text)) return null;
    const source = catalog[key as keyof typeof catalog];
    if (!Object.values(source).some((entry) => placeholders(text) === placeholders(entry)))
      return null;
    localized[key] = text;
  }
  const pack: LanguagePack = {
    code,
    name: value.name.trim(),
    direction: value.direction,
    messages: localized,
  };
  if (Object.hasOwn(value, "data")) {
    const data = validateLanguagePackData(value.data);
    if (!data) return null;
    pack.data = data;
  }
  return new TextEncoder().encode(JSON.stringify(pack)).byteLength <= languagePackLimits.bytes
    ? pack
    : null;
}
