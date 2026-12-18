"use client";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { nodeIndex, type Node, type Tree } from "../../../domain/trees/model";
import { afterBranchDisclosure, beforeBranchDisclosure } from "../../../shared/motion/motion";
import { visibleBranchAnchor } from "../branch-expansion";

type DisclosureRow = { node: Pick<Node, "id" | "parentId"> };
type BranchDisclosure = {
  tree: Tree | null;
  view: "tree" | "table" | "grid" | "slides";
  canvasRef: RefObject<HTMLElement | null>;
  outlineRows: readonly DisclosureRow[];
  visibleRows: readonly DisclosureRow[];
  displayLimit: number;
  setDisplayLimit: (limit: number) => void;
  toggle: (id: string) => void;
};

/** Coordinate row disclosure, scroll anchoring, focus and motion without selection state. */
export function useBranchDisclosure({
  tree,
  view,
  canvasRef,
  outlineRows,
  visibleRows,
  displayLimit,
  setDisplayLimit,
  toggle,
}: BranchDisclosure) {
  const branchViewportAnchor = useRef<{
    treeId: string;
    id: string;
    canvas: HTMLElement;
    top: number;
    restoreFocus: boolean;
  } | null>(null);
  useLayoutEffect(() => {
    const anchor = branchViewportAnchor.current;
    const canvas = canvasRef.current;
    if (!anchor) return;
    if (!canvas || tree?.id !== anchor.treeId || (view !== "tree" && view !== "table")) {
      branchViewportAnchor.current = null;
      anchor.canvas.dispatchEvent(new Event(afterBranchDisclosure, { bubbles: true }));
      return;
    }
    const rows = view === "tree" ? outlineRows : visibleRows;
    const index = visibleBranchAnchor(nodeIndex(tree.nodes).byId, rows, anchor.id);
    if (index >= displayLimit) {
      setDisplayLimit(Math.ceil((index + 1) / 200) * 200);
      return;
    }
    branchViewportAnchor.current = null;
    const rowId = rows[index]?.node.id;
    const row = rowId
      ? canvas.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(rowId)}"]`)
      : null;
    if (row) {
      if (anchor.restoreFocus && (rowId !== anchor.id || !row.contains(document.activeElement))) {
        row
          .querySelector<HTMLElement>("button.disclosure:not(:disabled), button.node-name")
          ?.focus({
            preventScroll: true,
          });
      }
      canvas.scrollTop +=
        row.getBoundingClientRect().top - canvas.getBoundingClientRect().top - anchor.top;
    }
    canvas.dispatchEvent(new Event(afterBranchDisclosure, { bubbles: true }));
  });

  return function toggleBranchForNode(id: string) {
    if (!tree) return;

    // A row's arrow controls that branch only; checked rows are bulk-action targets.
    const canvas = canvasRef.current;
    const row = canvas?.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(id)}"]`);
    if (canvas && row) {
      branchViewportAnchor.current = {
        treeId: tree.id,
        id,
        canvas,
        top: row.getBoundingClientRect().top - canvas.getBoundingClientRect().top,
        restoreFocus: row.contains(document.activeElement),
      };
      canvas.dispatchEvent(new Event(beforeBranchDisclosure, { bubbles: true }));
    }
    toggle(id);
  };
}
