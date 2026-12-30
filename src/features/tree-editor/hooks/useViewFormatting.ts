"use client";
import { cardFacesPreferenceKey, defaultCardFacesForTree, linkedCardView, type CardFacesSettings } from "../../../domain/trees/card-faces";
import { useState } from "react";
import { useSavedState } from "../../preferences/settings-store";

export const gridColumnOptions = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

export const defaultOutline = { density: "default", spacing: "normal", guides: false } as const;
export const defaultSlides = { counter: true, image: "contain", transition: true } as const;
export type OutlineFormat = {
  density: "compact" | "default" | "roomy";
  spacing: "narrow" | "normal" | "wide";
  guides: boolean;
  filteredHierarchy?: boolean;
  sortWithinTree?: boolean;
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
  const [gridFlip, setGridFlip] = useSavedState<boolean>(
    key + ":gridFlipOnClick",
    false,
  );
  const [slideFlip, setSlideFlip] = useSavedState<boolean>(
    key + ":slideFlipOnClick",
    false,
  );
  const [cardFaces] = useSavedState<CardFacesSettings>(cardFacesPreferenceKey(treeId), defaultCardFacesForTree(false,!!treeId?.startsWith("meta_")));
  const linkedTo = linkedCardView(cardFaces);
  const [autoGridColumns, setAutoGridColumns] = useState<number>();
  return {
    ownGridFlipOnClick: gridFlip === true,
    ownSlideFlipOnClick: slideFlip === true,
    gridFlipOnClick: (linkedTo === "slides" ? slideFlip : gridFlip) === true,
    gridCardSettingsReadOnly: linkedTo === "slides",
    setGridFlipOnClick: (value: boolean) => { if (linkedTo !== "slides") setGridFlip(value); },
    slideFlipOnClick: (linkedTo === "grid" ? gridFlip : slideFlip) === true,
    slideCardSettingsReadOnly: linkedTo === "grid",
    setSlideFlipOnClick: (value: boolean) => { if (linkedTo !== "grid") setSlideFlip(value); },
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
