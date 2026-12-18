import { nodeIndex, type Node } from "./model";

const linkIndex = new WeakMap<Node[], Map<string, Node[]>>();
export function shortcutsTo(nodes: Node[], id: string): readonly Node[] {
  let index = linkIndex.get(nodes);
  if (!index) {
    index = new Map();
    for (const node of nodes) {
      if (!node.shortcutTo) continue;
      const links = index.get(node.shortcutTo);
      if (links) links.push(node);
      else index.set(node.shortcutTo, [node]);
    }
    linkIndex.set(nodes, index);
  }
  return index.get(id) ?? [];
}

const fold = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export function searchShortcutNodes(
  nodes: readonly Node[],
  query: string,
  label: (node: Node) => string,
) {
  const tokens = fold(query).trim().split(/\s+/).filter(Boolean);
  return tokens.length
    ? nodes.filter((node) => {
        const name = fold(node.name + " " + label(node));
        return tokens.every((token) => name.includes(token));
      })
    : nodes;
}

/** Show matches in real outline order, keeping non-selectable ancestors as context. */
export function shortcutPickerRows(
  treeNodes: Node[],
  targets: readonly Node[],
  matches: readonly Node[],
  expanded: ReadonlySet<string>,
  searching: boolean,
) {
  const { byId, byParent } = nodeIndex(treeNodes);
  const targetIds = new Set(targets.map(({ id }) => id));
  const keep = new Set<string>();
  for (const match of matches) {
    let id: string | null = match.id;
    while (id && !keep.has(id)) {
      keep.add(id);
      id = byId.get(id)?.parentId ?? null;
    }
  }

  const children = (id: string | null) =>
    (byParent.get(id) ?? []).filter((node) => keep.has(node.id));
  const stack = children(null)
    .reverse()
    .map((node) => ({ node, depth: 0 }));
  const rows: { node: Node; depth: number; hasChildren: boolean; selectable: boolean }[] = [];
  while (stack.length) {
    const row = stack.pop()!;
    const branches = children(row.node.id);
    rows.push({ ...row, hasChildren: branches.length > 0, selectable: targetIds.has(row.node.id) });
    if (searching || expanded.has(row.node.id)) {
      for (let i = branches.length - 1; i >= 0; i--) {
        stack.push({ node: branches[i], depth: row.depth + 1 });
      }
    }
  }
  return rows;
}

export const shortcutPageSize = 30;
export function shortcutPage<T>(items: readonly T[], requested: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / shortcutPageSize));
  const page = Math.max(0, Math.min(pageCount - 1, requested));
  return {
    page,
    pageCount,
    visible: items.slice(page * shortcutPageSize, (page + 1) * shortcutPageSize),
  };
}

export const shortcutDisplayModes = ["all", "without", "only", "linked"] as const;
export type ShortcutDisplayMode = (typeof shortcutDisplayModes)[number];

export function shortcutDisplayMode(value: unknown): ShortcutDisplayMode {
  // Older clients saved a boolean at the same per-tree preference key.
  if (value === true || value === "without") return "without";
  return value === "only" || value === "linked" ? value : "all";
}

export function shortcutOriginalIds(nodes: readonly Node[]): ReadonlySet<string> {
  const targets = new Set(nodes.flatMap((node) => (node.shortcutTo ? [node.shortcutTo] : [])));
  return new Set(
    nodes.filter((node) => !node.shortcutTo && targets.has(node.id)).map((node) => node.id),
  );
}

/** Explicit navigation can temporarily reveal a node excluded by the current mode. */
export function nodeShortcutIsVisible(
  node: Pick<Node, "id" | "shortcutTo">,
  mode: ShortcutDisplayMode,
  revealedId?: string,
  originals?: ReadonlySet<string>,
) {
  if (mode === "all" || node.id === revealedId) return true;
  if (mode === "without") return !node.shortcutTo;
  return !!node.shortcutTo || (mode === "linked" && originals?.has(node.id) === true);
}

export type ShortcutViewRow = { node: Node; depth: number; parentId: string | null };
export const shortcutOriginalColumn = "shortcutOriginal";

/** Display hierarchy only; no node's saved parent or order is modified. */
export function groupShortcutRows(
  nodes: Node[],
  matches: readonly Node[],
  compare?: (a: Node, b: Node) => number,
): ShortcutViewRow[] {
  const { byId } = nodeIndex(nodes);
  const groups = new Map<string, { root: Node; aliases: Node[] }>();
  for (const match of matches) {
    const target = match.shortcutTo ? byId.get(match.shortcutTo) : undefined;
    const root = target && !target.shortcutTo ? target : match;
    let group = groups.get(root.id);
    if (!group) {
      group = { root, aliases: [] };
      groups.set(root.id, group);
    }
    if (root.id !== match.id) group.aliases.push(match);
  }
  const ordered = [...groups.values()];
  if (compare) ordered.sort((a, b) => compare(a.root, b.root));
  return ordered.flatMap(({ root, aliases }) => [
    { node: root, depth: 0, parentId: null },
    ...(compare ? aliases.sort(compare) : aliases).map((node) => ({
      node,
      depth: 1,
      parentId: root.id,
    })),
  ]);
}
