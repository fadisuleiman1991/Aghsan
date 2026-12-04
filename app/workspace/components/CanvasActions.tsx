"use client";
import { useEffect, useRef } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useWorkspace } from "../context";

export default function CanvasActions() {
  const {
    gridColumns = 0,
    setGridColumns,
    sortActive,
    searchActive,
    owned,
    multiIds,
    setMultiIds,
    view,
    levelNodes,
    visibleRows,
    tree,
    expanded,
    setExpanded,
    $tr,
  } = useWorkspace();
  const checkbox = useRef<HTMLInputElement>(null);
  const available = tree?.nodes || [];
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
          aria-label={$tr("تحديد الكل")}
          title={$tr("تحديد الكل")}
          checked={allSelected}
          disabled={!available.length}
          onChange={() =>
            setMultiIds((previous) => {
              const next = new Set(previous);
              for (const n of available)
                allSelected ? next.delete(n.id) : next.add(n.id);
              return next;
            })
          }
        />
      )}
      {view === "grid" && (
        <label className="grid-columns-control">
          <select title={$tr("عدد البطاقات في السطر")} aria-label={$tr("عدد البطاقات في السطر")} value={gridColumns} onChange={(e) => setGridColumns(Number(e.target.value))}>
            <option value={0}>{$tr("تلقائي")}</option>
            {[1,2,3,4,5,6,7,8].map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
      )}
      {(view === "tree" || view === "table") && (
        <button
          disabled={view === "table" && (sortActive || searchActive)}
          className="icon-button"
          title={
            view === "table" && (sortActive || searchActive)
              ? $tr(
                  "الفرز أو فلترة الأعمدة مفعّل؛ تظهر كل الفروع دون فتح وإغلاق.",
                )
              : $tr(allExpanded ? "إغلاق الكل" : "فتح الكل")
          }
          aria-expanded={allExpanded}
          aria-label={$tr(allExpanded ? "إغلاق الكل" : "فتح الكل")}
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
