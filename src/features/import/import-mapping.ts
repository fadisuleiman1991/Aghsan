import { isValidNodeMediaReference } from "../../domain/trees/example-media";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { Node, Property } from "../../domain/trees/model";
import { validateNodes } from "../../domain/trees/model";
import { definitionColumns, type PropertyDefinition } from "../../domain/properties/tree-properties";

/** Text imports use human names for legacy root scalar fields and stable IDs
 * for tree-valued/nested fields, without ambiguity across branches. */
export function importTemplatePropertyReferences(definitions: PropertyDefinition[], language?: string) {
  const roots = new Set(definitions.map(({ id }) => id));
  const columns = definitionColumns(definitions, "", language);
  const ids = new Set(columns.map(({ definition }) => definition.id));
  const safe = (value: string) => value.trim() === value && !!value && !/[{}\r\n]/.test(value);
  const definitionKey = (d: PropertyDefinition) => "p:" + (roots.has(d.id) && !d.children.length && String(d.type) !== "tree" && d.type !== "heading" && safe(d.name) &&
    (!ids.has(d.name) || d.name === d.id) ? d.name : d.id);
  const writable = new Set<string>();
  function collect(fields: PropertyDefinition[]) {
    for (const field of fields) {
      if (!field.readOnly && field.type !== "heading") writable.add(field.id);
      collect(field.children);
    }
  }
  collect(definitions);
  return {
    definitionKey,
    references: columns.flatMap(({ definition, label }) => {
      const key = definitionKey(definition);
      return writable.has(definition.id) && safe(key.slice(2)) ? [{ key, label }] : [];
    }),
  };
}
export type ImportMapping = {
  name: string;
  id: string;
  parentId: string;
  kind: string;
  description: string;
  color: string;
  image: string;
  depth: string;
  properties: string[];
  categoryValue: string;
  itemValue: string;
};
export type ImportSettings = {
  useMetadata: boolean;
  template: string;
  indent: number;
  headerRow: number;
  documentColumns: number;
  headingSize: number;
  rtl: boolean;
  mapping: ImportMapping | null;
};
export const defaultImportSettings: ImportSettings = {
  useMetadata: true,
  template: "{{name}}",
  indent: 4,
  headerRow: 1,
  documentColumns: 2,
  headingSize: 14,
  rtl: true,
  mapping: null,
};
export const importFields = [
  "name",
  "id",
  "parentId",
  "kind",
  "description",
  "color",
  "image",
  "depth",
] as const;
const aliases: Record<(typeof importFields)[number], string[]> = {
  name: ["__name", "name", "الاسم", "اسم", "Name", "Titel"],
  id: ["__id", "id", "المعرف", "المعرّف", "ID"],
  parentId: ["__parent", "parentId", "parent", "الأصل", "الاصل", "Parent", "Übergeordnet"],
  kind: ["__kind", "kind", "التمثيل", "نوع", "type", "Representation", "Darstellung"],
  description: ["__description", "description", "الوصف", "Description", "Beschreibung"],
  color: ["__color", "color", "اللون", "Color", "Farbe"],
  image: ["__image", "image", "الصورة", "Image", "Bild"],
  depth: ["depth", "level", "العمق", "المستوى", "Tiefe", "Ebene"],
};
export function detectMapping(columns: string[]): ImportMapping {
  const match = (field: (typeof importFields)[number]) =>
    aliases[field]
      .map((a) => columns.find((c) => c.toLocaleLowerCase() === a.toLocaleLowerCase()))
      .find(Boolean) || "";
  const result = Object.fromEntries(
    importFields.map((k) => [k, match(k)]),
  ) as unknown as ImportMapping;
  if (!result.name) result.name = columns.find((c) => !c.startsWith("__") && c !== "props") || "";
  const used = new Set(importFields.map((k) => result[k]));
  return {
    ...result,
    categoryValue: "category",
    itemValue: "item",
    properties: columns.filter(
      (c) => !used.has(c) && !c.startsWith("__") && !["props", "order", "done"].includes(c),
    ),
  };
}
export function normalizeImage(raw: string, origin: string) {
  if (!raw) return "";
  try {
    const url = new URL(raw, origin);
    if (url.origin === origin && isValidNodeMediaReference(url.pathname + url.search))
      return url.pathname + url.search;
  } catch {}
  return "";
}
export function recordsToNodes(
  records: Record<string, unknown>[],
  mapping: ImportMapping,
  origin: string,
  warnings: string[] = [],
  images: Record<string, string> = {},
): Node[] {
  const text = (row: Record<string, unknown>, key: string) =>
    key && row[key] != null
      ? typeof row[key] === "object"
        ? JSON.stringify(row[key])
        : String(row[key])
      : "";
  const rows = records.filter((r) => text(r, mapping.name).trim());
  if (!rows.length) throw Error(messages.importNameFieldRequired);
  const ids = new Map<string, string>(),
    names = new Map<string, string | null>();
  const nodes: Node[] = rows.map((r, i) => {
    const sourceId = text(r, mapping.id),
      id = sourceId || crypto.randomUUID();
    if (ids.has(id)) throw Error(messages.duplicateImportedIds);
    ids.set(id, id);
    const name = text(r, mapping.name).trim();
    names.set(name, names.has(name) ? null : id);
    const props: Property[] = mapping.properties
      .filter((k) => r[k] !== undefined && r[k] !== null)
      .map((k) => ({
        id: k.startsWith("p:") ? k.slice(2) : crypto.randomUUID(),
        name: k.startsWith("p:") ? k.slice(2) : k,
        value: text(r, k).slice(0, 10000),
        children: [],
      }));
    const rawImage = text(r, mapping.image),
      image = normalizeImage(rawImage, origin);
    if (
      rawImage &&
      !image &&
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(rawImage)
    ) {
      images[id] = rawImage;
    } else if (rawImage && !image) {
      props.push({
        id: crypto.randomUUID(),
        name: "Imported image",
        value: rawImage.slice(0, 10000),
        children: [],
      });
      warnings.push(messages.anExternalImageCouldNotBeLinked);
    }
    const kind = text(r, mapping.kind).trim().toLocaleLowerCase();
    const category = [
      mapping.categoryValue,
      "category",
      messages.category,
      "class",
      "folder",
      "kategorie",
    ]
      .map((v) => v.toLocaleLowerCase())
      .includes(kind);
    return {
      id,
      parentId: null,
      kind: category ? "category" : "item",
      name: name.slice(0, 200),
      description: (text(r, mapping.description) || (name.length > 200 ? name : "")).slice(
        0,
        20000,
      ),
      color: /^#[0-9a-f]{6}$/i.test(text(r, mapping.color))
        ? text(r, mapping.color)
        : dataColors.node,
      image,
      props,
      order: i,
      done: false,
    };
  });
  const depthStack: string[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i],
      r = rows[i];
    if (mapping.parentId) {
      const parent = text(r, mapping.parentId);
      if (parent) {
        const found = ids.get(parent) || names.get(parent);
        if (found) n.parentId = found;
        else warnings.push(messages.importParentMissingOrAmbiguous + n.name);
      }
    } else if (mapping.depth) {
      const raw = Number(text(r, mapping.depth));
      const depth = Number.isFinite(raw)
        ? Math.max(0, Math.min(Math.floor(raw), depthStack.length))
        : 0;
      n.parentId = depth ? depthStack[depth - 1] || null : null;
      depthStack.length = depth;
      depthStack.push(n.id);
    }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const explicitKind = !!mapping.kind;
  for (const n of nodes) {
    if (n.parentId) {
      const parent = byId.get(n.parentId)!;
      if (!explicitKind || n.kind === "category") {
        if (parent.kind === "item") {
          parent.kind = "category";
          if (explicitKind) warnings.push(messages.aParentWasConvertedIntoACategory);
        }
      }
    }
  }
  const pending = nodes.filter((n) => n.kind === "category"),
    seen = new Set<string>();
  while (pending.length) {
    const current = pending.pop()!;
    if (seen.has(current.id)) continue;
    seen.add(current.id);
    const parent = current.parentId ? byId.get(current.parentId) : null;
    if (!parent) continue;
    if (parent.kind === "item") {
      parent.kind = "category";
      warnings.push(messages.aParentWasConvertedIntoACategory);
    }
    pending.push(parent);
  }
  return validateNodes(nodes);
}
// Delimiter-based templates, never executable expressions or user-supplied regex.
export function parseTemplate(text: string, template: string): Record<string, string> {
  const matches = [...template.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)];
  if (!matches.length || matches.length > 30) throw Error(messages.importUseSeparatedFields);
  const result: Record<string, string> = {};
  let cursor = 0;
  const prefix = template.slice(0, matches[0].index);
  if (!text.startsWith(prefix)) return { name: text };
  cursor = prefix.length;
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i],
      end = match.index! + match[0].length;
    const delimiter = template.slice(
      end,
      i + 1 < matches.length ? matches[i + 1].index : undefined,
    );
    if (i + 1 < matches.length && !delimiter) throw Error(messages.importSeparateProperties);
    const next = delimiter ? text.indexOf(delimiter, cursor) : text.length;
    if (next < 0) return { name: text };
    result[match[1]] = text.slice(cursor, next);
    cursor = next + delimiter.length;
  }
  return result;
}
