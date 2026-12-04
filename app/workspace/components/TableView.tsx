"use client";
import BranchMovement from "./BranchMovement";
import NodeSelection from "./NodeSelection";
import Dialog from "./ui/Dialog";
import { useLayoutEffect, useRef, useState } from "react";
import { useTableColumns } from "../hooks/useTableColumns";
import {
  Columns3,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ArrowLeftRight,
  Pin,
  PinOff,
} from "lucide-react";
import type { Node } from "../../lib/model";
import { children } from "../../lib/model";
import { useWorkspace } from "../context";
import { FilterValueInput } from "./FilterControl";
import ColumnFilterOptions from "./ColumnFilterOptions";
import NodeActions from "./NodeActions";

export default function TableView() {
  const {
    user,
    view,
    $tr,
    visibleRows,
    displayLimit,
    sortActive,
    setSort,
    keys,
    label,
    sort,
    filterRule,
    setFilterRule,
    fieldInfo,
    searchActive,
    multiIds,
    toggleMulti,
    drag,
    drop,
    nodeDragOver,
    nodeDropTarget,
    setNodeDropTarget,
    owned,
    clipboard,
    clipboardIds,
    selected,
    tree,
    toggle,
    expanded,
    setSelected,
    cell,
  } = useWorkspace();
  const columns = useTableColumns(
    keys,
    (user?.id || "guest") + ":" + (tree?.id || "none"),
  );
  const tableRef = useRef<HTMLTableElement>(null);
  const visibilityDialog = useRef<HTMLDialogElement>(null);
  const orderDialog = useRef<HTMLDialogElement>(null);
  const dragging = useRef<string | null>(null);
  const [actionsWidth, setActionsWidth] = useState(104);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const orderKey = columns.ordered.join("|");
  useLayoutEffect(() => {
    if (!tableRef.current) return;
    const headers = [
      ...tableRef.current.querySelectorAll<HTMLTableCellElement>(
        "thead th[data-column-key]",
      ),
    ];
    const measure = () => {
      setActionsWidth(
        tableRef.current
          ?.querySelector(".table-actions")
          ?.getBoundingClientRect().width || 104,
      );
      const next = Object.fromEntries(
        headers.map((header) => [
          header.dataset.columnKey!,
          header.getBoundingClientRect().width,
        ]),
      );
      setWidths((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    headers.forEach((header) => observer.observe(header));
    return () => observer.disconnect();
  }, [orderKey, view, tree?.id]);
  const pinned = new Set(columns.pinned);
  const columnStyle = (key: string) =>
    pinned.has(key)
      ? {
          insetInlineStart:
            actionsWidth +
            columns.pinned
              .slice(0, columns.pinned.indexOf(key))
              .reduce((sum, previous) => sum + (widths[previous] || 0), 0),
        }
      : undefined;
  const pinLabel = (key: string) =>
    $tr(pinned.has(key) ? "إلغاء تثبيت العمود" : "تثبيت العمود") +
    " " +
    label(key);
  const emptyCell = (n: Node, key: string) => {
    const value =
      key === "image" ? n.image : key === "color" ? n.color : cell(n, key);
    return key !== "name" && (value == null || String(value).trim() === "");
  };
  if (!tree) return null;
  return (
    view === "table" && (
      <>
        <div className="data-table-wrap">
          <table ref={tableRef} className="data-table">
            <thead>
              <tr>
                <th
                  className="table-pinned table-actions"
                  style={{ insetInlineStart: 0 }}
                >
                  <div className="table-actions-heading">
                    {$tr("العمليات")}
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={$tr("إظهار وإخفاء الأعمدة")}
                      title={$tr("إظهار وإخفاء الأعمدة")}
                      aria-haspopup="dialog"
                      onClick={() => visibilityDialog.current?.showModal()}
                    >
                      <Columns3 size={17} />
                    </button>
                  </div>
                </th>
                {columns.ordered.map((k) => (
                  <th
                    key={k}
                    data-column-key={k}
                    data-motion-key={"column:" + k}
                    className={pinned.has(k) ? "table-pinned" : ""}
                    style={columnStyle(k)}
                    aria-sort={
                      sort?.key === k
                        ? sort.dir === 1
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    onDragOver={(event) => {
                      if (
                        dragging.current &&
                        pinned.has(dragging.current) === pinned.has(k)
                      )
                        event.preventDefault();
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (dragging.current) columns.move(dragging.current, k);
                      dragging.current = null;
                    }}
                  >
                    <div className="column-header">
                      <button
                        onClick={() =>
                          setSort((s) =>
                            s?.key === k && s.dir === -1
                              ? null
                              : { key: k, dir: s?.key === k ? -s.dir : 1 },
                          )
                        }
                      >
                        {label(k)}{" "}
                        {sort?.key === k && (sort.dir === 1 ? "↑" : "↓")}
                      </button>
                      <button
                        type="button"
                        className="icon-button column-pin"
                        aria-label={pinLabel(k)}
                        title={pinLabel(k)}
                        aria-pressed={pinned.has(k)}
                        onClick={() => columns.togglePin(k)}
                      >
                        {pinned.has(k) ? (
                          <PinOff size={15} />
                        ) : (
                          <Pin size={15} />
                        )}
                      </button>
                      <button
                        type="button"
                        className="icon-button column-grip"
                        draggable
                        aria-label={$tr("ترتيب الأعمدة") + " " + label(k)}
                        title={$tr("ترتيب الأعمدة") + " " + label(k)}
                        onClick={() => orderDialog.current?.showModal()}
                        onDragStart={(event) => {
                          dragging.current = k;
                          event.dataTransfer.setData(
                            "application/x-aghsan-column",
                            k,
                          );
                          event.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          dragging.current = null;
                        }}
                      >
                        <ArrowLeftRight size={15} />
                      </button>
                    </div>
                    <div className="column-filter">
                      <FilterValueInput
                        rule={filterRule(k)}
                        {...fieldInfo(k)}
                        label={$tr("فلترة ") + label(k)}
                        onChange={(r) => setFilterRule(k, r)}
                      />
                      {fieldInfo(k).type !== "select" && (
                        <ColumnFilterOptions
                          rule={filterRule(k)}
                          {...fieldInfo(k)}
                          label={label(k)}
                          onChange={(r) => setFilterRule(k, r)}
                        />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows
                .slice(0, displayLimit)
                .map(({ node: n, depth: d }) => (
                  <tr
                    key={n.id}
                    data-node-id={n.id}
                    data-motion-key={"node:" + tree.id + ":" + n.id}
                    data-motion-item
                    data-motion-parent={n.parentId || ""}
                    data-motion-cut={
                      (clipboard?.cut &&
                        clipboard.tree === tree.id &&
                        clipboardIds?.has(n.id)) ||
                      undefined
                    }
                    data-motion-copy={
                      (clipboard?.root === n.id &&
                        clipboard.tree === tree?.id &&
                        !clipboard.cut) ||
                      undefined
                    }
                    data-motion-content={
                      n.name + ":" + n.color + ":" + !!n.done
                    }
                    draggable={owned && !sortActive && !searchActive}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      drag.current = n.id;
                      e.dataTransfer.setData("application/x-aghsan-node", n.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(e) => {
                      if (!sortActive && !searchActive) nodeDragOver(e, n);
                    }}
                    onDrop={(e) => drop(e, n)}
                    onDragEnd={() => {
                      drag.current = null;
                      setNodeDropTarget(null);
                    }}
                    data-drop-zone={
                      nodeDropTarget?.id === n.id
                        ? nodeDropTarget.zone
                        : undefined
                    }
                    className={
                      selected === n.id || multiIds.has(n.id) ? "selected" : ""
                    }
                  >
                    <td
                      className="table-pinned table-actions"
                      style={{ insetInlineStart: 0 }}
                    >
                      <NodeActions node={n} />
                    </td>
                    {columns.ordered.map((k) => (
                      <td
                        key={k}
                        data-motion-key={
                          "cell:" + tree.id + ":" + n.id + ":" + k
                        }
                        className={[
                          pinned.has(k) ? "table-pinned" : "",
                          emptyCell(n, k) ? "table-empty" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        style={columnStyle(k)}
                      >
                        {emptyCell(n, k) ? (
                          <span
                            className="table-empty-value"
                            aria-label={$tr("لا توجد قيمة")}
                          >
                            —
                          </span>
                        ) : k === "name" ? (
                          <div
                            className="table-node"
                            style={{
                              paddingInlineStart:
                                sortActive || searchActive ? 0 : d * 14,
                            }}
                          >
                            {owned && <NodeSelection id={n.id} name={n.name} />}
                            {!sortActive && !searchActive && (
                              <button
                                className="disclosure"
                                aria-label={$tr("فتح أو إغلاق ") + n.name}
                                aria-expanded={
                                  children(tree.nodes, n.id).length
                                    ? expanded.has(n.id)
                                    : undefined
                                }
                                disabled={!children(tree.nodes, n.id).length}
                                onClick={() => toggle(n.id)}
                              >
                                {expanded.has(n.id) ? (
                                  <ChevronDown size={14} />
                                ) : (
                                  <ChevronLeft size={14} />
                                )}
                              </button>
                            )}
                                        <BranchMovement id={n.id} />
                            <button
                              className="node-name"
                              onClick={() => setSelected(n.id)}
                            >
                              <bdi>{n.name}</bdi>
                            </button>
                          </div>
                        ) : k === "image" ? (
                          n.image ? (
                            <img
                              className="table-image"
                              src={n.image}
                              alt={n.name}
                            />
                          ) : (
                            "—"
                          )
                        ) : k === "color" ? (
                          <span className="color-value">
                            <i style={{ background: n.color }} />
                            {n.color}
                          </span>
                        ) : (
                          <span className="table-cell-text">
                            <bdi>{String(cell(n, k) ?? "")}</bdi>
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <Dialog
          ref={visibilityDialog}
          className="bulk-dialog column-visibility-dialog"
          aria-label={$tr("إظهار وإخفاء الأعمدة")}
          title={$tr("إظهار وإخفاء الأعمدة")}
        >
          <label className="column-visibility-option">
            <input type="checkbox" checked disabled readOnly />
            {$tr("العمليات")}
          </label>
          {keys.map((key) => (
            <label key={key} className="column-visibility-option">
              <input
                type="checkbox"
                checked={!columns.hidden.includes(key)}
                onChange={() => columns.toggleVisibility(key)}
              />
              <bdi>{label(key)}</bdi>
            </label>
          ))}
          <button type="button" className="button" onClick={columns.showAll}>
            {$tr("إظهار جميع الأعمدة")}
          </button>
        </Dialog>
        <Dialog
          ref={orderDialog}
          className="bulk-dialog column-order-dialog"
          aria-label={$tr("ترتيب الأعمدة")}
          title={$tr("ترتيب الأعمدة")}
        >
          {[
            { name: $tr("الأعمدة المثبتة"), keys: columns.pinned },
            { name: $tr("الأعمدة غير المثبتة"), keys: columns.free },
          ].map((region) => (
            <section className="column-order-region" key={region.name}>
              <h3>{region.name}</h3>
              {region.keys.map((key, index) => (
                <div className="column-order-row" key={key}>
                  <span>{label(key)}</span>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={pinLabel(key)}
                    title={pinLabel(key)}
                    aria-pressed={pinned.has(key)}
                    onClick={() => columns.togglePin(key)}
                  >
                    {pinned.has(key) ? <PinOff size={16} /> : <Pin size={16} />}
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={index === 0}
                    aria-label={$tr("تقديم العمود") + " " + label(key)}
                    title={$tr("تقديم العمود")}
                    onClick={() => columns.move(key, region.keys[index - 1])}
                  >
                    <ChevronUp size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={index === region.keys.length - 1}
                    aria-label={$tr("تأخير العمود") + " " + label(key)}
                    title={$tr("تأخير العمود")}
                    onClick={() => columns.move(key, region.keys[index + 1])}
                  >
                    <ChevronDown size={18} />
                  </button>
                </div>
              ))}
            </section>
          ))}
        </Dialog>
      </>
    )
  );
}
