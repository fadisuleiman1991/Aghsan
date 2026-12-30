import {foldSearchText} from "../filtering/search-text";
import type { Node } from "./model";

/** Shared index for one immutable node array, reused by the tree and its views. */
type Index = { byId: Map<string, Node>; byParent: Map<string | null, Node[]> };
const indexes = new WeakMap<readonly Node[], Index>();
export function nodeIndex(nodes: readonly Node[]): Index {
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
  nodes: readonly Node[],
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
/** Absolute structural depth, independent of display scope, sorting and shortcuts.
 * Use the same root-zero convention as flatten, without sorting siblings or
 * walking shortcut targets; do not persist a stale value. */
const depths = new WeakMap<readonly Node[], ReadonlyMap<string, number>>();
export function nodeDepths(nodes: readonly Node[]): ReadonlyMap<string, number> {
  let index = depths.get(nodes);
  if (!index) {
    const children = new Map<string|null, string[]>();
    for (const {id,parentId} of nodes) {
      const siblings = children.get(parentId) ?? [];
      siblings.push(id);
      children.set(parentId,siblings);
    }
    const result = new Map<string,number>();
    const pending = (children.get(null) ?? []).map(id=>({id,depth:0}));
    while (pending.length) {
      const {id,depth} = pending.pop()!;
      if (result.has(id)) continue;
      result.set(id,depth);
      for (const child of children.get(id) ?? []) pending.push({id:child,depth:depth+1});
    }
    index = result;
    depths.set(nodes,index);
  }
  return index;
}
export function nodeDepthValue(depths: ReadonlyMap<string, number>, id: string): string {
  const depth = depths.get(id);
  return depth === undefined ? "" : String(depth);
}
/** One-based structural path (e.g. 2.3.1) of each node in the complete
 * authorized tree, independent of display scope, sorting, and shortcuts.
 * Reuse the canonical preorder/sibling ordering and cache immutable inputs. */
const positions = new WeakMap<readonly Node[], ReadonlyMap<string, string>>();
export function nodePositions(nodes: readonly Node[]): ReadonlyMap<string, string> {
  let index = positions.get(nodes);
  if (!index) {
    const paths = new Map<string,string>();
    const siblingOrdinals = new Map<string|null,number>();
    for (const {node} of flatten(nodes)) {
      const ordinal = (siblingOrdinals.get(node.parentId) ?? 0) + 1;
      siblingOrdinals.set(node.parentId, ordinal);
      const parent = node.parentId === null ? "" : paths.get(node.parentId) ?? "";
      paths.set(node.id, parent ? parent + "." + ordinal : String(ordinal));
    }
    index = paths;
    positions.set(nodes, index);
  }
  return index;
}
export function nodePositionValue(positions: ReadonlyMap<string, string>, id: string): string {
  return positions.get(id) ?? "";
}
/** Compare ordinal components rather than decimal values or locale punctuation. */
export function compareNodePositions(a: string, b: string): number {
  if (!a || !b) return a ? 1 : b ? -1 : 0;
  const left = a.split("."), right = b.split(".");
  for (let i=0; i<Math.min(left.length,right.length); i++) {
    const difference=Number(left[i])-Number(right[i]);
    if (difference) return difference;
  }
  return left.length-right.length;
}
export function visibleOutline(
  nodes: Node[],
  scope: string | null,
  expanded: Set<string>,
  query = "",
) {
  const index = nodeIndex(nodes);
  let keep: Set<string> | null = null;
  const needle=foldSearchText(query);
  if (needle) {
    keep = new Set();
    for (const n of nodes)
      if (
        foldSearchText(n.name + " " + n.description + " " + JSON.stringify(n.props)).includes(needle)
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
