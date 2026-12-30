import { messages } from "../../shared/i18n/translations";
import { children, validateNodes } from "../../domain/trees/model";
import type { Node, Tree } from "../../domain/trees/model";
import { inferDefinitions, mergePropertySchemas } from "../../domain/properties/tree-properties";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
export function importIntoTree(
  tree: Tree,
  incoming: Node[],
  definitions: PropertyDefinition[] | undefined,
  parentId: string | null,
  position: number,
) {
  const clean = validateNodes(incoming);
  if (!clean.length) throw Error(messages.noNodesToImport);
  const parent = parentId ? tree.nodes.find((n) => n.id === parentId) : null;
  if (parentId && !parent) throw Error(messages.parentNotFound);
  const roots = clean.filter((n) => !n.parentId);
  if (parent?.kind === "item" && roots.some((n) => n.kind === "category"))
    throw Error(messages.aCategoryCannotBePlacedUnderAn);
  const ids = new Map(clean.map((n) => [n.id, crypto.randomUUID()]));
  const copied = clean.map((n) => ({
    ...structuredClone(n),
    id: ids.get(n.id)!,
    ...(n.shortcutTo ? { shortcutTo: ids.get(n.shortcutTo) ?? crypto.randomUUID() } : {}),
    parentId: n.parentId ? ids.get(n.parentId)! : parentId,
  }));
  const merged = mergePropertySchemas(
    tree.propertyDefinitions || inferDefinitions(tree.nodes),
    definitions || inferDefinitions(clean),
    copied,
  );
  const sourceRoots = children(merged.nodes, parentId),
    siblings = children(tree.nodes, parentId).map((n) => ({ ...n }));
  const index = Math.max(0, Math.min(Math.floor(position) || 0, siblings.length));
  const ordered = [...siblings.slice(0, index), ...sourceRoots, ...siblings.slice(index)];
  if (!ordered.some((node) => node.preserveSiblingOrder))
    ordered.sort((a, b) => Number(a.kind === "item") - Number(b.kind === "item"));
  const ranks = new Map(ordered.map((n, i) => [n.id, i]));
  const nodes = [
    ...tree.nodes.map((n) => (ranks.has(n.id) ? { ...n, order: ranks.get(n.id)! } : n)),
    ...merged.nodes.map((n) => (ranks.has(n.id) ? { ...n, order: ranks.get(n.id)! } : n)),
  ];
  return {
    nodes: validateNodes(nodes),
    propertyDefinitions: merged.propertyDefinitions,
    idMap: ids,
    propertyMap: merged.propertyMap,
    roots: sourceRoots.map((n) => n.id),
  };
}
