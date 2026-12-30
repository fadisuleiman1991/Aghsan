"use client";
import { tablePresentationScale } from "../../hooks/useTablePinchZoom";
import { useRef } from "react";
import type { PointerEvent } from "react";
import {
  clampColumnWidth,
  columnResizeWidth,
  maxColumnWidth,
  minColumnWidth,
} from "../../table-columns";

type Gesture = { id: number; x: number; initial: number; width: number; moved: boolean };

export default function ColumnResizeHandle({
  label,
  direction,
  width,
  onPreview,
  onCommit,
}: {
  label: string;
  direction: "ltr" | "rtl";
  width: number;
  onPreview: (width?: number) => void;
  onCommit: (width: number) => void;
}) {
  const gesture = useRef<Gesture | undefined>(undefined);
  const minimum = Math.min(minColumnWidth, width);
  const start = (event: PointerEvent<HTMLSpanElement>) => {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      initial: width,
      width,
      moved: false,
    };
  };
  const finish = (event: PointerEvent<HTMLSpanElement>, commit: boolean) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.id) return;
    gesture.current = undefined;
    if (commit && current.moved) onCommit(current.width);
    onPreview();
  };
  return (
    <span
      className="column-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      title={label}
      aria-valuemin={minimum}
      aria-valuemax={maxColumnWidth}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={start}
      onPointerMove={(event) => {
        const current = gesture.current;
        if (!current || event.pointerId !== current.id) return;
        const delta = (event.clientX - current.x) / tablePresentationScale(event.currentTarget.closest?.("table"));
        if (!current.moved && Math.abs(delta) < 3) return;
        current.moved = true;
        current.width = columnResizeWidth(current.initial, delta, direction);
        onPreview(current.width);
      }}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
      onLostPointerCapture={(event) => finish(event, false)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        const delta = event.shiftKey ? 40 : 12;
        const next =
          event.key === "ArrowRight"
            ? columnResizeWidth(width, delta, direction)
            : event.key === "ArrowLeft"
              ? columnResizeWidth(width, -delta, direction)
              : event.key === "Home"
                ? minimum
                : event.key === "End"
                  ? maxColumnWidth
                  : undefined;
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        onCommit(clampColumnWidth(next, minimum));
      }}
    />
  );
}
