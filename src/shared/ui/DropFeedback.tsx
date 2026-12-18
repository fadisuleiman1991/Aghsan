"use client";
import { useLayoutEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

type Position = { layer: Element; x: number; y: number; above: boolean; dir: "rtl" | "ltr" };

/** A non-interactive, viewport-clamped label. The drag target remains hittable. */
export default function DropFeedback({
  surface,
  target,
  text,
}: {
  surface: RefObject<HTMLElement | null>;
  target: string;
  text?: string;
}) {
  const [position, setPosition] = useState<Position | null>(null);
  useLayoutEffect(() => {
    const root = surface.current;
    const win = root?.ownerDocument.defaultView;
    if (!text || !root || !win) {
      setPosition(null);
      return;
    }
    const doc = root.ownerDocument;
    const update = () => {
      const row = root.querySelector<HTMLElement>(target);
      if (!row) {
        setPosition(null);
        return;
      }
      const rect = row.getBoundingClientRect();
      const bounds = root.getBoundingClientRect();
      const width = Math.min(290, win.innerWidth - 16);
      const x = Math.max(
        8 + width / 2,
        Math.min(rect.left + rect.width / 2, win.innerWidth - width / 2 - 8),
      );
      const before = (row.dataset.dropZone ?? row.dataset.taskDrop) === "before";
      const above =
        rect.top >= 72 && (before || Math.min(win.innerHeight, bounds.bottom) - rect.bottom < 64);
      const y = above ? Math.max(8, rect.top - 5) : Math.min(win.innerHeight - 8, rect.bottom + 5);
      const layer = root.closest("dialog[open]") || doc.fullscreenElement || doc.body;
      const dir = win.getComputedStyle(root).direction === "rtl" ? "rtl" : "ltr";
      setPosition((previous) =>
        previous?.x === x &&
        previous.y === y &&
        previous.above === above &&
        previous.layer === layer &&
        previous.dir === dir
          ? previous
          : { x, y, above, layer, dir },
      );
    };
    update();
    win.addEventListener("scroll", update, true);
    win.addEventListener("resize", update);
    return () => {
      win.removeEventListener("scroll", update, true);
      win.removeEventListener("resize", update);
    };
  }, [surface, target, text]);
  return (
    <>
      <span className="drop-feedback-live" role="status">
        {text}
      </span>
      {text &&
        position &&
        createPortal(
          <div
            aria-hidden="true"
            className="drop-feedback"
            data-above={position.above}
            dir={position.dir}
            style={{ left: position.x, top: position.y }}
          >
            {text}
          </div>,
          position.layer,
        )}
    </>
  );
}
