"use client";
import { useEffect, useRef } from "react";
import { useSavedState } from "../../features/preferences/settings-store";
import { installMotion } from "./motion";
import type { MotionMode } from "./motion";
export function useMotion() {
  const root = useRef<HTMLDivElement>(null);
  const [mode] = useSavedState<MotionMode>("account:motion", "auto");
  useEffect(() => {
    if (typeof document === "undefined" || !document.documentElement) return;
    const media =
      typeof matchMedia === "function"
        ? matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    const update = () => {
      document.documentElement.dataset.motion =
        mode === "off" || media?.matches ? "off" : "on";
      if (typeof document.dispatchEvent === "function")
        document.dispatchEvent(new Event("aghsan-motion-change"));
    };
    update();
    media?.addEventListener?.("change", update);
    return () => media?.removeEventListener?.("change", update);
  }, [mode]);
  useEffect(() => {
    if (root.current) return installMotion(root.current);
  }, []);
  return root;
}
