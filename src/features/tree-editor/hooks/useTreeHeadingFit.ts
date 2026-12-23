"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { treeHeadingFit } from "../tree-heading-fit";

export function useTreeHeadingFit() {
  const heading = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLElement>(null);
  const identity = useRef<HTMLDivElement>(null);
  const full = useRef<HTMLSpanElement>(null);
  const compact = useRef<HTMLButtonElement>(null);
  const [fit, setFit] = useState<ReturnType<typeof treeHeadingFit>>("full");
  useLayoutEffect(() => {
    const row = heading.current,
      name = title.current,
      type = identity.current,
      expanded = full.current,
      button = compact.current;
    if (!row || !name || !type || !expanded || !button) return;
    const share = row.querySelector(".tree-share-button");
    const width = (el: Element | null) => el?.getBoundingClientRect().width ?? 0;
    function fitRow() {
      if (!row) return;
      const style = getComputedStyle(row);
      const px = (value: string) => parseFloat(value) || 0;
      const available = row.clientWidth - px(style.paddingInlineStart) - px(style.paddingInlineEnd);
      if (available <= 0) return;
      const typeWidth = width(type);
      const shareWidth = width(share);
      const gap = px(style.columnGap);
      const fixed =
        typeWidth +
        shareWidth +
        gap * (typeWidth ? 2 : 1) +
        (shareWidth && share ? px(getComputedStyle(share).marginInlineStart) : 0);
      setFit(
        treeHeadingFit(available, width(name), fixed + width(expanded), fixed + width(button)),
      );
    }
    fitRow();
    if (typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; fitRow(); });
    });
    for (const element of [row, name, type, expanded, button, share])
      if (element) observer.observe(element);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
  return { heading, title, identity, full, compact, fit };
}
