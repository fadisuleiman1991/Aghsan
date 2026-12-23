"use client";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
// Dragging scrolls only the workspace viewport, including while the pointer is stationary.
export function useCanvasDrag(
  source: RefObject<string | null>,
  onOutside: () => void,
  onGlobalMove?: (event: DragEvent) => void,
) {
  const canvasRef = useRef<HTMLDivElement>(null),
    frame = useRef<number | null>(null),
    point = useRef<{ clientX: number; clientY: number } | null>(null);
  const outside = useRef(onOutside);
  outside.current = onOutside;
  const globalMove = useRef(onGlobalMove);
  globalMove.current = onGlobalMove;
  function stopDragScroll() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    point.current = null;
  }
  function tick() {
    frame.current = null;
    const canvas = canvasRef.current,
      p = point.current;
    if (!source.current || !canvas || !p) return;
    const r = canvas.getBoundingClientRect();
    if (p.clientX < r.left || p.clientX > r.right || p.clientY < r.top || p.clientY > r.bottom)
      return;
    const margin = Math.min(64, r.height / 4),
      dy =
        p.clientY < r.top + margin
          ? -Math.ceil((18 * (r.top + margin - p.clientY)) / margin)
          : p.clientY > r.bottom - margin
            ? Math.ceil((18 * (p.clientY - r.bottom + margin)) / margin)
            : 0;
    if (dy) canvas.scrollBy({ top: dy, left: 0, behavior: "instant" });
    frame.current = requestAnimationFrame(tick);
  }
  function trackNodeDrag(p: { clientX: number; clientY: number }) {
    if (!source.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    if (p.clientX < r.left || p.clientX > r.right || p.clientY < r.top || p.clientY > r.bottom) {
      stopDragScroll();
      outside.current();
      return;
    }
    point.current = { clientX: p.clientX, clientY: p.clientY };
    if (frame.current === null) frame.current = requestAnimationFrame(tick);
  }
  useEffect(() => {
    if (typeof document === "undefined" || !document.addEventListener) return;
    const move = (e: DragEvent) => {
      globalMove.current?.(e);
      trackNodeDrag(e);
      if (!(e.target as Element | null)?.closest?.("[data-node-id]")) outside.current();
    };
    document.addEventListener("dragover", move, true);
    document.addEventListener("dragend", stopDragScroll, true);
    document.addEventListener("drop", stopDragScroll, true);
    return () => {
      stopDragScroll();
      document.removeEventListener("dragover", move, true);
      document.removeEventListener("dragend", stopDragScroll, true);
      document.removeEventListener("drop", stopDragScroll, true);
    };
  }, []);
  return { canvasRef, trackNodeDrag, stopDragScroll };
}
