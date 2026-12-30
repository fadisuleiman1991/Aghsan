"use client";
import { useSyncExternalStore } from "react";

// Match the application's existing phone/desktop layout boundary.
export const desktopViewportMediaQuery = "(min-width: 761px)";
const media = () => typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(desktopViewportMediaQuery) : null;
const desktop = () => media()?.matches ?? false;
const server = () => false;
function subscribe(update: () => void) {
  const match = media();
  match?.addEventListener?.("change", update);
  return () => match?.removeEventListener?.("change", update);
}
export function useDesktopViewport() {
  return useSyncExternalStore(subscribe, desktop, server);
}
