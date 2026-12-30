"use client";
import { useWorkspace } from "../../../../workspace/context";
import TreeOutline from "./TreeOutline";

export default function TreeView() {
  const { view, canEdit, drop, tree, outlineFormat, favoritesOnly, projectedFilteredHierarchy } = useWorkspace();
  if (!tree) return null;
  return (
    view === "tree" && (
      <div
        className="outline"
        data-outline-density={outlineFormat?.density}
        data-outline-guides={(!favoritesOnly && outlineFormat?.guides) || undefined}
        onDragOver={(e) => canEdit && !projectedFilteredHierarchy && e.preventDefault()}
        onDrop={(e) => {
          if (!projectedFilteredHierarchy && e.target === e.currentTarget) drop(e, null);
        }}
      >
        {<TreeOutline />}
      </div>
    )
  );
}
