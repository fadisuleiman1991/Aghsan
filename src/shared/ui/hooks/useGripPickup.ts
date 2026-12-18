"use client";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent, RefObject } from "react";

type Point = { clientX: number; clientY: number };
export type PickupCallbacks = {
  start: (id: string, point: Point) => void;
  move: (point: Point) => void;
  end: (point: Point, event: PointerEvent<HTMLElement>) => void;
  cancel: () => void;
};

// Drag rows opt out of native pan so WebView cannot cancel an armed drag.
// Before the hold, a swipe scrolls instead of moving a row.
export function useGripPickup(
  enabled: boolean,
  source: string,
  callbacks: PickupCallbacks,
  suppressClick: RefObject<boolean>,
  holdMs = 450,
  allowStart?: (target: EventTarget | null) => boolean,
) {
  const latest = useRef(callbacks);
  latest.current = callbacks;
  const [active, setActive] = useState(false);
  const gesture = useRef<{
    pointerId: number;
    host: HTMLElement;
    origin: Point;
    last: Point;
    phase: "pending" | "scroll" | "drag";
    scrollX: HTMLElement | null;
    scrollY: HTMLElement | null;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  function cancel() {
    const current = gesture.current;
    if (!current) return;
    gesture.current = null;
    clearTimeout(current.timer);
    if (current.phase === "drag") {
      latest.current.cancel();
      setActive(false);
    }
  }

  useEffect(() => {
    if (!enabled) {
      cancel();
      setActive(false);
    }
    return () => {
      const current = gesture.current;
      if (!current) return;
      clearTimeout(current.timer);
      gesture.current = null;
      if (current.phase === "drag") latest.current.cancel();
    };
  }, [enabled]);

  const handlers = !enabled
    ? {}
    : {
        onPointerDown(e: PointerEvent<HTMLElement>) {
          if (e.pointerType === "mouse" || !e.isPrimary || e.button !== 0 || gesture.current)
            return;
          suppressClick.current = false;
          if (allowStart && !allowStart(e.target)) return;
          const host = e.currentTarget;
          const origin = { clientX: e.clientX, clientY: e.clientY };
          const table = host.closest<HTMLElement>(".data-table-wrap");
          const library = host.closest<HTMLElement>(".library");
          const canvas = host.closest<HTMLElement>(".canvas-scroll");
          gesture.current = {
            pointerId: e.pointerId,
            host,
            origin,
            last: origin,
            phase: "pending",
            scrollX: table,
            scrollY: library ?? (table && table.scrollHeight > table.clientHeight ? table : canvas),
            timer: setTimeout(() => {
              const g = gesture.current;
              if (!g || g.phase !== "pending") return;
              g.host.setPointerCapture(g.pointerId);
              g.phase = "drag";
              suppressClick.current = true;
              latest.current.start(source, g.origin);
              setActive(true);
            }, holdMs),
          };
        },
        onPointerMove(e: PointerEvent<HTMLElement>) {
          const g = gesture.current;
          if (!g || e.pointerId !== g.pointerId) return;
          if (g.phase === "pending") {
            if (Math.hypot(e.clientX - g.origin.clientX, e.clientY - g.origin.clientY) < 8) return;
            clearTimeout(g.timer);
            g.host.setPointerCapture(g.pointerId);
            g.phase = "scroll";
            suppressClick.current = true;
          }
          if (g.phase === "drag") latest.current.move(e);
          else {
            if (g.scrollX) g.scrollX.scrollLeft -= e.clientX - g.last.clientX;
            if (g.scrollY) g.scrollY.scrollTop -= e.clientY - g.last.clientY;
          }
          g.last = { clientX: e.clientX, clientY: e.clientY };
          e.preventDefault();
          e.stopPropagation();
        },
        onPointerUp(e: PointerEvent<HTMLElement>) {
          const g = gesture.current;
          if (!g || e.pointerId !== g.pointerId) return;
          gesture.current = null;
          clearTimeout(g.timer);
          if (g.phase !== "pending") {
            e.preventDefault();
            e.stopPropagation();
          }
          if (g.phase === "drag") {
            latest.current.end(e, e);
            setActive(false);
          }
        },
        onPointerCancel(e: PointerEvent<HTMLElement>) {
          if (gesture.current?.pointerId === e.pointerId) cancel();
        },
        onLostPointerCapture(e: PointerEvent<HTMLElement>) {
          // The touched child can lose its implicit capture when the row takes over.
          if (e.target === e.currentTarget && gesture.current?.pointerId === e.pointerId) cancel();
        },
        onContextMenu(e: { preventDefault(): void }) {
          if (gesture.current) e.preventDefault();
        },
      };
  return { active, handlers };
}
