import type { Node } from "../../domain/trees/model";
import type { Arrow } from "./keyboard-navigation";

type HierarchyNode = Pick<Node, "id" | "parentId">;

export function branchIds(nodes: readonly HierarchyNode[]) {
  const parents = new Set(nodes.map((node) => node.parentId));
  return new Set(nodes.filter((node) => parents.has(node.id)).map((node) => node.id));
}

export function hierarchyExpansionBlock(
  view: string,
  favoritesOnly: boolean,
  sortActive: boolean,
  searchActive: boolean,
) {
  if (favoritesOnly) return "favorites";
  if (view === "table" && (sortActive || searchActive)) return "flat-table";
  return null;
}

export function bulkExpansionCommand(view: string, key: Arrow, shift: boolean, rtl: boolean) {
  if (!shift || (view !== "tree" && view !== "table")) return null;
  if (key !== "ArrowLeft" && key !== "ArrowRight") return null;
  return key === (rtl ? "ArrowLeft" : "ArrowRight") ? "expand" : "collapse";
}

export function visibleAfterCollapse(nodes: readonly HierarchyNode[], id: string) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  let node = byId.get(id);
  const seen = new Set<string>();
  while (node?.parentId != null) {
    if (seen.has(node.id)) return undefined;
    seen.add(node.id);
    node = byId.get(node.parentId);
  }
  return node?.id;
}

/** Preserve the acted-on row, or its nearest visible ancestor if a selected parent closed. */
export function visibleBranchAnchor(
  nodes: ReadonlyMap<string, HierarchyNode>,
  rows: readonly { node: HierarchyNode }[],
  id: string,
) {
  const indexes = new Map(rows.map(({ node }, index) => [node.id, index]));
  const seen = new Set<string>();
  let cursor: string | null = id;
  while (cursor && !seen.has(cursor)) {
    const index = indexes.get(cursor);
    if (index !== undefined) return index;
    seen.add(cursor);
    cursor = nodes.get(cursor)?.parentId ?? null;
  }
  return -1;
}
