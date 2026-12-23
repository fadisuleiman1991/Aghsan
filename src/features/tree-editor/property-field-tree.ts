import { findTranslation } from "../../domain/trees/manual-data-translations";
import { propertyPresentationDefinitions } from "../../domain/properties/property-tree";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { columnGroupNames, tableColumnGroup, tableColumnGroups, type TableColumnGroup } from "./table-column-groups";

export type PropertyFieldChoice = { key: string; label: string };
export type PropertyFieldNode<T extends PropertyFieldChoice> = {
  /** Stable row identity. Ancestors without an available field remain structural. */
  key: string;
  name: string;
  label: string;
  field?: T;
  heading?:boolean;
  children: PropertyFieldNode<T>[];
};
export type PropertyFieldGroup<T extends PropertyFieldChoice> = {
  id: TableColumnGroup;
  label: string;
  fields: PropertyFieldNode<T>[];
};

/** A field tree is a projection of the schema, not a second schema or a second
 * set of view permissions. Each selectable occurrence carries its original key. */
export function propertyFieldTree<T extends PropertyFieldChoice>(
  fields: readonly T[], definitions: readonly PropertyDefinition[], language?: string,
  definitionKey: (definition: PropertyDefinition) => string = (definition) => "p:" + definition.id,
): PropertyFieldNode<T>[] {
  const available = new Map(fields.map(field => [field.key, field]));
  const consumed = new Set<string>();
  function branch(definition: PropertyDefinition, prefix: string): PropertyFieldNode<T> | null {
    const key = definitionKey(definition);
    // A caller can use source column names rather than p: IDs. Avoid rendering
    // a duplicate selectable occurrence if a source header cannot disambiguate.
    const candidate = !consumed.has(key) ? available.get(key) : undefined;
    const field = definition.type === "heading" ? undefined : candidate;
    if (candidate) consumed.add(key);
    const name = (language && findTranslation(definition.dataTranslations, definition.name, language)) || definition.name;
    const label = prefix ? prefix + " / " + name : name;
    const children = definition.children.flatMap(child => {
      const node = branch(child, label);
      return node ? [node] : [];
    });
    if (!field && !children.length && !(candidate && definition.type === "heading")) return null;
    return { key: field?.key ?? "ancestor:" + definition.id, name, label: field?.label ?? label, field, ...(definition.type==="heading"?{heading:true}:{}), children };
  }
  const nested = propertyPresentationDefinitions(definitions).flatMap(definition => {
    const node = branch(definition, "");
    return node ? [node] : [];
  });
  // Retain original ordering for unknown/ordinary columns. Only proven schema
  // ancestors are hierarchical; never split arbitrary user-authored names.
  return [...nested, ...fields.filter(field => !consumed.has(field.key)).map(field => ({
    key: field.key, name: field.label, label: field.label, field, children: [],
  }))];
}

/** The four common field groups shared by table/cards/transfers/expressions. */
export function groupedPropertyFields<T extends PropertyFieldChoice>(
  fields: readonly T[], definitions: readonly PropertyDefinition[], t: (message: string) => string,
  appManaged = false, language?: string,
  definitionKey: (definition: PropertyDefinition) => string = (definition) => "p:" + definition.id,
): PropertyFieldGroup<T>[] {
  const grouped = new Map(tableColumnGroups.map(id => [id, [] as PropertyFieldNode<T>[]]));
  const definitionKeys = new Set<string>();
  function collect(defs: readonly PropertyDefinition[]) {
    for (const definition of defs) { definitionKeys.add(definitionKey(definition)); collect(definition.children); }
  }
  collect(definitions);
  const schemaFields = fields.filter(field => definitionKeys.has(field.key));
  grouped.get(appManaged ? "treeType" : "custom")!.push(...propertyFieldTree(schemaFields, definitions, language, definitionKey));
  for (const field of fields) if (!definitionKeys.has(field.key)) {
    grouped.get(tableColumnGroup(field.key, appManaged))!.push({
      key: field.key, name: field.label, label: field.label, field, children: [],
    });
  }
  return tableColumnGroups.map(id => ({ id, label: t(columnGroupNames[id]), fields: grouped.get(id)! }));
}

export function selectablePropertyFields<T extends PropertyFieldChoice>(nodes: readonly PropertyFieldNode<T>[]): T[] {
  return nodes.flatMap(node => [...(node.field ? [node.field] : []), ...selectablePropertyFields(node.children)]);
}

/** Archive exports have explicit parent identities from each selected schema.
 * Missing ancestors are not fabricated, and malformed/cyclic ancestry is ignored. */
export function fieldsWithParentKeys<T extends PropertyFieldChoice>(fields: readonly T[], parents: Readonly<Record<string, string | null>>, ancestorLabels?: Readonly<Record<string, string>>): PropertyFieldNode<T>[] {
  const byKey = new Map(fields.map(field => [field.key, field]));
  const known = new Map(fields.map(field => [field.key, field.label]));
  for (const field of fields) {
    const seen = new Set([field.key]);
    let key = parents[field.key];
    while (key && !seen.has(key) && (byKey.has(key) || ancestorLabels?.[key])) {
      seen.add(key);
      if (!known.has(key)) known.set(key, ancestorLabels![key]);
      key = parents[key];
    }
  }
  const parentOf = (key: string) => {
    const parent = parents[key];
    if (!parent || !known.has(parent)) return null;
    const visited = new Set([key]);
    let next: string | null | undefined = parent;
    while (next && known.has(next)) {
      if (visited.has(next)) return null;
      visited.add(next); next = parents[next];
    }
    return parent;
  };
  const nodes = new Map([...known].map(([key,label]) => {
    const parent = parentOf(key);
    const prefix = parent ? known.get(parent)! + " / " : "";
    const name = prefix && label.startsWith(prefix) ? label.slice(prefix.length) : label;
    const field = byKey.get(key);
    return [key, { key, name, label, ...(field ? {field} : {}), children: [] } as PropertyFieldNode<T>];
  }));
  const roots: PropertyFieldNode<T>[] = [];
  for (const [key, node] of nodes) {
    const parent = parentOf(key);
    if (parent) nodes.get(parent)!.children.push(node); else roots.push(node);
  }
  return roots;
}
