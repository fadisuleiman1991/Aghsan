import { descendants, nodeIndex, type Node } from "./model";

/** Count working same-tree links that would cross the new tree boundary. */
export function detachedShortcutBoundary(nodes: Node[], rootId: string): number {
  const branch = descendants(nodes, rootId);
  const { byId } = nodeIndex(nodes);
  let count = 0;
  for (const node of nodes) {
    if (!node.shortcutTo || branch.has(node.id) === branch.has(node.shortcutTo)) continue;
    const target = byId.get(node.shortcutTo);
    if (target && !target.shortcutTo) count++;
  }
  return count;
}
