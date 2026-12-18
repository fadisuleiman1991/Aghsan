import type { Node } from "../../domain/trees/model";

export type CardShortcut = "branches" | "info" | "favorite" | "bulk" | "level";
export type CardOperationContext = {
  branchCount: number;
  cardWidth?: number;
  hidden: ReadonlySet<CardShortcut>;
  onShowDetails?: (node: Node) => void;
};

const hideOrder: readonly CardShortcut[] = ["branches", "info", "favorite", "bulk", "level"];

/** Reserve room for the operations trigger first; hide only as much as needed. */
export function hiddenCardShortcuts(
  available: number,
  menuWidth: number,
  gap: number,
  widths: ReadonlyMap<CardShortcut, number>,
): Set<CardShortcut> {
  const hidden = new Set<CardShortcut>();
  let total = menuWidth + [...widths.values()].reduce((sum, width) => sum + width + gap, 0);
  for (const id of hideOrder) {
    if (total <= available) break;
    const width = widths.get(id);
    if (width === undefined) continue;
    total -= width + gap;
    hidden.add(id);
  }
  return hidden;
}
