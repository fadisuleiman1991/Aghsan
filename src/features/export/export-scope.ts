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
  },
) {
  const { matches, visible, favorites, selected, compare } = options;
  if (scope === "all" && !compare && options.includeShortcuts !== false)
    return { tree, ordered: false };
  const canonical = flatten(tree.nodes).map(({ node }) => node);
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
  if (compare) rows.sort(compare);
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
