import { sortTreeSiblingRows } from "../tree-editor/tree-row-projections";
import { flatten, nodeIndex, type Node, type Tree } from "../../domain/trees/model";

export const exportScopes = ["all", "filtered", "view", "favorites", "selected"] as const;
export type ExportScope = (typeof exportScopes)[number];

export function projectExportScope(
  tree: Tree,
  scope: ExportScope,
  options: {
    matches: (node: Node) => boolean;
    includeShortcuts?: boolean;
    visible: readonly Node[];
    favorites: ReadonlySet<string>;
    selected: ReadonlySet<string>;
    compare?: (a: Node, b: Node) => number;
    sortWithinTree?: boolean;
  },
) {
  const { matches, visible, favorites, selected, compare } = options;
  if (scope === "all" && !compare && options.includeShortcuts !== false)
    return { tree, ordered: false };
  const flat=flatten(tree.nodes);
  const canonical = (options.sortWithinTree&&compare?sortTreeSiblingRows(flat,compare):flat).map(({ node }) => node);
  const byId = nodeIndex(tree.nodes).byId;
  const scopedRows =
    scope === "view"
      ? [...new Set(visible.map((node) => node.id))].flatMap((id) =>
          byId.has(id) ? [byId.get(id)!] : [],
        )
      : canonical.filter(
          (node) =>
            scope === "all" ||
            (scope === "filtered"
              ? matches(node)
              : (scope === "favorites" ? favorites : selected).has(node.id)),
        );
  const rows =
    options.includeShortcuts === false ? scopedRows.filter((node) => !node.shortcutTo) : scopedRows;
  if(compare&&options.sortWithinTree){
    // Decide order before projecting the scope. Hidden ancestors never make
    // unrelated nodes into siblings for the sort itself.
    const rank=new Map(canonical.map((node,index)=>[node.id,index]));
    rows.sort((a,b)=>(rank.get(a.id)??0)-(rank.get(b.id)??0));
  }else if(compare)rows.sort(compare);
  const ordered = scope === "view" || !!compare;
  const kept = new Set(rows.map((node) => node.id));
  const memo = new Map<string, string | null>();
  function retainedParent(id: string | null) {
    const path: string[] = [];
    while (id && !kept.has(id) && !memo.has(id)) {
      path.push(id);
      id = byId.get(id)?.parentId ?? null;
    }
    const parent = id && !kept.has(id) ? (memo.get(id) ?? null) : id;
    for (const key of path) memo.set(key, parent);
    return parent;
  }
  const nodes = rows.map((node, index) => {
    const parentId = retainedParent(node.parentId);
    return {
      ...node,
      parentId,
      ...(ordered ? { order: index } : {}),
      ...(parentId !== node.parentId ? { relationTypeId: undefined } : {}),
    };
  });
  return { tree: { ...tree, nodes }, ordered };
}

export function exportRows(nodes: Node[], ordered = false): { node: Node; depth: number }[] {
  const baseline = flatten(nodes);
  if (!ordered) return baseline;
  const depths = new Map(baseline.map(({ node, depth }) => [node.id, depth]));
  return nodes.map((node) => ({ node, depth: depths.get(node.id) ?? 0 }));
}

/** Optional presentation-export ordering. Start from exactly the rows in
 * the projected scope (including an explicitly ordered view/global sort),
 * then stable-partition each retained parent's children by node kind.
 * Complete subtrees travel with their item/category root. */
export function presentationExportRows(nodes: Node[], ordered = false, itemsBeforeCategories = false): { node: Node; depth: number }[] {
  const rows=exportRows(nodes,ordered);
  if(!itemsBeforeCategories)return rows;
  const grouped=sortTreeSiblingRows(rows,(a,b)=>Number(a.kind==="category")-Number(b.kind==="category"));
  // Malformed legacy graphs must not lose any rows in an ordered export.
  return grouped.length===rows.length?grouped:rows;
}
