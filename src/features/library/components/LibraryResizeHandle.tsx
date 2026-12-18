"use client";
import { useRef, type PointerEvent } from "react";

const minimum = 180,
  compactWidth = 64,
  compactThreshold = 132;
type Drag = {
  x: number;
  width: number;
  start: number;
  compact: boolean;
  direction: 1 | -1;
  id: number;
  sidebar: HTMLElement;
};

export default function LibraryResizeHandle({
  label,
  onPreview,
  onCommit,
  onReset,
}: {
  label: string;
  onPreview: (compact: boolean | null) => void;
  onCommit: (width: number | null) => void;
  onReset: () => void;
}) {
  const drag = useRef<Drag | null>(null);
  function finish(event: PointerEvent<HTMLSpanElement>, commit: boolean) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    if (commit && state.start !== state.width) onCommit(state.compact ? null : state.width);
    onPreview(null);
    state.sidebar.style.removeProperty("--ui-library-drag-width");
    delete state.sidebar.dataset.resizing;
  }
  return (
    <span
      className="library-resize-handle"
      aria-hidden="true"
      title={label}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || drag.current) return;
        const sidebar = event.currentTarget.closest<HTMLElement>(".sidebar");
        if (!sidebar) return;
        event.preventDefault();
        event.stopPropagation();
        const width = Math.round(sidebar.getBoundingClientRect().width);
        drag.current = {
          x: event.clientX,
          width,
          start: width,
          compact: width < minimum,
          sidebar,
          id: event.pointerId,
          direction: getComputedStyle(sidebar).direction === "rtl" ? -1 : 1,
        };
        sidebar.dataset.resizing = "";
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const state = drag.current;
        if (!state || state.id !== event.pointerId) return;
        const desired = state.start + (event.clientX - state.x) * state.direction;
        state.compact = desired <= compactThreshold;
        state.width = state.compact
          ? compactWidth
          : Math.min(
              520,
              Math.floor(window.innerWidth * 0.48),
              Math.max(minimum, Math.round(desired)),
            );
        state.sidebar.style.setProperty("--ui-library-drag-width", state.width + "px");
        onPreview(state.compact);
      }}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
      onLostPointerCapture={(event) => finish(event, false)}
      onDoubleClick={onReset}
    />
  );
}
