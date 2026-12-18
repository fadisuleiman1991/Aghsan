import type { Node } from "../../domain/trees/model";
import type { DropZone } from "../tree-editor/drop-zone";

export const operationsRoot = "system-actions";
export type OperationPosition = { id: string; parent: string; order: number };

export function normalizeOperationPositions(value: unknown): OperationPosition[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.slice(0, 200).flatMap((entry) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof entry.id !== "string" ||
      !/^(?:operation|op|setting)-[a-zA-Z0-9-]{1,60}$/.test(entry.id) ||
      typeof entry.parent !== "string" ||
      !/^(?:system-actions|operation-[a-zA-Z0-9-]{1,60})$/.test(entry.parent) ||
      seen.has(entry.id) ||
      !Number.isInteger(entry.order) ||
      entry.order < 0 ||
      entry.order >= 200
    )
      return [];
    seen.add(entry.id);
    return [{ id: entry.id, parent: entry.parent, order: entry.order }];
  });
}
export function operationMovable(node: Node | undefined) {
  return !!node?.parentId && node.id !== operationsRoot;
}
function group(node: Node | undefined) {
  return node?.kind === "category" && node.parentId === operationsRoot;
}
function siblings(nodes: readonly Node[], parent: string) {
  return nodes.filter((n) => n.parentId === parent).sort((a, b) => a.order - b.order);
}
export function arrangeOperationNodes(nodes: Node[], positions: readonly OperationPosition[]) {
  const validGroups = new Set(nodes.filter(group).map((n) => n.id));
  const map = new Map(positions.map((entry) => [entry.id, entry]));
  return nodes.map((node) => {
    const pos = map.get(node.id);
    if (!pos || !operationMovable(node)) return node;
    if (
      node.kind === "category"
        ? pos.parent !== operationsRoot
        : pos.parent !== operationsRoot && !validGroups.has(pos.parent)
    )
      return node;
    return { ...node, parentId: pos.parent, order: pos.order };
  });
}
export function moveOperationItems(
  nodes: readonly Node[],
  ids: readonly string[],
  targetId: string,
  zone: DropZone,
): OperationPosition[] | null {
  const map = new Map(nodes.map((node) => [node.id, node]));
  const target = map.get(targetId);
  const picked = ids.map((id) => map.get(id));
  if (!target || !ids.length || ids.includes(targetId) || !picked.every(operationMovable))
    return null;
  const moving = picked as Node[];
  if (!moving.every((node) => node.kind === moving[0].kind)) return null;
  const parent = zone === "inside" ? target.id : target.parentId;
  if (
    !parent ||
    (parent !== operationsRoot && !group(map.get(parent))) ||
    (moving[0].kind === "category" && parent !== operationsRoot)
  )
    return null;
  const movingIds = new Set(ids);
  const parents = new Set([parent, ...moving.map((n) => n.parentId!)]);
  const result = new Map<string, OperationPosition>();
  for (const node of nodes)
    if (operationMovable(node))
      result.set(node.id, { id: node.id, parent: node.parentId!, order: node.order });
  for (const bucket of parents) {
    const peers = siblings(nodes, bucket).filter((n) => !movingIds.has(n.id));
    if (bucket === parent) {
      const offset =
        zone === "inside"
          ? peers.length
          : peers.findIndex((n) => n.id === target.id) + (zone === "after" ? 1 : 0);
      if (offset < 0) return null;
      const orderOf = new Map(nodes.map((n, i) => [n.id, i]));
      peers.splice(
        offset,
        0,
        ...[...moving].sort((a, b) =>
          a.parentId === b.parentId ? a.order - b.order : orderOf.get(a.id)! - orderOf.get(b.id)!,
        ),
      );
    }
    peers.forEach((n, order) => result.set(n.id, { id: n.id, parent: bucket, order }));
  }
  const next = [...result.values()];
  return next.some((pos) => {
    const node = map.get(pos.id)!;
    return node.parentId !== pos.parent || node.order !== pos.order;
  })
    ? next
    : null;
}
export function operationStep(
  nodes: readonly Node[],
  id: string,
  action: "indent" | "outdent",
): { id: string; zone: DropZone } | null {
  const node = nodes.find((n) => n.id === id);
  if (!node || node.kind !== "item" || !node.parentId) return null;
  if (action === "outdent")
    return node.parentId === operationsRoot ? null : { id: node.parentId, zone: "after" };
  if (node.parentId !== operationsRoot) return null;
  const peers = siblings(nodes, operationsRoot);
  const index = peers.findIndex((n) => n.id === id);
  const previous = peers.slice(0, index).reverse().find(group);
  return previous ? { id: previous.id, zone: "inside" } : null;
}
