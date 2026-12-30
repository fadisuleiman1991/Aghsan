"use client";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { isForeignDialogTarget } from "../dialog-event-boundary";
type Point = { clientX: number; clientY: number };
type Callbacks = {
  start: (id: string, point: Point) => void;
  move: (point: Point) => void;
  end: (point: Point, event: TouchEvent) => void;
  cancel: () => void;
};
/** A single TouchEvent lifecycle owns intentional pickup; PointerEvent cancellation
 * caused by native scrolling must never reset a held touch. */
export function useTouchPickup(
  surface: RefObject<HTMLElement | null>,
  enabled: boolean,
  source: string,
  callbacks: Callbacks,
  externalSuppress?: RefObject<boolean>,
  {
    allowButtonAncestor = false,
    captureStart = false,
    holdMs = 350,
    allowStart,
  }: {
    allowButtonAncestor?: boolean;
    captureStart?: boolean;
    holdMs?: number;
    allowStart?: (target: EventTarget | null) => boolean;
  } = {},
) {
  const latest = useRef({ source, callbacks, allowStart });
  latest.current = { source, callbacks, allowStart };
  const localSuppress = useRef(false);
  const suppressClick = externalSuppress || localSuppress;
  const [active, setActive] = useState(false);
  useEffect(() => {
    const el = surface.current;
    if (!enabled || !el) return;
    let state: {
      id: number;
      source: string;
      x: number;
      y: number;
      active: boolean;
    } | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const clearTimer = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    const reset = (notify: boolean) => {
      clearTimer();
      detachTouch();
      const wasActive = state?.active;
      state = null;
      if (wasActive) {
        suppressClick.current = true;
        if (notify) latest.current.callbacks.cancel();
        setActive(false);
        el.dispatchEvent(new CustomEvent("aghsan-node-drag-end", { bubbles: true }));
      }
    };
    const begin = (e: TouchEvent) => {
      reset(true);
      suppressClick.current = false;
      if (e.touches.length !== 1 || isForeignDialogTarget(e.target, el)) return;
      const { allowStart } = latest.current;
      if (
        allowStart
          ? !allowStart(e.target)
          : (e.target as Element | null)?.closest?.(
              "input,textarea,select,a,.task-check,.card-selection" +
                (allowButtonAncestor
                  ? ""
                  : ",button:not(.card-face-toggle):not(.card-face-indicator)"),
            )
      )
        return;
      const t = e.touches[0];
      state = {
        id: t.identifier,
        source: latest.current.source,
        x: t.clientX,
        y: t.clientY,
        active: false,
      };
      attachTouch();
      timer = setTimeout(() => {
        timer = null;
        if (!state) return;
        state.active = true;
        suppressClick.current = true;
        latest.current.callbacks.start(state.source, { clientX: state.x, clientY: state.y });
        setActive(true);
        el.dispatchEvent(new CustomEvent("aghsan-node-drag-start", { bubbles: true }));
      }, holdMs);
    };
    const move = (e: TouchEvent) => {
      if (!state) return;
      if (e.touches.length !== 1) {
        reset(true);
        return;
      }
      const t = Array.from(e.touches).find((t) => t.identifier === state!.id);
      if (!t) return;
      if (!state.active) {
        if (Math.hypot(t.clientX - state.x, t.clientY - state.y) >= 8) {
          suppressClick.current = true;
          reset(false);
        }
        return;
      }
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      latest.current.callbacks.move(t);
    };
    const end = (e: TouchEvent) => {
      if (!state) return;
      const t = Array.from(e.changedTouches).find((t) => t.identifier === state!.id);
      if (!t) return;
      if (state.active) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        latest.current.callbacks.end(t, e);
      }
      reset(false);
    };
    const cancel = () => reset(true);
    const additionalTouch = (e:TouchEvent) => {if(e.touches.length>1)reset(true);};
    const contextMenu = (e: Event) => {
      if (state) e.preventDefault();
    };
    el.addEventListener("touchstart", begin, { passive: true, capture: captureStart });
    el.addEventListener("contextmenu", contextMenu, captureStart);
    // Listen only for a gesture that began on this surface. On a quick swipe,
    // unregister on its first movement and leave scrolling to the browser.
    function attachTouch() {
      document.addEventListener("touchstart", additionalTouch, { capture: true, passive: true });
      document.addEventListener("touchmove", move, { capture: true, passive: false });
      document.addEventListener("touchend", end, { capture: true, passive: false });
      document.addEventListener("touchcancel", cancel, true);
    }
    function detachTouch() {
      document.removeEventListener("touchstart", additionalTouch, true);
      document.removeEventListener("touchmove", move, true);
      document.removeEventListener("touchend", end, true);
      document.removeEventListener("touchcancel", cancel, true);
    }
    return () => {
      clearTimer();
      if (state?.active) latest.current.callbacks.cancel();
      el.removeEventListener("touchstart", begin, captureStart);
      el.removeEventListener("contextmenu", contextMenu, captureStart);
      detachTouch();
    };
  }, [enabled, surface, allowButtonAncestor, captureStart, holdMs, suppressClick]);
  return { active, suppressClick };
}
