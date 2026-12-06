import { messages } from "../../shared/i18n/translations";
import { supportedLanguages } from "../../shared/i18n/locales";
import type { Language } from "../../shared/i18n/locales";
import type { Node } from "./model";

export type TreeTextVariants = Partial<Record<Language, string>>;
export type TreeTextTranslation = { source: string; values: TreeTextVariants };
export const maxTreeTranslationEntries = 400;
export const maxTreeTranslationValueLength = 40000;

export function validateTreeTextTranslations(value: unknown): TreeTextTranslation[] {
  if (!Array.isArray(value) || value.length > maxTreeTranslationEntries) throw Error(messages.treeTranslateInvalid);
  const seen = new Set<string>();
  return value.map((entry) => {
    const source = typeof entry?.source === "string" ? entry.source.trim() : "";
    const raw = entry?.values;
    if (!source || source.length > 20000 || seen.has(source) || !raw || typeof raw !== "object" || Array.isArray(raw))
      throw Error(messages.treeTranslateInvalid);
    seen.add(source);
    const values: TreeTextVariants = {};
    for (const language of supportedLanguages) {
      if (!Object.hasOwn(raw, language)) continue;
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
  node: Node, source: string, language: string, dictionary?: Readonly<Record<string, string>>,
): string {
  if (dictionary) return Object.hasOwn(dictionary, source.trim()) ? dictionary[source.trim()] || source : source;
  const translations = node.dataTranslations;
  if (!translations?.length || !supportedLanguages.includes(language as Language)) return source;
  let index = indexes.get(translations);
  if (!index) {
    index = new Map(translations.map((entry) => [entry.source, entry.values]));
    indexes.set(translations, index);
  }
  return index.get(source.trim())?.[language as Language] || source;
}
