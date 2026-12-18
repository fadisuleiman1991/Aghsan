"use client";
import { useMemo, useState } from "react";
import { resolveVerticalDrop, type RowDropHit } from "../drop-zone";
import type { useTreePresentation } from "../hooks/useTreePresentation";

type Presentation = ReturnType<typeof useTreePresentation>;
export type DropMarker = RowDropHit & {
  depth?: number;
  invalid?: boolean;
  reason?: string;
  alternate?: RowDropHit;
};

export function useBranchDropPlacement(
  view: Presentation["view"],
  outlineRows: Presentation["outlineRows"],
  visibleRows: Presentation["visibleRows"],
  displayLimit: number,
) {
  const [nodeDropTarget, setNodeDropTargetState] = useState<DropMarker | null>(null);
  const verticalRows = view === "tree" ? outlineRows : view === "table" ? visibleRows : null;
  const rowIds = useMemo(() => verticalRows?.map(({ node }) => node.id) ?? [], [verticalRows]);
  const rowDepths = useMemo(() => verticalRows?.map(({ depth }) => depth) ?? [], [verticalRows]);
  function resolveDrop(hit: RowDropHit): {
    marker: DropMarker;
    targetId: string | null;
    zone: RowDropHit["zone"];
    alternate?: RowDropHit;
  } {
    if (!verticalRows) return { marker: hit, targetId: hit.id, zone: hit.zone };
    const placement = resolveVerticalDrop(hit, rowIds, rowDepths);
    if (!placement.targetId) return { ...placement, marker: { ...placement.marker, depth: 0 } };
    // At page boundaries the next row may not be mounted yet. Draw the marker
    // on the bottom edge of the current row, at the incoming row's depth.
    if (
      hit.zone === "after" &&
      placement.zone === "before" &&
      rowIds[displayLimit] === placement.targetId
    )
      return { ...placement, marker: { ...hit, depth: verticalRows[displayLimit].depth } };
    return placement;
  }
  return { nodeDropTarget, setNodeDropTargetState, resolveDrop };
}
