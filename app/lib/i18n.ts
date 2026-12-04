import { dictionary } from "../translations";
import { isLanguage } from "./locales";
import type { Language } from "./locales";
export function translateText(
  text: string,
  language: Language = "ar",
  values: unknown[] = [],
) {
  const lang = isLanguage(language) ? language : "ar";
  const translated = lang === "ar" ? text : dictionary[text]?.[lang] || text;
  return translated
    .replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? ""))
    .replaceAll("\\n", "\n");
}
