"use client";
import React from "react";
import { useTreePresentationState } from "../../../workspace/context";
import NodeCard from "./NodeCard";

export default function GridView() {
  const { view, levelNodes, displayLimit, nodeDropTarget, drag, gridColumns } = useTreePresentationState();
  const siblings = levelNodes.filter((n) => n.id !== drag?.current);
  const targetIndex = siblings.findIndex((n) => n.id === nodeDropTarget?.id);
  const neighbour = targetIndex < 0 || !nodeDropTarget || nodeDropTarget.zone === "inside"
    ? undefined
    : siblings[targetIndex + (nodeDropTarget.zone === "before" ? -1 : 1)]?.id;
  return (
    view === "grid" && (
      <div className="grid-view" style={Number.isInteger(gridColumns) && gridColumns >= 1 && gridColumns <= 8 ? { gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` } : undefined}>
        {levelNodes.slice(0, displayLimit).map((n) => (
          <React.Fragment key={n.id}>
            {<NodeCard node={n} inspector={false} dropEdge={n.id === neighbour ? (nodeDropTarget?.zone === "before" ? "after" : "before") : undefined} />}
          </React.Fragment>
        ))}
      </div>
    )
  );
}
