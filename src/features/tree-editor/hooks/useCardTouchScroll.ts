"use client";

import { useEffect, type RefObject } from "react";
import { isForeignDialogTarget } from "../../../shared/ui/dialog-event-boundary";

type VerticalScroll = Pick<HTMLElement, "clientHeight" | "scrollHeight" | "scrollTop">;

/** Spend each movement on the card first, then on its view, including the
 * portion of a single movement that crosses the card's boundary. */
export function scrollCardThenView(ports: readonly VerticalScroll[], delta: number) {
  let remaining = delta;
  for (const port of ports) {
    if (Math.abs(remaining) < 0.01) break;
    const before = port.scrollTop;
    const max = Math.max(0, port.scrollHeight - port.clientHeight);
    const available = remaining > 0 ? Math.max(0, max - before) : Math.max(0, before);
    if (!available) continue;
    const used = Math.sign(remaining) * Math.min(Math.abs(remaining), available);
    port.scrollTop = before + used;
    remaining -= used;
  }
  return remaining;
}

const SLOP = 8; // Also used by touch pickup to distinguish a swipe from a hold.
const BODY = ".grid-card-scroll, .slide-card-scroll";
const NATIVE_TARGET =
  "input, textarea, select, [contenteditable], [role=slider], audio, video, iframe";

function outerScrollports(card: HTMLElement) {
  const view = card.closest(".canvas-scroll");
  if (!view) return [];
  const ports: HTMLElement[] = [];
  for (let parent = card.parentElement; parent; parent = parent.parentElement) {
    if (
      parent.scrollHeight > parent.clientHeight &&
      /^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)
    )
      ports.push(parent);
    if (parent === view) break;
  }
  return ports;
}

/** Native nested scrolling can latch onto the inner element for the entire
 * touch. Own only vertical swipes with two scrollports; all other gestures
 * (including gallery swipes, zoom and long-press pickup) stay with their owner. */
export function useCardTouchScroll(surface: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = surface.current;
    if (!element || !enabled) return;
    let gesture: {
      id: number;
      x: number;
      y: number;
      locked: boolean;
      ports: HTMLElement[];
    } | null = null;

    const reset = () => {
      gesture = null;
    };
    const start = (event: TouchEvent) => {
      reset();
      const target = event.target as Element | null;
      if (event.touches.length !== 1 || !target?.closest) return;
      if (isForeignDialogTarget(target, element) || target.closest(NATIVE_TARGET)) return;
      const body = target.closest<HTMLElement>(BODY);
      if (!body || !element.contains(body) || body.scrollHeight <= body.clientHeight) return;
      const outer = outerScrollports(body);
      if (!outer.length) return;
      const touch = event.touches[0];
      gesture = {
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        locked: false,
        ports: [body, ...outer],
      };
    };

    const move = (event: TouchEvent) => {
      if (!gesture) return;
      const touch = event.touches[0];
      if (
        event.defaultPrevented ||
        !event.cancelable ||
        event.touches.length !== 1 ||
        touch?.identifier !== gesture.id
      ) {
        reset();
        return;
      }
      const delta = gesture.y - touch.clientY;
      if (!gesture.locked) {
        const horizontal = Math.abs(touch.clientX - gesture.x);
        if (horizontal >= SLOP && horizontal >= Math.abs(delta)) {
          reset();
          return;
        }
        if (Math.abs(delta) < SLOP || Math.abs(delta) <= horizontal) return;
        gesture.locked = true;
      }
      event.preventDefault();
      gesture.y = touch.clientY;
      scrollCardThenView(gesture.ports, delta);
    };

    // Bubble on the card after the capture listeners for intentional drags
    // and slide navigation; neither should be turned into vertical scrolling.
    element.addEventListener("touchstart", start, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", reset);
    element.addEventListener("touchcancel", reset);
    return () => {
      element.removeEventListener("touchstart", start);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", reset);
      element.removeEventListener("touchcancel", reset);
    };
  }, [surface, enabled]);
}
