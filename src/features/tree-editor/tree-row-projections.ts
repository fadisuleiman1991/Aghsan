import { flatten, type Node } from "../../domain/trees/model";
import { groupShortcutRows, type ShortcutViewRow } from "../../domain/trees/node-shortcuts";
import { matchingAncestorIds } from "./tree-search";

type TreeRow = { node: Node; depth: number };
type Matches = (node: Node) => boolean;

/** Project matched favorites beneath their nearest visible favorite ancestor. */
export function projectFavoriteRows(rows: readonly TreeRow[], matches: Matches): ShortcutViewRow[] {
  const nearest = new Map<string, { id: string; depth: number } | undefined>();
  return rows.flatMap(({ node }) => {
    const parent = node.parentId ? nearest.get(node.parentId) : undefined;
    if (!matches(node)) {
      nearest.set(node.id, parent);
      return [];
    }
    const depth = parent ? parent.depth + 1 : 0;
    nearest.set(node.id, { id: node.id, depth });
    return [{ node, depth, parentId: parent?.id ?? null }];
  });
}

/** Shortcut groups are display-only and do not change the stored parents. */
export function projectShortcutRows(
  nodes: Node[],
  matches: Matches,
  grouped: boolean,
): ShortcutViewRow[] {
  const matching = flatten(nodes)
    .filter(({ node }) => matches(node))
    .map(({ node }) => node);
  return grouped
    ? groupShortcutRows(nodes, matching)
    : matching.map((node) => ({ node, depth: 0, parentId: null }));
}

export function projectSearchOutline(
  nodes: Node[],
  rows: readonly TreeRow[],
  matches: Matches,
): TreeRow[] {
  const keep = matchingAncestorIds(nodes, rows, matches);
  return rows.filter(({ node }) => keep.has(node.id));
}

/** Ordinary filtered exports keep the actual ancestry, including above the displayed scope. */
export function projectFilteredExport(
  nodes: Node[],
  rows: readonly TreeRow[],
  matches: Matches,
): Node[] {
  const keep = matchingAncestorIds(nodes, rows, matches);
  return nodes
    .filter((node) => keep.has(node.id))
    .map((node) => ({
      ...node,
      parentId: node.parentId && keep.has(node.parentId) ? node.parentId : null,
    }));
}
