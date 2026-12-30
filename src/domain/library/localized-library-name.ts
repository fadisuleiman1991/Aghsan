import {foldSearchText} from "../filtering/search-text";
import { messages } from "../../shared/i18n/translations";

export type NameVariants = Record<string, string>;
export type LocalizedLibraryName = { source: string; variants: NameVariants };
export type LibraryNameItem = { name: string; localizedName?: LocalizedLibraryName };

export function validateNameVariants(value: unknown): NameVariants {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error(messages.invalidNameTranslations);
  const variants = Object.entries(value);
  if (
    variants.length > 40 ||
    variants.some(
      ([code, name]) =>
        !/^[a-z]{2,8}(?:-[a-zA-Z0-9]{1,8}){0,6}$/.test(code) ||
        typeof name !== "string" ||
        name.length > 200,
    )
  )
    throw Error(messages.invalidNameTranslations);
  return Object.fromEntries(
    variants.flatMap(([code, name]) => (name.trim() ? [[code, name.trim()]] : [])),
  );
}

export function normalizeLocalizedName(
  value: unknown,
  name: string,
  limit = 200,
): LocalizedLibraryName | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const local = value as Partial<LocalizedLibraryName>;
  if (local.source !== name) return;
  const variants = validateNameVariants(local.variants);
  if (Object.values(variants).some((text) => text.length > limit))
    throw Error(messages.invalidNameTranslations);
  if (Object.keys(variants).length) return { source: name, variants };
}

export function updateLocalizedName(
  name: string,
  local: LocalizedLibraryName | undefined,
  code: string,
  value: string,
) {
  const source = name.trim();
  const variants = { ...(local?.source === source ? local.variants : {}) };
  if (value.trim()) variants[code] = value.trim();
  else delete variants[code];
  return Object.keys(variants).length ? { source, variants } : undefined;
}

export function libraryName(item: LibraryNameItem, language: string, fallback = item.name) {
  const local = item.localizedName;
  return local?.source === item.name && Object.hasOwn(local.variants, language)
    ? local.variants[language] || fallback
    : fallback;
}

export function matchesLibraryName(item: LibraryNameItem, language: string, search: string) {
  const query = foldSearchText(search);
  return [item.name, libraryName(item, language)].some((name) =>
    foldSearchText(name).includes(query),
  );
}
