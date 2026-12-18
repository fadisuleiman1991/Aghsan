"use client";
import { useSyncExternalStore } from "react";

// Layout follows viewport width; touch and mouse input can coexist on large screens.
export const desktopWorkspaceMediaQuery = "(min-width: 761px)";
function subscribe(notify: () => void) {
  const media = window.matchMedia?.(desktopWorkspaceMediaQuery);
  media?.addEventListener?.("change", notify);
  return () => media?.removeEventListener?.("change", notify);
}
function getSnapshot() {
  return window.matchMedia?.(desktopWorkspaceMediaQuery).matches ?? false;
}
export function useDesktopWorkspace() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
