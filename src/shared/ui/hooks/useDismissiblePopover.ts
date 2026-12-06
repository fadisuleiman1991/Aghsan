"use client";
import { useEffect, useRef } from "react";
export function useDismissiblePopover() {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const root = ref.current;
      if (root?.open && !root.contains(e.target as globalThis.Node))
        root.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  function onToggle() {
    const root = ref.current;
    if (root?.open)
      for (const other of document.querySelectorAll<HTMLDetailsElement>(
        "details.advanced-filter[open]",
      ))
        if (other !== root) other.open = false;
  }
  return { ref, onToggle };
}
