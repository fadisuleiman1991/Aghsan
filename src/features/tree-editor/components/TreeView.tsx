"use client";
import { useTreePresentationState } from "../../../workspace/context";
import TreeOutline from "./TreeOutline";

export default function TreeView() {
  const { view, owned, drop, tree } = useTreePresentationState();
  if (!tree) return null;
  return (
    view === "tree" && (
      <div
        className="outline"
        onDragOver={(e) => owned && e.preventDefault()}
        onDrop={(e) => {
          if (e.target === e.currentTarget) drop(e, null);
        }}
      >
        {<TreeOutline />}
      </div>
    )
  );
}
