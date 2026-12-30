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

/** Display-only hierarchy of matches. Sort within each projected sibling group,
 * never move canonical nodes or split a visible ancestor from its descendants. */
export function projectFilteredHierarchy(
  rows: readonly TreeRow[],
  matches: Matches,
  compare?: (a: Node, b: Node) => number,
): ShortcutViewRow[] {
  const projected = projectFavoriteRows(rows, matches);
  if (!compare) return projected;
  return orderedSiblingRows(projected, compare);
}


/** Sort complete sibling groups without moving any node or changing a parent's
 * order. Inputs are in preorder; projected parent IDs explicitly represent
 * scope roots. Equal values retain the existing order. */
function orderedSiblingRows<T extends TreeRow & {parentId:string|null}>(rows:readonly T[],compare:(a:Node,b:Node)=>number):T[] {
  const siblings = new Map<string | null, T[]>();
  for (const row of rows) {
    const group = siblings.get(row.parentId) ?? [];
    group.push(row);
    siblings.set(row.parentId, group);
  }
  for (const group of siblings.values()) group.sort((a,b) => compare(a.node,b.node));
  const result: T[] = [];
  const stack = [...(siblings.get(null) ?? [])].reverse();
  while (stack.length) {
    const row = stack.pop()!;
    result.push(row);
    const children = siblings.get(row.node.id) ?? [];
    for (let i=children.length-1;i>=0;i--) stack.push(children[i]);
  }
  return result;
}

/** Apply a comparator to canonical displayed siblings before projecting
 * matches, so hiding an intervening parent cannot mix unrelated branches. */
export function sortTreeSiblingRows<T extends TreeRow>(rows:readonly T[],compare?: (a:Node,b:Node)=>number):T[] {
  if(!compare)return [...rows];
  const ids=new Set(rows.map(({node})=>node.id));
  const relative=rows.map(row=>({row,node:row.node,depth:row.depth,parentId:row.node.parentId&&ids.has(row.node.parentId)?row.node.parentId:null}));
  return orderedSiblingRows(relative,compare).map(({row})=>row);
}

/** Show context ancestors without making them action targets. Hiding them
 * promotes each result to its nearest matching ancestor, never editing nodes. */
export function projectContextualFilteredHierarchy(
  nodes: Node[], rows: readonly TreeRow[], matches: Matches, hideParents: boolean,
  compare?: (a: Node,b:Node)=>number,
  flatSort=false,
) {
  const matchingIds = new Set(rows.filter(({node})=>matches(node)).map(({node})=>node.id));
  const keep = hideParents ? matchingIds : matchingAncestorIds(nodes, rows, node=>matchingIds.has(node.id));
  const projected = flatSort&&compare
    ? projectFavoriteRows(rows,node=>keep.has(node.id)).map(row=>({...row,depth:0,parentId:null})).sort((a,b)=>compare(a.node,b.node))
    : projectFilteredHierarchy(rows, node=>keep.has(node.id), compare);
  const contextualIds = new Set(projected.filter(({node})=>!matchingIds.has(node.id)).map(({node})=>node.id));
  const branches = new Set(projected.flatMap(row=>row.parentId ? [row.parentId] : []));
  return { rows:projected, matchingIds, contextualIds, branches };
}
/** A search starts expanded; closing a branch is specific to the projected
 * display and does not change the stored tree or ordinary expansion state. */
export function visibleFilteredHierarchy(rows: readonly ShortcutViewRow[], closed:ReadonlySet<string>) {
  const hidden=new Set<string>();
  return rows.filter(row=>{
    if(row.parentId && (hidden.has(row.parentId)||closed.has(row.parentId))){
      hidden.add(row.node.id);return false;
    }
    return true;
  });
}
/** Shortcut groups are display-only and do not change the stored parents. */
export function projectShortcutRows(
  nodes: Node[],
  matches: Matches,
  grouped: boolean,
  compare?: (a:Node,b:Node)=>number,
): ShortcutViewRow[] {
  const matching = flatten(nodes)
    .filter(({ node }) => matches(node))
    .map(({ node }) => node);
  return grouped
    ? groupShortcutRows(nodes, matching, compare)
    : (compare?matching.sort(compare):matching).map((node) => ({ node, depth: 0, parentId: null }));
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
