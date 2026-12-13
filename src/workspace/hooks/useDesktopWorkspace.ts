"use client";
import { useSyncExternalStore } from "react";

// Match the existing width breakpoint, but leave touch-first screens alone.
const query = "(min-width: 761px) and (hover: hover) and (pointer: fine)";
function subscribe(notify: () => void) {
  const media = window.matchMedia?.(query);
  media?.addEventListener?.("change", notify);
  return () => media?.removeEventListener?.("change", notify);
}
function getSnapshot() {
  return window.matchMedia?.(query).matches ?? false;
}
export function useDesktopWorkspace() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
