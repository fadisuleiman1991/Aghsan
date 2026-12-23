import { relocateSelectedBranches, selectedBranchRoots } from "./bulk-branches";
import { children, nodeIndex, validateNodes, type Node } from "./model";
import type { BranchMove } from "./node-movement";

type Run = { siblings: Node[]; first: number; last: number; roots: Node[] };

/** Use original sibling order to identify independent, contiguous selected runs. */
function siblingRuns(nodes: Node[], roots: Node[]): Run[] {
  const members = new Set(roots.map((node) => node.id));
  const result: Run[] = [];
  const positions = new Map<Node[], Map<string, number>>();
  for (const root of roots) {
    const siblings = children(nodes, root.parentId);
    let index = positions.get(siblings);
    if (!index) {
      index = new Map(siblings.map((node, at) => [node.id, at]));
      positions.set(siblings, index);
    }
    const first = index.get(root.id) ?? -1;
    if (first < 0 || members.has(siblings[first - 1]?.id)) continue;
    let last = first;
    while (members.has(siblings[last + 1]?.id)) last++;
    result.push({ siblings, first, last, roots: siblings.slice(first, last + 1) });
  }
  return result;
}

export function moveSelectedBranchesOneLevel(
  nodes: Node[],
  selection: ReadonlySet<string>,
  mode: BranchMove,
  validate: (next: Node[]) => Node[] = validateNodes,
) {
  const roots = selectedBranchRoots(nodes, selection);
  const runs = siblingRuns(nodes, roots);
  const selectedRoots = new Set(roots.map((node) => node.id));
  const originalIndex = nodeIndex(nodes);
  const protectedAncestors = new Set<string>();
  for (const root of roots) {
    for (
      let id = root.parentId;
      id && !protectedAncestors.has(id);
      id = originalIndex.byId.get(id)?.parentId ?? null
    )
      protectedAncestors.add(id);
  }

  let next = nodes;
  const moved = new Set<string>();
  const indent = mode === "indent" || mode === "indentOnly";
  // Move rightmost siblings first on outdent so inserting after the same
  // parent preserves their order. Nested independent groups move first too.
  for (const run of indent ? runs : runs.reverse()) {
    const originalParent = run.roots[0].parentId;
    const index = nodeIndex(next);
    const parent = originalParent ? index.byId.get(originalParent) : undefined;
    const previous = run.siblings[run.first - 1];
    if (indent ? !previous : !parent) continue;

    const destination = indent ? previous.id : parent!.parentId;
    const outer = indent ? [] : children(next, destination);
    const before = indent
      ? undefined
      : outer[outer.findIndex((node) => node.id === parent!.id) + 1]?.id;
    const attempt = (branches: Node[]) => {
      try {
        const updated = relocateSelectedBranches(
          next,
          new Set(branches.map((node) => node.id)),
          destination,
          before,
          validate,
        );
        if (updated === next) return;
        next = updated;
        branches.forEach((node) => moved.add(node.id));
      } catch {
        // An incompatible branch must not stop other eligible ones.
        if (branches.length > 1) branches.forEach((node) => attempt([node]));
      }
    };
    attempt(run.roots);
    const movedHere = run.roots.filter((node) => moved.has(node.id));
    if (!movedHere.length) continue;

    let extras: string[] = [];
    let extrasParent = destination;
    let extrasBefore: string | undefined;
    if (mode === "indentOnly" || mode === "outdentOnly") {
      extras = movedHere.flatMap((node) => children(nodes, node.id).map((child) => child.id));
      if (mode === "outdentOnly") {
        extrasParent = originalParent;
        extrasBefore = run.siblings[run.last + 1]?.id;
      }
    } else if (mode === "outdentMerge" && moved.has(run.roots.at(-1)!.id)) {
      extrasParent = run.roots.at(-1)!.id;
      // Following, unselected siblings attach to the last moved branch.
      // Never pull a picked route (or any of its ancestors) as a side effect.
      for (let i = run.last + 1; i < run.siblings.length; i++) {
        const sibling = run.siblings[i];
        if (selectedRoots.has(sibling.id)) break;
        if (
          !protectedAncestors.has(sibling.id) &&
          nodeIndex(next).byId.get(sibling.id)?.parentId === originalParent
        )
          extras.push(sibling.id);
      }
    }

    if (extras.length) {
      // Keep the main operation even if some optional relationship adjustments
      // would violate category/item or advanced-management rules.
      const applyExtras = (ids: string[]) => {
        try {
          next = relocateSelectedBranches(next, new Set(ids), extrasParent, extrasBefore, validate);
        } catch {
          if (ids.length > 1) ids.forEach((id) => applyExtras([id]));
        }
      };
      applyExtras(extras);
    }
  }
  return { next, movedIds: roots.filter((node) => moved.has(node.id)).map((node) => node.id) };
}
