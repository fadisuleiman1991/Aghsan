"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createDragCarry, dragLayoutRect, type DragAxis } from "../drag-visual";

export function sortableDropEdge(
  keys: readonly string[], source: string, target: string | undefined,
): "before" | "after" | undefined {
  const from = keys.indexOf(source);
  const to = target === undefined ? -1 : keys.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  return from < to ? "after" : "before";
}

type Options = {
  axis: DragAxis;
  slots: (key: string) => { key: string; element: HTMLElement }[];
  move: (source: string, target: string) => void;
  scrollContainer?: () => HTMLElement | null;
  scrolls?: (source: string) => boolean;
  carry?: (source: string, element: HTMLElement) => HTMLElement;
  axisOnly?: boolean;
};

type Session = {
  id: number;
  key: string;
  handle: HTMLElement;
  element: HTMLElement;
  start: number;
  cross: number;
  scroll: number;
  keys: string[];
  slots: { key: string; start: number; end: number; crossStart: number; crossEnd: number }[];
  target?: string;
  carry?: ReturnType<typeof createDragCarry>;
  started?: boolean;
  rendered?: boolean;
};

export function useSortableDrag(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const session = useRef<Session | null>(null);
  const [preview, setPreview] = useState<{
    source: string;
    target?: string;
      keys: string[];
  }>();
  const clear = (unmount = false) => {
    const value = session.current;
    session.current = null;
    if (value) {
      value.carry?.remove();
      if (value.handle.hasPointerCapture?.(value.id))
        value.handle.releasePointerCapture?.(value.id);
    }
    if (!unmount) setPreview(undefined);
  };
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !session.current) return;
      clear();
      event.preventDefault();
      event.stopPropagation();
    };
    if (typeof document !== "undefined") document.addEventListener("keydown", onEscape, true);
    return () => {
      if (typeof document !== "undefined") document.removeEventListener("keydown", onEscape, true);
      clear(true);
    };
  }, []);
  const primary = (event: PointerEvent<HTMLElement>) =>
    options.axis === "x" ? event.clientX : event.clientY;
  const secondary = (event: PointerEvent<HTMLElement>) =>
    options.axis === "x" ? event.clientY : event.clientX;
  const scroll = (source: string) => {
    if (latest.current.scrolls?.(source) === false) return 0;
    const container = latest.current.scrollContainer?.();
    return (options.axis === "x" ? container?.scrollLeft : container?.scrollTop) ?? 0;
  };
  function grip(key: string) {
    return {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || !event.isPrimary || session.current) return;
        const candidates = latest.current.slots(key);
        const element = candidates.find((candidate) => candidate.key === key)?.element;
        if (!element || candidates.length < 2) return;
        const x = options.axis === "x";
        const slots = candidates.map(({ key, element }) => {
          const r = dragLayoutRect(element);
          return {
            key,
            start: x ? r.left : r.top,
            end: x ? r.right : r.bottom,
            crossStart: x ? r.top : r.left,
            crossEnd: x ? r.bottom : r.right,
          };
        });
        session.current = {
          id: event.pointerId,
          key,
          handle: event.currentTarget,
          element,
          start: primary(event),
          cross: secondary(event),
          scroll: scroll(key),
          keys: candidates.map((candidate) => candidate.key),
          slots,
        };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const drag = session.current;
        if (drag?.id !== event.pointerId || drag.key !== key) return;
        const relative = primary(event) + scroll(key) - drag.scroll;
        if (!drag.started) {
          if (Math.abs(relative - drag.start) < 4) return;
          drag.started = true;
          const clientX = options.axis === "x" ? drag.start : drag.cross;
          const clientY = options.axis === "y" ? drag.start : drag.cross;
          drag.carry = createDragCarry(
            drag.element,
            { clientX, clientY },
            {
              content: latest.current.carry?.(key, drag.element),
            },
          );
        }
        drag.carry?.move({
          clientX: options.axisOnly && options.axis === "y" ? drag.cross : event.clientX,
          clientY: options.axisOnly && options.axis === "x" ? drag.cross : event.clientY,
        });
        const cross = secondary(event);
        const hit = drag.slots.find(
          (slot) =>
            slot.start <= relative &&
            relative < slot.end &&
            (options.axisOnly || (slot.crossStart <= cross && cross < slot.crossEnd)),
        );
        const target = hit && hit.key !== key ? hit.key : undefined;
        if (drag.target === target && drag.rendered) return;
        drag.rendered = true;
        drag.target = target;
        setPreview({ source: key, target, keys: drag.keys });
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        const drag = session.current;
        if (drag?.id !== event.pointerId || drag.key !== key) return;
        clear();
        if (drag.started && drag.target) latest.current.move(key, drag.target);
      },
      onPointerCancel(event: PointerEvent<HTMLElement>) {
        if (session.current?.id === event.pointerId) clear();
      },
      onLostPointerCapture(event: PointerEvent<HTMLElement>) {
        if (session.current?.id === event.pointerId) clear();
      },
    };
  }
  function item(key: string) {
    return {
      held: preview?.source === key,
      edge: preview && preview.target === key
        ? sortableDropEdge(preview.keys, preview.source, key)
        : undefined,
    };
  }
  return { grip, previewing: !!preview, target: preview?.target, item };
}
