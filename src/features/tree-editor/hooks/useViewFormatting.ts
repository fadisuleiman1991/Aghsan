"use client";
import { useState } from "react";
import { useSavedState } from "../../preferences/settings-store";

export const gridColumnOptions = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

const defaultOutline = { density: "default", spacing: "normal", guides: false } as const;
const defaultSlides = { counter: true, image: "contain", transition: true } as const;
export type OutlineFormat = {
  density: "compact" | "default" | "roomy";
  spacing: "narrow" | "normal" | "wide";
  guides: boolean;
};
export type TaskBoardLayout = "auto" | "columns" | "rows";
export type SlideFormat = { counter: boolean; image: "contain" | "cover"; transition: boolean };
export const outlineIndentStep = (spacing?: string) =>
  spacing === "narrow" ? 14 : spacing === "wide" ? 30 : 22;

export function resolvedGridTracks(template: string): number | undefined {
  // A rendered grid exposes resolved track sizes, including empty auto-fill tracks.
  const widths = template.trim().split(/\s+/);
  return widths.every((width) => /^\d+(\.\d+)?px$/.test(width)) ? widths.length : undefined;
}
export function useViewFormatting(treeId?: string) {
  const key = "tree:" + (treeId || "none");
  const [outlineFormat, setOutlineFormat] = useSavedState<OutlineFormat>(
    key + ":outlineFormat",
    defaultOutline,
  );
  const [slideFormat, setSlideFormat] = useSavedState<SlideFormat>(
    key + ":slideFormat",
    defaultSlides,
  );
  const [taskBoardLayout, setTaskBoardLayout] = useSavedState<TaskBoardLayout>(
    key + ":taskBoardLayout",
    "auto",
  );
  const [autoGridColumns, setAutoGridColumns] = useState<number>();
  return {
    taskBoardLayout,
    setTaskBoardLayout,
    outlineFormat,
    setOutlineFormat,
    slideFormat,
    setSlideFormat,
    autoGridColumns,
    setAutoGridColumns,
  };
}
