import { definitionColumns, type PropertyDefinition } from "../../domain/properties/tree-properties";
import { propertyFieldTree } from "../tree-editor/property-field-tree";

/** Resolve actual source headers to schema identities, when Aghsan supplied a
 * schema. A column's exact name remains its import-mapping key. Never infer a
 * hierarchy merely from slash characters in unrelated spreadsheet headings. */
export function importPropertyFieldTree(
  columns: readonly string[], definitions: readonly PropertyDefinition[], mappedGeneral: readonly string[], language?: string,
) {
  const fields = columns.filter(column => !column.startsWith("__")).map(column => ({ key: column, label: column }));
  const headers = new Set(fields.map(field => field.key));
  const general = new Set(mappedGeneral.filter(Boolean));
  const candidates = new Map<string, Set<string>>();
  const locales = new Set<string | undefined>([undefined, language, "ar", "en", "de"]);
  for (const { definition } of definitionColumns([...definitions])) {
    for (const translated of definition.dataTranslations ?? []) {
      for (const code of Object.keys(translated.values)) if (locales.size < 45) locales.add(code);
    }
  }
  for (const locale of locales) {
    for (const { definition, label } of definitionColumns([...definitions], "", locale)) {
      if (!headers.has(label) || general.has(label)) continue;
      const ids = candidates.get(label) ?? new Set<string>();
      ids.add(definition.id); candidates.set(label, ids);
    }
  }
  const keys = new Map<string, string>();
  // Explicit field IDs take precedence over presentation labels.
  for (const { definition, key } of definitionColumns([...definitions]))
    if (headers.has(key)) keys.set(definition.id, key);
  for (const column of columns) {
    const ids = candidates.get(column);
    if (ids?.size !== 1) continue;
    const [id] = ids;
    if (!keys.has(id)) keys.set(id, column);
  }
  return propertyFieldTree(fields, definitions, language,
    definition => keys.get(definition.id) ?? "\0ancestor:" + definition.id);
}
