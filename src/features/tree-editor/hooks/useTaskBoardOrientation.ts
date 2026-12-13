"use client";
import { useSyncExternalStore } from "react";
import type { TaskBoardLayout } from "./useViewFormatting";

const compactQuery = "(max-width: 720px)";
function subscribe(callback: () => void) {
  const match = window.matchMedia(compactQuery);
  match.addEventListener("change", callback);
  return () => match.removeEventListener("change", callback);
}
const isCompact = () => window.matchMedia(compactQuery).matches;
const desktopOnServer = () => false;

export function useTaskBoardOrientation(layout?: TaskBoardLayout) {
  const compact = useSyncExternalStore(subscribe, isCompact, desktopOnServer);
  return layout === "rows" || (layout !== "columns" && compact) ? "rows" : "columns";
}

export function visibleTaskBoardSlots(width: number, gap: number, orientation: "rows" | "columns") {
  const idealWidth = orientation === "rows" ? 230 : 256;
  return Math.min(8, Math.max(1, Math.floor((width + gap) / (idealWidth + gap))));
}
