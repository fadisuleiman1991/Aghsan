import { messages } from "../../shared/i18n/translations";

export type NameVariants = Record<string, string>;
export type LocalizedLibraryName = { source: string; variants: NameVariants };
export type LibraryNameItem = { name: string; localizedName?: LocalizedLibraryName };

export function validateNameVariants(value: unknown): NameVariants {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error(messages.invalidNameTranslations);
  const variants = Object.entries(value);
  if (variants.length > 40 || variants.some(([code, name]) =>
    !/^[a-z]{2,8}(?:-[a-zA-Z0-9]{1,8}){0,6}$/.test(code) ||
    typeof name !== "string" || name.length > 200))
    throw Error(messages.invalidNameTranslations);
  return Object.fromEntries(variants.flatMap(([code, name]) => name.trim() ? [[code, name.trim()]] : []));
}

export function libraryName(item: LibraryNameItem, language: string) {
  const local = item.localizedName;
  return local?.source === item.name && Object.hasOwn(local.variants, language)
    ? local.variants[language] || item.name
    : item.name;
}

export function matchesLibraryName(item: LibraryNameItem, language: string, search: string) {
  const query = search.toLocaleLowerCase();
  return [item.name, libraryName(item, language)].some((name) => name.toLocaleLowerCase().includes(query));
}
