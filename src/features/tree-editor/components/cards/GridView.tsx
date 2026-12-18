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
}: { onShowDetails?: (node: Node) => void; onOpenFullDetails?: (node: Node) => void } = {}) {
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
    levelNodes ?? [],
    !!taskBoard,
  );
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = grid.current;
    if (
      view !== "grid" ||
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
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [view, taskBoard, regularGridNodes.length, gridColumns, setAutoGridColumns]);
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
        {(!taskBoard || !!regularGridNodes.length) && (
          <div ref={grid} className="grid-view" style={gridStyle}>
            {regularGridNodes.slice(0, displayLimit).map((n) => (
              <React.Fragment key={n.id}>
                {
                  <NodeCard
                    node={n}
                    onShowDetails={onShowDetails}
                    onOpenFullDetails={onOpenFullDetails}
                    inspector={false}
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
        {taskBoard && (
          <TaskBoard
            nodes={taskBoardNodes}
            onShowDetails={onShowDetails}
            onOpenFullDetails={onOpenFullDetails}
          />
        )}
      </>
    )
  );
}
