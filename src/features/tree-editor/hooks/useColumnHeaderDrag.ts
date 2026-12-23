"use client";
import { useRef, type KeyboardEvent, type RefObject, type PointerEvent, type MouseEvent } from "react";
import { useSortableDrag } from "../../../shared/ui/hooks/useSortableDrag";

export function useColumnHeaderDrag(
  tableRef: RefObject<HTMLTableElement | null>,
  ordered: readonly string[],
  pinned: readonly string[],
  direction: "ltr" | "rtl",
  move: (column: string, target: string) => void,
) {
  const peers = (key: string) =>
    ordered.filter((column) => pinned.includes(column) === pinned.includes(key));
  const drag = useSortableDrag({
    axis: "x",
    axisOnly: true,
    slots(key) {
      const keys = new Set(peers(key));
      const headers = tableRef.current?.querySelectorAll<HTMLTableCellElement>("thead th[data-column-key]");
      return Array.from(headers ?? []).flatMap((element) => {
        const name = element.dataset.columnKey;
        return name && keys.has(name) ? [{ key: name, element }] : [];
      });
    },
    scrollContainer: () => tableRef.current?.parentElement ?? null,
    scrolls: (key) => !pinned.includes(key),
    move,
  });
  // A compact header also sorts on click; a completed drag must not sort.
  const clickGuard = useRef<{ start: number; moved: boolean } | null>(null);
  const grip = (key: string) => {
    const handlers = drag.grip(key);
    return {
      ...handlers,
      onPointerDown(event: PointerEvent<HTMLElement>) {
        clickGuard.current = { start: event.clientX, moved: false };
        handlers.onPointerDown(event);
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const guard = clickGuard.current;
        if (guard && Math.abs(event.clientX - guard.start) >= 4) guard.moved = true;
        handlers.onPointerMove(event);
      },
      onClickCapture(event: MouseEvent<HTMLElement>) {
        if (event.detail !== 0 && clickGuard.current?.moved) {
          event.preventDefault();
          event.stopPropagation();
        }
        clickGuard.current = null;
      },
      onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        event.stopPropagation();
        const step = (event.key === "ArrowRight" ? 1 : -1) * (direction === "rtl" ? -1 : 1);
        const keys = peers(key);
        const next = keys[keys.indexOf(key) + step];
        if (next) move(key, next);
      },
    };
  };
  return { previewing: drag.previewing, target: drag.target, item: drag.item, grip };
}
