"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dragLayoutRect } from "../../../shared/ui/drag-visual";
import { hitBranchDrag } from "./branch-drag-hit";
import { messages } from "../../../shared/i18n/translations";
import type { Node } from "../../../domain/trees/model";

import { isMetaTree, validateMetaNodes } from "../../../domain/meta/meta-tree";
import { children, nodeIndex, validateNodes } from "../../../domain/trees/model";
import { validateNodeRelations } from "../../../domain/trees/node-relations";
import { fitMovedNodeLevels, validateRankedTree } from "../../../domain/trees/node-levels";
import {
  nodeActionTargets,
  selectedBranchRoots,
  toggleNodeSelection,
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
import { describeBranchMove, representationChangeQuestion } from "./describe-branch-move";
import { dropZone, type RowDropHit } from "../drop-zone";
import { useBranchDropPlacement, type DropMarker } from "./useBranchDropPlacement";
import { createBranchDropPlan } from "./branch-drop-plan";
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
  flatShortcutView = false,
  filterEligibleIds,
  view,
  outlineRows,
  visibleRows,
  displayLimit,
  expanded,
  setExpanded,
  setScope,
  setSelected,
  setError,
  confirmRepresentation,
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
    flatShortcutView?: boolean;
    filterEligibleIds?:ReadonlySet<string>;
    setError: (message: string) => void;
    confirmRepresentation?: (question: string, submitLabel: string) => Promise<boolean>;
  }) {
  const { activeLanguage, dataDictionary, t } = usePreferences();
  const latestTree = useRef(tree);
  latestTree.current = tree;
  const confirmingMove = useRef(false);
  const [storedMultiIds, setStoredMultiIds] = useState<Set<string>>(new Set());
  const sanitize=useCallback((ids:Set<string>)=>{
    if(!filterEligibleIds)return ids;
    const next=new Set([...ids].filter(id=>filterEligibleIds.has(id)));
    return next.size===ids.size?ids:next;
  },[filterEligibleIds]);
  const multiIds=useMemo(()=>sanitize(storedMultiIds),[sanitize,storedMultiIds]);
  const setMultiIds:typeof setStoredMultiIds=useCallback(next=>setStoredMultiIds(previous=>{
    const clean=sanitize(previous);
    return sanitize(typeof next==="function"?next(clean):next);
  }),[sanitize]);
  useEffect(()=>{
    if(filterEligibleIds) setStoredMultiIds(previous=>{
      const next=sanitize(previous);
      return next.size===previous.size?previous:next;
    });
  },[filterEligibleIds]);
  function toggleMulti(id: string) {
    if(filterEligibleIds&&!filterEligibleIds.has(id))return;
    setMultiIds((previous) => toggleNodeSelection(tree?.nodes ?? [], previous, id, !flatShortcutView,filterEligibleIds));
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
    dropPlan.current = null;
    hoverCache.current = null;
    setNodeDropTarget(null);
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
  // Keep the planner for one immutable source/schema and captured drag
  // selection. A tree edit, permission change or new drag cannot reuse it.
  const dropPlan = useRef<{
    tree: NonNullable<typeof tree>;
    selection: ReadonlySet<string>;
    value: ReturnType<typeof createBranchDropPlan>;
  } | null>(null);
  function currentPlan() {
    if (!tree || !drag.current || !owned || favoritesOnly) return null;
    const previous = dropPlan.current;
    if (previous?.tree.id === tree.id && previous.tree.type === tree.type &&
      previous.tree.nodes === tree.nodes && previous.tree.nodeLevels === tree.nodeLevels &&
      previous.tree.relationTypes === tree.relationTypes && previous.selection === dragIds.current)
      return previous.value;
    const value = createBranchDropPlan(tree, dragIds.current);
    dropPlan.current = { tree, selection: dragIds.current, value };
    return value;
  }
  type HoverPlan = { marker?: DropMarker; valid: boolean; changed: boolean; alternate?: RowDropHit };
  const hoverCache = useRef<{
    planner: ReturnType<typeof createBranchDropPlan>;
    view: typeof view;
    rows: typeof outlineRows | null;
    displayLimit: number;
    results: Map<string, HoverPlan>;
  } | null>(null);
  function previewDrop(hit: RowDropHit): HoverPlan | null {
    if (!tree) return null;
    const planner = currentPlan();
    if (!planner) return null;
    const rows = view === "tree" ? outlineRows : view === "table" ? visibleRows : null;
    let cache = hoverCache.current;
    if (!cache || cache.planner !== planner || cache.view !== view ||
        cache.rows !== rows || cache.displayLimit !== displayLimit) {
      cache = { planner, view, rows, displayLimit, results: new Map() };
      hoverCache.current = cache;
    }
    const key = JSON.stringify([hit.id, hit.zone]);
    const previous = cache.results.get(key);
    if (previous) return previous;
    const placement = resolveDrop(hit);
    const invalid = (reason: string): HoverPlan => ({
      valid: false, changed: false, marker: { ...placement.marker, invalid: true, reason },
    });
    const target = placement.targetId ? nodeIndex(tree.nodes).byId.get(placement.targetId) : null;
    let result: HoverPlan;
    if (placement.targetId && !target) result = invalid(messages.nodeNotFound);
    else {
      try {
        result = {
          changed: planner.preview(target ?? null, placement.zone),
          valid: true,
          marker: placement.marker,
          alternate: placement.alternate,
        };
      } catch (error) {
        result = invalid(error instanceof Error ? error.message : messages.dropActionRejected);
      }
    }
    // Only compact marker results, never full candidate arrays. Bound storage
    // even when a long drag visits a large number of progressive pages.
    if (cache.results.size >= 64) cache.results.delete(cache.results.keys().next().value!);
    cache.results.set(key, result);
    return result;
  }
  const lastMarker = useRef<DropMarker | null>(null);
  const visitBranch = useDragBranchHover(tree?.id, view, (id) => {
    if (!drag.current || !tree || !owned || favoritesOnly) return;
    if (!children(tree.nodes, id).length || !previewDrop({ id, zone: "inside" })?.valid) return;
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  });
  function setNodeDropTarget(hit: RowDropHit | null) {
    let marker: DropMarker | null = null;
    const plan = hit ? previewDrop(hit) : null;
    visitBranch(
      tree &&
        (view === "tree" || view === "table") &&
        hit?.zone === "inside" &&
        plan?.valid &&
        children(tree.nodes, hit.id).length
        ? hit.id
        : null,
    );
    if (plan?.marker && (!plan.valid || plan.changed)) {
      marker = plan.marker;
      if (plan.valid && plan.alternate) {
        const alternative = previewDrop(plan.alternate);
        if (alternative?.valid && alternative.changed)
          marker = { ...marker, alternate: plan.alternate };
      }
    }
    const previous = lastMarker.current;
    if (previous?.id === marker?.id &&
      previous?.zone === marker?.zone &&
      previous?.depth === marker?.depth &&
      previous?.invalid === marker?.invalid &&
      previous?.reason === marker?.reason &&
      previous?.alternate?.id === marker?.alternate?.id &&
      previous?.alternate?.zone === marker?.alternate?.zone) return;
    lastMarker.current = marker;
    setNodeDropTargetState(marker);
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
    const validate = (raw: Node[]) => {
      if (isMetaTree(tree)) return validateMetaNodes(validateNodes(raw));
      const fitted = confirmRepresentation ? fitMovedNodeLevels(raw, tree.nodeLevels) : raw;
      const clean = validateNodes(fitted);
      validateRankedTree(clean, tree.nodeLevels);
      validateNodeRelations(clean, tree.relationTypes);
      return clean;
    };
    if (ids.size > 1) {
      const result = moveSelectedBranchesOneLevel(tree.nodes, ids, mode, validate);
      if (!result.movedIds.length) return null;
      return { ...result, focus: result.movedIds.includes(id) ? id : result.movedIds[0] };
    }
    const next = branchMove(tree.nodes, id, mode, validate);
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
      if (!plan || !tree) return false;
      if (dryRun) return true;
      if (confirmingMove.current) return false;
      const apply = () => {
        if (!commit(plan.next)) return false;
        revealBranchMove(plan.next, plan.focus, plan.movedIds);
        setMovementNode(null);
        return true;
      };
      const question = representationChangeQuestion(tree, tree.nodes, plan.next, t, activeLanguage);
      if (!question || !confirmRepresentation) return apply();
      confirmingMove.current = true;
      void confirmRepresentation(question, t(messages.moveChangeRepresentation)).then((accepted) => {
        if (!accepted) return;
        if (latestTree.current !== tree) return setError(messages.moveRepresentationStale);
        apply();
      }).catch(() => setError(messages.anErrorOccurred)).finally(() => { confirmingMove.current = false; });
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
    dropPlan.current = null;
    hoverCache.current = null;
    setNodeDropTarget(null);
    stopDragScroll();
  }
  // Tree switches and revoked movement privileges cancel the old gesture.
  // View switches preserve its original captured selection, but not markers.
  useEffect(() => {
    if (drag.current) finishNodeDrag();
  }, [tree?.id]);
  useEffect(() => {
    if (!drag.current) return;
    hoverCache.current = null;
    setNodeDropTarget(null);
  }, [view]);
  useEffect(() => {
    if ((!owned || favoritesOnly) && drag.current) finishNodeDrag();
  }, [owned, favoritesOnly]);
  useEffect(() => {
    if (!drag.current) return;
    dropPlan.current = null;
    hoverCache.current = null;
    // Do not display a potentially stale marker after an immutable tree/schema
    // update. The next pointer event uses the current source, not old plans.
    setNodeDropTarget(null);
  }, [tree?.nodes, tree?.nodeLevels, tree?.relationTypes]);
  function nodeDragOver(e: React.DragEvent, n: Node) {
    if (favoritesOnly || !owned || !drag.current || !canvasRef.current?.contains(e.currentTarget))
      return;
    trackNodeDrag(e);
    e.preventDefault();
    e.stopPropagation();
    const hit = hitBranchDrag(canvasRef.current, e, view);
    const zone = hit?.zone ?? dropZone(
      e, dragLayoutRect(e.currentTarget as HTMLElement), view === "grid",
      document.documentElement.dir === "rtl",
    );
    setNodeDropTarget({ id: hit?.id ?? n.id, zone });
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
        const stable = !zone && n
          ? hitBranchDrag(canvasRef.current, e, view) : null;
        const hit = stable ?? (n ? {
          id: n.id,
          zone: zone ?? dropZone(e, dragLayoutRect(e.currentTarget as HTMLElement),
            view === "grid", document.documentElement.dir === "rtl"),
        } : null);
        const placement = hit ? resolveDrop(hit) : null;
        const target = placement?.targetId ? nodeIndex(tree.nodes).byId.get(placement.targetId) : null;
        const planner = placement?.targetId && !target ? null : currentPlan();
        let next: Node[] | null = null;
        // Invalid drops previously stayed on the preview error, rather than
        // opening an extra error dialog. Keep that behavior on release.
        try { next = planner?.apply(target ?? null, placement?.zone ?? "inside") ?? null; }
        catch { /* a rejected drop does not change the tree */ }
        const roots = selectedBranchRoots(tree.nodes, selection);
        if (next && next !== tree.nodes && commit(next) && roots.length)
          revealBranchMove(
            next,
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
