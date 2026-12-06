"use client";
import { useEffect, useRef, useState } from "react";
import { messages } from "../../../shared/i18n/translations";
import type { Node } from "../../../domain/trees/model";

import { isMetaTree, validateMetaNodes } from "../../../domain/meta/meta-tree";
import { children, descendants } from "../../../domain/trees/model";
import { relocate, branchMove } from "../../../domain/trees/node-movement";
import type { BranchMove } from "../../../domain/trees/node-movement";
import { dropZone } from "../drop-zone";
import { useCanvasDrag } from "../hooks/useCanvasDrag";
import type { useTreeEditor } from "../hooks/useTreeEditor";
import type { useTreePresentation } from "../hooks/useTreePresentation";

type Editor = ReturnType<typeof useTreeEditor>;
type Presentation = ReturnType<typeof useTreePresentation>;

export function useBranchMovement({
  tree,
  owned,
  commit,
  favoritesOnly,
  view,
  setExpanded,
  setError,
}: Pick<Editor, "tree" | "owned" | "commit"> &
  Pick<Presentation, "favoritesOnly" | "view" | "setExpanded"> & {
    setError: (message: string) => void;
  }) {
  const [multiIds, setMultiIds] = useState<Set<string>>(new Set());
  function toggleMulti(id: string) {
    setMultiIds((previous) => {
      const next = new Set(previous);
      const branch = tree ? descendants(tree.nodes, id) : new Set([id]);
      const all = [...branch].every((key) => previous.has(key));
      if (!previous.has(id)) branch.forEach((key) => next.add(key));
      else if (branch.size > 1 && all) {
        branch.forEach((key) => next.delete(key));
        next.add(id);
      } else branch.forEach((key) => next.delete(key));
      return next;
    });
  }
  useEffect(() => {
    setMultiIds(new Set());
  }, [tree?.id]);
  const drag = useRef<string | null>(null);
  const [nodeDropTarget, setNodeDropTargetState] = useState<{
    id: string;
    zone: "before" | "inside" | "after";
  } | null>(null);
  function canDropNode(id: string, zone: "before" | "inside" | "after") {
    if (!tree || !drag.current || id === drag.current) return false;
    const target = tree.nodes.find((n) => n.id === id);
    if (!target) return false;
    try {
      const parent = zone === "inside" ? id : target.parentId;
      const siblings = children(tree.nodes, parent).filter((n) => n.id !== drag.current);
      const before =
        zone === "before"
          ? id
          : zone === "after"
            ? siblings[siblings.findIndex((n) => n.id === id) + 1]?.id
            : undefined;
      const next = relocate(tree.nodes, drag.current, parent, before);
      if (isMetaTree(tree)) validateMetaNodes(next);
      return true;
    } catch {
      return false;
    }
  }
  function setNodeDropTarget(target: { id: string; zone: "before" | "inside" | "after" } | null) {
    setNodeDropTargetState(target && canDropNode(target.id, target.zone) ? target : null);
  }
  const [movementNode, setMovementNode] = useState<string | null>(null);
  function performBranchMove(id: string, mode: BranchMove, dryRun = false) {
    if (!tree || !owned) return false;
    try {
      const next = branchMove(tree.nodes, id, mode);
      if (isMetaTree(tree)) validateMetaNodes(next);
      if (!dryRun) {
        commit(next);
        setMovementNode(null);
      }
      return true;
    } catch (e) {
      if (!dryRun) setError(e instanceof Error ? e.message : messages.anErrorOccurred);
      return false;
    }
  }
  const { canvasRef, trackNodeDrag, stopDragScroll } = useCanvasDrag(drag, () => setNodeDropTarget(null));
  function finishNodeDrag() {
    drag.current = null;
    setNodeDropTarget(null);
    stopDragScroll();
  }
  function nodeDragOver(e: React.DragEvent, n: Node) {
    if (favoritesOnly || !owned || !drag.current || !canvasRef.current?.contains(e.currentTarget)) return;
    trackNodeDrag(e);
    e.preventDefault();
    e.stopPropagation();
    const zone = dropZone(
      e,
      e.currentTarget.getBoundingClientRect(),
      view === "grid",
      document.documentElement.dir === "rtl",
    );
    setNodeDropTarget({ id: n.id, zone });
  }
  function moveNode(id: string, parentId: string | null, order?: number) {
    if (!tree || !owned) return;
    try {
      const before =
        order === undefined
          ? undefined
          : children(tree.nodes, parentId).filter((n) => n.id !== id)[order]?.id;
      if (commit(relocate(tree.nodes, id, parentId, before)) && parentId)
        setExpanded((s) => new Set([...s, parentId]));
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.anErrorOccurred);
    }
  }
  function drop(e: React.DragEvent, n: Node | null, zone?: "before" | "inside" | "after") {
    e.preventDefault();
    e.stopPropagation();
    if (favoritesOnly || !canvasRef.current?.contains(e.currentTarget)) {
      finishNodeDrag();
      return;
    }
    if (drag.current && owned && tree) {
      const target = zone && n ? { id: n.id, zone } : nodeDropTarget?.id === n?.id ? nodeDropTarget : null;
      try {
        let parent = n?.id || null,
          before: string | undefined;
        if (n && target && target.zone !== "inside") {
          parent = n.parentId;
          const siblings = children(tree.nodes, parent).filter((x) => x.id !== drag.current);
          before =
            target.zone === "before" ? n.id : siblings[siblings.findIndex((x) => x.id === n.id) + 1]?.id;
        }
        if (commit(relocate(tree.nodes, drag.current, parent, before)) && parent)
          setExpanded((s) => new Set([...s, parent]));
      } catch (error) {
        setError(error instanceof Error ? error.message : messages.anErrorOccurred);
      }
    }
    finishNodeDrag();
  }

  return {
    multiIds,
    setMultiIds,
    toggleMulti,
    drag,
    nodeDropTarget,
    setNodeDropTarget,
    canvasRef,
    trackNodeDrag,
    finishNodeDrag,
    nodeDragOver,
    movementNode,
    setMovementNode,
    performBranchMove,
    moveNode,
    drop,
  };
}
