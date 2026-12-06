"use client";
import { messages } from "../../../shared/i18n/translations";
import { useEffect, useRef } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useTreePresentationState } from "../../../workspace/context";

export default function CanvasActions() {
  const {
    gridColumns = 0,
    setGridColumns,
    sortActive,
    favoritesOnly,
    searchActive,
    owned,
    multiIds,
    setMultiIds,
    view,
    levelNodes,
    visibleRows,
    outlineRows,
    displayLimit,
    slide,
    tree,
    expanded,
    setExpanded,
    $tr,
  } = useTreePresentationState();
  const checkbox = useRef<HTMLInputElement>(null);
  const available = view === "tree"
    ? outlineRows.slice(0, displayLimit).map(({ node }) => node)
    : view === "table"
      ? visibleRows.slice(0, displayLimit).map(({ node }) => node)
      : view === "slides"
        ? levelNodes.slice(Math.min(slide, Math.max(0, levelNodes.length - 1)), Math.min(slide, Math.max(0, levelNodes.length - 1)) + 1)
        : levelNodes.slice(0, displayLimit);
  const selectedCount = available.filter((n) => multiIds.has(n.id)).length;
  const allSelected =
    available.length > 0 && selectedCount === available.length;
  const parentIds = new Set(tree?.nodes.map((n) => n.parentId));
  const branches = tree?.nodes.filter((n) => parentIds.has(n.id)) || [];
  const allExpanded =
    branches.length > 0 && branches.every((n) => expanded.has(n.id));
  useEffect(() => {
    if (checkbox.current)
      checkbox.current.indeterminate = selectedCount > 0 && !allSelected;
  }, [selectedCount, allSelected]);
  return (
    <div className="canvas-selection-actions">
      {owned && (
        <input
          ref={checkbox}
          type="checkbox"
          aria-label={$tr(messages.selectAll)}
          title={$tr(messages.selectAll)}
          checked={allSelected}
          disabled={!available.length}
          onChange={() =>
            setMultiIds(new Set(allSelected ? [] : available.map((n) => n.id)))
          }
        />
      )}
      {view === "grid" && (
        <label className="grid-columns-control">
          <select title={$tr(messages.cardsPerRow)} aria-label={$tr(messages.cardsPerRow)} value={gridColumns} onChange={(e) => setGridColumns(Number(e.target.value))}>
            <option value={0}>{$tr(messages.automatic)}</option>
            {[1,2,3,4,5,6,7,8].map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
      )}
      {!favoritesOnly && (view === "tree" || view === "table") && (
        <button
          disabled={view === "table" && (sortActive || searchActive)}
          className="icon-button"
          title={
            view === "table" && (sortActive || searchActive)
              ? $tr(
                  messages.columnSortingOrFilteringIsActiveAll,
                )
              : $tr(allExpanded ? messages.collapseAll : messages.expandAll)
          }
          aria-expanded={allExpanded}
          aria-label={$tr(allExpanded ? messages.collapseAll : messages.expandAll)}
          onClick={() =>
            setExpanded(
              allExpanded ? new Set() : new Set(branches.map((n) => n.id)),
            )
          }
        >
          {allExpanded ? (
            <ChevronsDownUp size={18} />
          ) : (
            <ChevronsUpDown size={18} />
          )}
        </button>
      )}
    </div>
  );
}
