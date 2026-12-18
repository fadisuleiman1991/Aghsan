"use client";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type DragEvent,
} from "react";
import type { Node } from "../../domain/trees/model";
import {
  carriedBranchRows,
  createBranchDragPreview,
  type DragOrigin,
  type DragPoint,
} from "../tree-editor/movement/branch-drag-preview";
import { useDragBranchHover } from "../tree-editor/movement/useDragBranchHover";
import { messages as m } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";
import { dropZone, type DropZone, type RowDropHit } from "../tree-editor/drop-zone";
import type { DropMarker } from "../tree-editor/movement/useBranchDropPlacement";
import { useCanvasDrag } from "../tree-editor/hooks/useCanvasDrag";
import { useSettings } from "../preferences/settings-store";
import {
  applyInterfaceLayout,
  interfaceLayoutMatches,
  resetInterfaceLayout,
  type ManagementConfig,
  type ToolbarSize,
} from "../../shared/preferences/management-config";
import {
  interfaceItem,
  moveInterfaceItems,
  primaryUtilityNode,
  secondaryUtilityNode,
  toggleInterfaceHidden,
  utilityPlacement,
} from "./interface-layout";
import { moveOperationItems, normalizeOperationPositions, operationStep } from "./operation-layout";
import { useManagementConfig } from "./useManagementConfig";

const rowSelector =
  ".outline-row[data-node-id],tr[data-node-id],.grid-view > .node-card[data-node-id]";
type LayoutHistory = {
  draft: ManagementConfig | null;
  past: ManagementConfig[];
  future: ManagementConfig[];
};
const emptyHistory: LayoutHistory = { draft: null, past: [], future: [] };
type DragDisplay = {
  nodes: Node[];
  expanded: ReadonlySet<string>;
  view: string;
  toggle: (id: string) => void;
  t: Translate;
};
const rowControl =
  "input,label,select,textarea,a,summary,[contenteditable=true],button:not(.node-name)";

export function useInterfaceLayoutEditor(
  enabled: boolean,
  deviceSize: ToolbarSize,
  mode: "interface" | "operations" = "interface",
) {
  const { config, save } = useManagementConfig();
  const { ready } = useSettings();
  const [history, setHistory] = useState<LayoutHistory>(emptyHistory);
  const { draft, past, future } = history;
  const dragDisplay = useRef<DragDisplay | null>(null);
  const dragPreview = useRef<ReturnType<typeof createBranchDragPreview>>(null);
  const [profile, setProfile] = useState<ToolbarSize | null>(null);
  const [multiIds, setMultiIds] = useState<Set<string>>(new Set());
  const [nodeDropTarget, setMarker] = useState<DropMarker | null>(null);
  const source = useRef<string | null>(null);
  const sources = useRef<string[]>([]);
  const pointerCleanup = useRef<(() => void) | null>(null);
  const suppressClick = useRef(false);
  useEffect(
    () => () => {
      pointerCleanup.current?.();
      dragPreview.current?.remove();
    },
    [],
  );
  const size = profile ?? deviceSize;
  const layout = draft ?? config;
  const same = (a: ManagementConfig, b: ManagementConfig) =>
    mode === "operations"
      ? JSON.stringify(a.operationPositions ?? []) === JSON.stringify(b.operationPositions ?? [])
      : interfaceLayoutMatches(a, b);
  const dirty = !!draft && !same(draft, config);
  const visitBranch = useDragBranchHover(enabled ? "system-" + mode : undefined, "layout", (id) => {
    const display = dragDisplay.current;
    if (source.current && display && (display.view === "tree" || display.view === "table"))
      display.toggle(id);
  });
  const {
    canvasRef,
    trackNodeDrag: trackScroll,
    stopDragScroll,
  } = useCanvasDrag(source, () => {
    setMarker(null);
    visitBranch(null);
  });
  function trackNodeDrag(point: DragPoint) {
    dragPreview.current?.move(point);
    trackScroll(point);
  }
  function stage(update: (value: ManagementConfig) => ManagementConfig | null) {
    setHistory((current) => {
      const previous = current.draft ?? config;
      const next = update(previous);
      return next && !same(next, previous)
        ? { draft: next, past: [...current.past.slice(-49), previous], future: [] }
        : current;
    });
  }
  function undo() {
    finishNodeDrag();
    setHistory((current) => {
      const prior = current.past.at(-1);
      return prior
        ? {
            draft: prior,
            past: current.past.slice(0, -1),
            future: [current.draft ?? config, ...current.future],
          }
        : current;
    });
  }
  function redo() {
    finishNodeDrag();
    setHistory((current) => {
      const next = current.future[0];
      return next
        ? {
            draft: next,
            past: [...current.past, current.draft ?? config],
            future: current.future.slice(1),
          }
        : current;
    });
  }
  const movable = (id: string) =>
    enabled &&
    (mode === "operations" ? /^(?:operation|op|setting)-/.test(id) : !!interfaceItem(id));
  function moveItems(
    current: ManagementConfig,
    ids: string[],
    targetId: string,
    zone: DropZone,
    nodes = dragDisplay.current?.nodes ?? [],
  ) {
    if (mode === "interface") return moveInterfaceItems(current, ids, targetId, zone, size);
    const positions = moveOperationItems(nodes, ids, targetId, zone);
    return positions ? { ...current, operationPositions: positions } : null;
  }
  function step(id: string, action: "indent" | "outdent", nodes: Node[]) {
    const item = interfaceItem(id);
    const target =
      mode === "operations"
        ? operationStep(nodes, id, action)
        : item?.kind === "utility" &&
            utilityPlacement(layout, item.id, size) ===
              (action === "indent" ? "primary" : "secondary")
          ? {
              id: action === "indent" ? secondaryUtilityNode : primaryUtilityNode,
              zone: "inside" as const,
            }
          : null;
    return target && canMove(targets(id), target.id, target.zone, nodes) ? target : null;
  }
  const targets = (id: string) => (multiIds.has(id) ? [...multiIds] : [id]);
  function toggleMulti(id: string) {
    if (!movable(id)) return;
    setMultiIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function finishNodeDrag() {
    dragPreview.current?.remove();
    dragPreview.current = null;
    visitBranch(null);
    source.current = null;
    sources.current = [];
    setMarker(null);
    stopDragScroll();
  }
  function startNodeDrag(id: string, origin?: DragOrigin) {
    if (!movable(id)) return false;
    finishNodeDrag();
    source.current = id;
    sources.current = targets(id);
    const display = dragDisplay.current,
      canvas = canvasRef.current;
    if (origin && display && canvas) {
      const rows = carriedBranchRows(
        display.nodes,
        new Set(sources.current),
        display.view === "tree" || display.view === "table" ? display.expanded : new Set(),
      );
      dragPreview.current = createBranchDragPreview(
        canvas.ownerDocument,
        rows,
        origin,
        (node) => node.name,
        display.t(m.carriedNodesCount, rows.length),
        { canvas, anchorId: id },
      );
    }
    if (origin) trackNodeDrag(origin);
    return !!dragPreview.current;
  }
  function planDrop(hit: RowDropHit) {
    return canMove(sources.current, hit.id, hit.zone);
  }
  function setNodeDropTarget(hit: RowDropHit | null) {
    if (!source.current || !hit) {
      setMarker(null);
      visitBranch(null);
      return;
    }
    const valid = !!planDrop(hit);
    const display = dragDisplay.current;
    visitBranch(
      valid && hit.zone === "inside" && display?.nodes.some((node) => node.parentId === hit.id)
        ? hit.id
        : null,
    );
    const picked = sources.current;
    const kinds = new Set(
      picked.map((id) =>
        mode === "interface"
          ? interfaceItem(id)?.kind
          : display?.nodes.find((node) => node.id === id)?.kind,
      ),
    );
    const reason = valid
      ? undefined
      : picked.includes(hit.id)
        ? m.aNodeCannotBeMovedIntoItself
        : kinds.size > 1
          ? m.dropMixedLayoutTypes
          : mode === "interface"
            ? moveItems(layout, picked, hit.id, hit.zone)
              ? m.dropSamePosition
              : m.dropInterfaceLocation
            : m.dropOperationLocation;
    const marker = { ...hit, invalid: !valid, reason };
    setMarker((current) =>
      current?.id === marker.id && current.zone === marker.zone && current.reason === marker.reason
        ? current
        : marker,
    );
  }
  function zoneAt(point: DragPoint, el: HTMLElement) {
    const horizontal = el.matches(".node-card");
    return dropZone(
      point,
      el.getBoundingClientRect(),
      horizontal,
      horizontal && el.ownerDocument.defaultView?.getComputedStyle(el).direction === "rtl",
    );
  }
  function nodeDragOver(event: DragEvent, node: Node) {
    if (!source.current) return;
    event.preventDefault();
    event.stopPropagation();
    const hit = { id: node.id, zone: zoneAt(event, event.currentTarget as HTMLElement) };
    event.dataTransfer.dropEffect = planDrop(hit) ? "move" : "none";
    trackNodeDrag(event);
    setNodeDropTarget(hit);
  }
  function canMove(ids: string[], targetId: string, zone: DropZone, nodes?: Node[]) {
    const next = moveItems(layout, ids, targetId, zone, nodes);
    return !!next && !same(next, layout);
  }
  function stageMove(ids: string[], targetId: string, zone: DropZone) {
    const next = moveItems(layout, ids, targetId, zone);
    if (!next || same(next, layout)) return null;
    stage((current) =>
      mode === "operations"
        ? { ...current, operationPositions: next.operationPositions }
        : moveItems(current, ids, targetId, zone),
    );
    return next;
  }
  function drop(event: DragEvent, node: Node | null, zone?: DropZone) {
    if (!source.current) return;
    event.preventDefault();
    event.stopPropagation();
    const hit = node
      ? { id: node.id, zone: zone ?? zoneAt(event, event.currentTarget as HTMLElement) }
      : null;
    const next = hit && planDrop(hit) ? stageMove(sources.current, hit.id, hit.zone) : null;
    finishNodeDrag();
    return next;
  }
  function rowAt(point: { clientX: number; clientY: number }): RowDropHit | null {
    const canvas = canvasRef.current;
    const row = canvas?.ownerDocument
      .elementFromPoint(point.clientX, point.clientY)
      ?.closest<HTMLElement>(rowSelector);
    const id = row?.dataset.nodeId;
    return row && id && canvas?.contains(row)
      ? {
          id,
          zone: zoneAt(point, row),
        }
      : null;
  }
  function release(point: { clientX: number; clientY: number }, didMove: (target: string) => void) {
    const target = rowAt(point);
    if (target && planDrop(target) && stageMove(sources.current, target.id, target.zone))
      didMove(target.id);
    finishNodeDrag();
  }
  const touchSource = useRef<string | null>(null);
  function allowTouchDrag(target: EventTarget | null) {
    const element = target as Element | null;
    const row = element?.closest<HTMLElement>(rowSelector);
    const id = row?.dataset.nodeId;
    touchSource.current = id && movable(id) && !element?.closest(rowControl) ? id : null;
    return !!touchSource.current;
  }
  const touchDrag = {
    start(_source: string, point: { clientX: number; clientY: number }) {
      if (touchSource.current && movable(touchSource.current))
        startNodeDrag(touchSource.current, point);
    },
    move(point: { clientX: number; clientY: number }) {
      trackNodeDrag(point);
      setNodeDropTarget(rowAt(point));
    },
    end: release,
    cancel: finishNodeDrag,
  };
  function pointerDown(event: PointerEvent, enabled: boolean, didMove: (target: string) => void) {
    if (!enabled || event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary) return;
    suppressClick.current = false;
    const target = event.target as Element;
    const row = target.closest<HTMLElement>(rowSelector);
    const id = row?.dataset.nodeId;
    if (!id || !movable(id) || !canvasRef.current?.contains(row)) return;
    if (target.closest(rowControl)) return;
    pointerCleanup.current?.();
    const doc = row!.ownerDocument,
      browser = doc.defaultView;
    const x = event.clientX,
      y = event.clientY,
      pointer = event.pointerId;
    let active = false;
    function onMove(point: globalThis.PointerEvent) {
      if (point.pointerId !== pointer) return;
      if (!active && Math.hypot(point.clientX - x, point.clientY - y) < 5) return;
      if (!active) {
        active = true;
        startNodeDrag(id!, point);
        doc.getSelection()?.removeAllRanges();
      }
      point.preventDefault();
      trackNodeDrag(point);
      setNodeDropTarget(rowAt(point));
    }
    function onUp(point: globalThis.PointerEvent) {
      if (point.pointerId !== pointer) return;
      if (active) {
        point.preventDefault();
        suppressClick.current = true;
        release(point, didMove);
      }
      detach();
    }
    function cancel() {
      if (active) finishNodeDrag();
      detach();
    }
    function detach() {
      doc.removeEventListener("pointermove", onMove, true);
      doc.removeEventListener("pointerup", onUp, true);
      doc.removeEventListener("pointercancel", cancel, true);
      browser?.removeEventListener("blur", cancel);
      pointerCleanup.current = null;
    }
    doc.addEventListener("pointermove", onMove, true);
    doc.addEventListener("pointerup", onUp, true);
    doc.addEventListener("pointercancel", cancel, true);
    browser?.addEventListener("blur", cancel);
    pointerCleanup.current = detach;
  }
  function ignoreClick(event: MouseEvent) {
    if (!suppressClick.current || event.detail === 0) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }
  return {
    shortcuts: config.shortcuts,
    layout,
    config,
    dirty,
    canSave: ready && dirty,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undo,
    redo,
    stage,
    dragDisplay,
    size,
    pointerDown,
    ignoreClick,
    allowTouchDrag,
    touchDrag,
    suppressClick,
    changeSize(next: ToolbarSize) {
      finishNodeDrag();
      setMultiIds(new Set());
      setProfile(next);
    },
    save() {
      if (!ready || !dirty) return false;
      save((current) =>
        mode === "operations"
          ? {
              ...(current ?? config),
              operationPositions: normalizeOperationPositions(layout.operationPositions),
            }
          : applyInterfaceLayout(current, layout),
      );
      setHistory((current) => ({ ...current, draft: null }));
      return true;
    },
    discard() {
      finishNodeDrag();
      setHistory(emptyHistory);
      setMultiIds(new Set());
    },
    restore() {
      finishNodeDrag();
      stage(resetInterfaceLayout);
      setMultiIds(new Set());
    },
    toggleVisibility(id: string) {
      if (movable(id)) stage((current) => toggleInterfaceHidden(current, id, size));
    },
    stageMove,
    targets,
    movable,
    canMove,
    step,
    dragContext: {
      canvasRef,
      drag: source,
      multiIds,
      setMultiIds,
      toggleMulti,
      nodeDropTarget,
      setNodeDropTarget,
      trackNodeDrag,
      finishNodeDrag,
      startNodeDrag,
      nodeDragOver,
      drop,
    },
  };
}
