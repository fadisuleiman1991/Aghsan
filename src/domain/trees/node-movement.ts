import { messages } from "../../shared/i18n/translations";
import { children, descendants, validateNodes } from "./model";
import type { Node } from "./model";
export type BranchMove = "indent" | "indentOnly" | "outdent" | "outdentMerge" | "outdentOnly";
export function relocate(
  nodes: Node[],
  id: string,
  parentId: string | null,
  before?: string,
  alone = false,
  validate: (nodes: Node[]) => Node[] = validateNodes,
): Node[] {
  const node = nodes.find((n) => n.id === id);
  if (!node) throw Error(messages.nodeNotFound);
  if (parentId && descendants(nodes, id).has(parentId))
    throw Error(messages.aNodeCannotBeMovedIntoItself);
  let next = nodes.map((n) =>
    alone && n.parentId === id
      ? { ...n, parentId: node.parentId }
      : n.id === id
        ? { ...n, parentId }
        : { ...n },
  );
  const old = children(nodes, node.parentId).flatMap((n) =>
    n.id === id ? (alone ? children(nodes, id) : []) : [n],
  );
  const target =
    parentId === node.parentId ? old : children(next, parentId).filter((n) => n.id !== id);
  const index = before ? target.findIndex((n) => n.id === before) : target.length;
  if (index < 0) throw Error(messages.invalidDropPosition);
  target.splice(index, 0, next.find((n) => n.id === id)!);
  const orders = new Map([
    ...old.map((n, i) => [n.id, i] as const),
    ...target.map((n, i) => [n.id, i] as const),
  ]);
  next = next.map((n) => (orders.has(n.id) ? { ...n, order: orders.get(n.id)! } : n));
  return validate(next);
}
export function branchMove(
  nodes: Node[], id: string, mode: BranchMove, validate: (nodes: Node[]) => Node[] = validateNodes,
): Node[] {
  const node = nodes.find((n) => n.id === id);
  if (!node) throw Error(messages.nodeNotFound);
  const siblings = children(nodes, node.parentId),
    index = siblings.findIndex((n) => n.id === id);
  if (mode === "indent" || mode === "indentOnly") {
    const previous = siblings[index - 1];
    if (!previous) throw Error(messages.thereIsNoPrecedingSiblingToIndent);
    const next = relocate(nodes, id, previous.id, undefined, false,
      mode === "indentOnly" ? (draft) => draft : validate);
    if (mode === "indentOnly") {
      const direct = children(nodes, id),
        start = children(next, previous.id).length;
      const orders = new Map(direct.map((n, i) => [n.id, start + i]));
      return validate(
        next.map((n) =>
          orders.has(n.id) ? { ...n, parentId: previous.id, order: orders.get(n.id)! } : n,
        ),
      );
    }
    return next;
  }
  const parent = nodes.find((n) => n.id === node.parentId);
  if (!parent) throw Error(messages.theNodeIsAlreadyAtTheTop);
  let next = nodes;
  if (mode === "outdentMerge") {
    const following = new Set(siblings.slice(index + 1).map((n) => n.id)),
      start = children(nodes, id).length;
    next = nodes.map((n) =>
      following.has(n.id)
        ? {
            ...n,
            parentId: id,
            order: start + siblings.findIndex((x) => x.id === n.id) - index - 1,
          }
        : n,
    );
  }
  const outer = children(nodes, parent.parentId),
    after = outer[outer.findIndex((n) => n.id === parent.id) + 1];
  return relocate(next, id, parent.parentId, after?.id, mode === "outdentOnly", validate);
}
