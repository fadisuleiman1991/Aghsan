import { dictionary, messages } from "../translations";
import { isLanguage } from "./locales";
import type { Language } from "./locales";
// These legacy diagnostic strings carry a user-supplied name after a known
// prefix. Translate the prefix only; the user’s content stays unchanged.
const messagePrefixes = [
  messages.importParentMissingOrAmbiguous,
  messages.spreadsheetParentMissing,
];

export function translateText(
  text: string,
  language: Language = "ar",
  values: unknown[] = [],
) {
  const lang = isLanguage(language) ? language : "ar";
  const prefix = lang === "ar" ? undefined : messagePrefixes.find((key) => text.startsWith(key));
  if (prefix) return dictionary[prefix][lang] + text.slice(prefix.length);
  const translated = lang === "ar"
    ? text
    : dictionary[text]?.[lang] ?? text;
  return translated
    .replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? ""))
    .replaceAll("\\n", "\n");
}
