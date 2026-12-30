"use client";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { isForeignDialogTarget } from "../../../shared/ui/dialog-event-boundary";

/** Gallery gestures belong to the slides viewport, never to the shared card. */
export function useSlideSwipe(
  frame: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  rtl: boolean,
  count: number,
  navigate: (next: (index: number) => number) => void,
  drag: RefObject<string | null>,
) {
  const latest = useRef({ navigate, count, rtl });
  latest.current = { navigate, count, rtl };
  const suppressClick = useRef(false);
  useEffect(() => {
    const el = frame.current;
    if (!enabled || !el) return;
    let start: { id: number; x: number; y: number; time: number } | null = null;
    const begin = (e: TouchEvent) => {
      start = null;
      suppressClick.current = false;
      if (e.touches.length !== 1 || drag.current || isForeignDialogTarget(e.target, el)) return;
      const target = e.target as Element;
      if (
        target.closest?.(
          // An image preview is a real button for taps/accessibility, but its
          // entire image is also a gallery swipe surface. Other controls retain
          // their own interactions, notably native media playback and seeking.
          "input,textarea,select,[contenteditable],[role=slider],audio,video,iframe,a,button:not(.card-face-indicator):not(.media-image-preview-trigger),.node-buttons,.task-check,.card-selection",
        )
      )
        return;
      const t = e.touches[0];
      start = {
        id: t.identifier,
        x: t.clientX,
        y: t.clientY,
        time: e.timeStamp,
      };
    };
    const move = (e: TouchEvent) => {
      if (!start) return;
      if (drag.current || e.defaultPrevented || e.touches.length !== 1 || e.touches[0]?.identifier !== start.id) {
        start = null;
        return;
      }
      const t = e.touches[0],
        dx = t.clientX - start.x,
        dy = t.clientY - start.y;
      if (Math.abs(dy) >= 6 && Math.abs(dy) > Math.abs(dx)) {
        suppressClick.current = true;
        start = null;
        return;
      }
      if (Math.abs(dx) >= 6 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        suppressClick.current = true;
        // A non-passive native listener also covers nested scrolling card bodies
        // and browsers that cancel PointerEvents when a touch gesture begins.
        if (e.cancelable) e.preventDefault();
      }
    };
    const end = (e: TouchEvent) => {
      const s = start;
      start = null;
      if (!s || drag.current) return;
      const t = Array.from(e.changedTouches).find((t) => t.identifier === s.id);
      if (!t) return;
      const dx = t.clientX - s.x,
        dy = t.clientY - s.y,
        elapsed = Math.max(1, e.timeStamp - s.time),
        flick = Math.abs(dx) >= 10 && Math.abs(dx) / elapsed >= 0.3;
      if ((Math.abs(dx) >= 18 || flick) && Math.abs(dx) > Math.abs(dy) * 1.15) {
        suppressClick.current = true;
        if (e.cancelable) e.preventDefault();
        const { navigate, count, rtl } = latest.current;
        const delta = (dx > 0 ? 1 : -1) * (rtl ? 1 : -1);
        navigate((index) => Math.max(0, Math.min(count - 1, index + delta)));
      }
    };
    const cancel = () => {
      start = null;
    };
    el.addEventListener("touchstart", begin, { capture: true, passive: true });
    el.addEventListener("touchmove", move, { capture: true, passive: false });
    el.addEventListener("touchend", end, { capture: true, passive: false });
    el.addEventListener("touchcancel", cancel, true);
    return () => {
      el.removeEventListener("touchstart", begin, true);
      el.removeEventListener("touchmove", move, true);
      el.removeEventListener("touchend", end, true);
      el.removeEventListener("touchcancel", cancel, true);
    };
  }, [enabled, frame, drag]);
  return (e: { target?: EventTarget | null; currentTarget?: EventTarget | null; preventDefault(): void; stopPropagation(): void }) => {
    if (isForeignDialogTarget(e.target, e.currentTarget) || !suppressClick.current) return;
    suppressClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };
}
