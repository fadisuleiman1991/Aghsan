import { dragHitAt, dragLayoutRect } from "../../../shared/ui/drag-visual";
import { dropZone } from "../drop-zone";

export const branchSelector = ".outline-row[data-node-id], tr[data-node-id], .node-card[data-node-id]:not([data-layout-draggable], .task-board .node-card)";

export function branchDragDirection(canvas: HTMLElement) {
  return canvas.ownerDocument?.documentElement?.dir === "rtl" ? "rtl" : "ltr";
}

export function hitBranchDrag(
  canvas: HTMLElement | null,
  point: { clientX: number; clientY: number },
  view: string,
  selector = branchSelector,
) {
  if (!canvas?.querySelectorAll) return null;
  const edge = canvas.getBoundingClientRect?.();
  if (edge && (point.clientX < edge.left || point.clientX > edge.right ||
    point.clientY < edge.top || point.clientY > edge.bottom)) return null;
  const row = dragHitAt(canvas.querySelectorAll<HTMLElement>(selector), point);
  const id = row?.dataset.nodeId;
  if (!row || !id) return null;
  return { id, row, zone: dropZone(point, dragLayoutRect(row), view === "grid", branchDragDirection(canvas) === "rtl") };
}
