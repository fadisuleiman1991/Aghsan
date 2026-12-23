import { nodeIndex, nodePath } from "../../../domain/trees/model";
import { levelIdFor, nodeLevelName } from "../../../domain/trees/node-levels";
import { messages } from "../../../shared/i18n/translations";
import type { Node, Tree } from "../../../domain/trees/model";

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


/** Report every changed representation, including any descendants that must follow. */
export function describeRepresentationChanges(before: Node[], after: Node[]) {
  const prior = nodeIndex(before).byId;
  return after.flatMap((next) => {
    const old = prior.get(next.id);
    return old && (levelIdFor(old) !== levelIdFor(next)) ? [{ old, next }] : [];
  });
}


export function representationChangeQuestion(
  tree: Tree, before: Node[], after: Node[],
  t: (key: string, ...args: string[]) => string, language: string,
) {
  const changes = describeRepresentationChanges(before, after);
  const label = (row: Node) => nodeLevelName(row, tree.nodeLevels, t, language);
  const details = changes.slice(0, 5).map(({ old, next }) =>
    t(messages.moveRepresentationDetail, next.name, label(old), label(next)));
  if (changes.length > details.length)
    details.push(t(messages.moveRepresentationMore, String(changes.length - details.length)));
  return changes.length ? [t(messages.moveRepresentationQuestion), ...details].join(" ") : null;
}
