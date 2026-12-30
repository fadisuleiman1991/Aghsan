"use client";
import { useEffect, useRef, type ComponentPropsWithoutRef, type DragEvent } from "react";
import { isForeignDialogTarget } from "../../../../shared/ui/dialog-event-boundary";
import { isRowDragOrigin } from "../../../../shared/ui/hooks/useRowPickup";
import { useTouchPickup } from "../../../../shared/ui/hooks/useTouchPickup";
import { useWorkspace } from "../../../../workspace/context";
import { hitBranchDrag } from "../../movement/branch-drag-hit";
import { createTableRowDragPreview } from "../../table-row-drag-preview";

type Point = { clientX: number; clientY: number };

export default function TableDragRow({
  nodeId,
  enabled,
  ...props
}: ComponentPropsWithoutRef<"tr"> & { nodeId: string; enabled: boolean }) {
  const { startNodeDrag, tree, canvasRef, setNodeDropTarget, trackNodeDrag, finishNodeDrag, drop } =
    useWorkspace();

  const surface = useRef<HTMLTableRowElement>(null);
  const preview = useRef<ReturnType<typeof createTableRowDragPreview>>(null);
  const removePreview = () => {
    preview.current?.remove();
    preview.current = null;
  };
  useEffect(() => removePreview, []);

  const hit = (point: Point) => hitBranchDrag(
    canvasRef.current, point, "table", "tr[data-node-id]",
  );

  const pickup = useTouchPickup(
    surface,
    enabled,
    nodeId,
    {
      start(source, point) {
        removePreview();
        const grouped = startNodeDrag(source, point);
        if (!grouped && surface.current)
          preview.current = createTableRowDragPreview(surface.current, point);
      },
      move(point) {
        preview.current?.move(point);
        trackNodeDrag(point);
        setNodeDropTarget(hit(point));
      },
      end(point, event) {
        removePreview();
        const target = hit(point);
        const node = target && tree?.nodes.find((entry) => entry.id === target.id);
        if (target && node && surface.current) {
          const adapter = {
            currentTarget: surface.current,
            preventDefault: () => event.preventDefault(),
            stopPropagation: () => event.stopPropagation(),
          };
          drop(adapter as unknown as DragEvent, node, target.zone);
        } else finishNodeDrag();
      },
      cancel() {
        removePreview();
        finishNodeDrag();
      },
    },
    undefined,
    { holdMs: 450, allowStart: isRowDragOrigin },
  );

  return (
    <tr
      {...props}
      ref={surface}
      onDragStart={(event) => {
        if (isForeignDialogTarget(event.target, event.currentTarget)) return;
        props.onDragStart?.(event);
        if (
          !enabled ||
          event.defaultPrevented ||
          !event.dataTransfer.setDragImage ||
          event.currentTarget.ownerDocument?.querySelector?.(".carried-branches-preview")
        )
          return;
        const image = createTableRowDragPreview(event.currentTarget, event);
        if (!image) return;
        try {
          event.dataTransfer.setDragImage(image.element, image.offsetX, image.offsetY);
        } finally {
          requestAnimationFrame(image.remove);
        }
      }}
      data-touch-drag-row={enabled || undefined}
      data-touch-row-pickup={(enabled && pickup.active) || undefined}
      onClickCapture={(event) => {
        if (isForeignDialogTarget(event.target, event.currentTarget)) return;
        if (!pickup.suppressClick.current) return;
        pickup.suppressClick.current = false;
        if (event.detail === 0) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    />
  );
}
