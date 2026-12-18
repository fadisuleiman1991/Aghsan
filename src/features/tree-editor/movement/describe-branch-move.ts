import { nodeIndex, nodePath } from "../../../domain/trees/model";
import type { Node } from "../../../domain/trees/model";

export function describeBranchMove(
  before: Node[],
  after: Node[],
  id: string,
  movedIds: readonly string[] = [id],
) {
  const node = nodeIndex(after).byId.get(id);
  if (!node) return null;
  const previous = nodeIndex(before).byId;
  // Order values are renumbered when a sibling leaves. That alone is not
  // a move: highlight the branches we moved and anything actually reparented.
  const affected = new Set(movedIds);
  for (const entry of after) {
    const old = previous.get(entry.id);
    if (old && old.parentId !== entry.parentId) affected.add(entry.id);
  }
  return {
    node,
    movedIds,
    affectedIds: [...affected],
    destination: nodePath(after, node.parentId),
    adjusted: after.filter((entry) => {
      const old = previous.get(entry.id);
      return entry.id !== id && old && old.parentId !== entry.parentId;
    }).length,
  };
}
