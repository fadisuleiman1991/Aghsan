"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { hiddenCardShortcuts, type CardShortcut } from "../card-action-fit";

export function useCardActionFit(grouped: boolean, hasDetails: boolean, hasFixedAction = false) {
  const footer = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<ReadonlySet<CardShortcut>>(() => new Set());
  useLayoutEffect(() => {
    const row = footer.current;
    const menu = row?.querySelector?.<HTMLElement>(".card-action-menu");
    if (!row || !menu) return;
    const shortcuts = [...row.querySelectorAll<HTMLElement>(":scope > [data-card-shortcut]")];
    const fixed = [...row.querySelectorAll<HTMLElement>(":scope > [data-card-fixed-action]")];
    const px = (value: string) => parseFloat(value) || 0;
    function measure() {
      if (!row || !menu || !row.clientWidth) return;
      const style = getComputedStyle(row);
      const available = row.clientWidth - px(style.paddingInlineStart) - px(style.paddingInlineEnd);
      const gap = px(style.columnGap);
      const reserved = menu.getBoundingClientRect().width + fixed.reduce((sum, el) => sum + el.getBoundingClientRect().width + gap, 0);
      const widths = new Map(shortcuts.map(el => [
        el.dataset.cardShortcut as CardShortcut, el.getBoundingClientRect().width,
      ]));
      const next = hiddenCardShortcuts(available, reserved, gap, widths);
      setHidden(previous => previous.size === next.size && [...next].every(id => previous.has(id)) ? previous : next);
    }
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    for (const el of [row, menu, ...fixed, ...shortcuts]) observer.observe(el);
    return () => observer.disconnect();
  }, [grouped, hasDetails, hasFixedAction]);
  return { footer, hidden };
}
