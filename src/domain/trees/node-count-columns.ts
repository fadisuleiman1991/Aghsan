import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";

export const nodeCountColumnLabels = {
  directChildCount: messages.nodeDirectChildCount,
  descendantCount: messages.nodeDescendantCount,
};
export type NodeCountColumn = keyof typeof nodeCountColumnLabels;
export const nodeCountColumns = Object.keys(nodeCountColumnLabels) as NodeCountColumn[];
export const isNodeCountColumn = (key: string): key is NodeCountColumn =>
  Object.hasOwn(nodeCountColumnLabels, key);

type Counts = Readonly<Record<NodeCountColumn, number>>;
const cache = new WeakMap<readonly Node[], ReadonlyMap<string, Counts>>();
const noCounts: Counts = { directChildCount: 0, descendantCount: 0 };

/**
 * Propagate subtree sizes upward from leaves using the complete, immutable node
 * array. A shortcut is one node in its actual location, not a second traversal
 * of its target. Iteration keeps even a deeply nested import stack-safe.
 */
export function nodeCounts(nodes: readonly Node[]): ReadonlyMap<string, Counts> {
  const cached = cache.get(nodes);
  if (cached) return cached;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const counts = new Map(
    Array.from(byId.keys(), (id) => [id, { directChildCount: 0, descendantCount: 0 }]),
  );
  for (const { id, parentId } of byId.values()) {
    const parent = parentId !== null && parentId !== id ? counts.get(parentId) : undefined;
    if (parent) parent.directChildCount++;
  }
  const remaining = new Map<string, number>();
  const leaves: string[] = [];
  for (const [id, { directChildCount }] of counts.entries()) {
    remaining.set(id, directChildCount);
    if (!directChildCount) leaves.push(id);
  }
  // With a valid tree every node is visited once. This loop still terminates
  // if malformed, unsaved input contains a parent cycle.
  while (leaves.length) {
    const id = leaves.pop()!;
    const parentId = byId.get(id)!.parentId;
    if (parentId === null || parentId === id || !counts.has(parentId)) continue;
    counts.get(parentId)!.descendantCount += counts.get(id)!.descendantCount + 1;
    const pending = remaining.get(parentId)! - 1;
    remaining.set(parentId, pending);
    if (pending === 0) leaves.push(parentId);
  }
  cache.set(nodes, counts);
  return counts;
}

export function nodeCountValue(
  counts: ReadonlyMap<string, Counts>,
  id: string,
  column: NodeCountColumn,
): string {
  return String((counts.get(id) ?? noCounts)[column]);
}
