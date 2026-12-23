import type { Node } from "./model";

/** Shared index for one immutable node array, reused by the tree and its views. */
type Index = { byId: Map<string, Node>; byParent: Map<string | null, Node[]> };
const indexes = new WeakMap<Node[], Index>();
export function nodeIndex(nodes: Node[]): Index {
  let index = indexes.get(nodes);
  if (index) return index;
  const byId = new Map<string, Node>(),
    byParent = new Map<string | null, Node[]>();
  for (const n of nodes) {
    byId.set(n.id, n);
    const siblings = byParent.get(n.parentId) || [];
    siblings.push(n);
    byParent.set(n.parentId, siblings);
  }
  for (const siblings of byParent.values()) {
    const manual = siblings.some((node) => node.preserveSiblingOrder);
    siblings.sort((a, b) =>
      (manual ? 0 : Number(a.kind === "item") - Number(b.kind === "item")) ||
      a.order - b.order || a.name.localeCompare(b.name),
    );
  }
  index = { byId, byParent };
  indexes.set(nodes, index);
  return index;
}
export function children(nodes: Node[], parentId: string | null) {
  return nodeIndex(nodes).byParent.get(parentId) || [];
}
export function descendants(nodes: Node[], id: string) {
  const result = new Set<string>(),
    stack = [id];
  const index = nodeIndex(nodes);
  while (stack.length) {
    const current = stack.pop()!;
    if (result.has(current)) continue;
    result.add(current);
    for (const n of index.byParent.get(current) || []) stack.push(n.id);
  }
  return result;
}
export function flatten(
  nodes: Node[],
  parent: string | null = null,
  depth = 0,
): { node: Node; depth: number }[] {
  const index = nodeIndex(nodes),
    result: { node: Node; depth: number }[] = [],
    stack = (index.byParent.get(parent) || [])
      .slice()
      .reverse()
      .map((node) => ({ node, depth }));
  const seen = new Set<string>();
  while (stack.length) {
    const row = stack.pop()!;
    if (seen.has(row.node.id)) continue;
    seen.add(row.node.id);
    result.push(row);
    const list = index.byParent.get(row.node.id) || [];
    for (let i = list.length - 1; i >= 0; i--) stack.push({ node: list[i], depth: row.depth + 1 });
  }
  return result;
}
export function visibleOutline(
  nodes: Node[],
  scope: string | null,
  expanded: Set<string>,
  query = "",
) {
  const index = nodeIndex(nodes);
  let keep: Set<string> | null = null;
  if (query) {
    keep = new Set();
    for (const n of nodes)
      if (
        (n.name + " " + n.description + " " + JSON.stringify(n.props))
          .toLowerCase()
          .includes(query.toLowerCase())
      ) {
        let id: string | null = n.id;
        while (id && !keep.has(id)) {
          keep.add(id);
          id = index.byId.get(id)?.parentId || null;
        }
      }
  }
  const result: { node: Node; depth: number }[] = [],
    stack = children(nodes, scope)
      .slice()
      .reverse()
      .map((node) => ({ node, depth: 0 }));
  while (stack.length) {
    const row = stack.pop()!;
    if (keep && !keep.has(row.node.id)) continue;
    result.push(row);
    if (query || expanded.has(row.node.id)) {
      const list = children(nodes, row.node.id);
      for (let i = list.length - 1; i >= 0; i--)
        stack.push({ node: list[i], depth: row.depth + 1 });
    }
  }
  return result;
}
export function nodePath(nodes: Node[], id: string | null): Node[] {
  const index = nodeIndex(nodes),
    path: Node[] = [],
    seen = new Set<string>();
  let node = id ? index.byId.get(id) : undefined;
  while (node && !seen.has(node.id)) {
    path.push(node);
    seen.add(node.id);
    node = node.parentId ? index.byId.get(node.parentId) : undefined;
  }
  return path.reverse();
}
