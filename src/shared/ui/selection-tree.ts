import type { PropertyFieldChoice, PropertyFieldNode } from "../../features/tree-editor/property-field-tree";

export type SelectionTreeEntry = {
  key: string;
  parent: string | null;
  name: string;
  /** Omit the value for structural folders, never for a disabled option. */
  value?: string;
};

/** Build the same branch model as the property picker from explicit identities.
 * Only caller-supplied options may be selected; empty structural folders vanish.
 * Never infer ancestry from labels, which may contain separators or repeat. */
export function selectionTree(entries: readonly SelectionTreeEntry[]): PropertyFieldNode<PropertyFieldChoice>[] {
  const byKey = new Map(entries.map(entry => [entry.key, entry]));
  const known = new Set<string>();
  for (const entry of byKey.values()) if (entry.value !== undefined) {
    let current: SelectionTreeEntry | undefined = entry;
    while (current && !known.has(current.key)) {
      known.add(current.key);
      current = current.parent ? byKey.get(current.parent) : undefined;
    }
  }
  const parents = new Map<string, string | null>();
  for (const key of known) {
    const parent = byKey.get(key)!.parent;
    parents.set(key, parent && known.has(parent) ? parent : null);
  }
  // Break malformed ancestry into a root rather than recurse infinitely.
  const visited = new Set<string>();
  for (const key of known) {
    const chain = new Set<string>();
    let cursor: string | null = key;
    while (cursor && !visited.has(cursor)) {
      if (chain.has(cursor)) {
        parents.set(cursor, null);
        break;
      }
      chain.add(cursor);
      cursor = parents.get(cursor) ?? null;
    }
    for (const member of chain) visited.add(member);
  }
  const nodes = new Map<string, PropertyFieldNode<PropertyFieldChoice>>();
  for (const entry of byKey.values()) if (known.has(entry.key)) {
    nodes.set(entry.key, {
      key: entry.key, name: entry.name, label: entry.name,
      ...(entry.value === undefined ? {} : { field: { key: entry.value, label: entry.name } }),
      children: [],
    });
  }
  const roots: PropertyFieldNode<PropertyFieldChoice>[] = [];
  for (const [key, node] of nodes) {
    const parent = parents.get(key);
    if (parent) nodes.get(parent)!.children.push(node);
    else roots.push(node);
  }
  return roots;
}
