import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";

export type TreeTextVariants = Record<string, string>;
export type TreeTextTranslation = { source: string; values: TreeTextVariants };
export const maxTreeTranslationEntries = 400;
export const maxTreeTranslationValueLength = 40000;

export function validateTreeTextTranslations(value: unknown): TreeTextTranslation[] {
  if (!Array.isArray(value) || value.length > maxTreeTranslationEntries)
    throw Error(messages.treeTranslateInvalid);
  const seen = new Set<string>();
  return value.map((entry) => {
    const source = typeof entry?.source === "string" ? entry.source.trim() : "";
    const raw = entry?.values;
    if (
      !source ||
      source.length > 20000 ||
      seen.has(source) ||
      !raw ||
      typeof raw !== "object" ||
      Array.isArray(raw)
    )
      throw Error(messages.treeTranslateInvalid);
    seen.add(source);
    const values: TreeTextVariants = {};
    const codes = Object.keys(raw);
    if (
      codes.length > 40 ||
      codes.some((code) => !/^[a-z]{2,8}(?:-[a-zA-Z0-9]{1,8}){0,6}$/.test(code))
    )
      throw Error(messages.treeTranslateInvalid);
    for (const language of codes) {
      const translation: unknown = raw[language];
      if (typeof translation !== "string" || translation.length > maxTreeTranslationValueLength)
        throw Error(messages.treeTranslateInvalid);
      if (translation.trim()) values[language] = translation.trim();
    }
    return { source, values };
  });
}

const indexes = new WeakMap<TreeTextTranslation[], Map<string, TreeTextVariants>>();

export function translatedTreeText(
  node: Node,
  source: string,
  language: string,
  dictionary?: Readonly<Record<string, string>>,
): string {
  const translations = node.dataTranslations;
  const fallback =
    dictionary && Object.hasOwn(dictionary, source.trim())
      ? dictionary[source.trim()] || source
      : source;
  if (!translations?.length) return fallback;
  let index = indexes.get(translations);
  if (!index) {
    index = new Map(translations.map((entry) => [entry.source, entry.values]));
    indexes.set(translations, index);
  }
  const values = index.get(source.trim());
  return values && Object.hasOwn(values, language) ? values[language] || fallback : fallback;
}
