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
    const controls = (attribute: string) => [
      ...row.querySelectorAll<HTMLElement>(":scope > [" + attribute + "]"),
    ];
    const px = (value: string) => parseFloat(value) || 0;
    function measure() {
      if (!row || !menu || !row.clientWidth) return;
      const style = getComputedStyle(row);
      const available = row.clientWidth - px(style.paddingInlineStart) - px(style.paddingInlineEnd);
      const gap = px(style.columnGap);
      const reserved =
        menu.getBoundingClientRect().width +
        controls("data-card-fixed-action").reduce(
          (sum, el) => sum + el.getBoundingClientRect().width + gap,
          0,
        );
      const widths = new Map(
        controls("data-card-shortcut").map((el) => [
          el.dataset.cardShortcut as CardShortcut,
          el.getBoundingClientRect().width,
        ]),
      );
      const next = hiddenCardShortcuts(available, reserved, gap, widths);
      setHidden((previous) =>
        previous.size === next.size && [...next].every((id) => previous.has(id)) ? previous : next,
      );
    }
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
    });
    let observed = new Set<Element>();
    function syncControls() {
      const current = new Set([
        row!,
        menu!,
        ...controls("data-card-fixed-action"),
        ...controls("data-card-shortcut"),
      ]);
      for (const el of observed) if (!current.has(el as HTMLElement)) observer.unobserve(el);
      for (const el of current) if (!observed.has(el)) observer.observe(el);
      observed = current;
    }
    syncControls();
    // Shortcuts can appear/disappear without resizing the footer (for example
    // when the first child is added). Re-measure without losing menu access.
    const children =
      typeof MutationObserver === "undefined"
        ? undefined
        : new MutationObserver(() => {
            syncControls();
            measure();
          });
    children?.observe(row, { childList: true });
    return () => {
      children?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [grouped, hasDetails, hasFixedAction]);
  return { footer, hidden };
}
