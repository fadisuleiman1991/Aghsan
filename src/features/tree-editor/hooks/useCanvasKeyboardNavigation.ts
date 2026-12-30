"use client";
import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { useWorkspace } from "../../../workspace/context";
import { isShortcutTextControl } from "../editor-shortcuts";
import {
  branchIds,
  bulkExpansionCommand,
  hierarchyExpansionBlock,
  visibleAfterCollapse,
} from "../branch-expansion";
import { isNavigationArrow, keyboardRange, visibleKeyboardStep } from "../keyboard-navigation";

type Range = { area: string; anchor: string; last: string; baseline: ReadonlySet<string> };

export function useCanvasKeyboardNavigation() {
  const {
    canvasRef,
    tree,
    view,
    outlineRows,
    visibleRows,
    levelNodes,
    slide,
    setSlide,
    selected,
    setSelected,
    markNavigation,
    scope,
    expanded,
    setExpanded,
    toggle,
    favoritesOnly,
    flatShortcutView,
    shortcutMode,
    projectedFilteredHierarchy,
    filterContextIds,
    setFilteredBranchesOpen,
    sortActive,
    searchActive,
    gridColumns,
    autoGridColumns,
    multiIds,
    setMultiIds,
    toggleMulti,
    canEdit,
    busy,
    modal,
    ops,
    drag,
    displayLimit,
    setDisplayLimit,
    editNode,
    openNodeOperation,
  } = useWorkspace();
  const range = useRef<Range | null>(null);
  const pending = useRef<{ id: string; treeId: string } | null>(null);

  function focusNode(id: string, scroll = true) {
    const row = canvasRef.current?.querySelector<HTMLElement>(
      '[data-node-id="' + CSS.escape(id) + '"]:not([inert]):not([data-motion-ghost])',
    );
    if (!row) return false;
    const label = row.querySelector<HTMLElement>(
      'button.node-name, button[data-entry-column="name"]',
    );
    (label || row).focus({ preventScroll: true });
    if (scroll) row.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    return true;
  }
  useLayoutEffect(() => {
    const next = pending.current;
    if (!next) return;
    if (tree?.id !== next.treeId || focusNode(next.id)) pending.current = null;
  });

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (
      !tree ||
      busy ||
      modal ||
      ops ||
      drag?.current ||
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.metaKey
    )
      return;
    const { key } = event;
    const arrow = isNavigationArrow(key);
    const singleBranchKey =
      event.ctrlKey &&
      !event.shiftKey &&
      (key === "ArrowLeft" || key === "ArrowRight") &&
      (view === "tree" || view === "table");
    if (event.ctrlKey && !singleBranchKey) return;
    const slideKey =
      view === "slides" &&
      !event.ctrlKey &&
      !event.shiftKey &&
      (key === "ArrowLeft" || key === "ArrowRight");
    const verticalRowKey =
      !event.ctrlKey &&
      !event.shiftKey &&
      (view === "tree" || view === "table") &&
      (key === "ArrowDown" || key === "ArrowUp");
    if (arrow && !event.shiftKey && !singleBranchKey && !slideKey && !verticalRowKey) return;
    if (
      !arrow &&
      (event.repeat || event.shiftKey || !["Enter", "Delete", "F2", "Escape"].includes(key))
    )
      return;
    if (
      !(event.target instanceof Element) ||
      isShortcutTextControl(event.target) ||
      event.target.closest("[role=menu],[role=listbox],[role=dialog],audio,video")
    )
      return;
    const target = event.target;
    if (key === "Escape") {
      if (!multiIds.size) return;
      event.preventDefault();
      range.current = null;
      setMultiIds(new Set());
      return;
    }
    if (slideKey && levelNodes.length > 1 && !target.closest("[role=separator]")) {
      event.preventDefault();
      const direction = getComputedStyle(event.currentTarget).direction === "rtl";
      const index =
        (slide + visibleKeyboardStep(key, direction) + levelNodes.length) % levelNodes.length;
      pending.current = { id: levelNodes[index].id, treeId: tree.id };
      markNavigation?.();
      setSlide(index);
      return;
    }
    const control = target.closest("button,a,summary,[role=button]");
    if (
      control &&
      !control.matches("button.node-name") &&
      !(verticalRowKey && control.matches("[data-entry-column]"))
    )
      return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const id = target.closest<HTMLElement>("[data-node-id]")?.dataset.nodeId;
    const all = arrow ? bulkExpansionCommand(view, key, event.shiftKey, rtl) : null;
    if (all) {
      event.preventDefault();
      if (
        event.repeat || (!projectedFilteredHierarchy &&
        hierarchyExpansionBlock(view, favoritesOnly || flatShortcutView, sortActive, searchActive))
      )
        return;
      range.current = null;
      pending.current = null;
      if(projectedFilteredHierarchy){setFilteredBranchesOpen?.(all==="expand");return;}
      if (all === "collapse" && id) {
        const root = visibleAfterCollapse(tree.nodes, id);
        // Keep keyboard focus usable when the focused child is about to disappear.
        if (root !== id && (!root || !focusNode(root, false))) {
          event.currentTarget.focus({ preventScroll: true });
        }
      }
      setExpanded(all === "expand" ? branchIds(tree.nodes) : new Set());
      return;
    }
    const fullRows =
      view === "tree"
        ? outlineRows.map((r) => r.node)
        : view === "table"
          ? visibleRows.map((r) => r.node)
          : levelNodes;
    if(id&&filterContextIds?.has(id)&&!verticalRowKey&&!event.shiftKey)return;
    const rows=fullRows.filter(node=>!filterContextIds?.has(node.id));
    const anchorIndex = rows.findIndex((node) => node.id === (id ?? selected));
    const index =
      view === "slides" ? Math.max(0, Math.min(slide, rows.length - 1)) : Math.max(0, anchorIndex);
    const anchor = rows[index];
    if (!anchor) return;
    if(id&&filterContextIds?.has(id)&&(!arrow||event.shiftKey))return;
    if (key === "Enter") {
      event.preventDefault();
      range.current = null;
      if (canEdit) toggleMulti(anchor.id);
      else {if(anchor.id!==selected) markNavigation?.();setSelected(anchor.id);}
      return;
    }
    if (key === "F2" || key === "Delete") {
      if (!canEdit) return;
      event.preventDefault();
      range.current = null;
      if (key === "F2" && !(multiIds.has(anchor.id) && multiIds.size > 1)) editNode(anchor);
      else openNodeOperation(anchor.id, key === "F2" ? "edit" : "delete");
      return;
    }
    if (!arrow) return;
    event.preventDefault();
    const area = tree.id + ":" + view + ":" + (scope ?? "") + ":" + shortcutMode;
    const columns = view === "grid" ? Math.max(1, gridColumns || autoGridColumns || 1) : 1;
    const step = visibleKeyboardStep(key, rtl, columns);
    const horizontal = key === "ArrowLeft" || key === "ArrowRight";
    const hierarchical = view === "tree" || view === "table";
    if (!event.shiftKey) range.current = null;
    function later(id: string) {
      pending.current = { id, treeId: tree!.id };
    }

    let nextIndex = verticalRowKey && anchorIndex < 0 && step > 0 ? 0 : index + step;
    if (
      !event.shiftKey &&
      horizontal &&
      hierarchical &&
      !favoritesOnly &&
      !flatShortcutView &&
      !sortActive &&
      !searchActive
    ) {
      const hasChildren = tree.nodes.some((node) => node.parentId === anchor.id);
      if (step > 0) {
        if (hasChildren && !expanded.has(anchor.id)) {
          toggle(anchor.id);
          return;
        }
        nextIndex = rows[index + 1]?.parentId === anchor.id ? index + 1 : index;
      } else {
        if (hasChildren && expanded.has(anchor.id)) {
          toggle(anchor.id);
          return;
        }
        nextIndex = rows.findIndex((node) => node.id === anchor.parentId);
      }
    }
    const next = rows[nextIndex];
    if (!next || (next.id === anchor.id && anchorIndex >= 0)) return;
    if (verticalRowKey) {markNavigation?.();setSelected(next.id, false);}
    if (event.shiftKey && canEdit) {
      const start =
        range.current?.area === area && range.current.last === anchor.id
          ? range.current
          : { area, anchor: anchor.id, last: anchor.id, baseline: multiIds };
      const selection = keyboardRange(
        rows.map((node) => node.id),
        start.anchor,
        next.id,
        start.baseline,
      );
      range.current = { ...start, last: next.id };
      setMultiIds(selection);
    }
    if (view === "slides") {
      later(next.id);
      if(!event.shiftKey) markNavigation?.();
      setSlide(nextIndex);
    } else if (!focusNode(next.id)) {
      later(next.id);
      const actualIndex=fullRows.findIndex(node=>node.id===next.id);
      if (actualIndex >= displayLimit) setDisplayLimit(Math.ceil((actualIndex + 1) / 200) * 200);
    }
  }

  return {
    navigate,
    resetKeyboardRange: () => {
      range.current = null;
    },
  };
}
