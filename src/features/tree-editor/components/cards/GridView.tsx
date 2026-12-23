"use client";
import React, { useEffect, useRef } from "react";
import { resolvedGridTracks } from "../../hooks/useViewFormatting";
import { useWorkspace } from "../../../../workspace/context";
import NodeCard from "./NodeCard";
import TaskBoard from "../tasks/TaskBoard";
import { partitionLevelCards } from "../../../../domain/trees/node-levels";
import type { Node } from "../../../../domain/trees/model";

export default function GridView({
  onShowDetails,
  onOpenFullDetails,
  previewLevel,
}: { onShowDetails?: (node: Node) => void; onOpenFullDetails?: (node: Node) => void; previewLevel?: {nodes:Node[];taskBoard:boolean;target?:string|null} } = {}) {
  const {
    view,
    levelNodes,
    displayLimit,
    nodeDropTarget,
    drag,
    gridColumns,
    autoGridColumns,
    setAutoGridColumns,
    taskBoard,
  } = useWorkspace();
  const { grid: regularGridNodes, board: taskBoardNodes } = partitionLevelCards(
    previewLevel?.nodes ?? levelNodes ?? [],
    previewLevel?.taskBoard ?? !!taskBoard,
  );
  const grid = useRef<HTMLDivElement>(null);
  const boardVisible=previewLevel?.taskBoard ?? taskBoard;
  // The actual parent card must exist in the preview even if it is beyond the
  // usual preview budget; rendering its preceding siblings preserves geometry.
  const previewLimit=previewLevel?Math.max(80,regularGridNodes.findIndex(n=>n.id===previewLevel.target)+1):displayLimit;
  useEffect(() => {
    const el = grid.current;
    if (
      !!previewLevel || view !== "grid" ||
      (taskBoard && !regularGridNodes.length) ||
      gridColumns ||
      !el ||
      !setAutoGridColumns
    )
      return;
    const measure = () =>
      setAutoGridColumns(resolvedGridTracks(getComputedStyle(el).gridTemplateColumns));
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
    });
    observer.observe(el);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [view, taskBoard, regularGridNodes.length, gridColumns, setAutoGridColumns, previewLevel]);
  const count =
    Number.isInteger(gridColumns) && gridColumns >= 1 && gridColumns <= 8 ? gridColumns : 0;
  const gridStyle = {
    "--ui-grid-card-count": count || autoGridColumns || 1,
    ...(count ? { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` } : {}),
  } as React.CSSProperties;
  const siblings = regularGridNodes.filter((n) => n.id !== drag?.current);
  const targetIndex = siblings.findIndex((n) => n.id === nodeDropTarget?.id);
  const neighbour =
    targetIndex < 0 || !nodeDropTarget || nodeDropTarget.invalid || nodeDropTarget.zone === "inside"
      ? undefined
      : siblings[targetIndex + (nodeDropTarget.zone === "before" ? -1 : 1)]?.id;
  return (
    view === "grid" && (
      <>
        {(!boardVisible || !!regularGridNodes.length) && (
          <div ref={grid} className="grid-view" style={gridStyle}>
            {regularGridNodes.slice(0,previewLimit).map((n) => (
              <React.Fragment key={n.id}>
                {
                  <NodeCard
                    node={n}
                    onShowDetails={onShowDetails}
                    onOpenFullDetails={onOpenFullDetails}
                    inspector={false}
                    pinchPreview={!!previewLevel}
                    dropEdge={
                      n.id === neighbour
                        ? nodeDropTarget?.zone === "before"
                          ? "after"
                          : "before"
                        : undefined
                    }
                  />
                }
              </React.Fragment>
            ))}
          </div>
        )}
        {boardVisible && (
          <TaskBoard
            nodes={taskBoardNodes}
            pinchPreview={!!previewLevel}
            onShowDetails={onShowDetails}
            onOpenFullDetails={onOpenFullDetails}
          />
        )}
      </>
    )
  );
}
