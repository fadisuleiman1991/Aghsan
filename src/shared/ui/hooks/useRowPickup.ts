"use client";
import { useRef } from "react";
import type { MouseEvent } from "react";
import { useGripPickup, type PickupCallbacks } from "./useGripPickup";

export function isRowDragOrigin(value: EventTarget | null) {
  const target = value as Element | null;
  const control = target?.closest?.(
    "button, input, select, textarea, label, a, summary, audio, video, [role=button], [contenteditable=true]",
  );
  return !control || control.hasAttribute("data-drag-row-trigger");
}

export function useRowPickup(enabled: boolean, source: string, callbacks: PickupCallbacks) {
  const suppressClick = useRef(false);
  const pickup = useGripPickup(enabled, source, callbacks, suppressClick, 450, isRowDragOrigin);
  return {
    ...pickup.handlers,
    "data-touch-drag-row": enabled || undefined,
    "data-touch-row-pickup": pickup.active || undefined,
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      // Preserve keyboard activation (detail = 0), even after a gesture.
      if (event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
