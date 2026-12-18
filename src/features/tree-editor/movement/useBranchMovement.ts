"use client";
import { useEffect, useRef, useState } from "react";
import { messages } from "../../../shared/i18n/translations";
import type { Node } from "../../../domain/trees/model";

import { isMetaTree, validateMetaNodes } from "../../../domain/meta/meta-tree";
import { children, descendants, nodeIndex } from "../../../domain/trees/model";
import { validateNodeRelations } from "../../../domain/trees/node-relations";
import { validateRankedTree } from "../../../domain/trees/node-levels";
import {
  dropSelectedBranches,
  nodeActionTargets,
  selectedBranchRoots,
} from "../../../domain/trees/bulk-branches";
import { moveSelectedBranchesOneLevel } from "../../../domain/trees/selected-branch-movement";
import { relocate, branchMove } from "../../../domain/trees/node-movement";
import type { BranchMove } from "../../../domain/trees/node-movement";
import {
  carriedBranchRows,
  createBranchDragPreview,
  type DragOrigin,
  type DragPoint,
} from "./branch-drag-preview";
import { usePreferences } from "../../preferences/preferences";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { describeBranchMove } from "./describe-branch-move";
import { dropZone, type RowDropHit } from "../drop-zone";
import { useBranchDropPlacement, type DropMarker } from "./useBranchDropPlacement";
import { useDragBranchHover } from "./useDragBranchHover";
import { useCanvasDrag } from "../hooks/useCanvasDrag";
import type { useTreeEditor } from "../hooks/useTreeEditor";
import type { useTreePresentation } from "../hooks/useTreePresentation";

type Editor = ReturnType<typeof useTreeEditor>;
type Presentation = ReturnType<typeof useTreePresentation>;
const noExpandedBranches: ReadonlySet<string> = new Set();

export function useBranchMovement({
  tree,
  owned,
  commit,
  favoritesOnly,
  view,
  outlineRows,
  visibleRows,
  displayLimit,
  expanded,
  setExpanded,
  setScope,
  setSelected,
  setError,
}: Pick<Editor, "tree" | "owned" | "commit"> &
  Pick<
    Presentation,
    | "favoritesOnly"
    | "view"
    | "outlineRows"
    | "visibleRows"
    | "displayLimit"
    | "expanded"
    | "setExpanded"
    | "setScope"
    | "setSelected"
  > & {
    setError: (message: string) => void;
  }) {
  const { activeLanguage, dataDictionary, t } = usePreferences();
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
  const dragIds = useRef<Set<string>>(new Set());
  const dragPreview = useRef<ReturnType<typeof createBranchDragPreview>>(null);
  function closeDragPreview() {
    dragPreview.current?.remove();
    dragPreview.current = null;
  }
  useEffect(() => closeDragPreview, [tree?.id, view]);
  function startNodeDrag(id: string, origin?: DragOrigin) {
    if (!tree || !owned || favoritesOnly) return false;
    closeDragPreview();
    visitBranch(null);
    drag.current = id;
    dragIds.current = nodeActionTargets(tree.nodes, multiIds, id);
    if (origin && typeof document !== "undefined" && document.body) {
      const rows = carriedBranchRows(
        tree.nodes,
        dragIds.current,
        view === "tree" || view === "table" ? expanded : noExpandedBranches,
      );
      dragPreview.current = createBranchDragPreview(
        document,
        rows,
        origin,
        (node) => translatedTreeText(node, node.name, activeLanguage, dataDictionary),
        t(messages.carriedNodesCount, rows.length),
        canvasRef.current ? { canvas: canvasRef.current, anchorId: id } : undefined,
      );
    }
    return !!dragPreview.current;
  }
  const { nodeDropTarget, setNodeDropTargetState, resolveDrop } = useBranchDropPlacement(
    view,
    outlineRows,
    visibleRows,
    displayLimit,
  );
  function planDrop(hit: RowDropHit | null) {
    if (!tree || !drag.current) return null;
    const placement = hit ? resolveDrop(hit) : null;
    const marker = placement?.marker;
    const invalid = (reason: string) => ({
      next: null,
      marker: marker ? { ...marker, invalid: true, reason } : undefined,
      alternate: undefined,
    });
    const target = placement?.targetId ? nodeIndex(tree.nodes).byId.get(placement.targetId) : null;
    if (placement?.targetId && !target) return invalid(messages.nodeNotFound);
    const zone = placement?.zone ?? "inside";
    try {
      const next = dropSelectedBranches(tree.nodes, dragIds.current, target ?? null, zone);
      if (isMetaTree(tree)) validateMetaNodes(next);
      else {
        if (tree.nodeLevels) validateRankedTree(next, tree.nodeLevels);
        if (tree.relationTypes?.length) validateNodeRelations(next, tree.relationTypes);
      }
      if (target && zone !== "inside") {
        // The stored order groups categories before items. Reject any drop
        // whose exact location this rule would silently change.
        const roots = selectedBranchRoots(tree.nodes, dragIds.current);
        const siblings = children(next, target.parentId);
        const offset =
          siblings.findIndex((node) => node.id === target.id) +
          (zone === "before" ? -roots.length : 1);
        if (!roots.every((node, i) => siblings[offset + i]?.id === node.id))
          return invalid(messages.dropCategoryOrder);
      }
      return { next, marker, alternate: placement?.alternate };
    } catch (error) {
      return invalid(error instanceof Error ? error.message : messages.dropActionRejected);
    }
  }
  const visitBranch = useDragBranchHover(tree?.id, view, (id) => {
    if (!drag.current || !tree || !owned || favoritesOnly) return;
    if (!children(tree.nodes, id).length || !planDrop({ id, zone: "inside" })?.next) return;
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  });
  function setNodeDropTarget(hit: RowDropHit | null) {
    let marker: DropMarker | null = null;
    const plan = hit ? planDrop(hit) : null;
    visitBranch(
      tree &&
        (view === "tree" || view === "table") &&
        hit?.zone === "inside" &&
        plan?.next &&
        children(tree.nodes, hit.id).length
        ? hit.id
        : null,
    );
    if (plan?.marker && plan.next !== tree?.nodes) {
      marker = plan.marker;
      if (plan.next && plan.alternate) {
        const alternative = planDrop(plan.alternate);
        if (alternative?.next && alternative.next !== tree?.nodes)
          marker = { ...marker, alternate: plan.alternate };
      }
    }
    setNodeDropTargetState((previous) =>
      previous?.id === marker?.id &&
      previous?.zone === marker?.zone &&
      previous?.depth === marker?.depth &&
      previous?.invalid === marker?.invalid &&
      previous?.reason === marker?.reason &&
      previous?.alternate?.id === marker?.alternate?.id &&
      previous?.alternate?.zone === marker?.alternate?.zone
        ? previous
        : marker,
    );
  }
  const [movementNode, setMovementNode] = useState<string | null>(null);
  useEffect(() => setMovementNode(null), [tree?.id, view]);
  const moveSequence = useRef(0);
  const [lastMove, setLastMove] = useState<{
    treeId: string;
    result: NonNullable<ReturnType<typeof describeBranchMove>> & { sequence: number };
  } | null>(null);
  const movedNode =
    lastMove && lastMove.treeId === tree?.id
      ? tree.nodes.find(({ id }) => id === lastMove.result.node.id)
      : undefined;
  const recentBranchMove =
    lastMove &&
    movedNode &&
    movedNode.parentId === lastMove.result.node.parentId &&
    movedNode.order === lastMove.result.node.order
      ? lastMove.result
      : null;
  useEffect(() => {
    if (!lastMove) return;
    const timeout = setTimeout(() => setLastMove(null), 3000);
    return () => clearTimeout(timeout);
  }, [lastMove]);

  function revealBranchMove(next: Node[], id: string, movedIds: readonly string[] = [id]) {
    if (!tree) return;
    const result = describeBranchMove(tree.nodes, next, id, movedIds);
    if (!result) return;
    if (view === "grid" || view === "slides") setScope(result.node.parentId);
    const index = nodeIndex(next).byId;
    const pathIds = new Set<string>();
    for (const moved of result.affectedIds)
      for (
        let parent = index.get(moved)?.parentId;
        parent && !pathIds.has(parent);
        parent = index.get(parent)?.parentId
      )
        pathIds.add(parent);
    setExpanded((expanded) => new Set([...expanded, ...pathIds]));
    setSelected(id, false);
    setLastMove({ treeId: tree.id, result: { ...result, sequence: ++moveSequence.current } });
  }

  function planBranchMove(id: string, mode: BranchMove) {
    if (!tree || !owned || favoritesOnly) return null;
    const ids = nodeActionTargets(tree.nodes, multiIds, id);
    const validate = isMetaTree(tree)
      ? validateMetaNodes
      : tree.relationTypes?.length
        ? (nodes: Node[]) => {
            validateNodeRelations(nodes, tree.relationTypes);
            return nodes;
          }
        : undefined;
    if (ids.size > 1) {
      const result = moveSelectedBranchesOneLevel(tree.nodes, ids, mode, validate);
      if (!result.movedIds.length) return null;
      return { ...result, focus: result.movedIds.includes(id) ? id : result.movedIds[0] };
    }
    const next = branchMove(tree.nodes, id, mode);
    validate?.(next);
    return { next, focus: id, movedIds: [id] };
  }

  function previewBranchMove(id: string, mode: BranchMove) {
    try {
      const plan = planBranchMove(id, mode);
      return tree && plan
        ? describeBranchMove(tree.nodes, plan.next, plan.focus, plan.movedIds)
        : null;
    } catch {
      return null;
    }
  }

  function performBranchMove(id: string, mode: BranchMove, dryRun = false) {
    try {
      const plan = planBranchMove(id, mode);
      if (!plan) return false;
      if (dryRun) return true;
      if (!commit(plan.next)) return false;
      revealBranchMove(plan.next, plan.focus, plan.movedIds);
      setMovementNode(null);
      return true;
    } catch (e) {
      if (!dryRun) setError(e instanceof Error ? e.message : messages.anErrorOccurred);
      return false;
    }
  }
  const followPreview = (point: DragPoint) => dragPreview.current?.move(point);
  const { canvasRef, trackNodeDrag, stopDragScroll } = useCanvasDrag(
    drag,
    () => setNodeDropTarget(null),
    followPreview,
  );
  function trackPointerDrag(point: DragPoint) {
    followPreview(point);
    trackNodeDrag(point);
  }
  function finishNodeDrag() {
    closeDragPreview();
    drag.current = null;
    dragIds.current = new Set();
    setNodeDropTarget(null);
    stopDragScroll();
  }
  function nodeDragOver(e: React.DragEvent, n: Node) {
    if (favoritesOnly || !owned || !drag.current || !canvasRef.current?.contains(e.currentTarget))
      return;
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
      const source = drag.current;
      const selection = dragIds.current;
      try {
        const hit = n
          ? {
              id: n.id,
              zone:
                zone ??
                dropZone(
                  e,
                  e.currentTarget.getBoundingClientRect(),
                  view === "grid",
                  document.documentElement.dir === "rtl",
                ),
            }
          : null;
        const plan = planDrop(hit);
        const roots = selectedBranchRoots(tree.nodes, selection);
        if (plan?.next && plan.next !== tree.nodes && commit(plan.next) && roots.length)
          revealBranchMove(
            plan.next,
            roots.find((node) => node.id === source)?.id ?? roots[0].id,
            roots.map((node) => node.id),
          );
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
    startNodeDrag,
    nodeDropTarget,
    setNodeDropTarget,
    canvasRef,
    trackNodeDrag: trackPointerDrag,
    finishNodeDrag,
    nodeDragOver,
    movementNode,
    setMovementNode,
    performBranchMove,
    previewBranchMove,
    revealBranchMove,
    recentBranchMove,
    moveNode,
    drop,
  };
}
