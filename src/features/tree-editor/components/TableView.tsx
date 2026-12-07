"use client";
import { messages } from "../../../shared/i18n/translations";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import BranchMovement from "./BranchMovement";
import NodeSelection from "./NodeSelection";
import ColumnResizeHandle from "./ColumnResizeHandle";
import TableDragRow from "./TableDragRow";
import Dialog from "../../../shared/ui/Dialog";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTableColumns } from "../hooks/useTableColumns";
import { getLocale } from "../../../shared/i18n/locales";
import { usePreferences } from "../../preferences/preferences";
import { isQuizColumn, quizAnswerColumns } from "../../../domain/trees/quiz-columns";
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Ellipsis,
  Pin,
  PinOff,
} from "lucide-react";
import type { Node } from "../../../domain/trees/model";
import { findNodeProperty } from "../../../domain/properties/localized-tree-properties";
import { definitionColumns } from "../../../domain/properties/tree-properties";
import { quizChoiceIndices } from "../../../domain/trees/quiz";
import { children } from "../../../domain/trees/model";
import { useTranslationAudit } from "../../../workspace/components/WorkspaceTranslationAudit";
import { useWorkspace } from "../../../workspace/context";
import { FilterValueInput } from "./FilterControl";
import ColumnFilterOptions from "./ColumnFilterOptions";
import { StyledNodeName } from "./NodeIndicators";
import TaskStatusField from "./TaskStatusField";
import NodeActions from "./NodeActions";
import ActionButton from "../../../shared/ui/ActionButton";
import MediaPreview from "./MediaPreview";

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
    clearFilters,
    favoritesOnly,
    multiIds,
    drag,
    drop,
    nodeDragOver,
    nodeDropTarget,
    finishNodeDrag,
    owned,
    clipboard,
    clipboardIds,
    selected,
    tree,
    toggle,
    expanded,
    setSelected,
    cell,
    definitions,
  } = useWorkspace();
  const { language, activeLanguage, dataDictionary } = usePreferences();
  const { direction } = getLocale(language);
  const audit = useTranslationAudit();
  const columnDefinitions = audit?.code ? new Map(
    // Use original labels to match the audit even if displayed labels are localized.
    definitionColumns(definitions).map(({ key, definition }) => [key, definition]),
  ) : undefined;
  function missingCell(node: Node, key: string) {
    if (!audit?.code) return undefined;
    const definition = columnDefinitions?.get(key);
    if (definition?.type === "select") {
      const value = findNodeProperty(node.props, definition.id)?.value;
      return (value && audit.definitionMissing(definition.id, value)) || undefined;
    }
    if (key === "quizOptions") return audit.nodeMissingFields(node, "quiz.choice.") || undefined;
    if (key === "quizCorrect" && node.quiz && node.quiz.kind !== "value")
      return quizChoiceIndices(node.quiz, node.quiz.correct).some((i) =>
        audit.nodeMissingField(node, "quiz.choice." + i)) || undefined;
    const field = key.startsWith("p:") ? "property." + key.slice(2)
      : key.startsWith("quiz") && key.length > 4 ? "quiz." + key[4].toLowerCase() + key.slice(5) : key;
    return audit.nodeMissingField(node, field) || undefined;
  }
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = () => setSettingsOpen(false);
  useEffect(() => {
    closeSettings();
  }, [view, tree?.id]);
  const requiredColumns = keys.includes("status") ? ["status"] : [];
  const columns = useTableColumns(
    keys,
    (user?.id || "guest") + ":" + (tree?.id || "none"),
    requiredColumns,
  );
  const tableRef = useRef<HTMLTableElement>(null);
  const [actionsWidth, setActionsWidth] = useState(76);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const orderKey = columns.ordered.join("|");
  useLayoutEffect(() => {
    if (!tableRef.current || view !== "table") return;
    const headers = [
      ...tableRef.current.querySelectorAll<HTMLTableCellElement>(
        "thead th[data-column-key]",
      ),
    ];
    const corner = tableRef.current.querySelector(".table-actions");
    const measure = () => {
      setActionsWidth(corner?.getBoundingClientRect().width || 76);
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
    if (corner) observer.observe(corner);
    return () => observer.disconnect();
  }, [orderKey, view, tree?.id]);
  const [preview, setPreview] = useState<{ key: string; width: number; basis: Record<string, number> }>();
  useLayoutEffect(() => setPreview(undefined), [view, tree?.id, orderKey]);
  const defaultWidth = (key: string) => key === "name" ? 240 : 170;
  const fixed = !!preview || columns.ordered.some((key) => Object.hasOwn(columns.widths, key));
  const renderedWidth = (key: string) => preview?.key === key ? preview.width
    : preview?.basis[key] ?? columns.widths[key] ?? defaultWidth(key);
  const measuredWidths = () => Object.fromEntries(columns.ordered.map((key) =>
    [key, columns.widths[key] ?? (fixed ? defaultWidth(key) : Math.round(widths[key] || defaultWidth(key)))],
  ));
  const adjustWidth = (key: string, width: number) =>
    columns.setWidths({ ...columns.widths, ...(preview?.basis ?? measuredWidths()), [key]: width });
  const canDragRows = owned && !sortActive && !searchActive && !favoritesOnly;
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
    $tr(pinned.has(key) ? messages.unpinColumn : messages.pinColumn) +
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
          <table ref={tableRef} className="data-table" data-fixed-widths={fixed || undefined}
            style={fixed ? { width: actionsWidth + columns.ordered.reduce((total, key) => total + renderedWidth(key), 0) } : undefined}>
            {fixed && <colgroup>
              <col style={{ width: actionsWidth }} />
              {columns.ordered.map((key) => <col key={key} style={{ width: renderedWidth(key) }} />)}
            </colgroup>}
            <thead>
              <tr>
                <th
                  className="table-pinned table-actions"
                  style={{ insetInlineStart: 0 }}
                >
                  <div className="table-settings-anchor">
                    <button
                      type="button"
                      className="icon-button table-settings-button"
                      aria-label={$tr(messages.tableSettingsMenu)}
                      title={$tr(messages.tableSettingsMenu)}
                      aria-haspopup="dialog"
                      onClick={() => setSettingsOpen(true)}
                    >
                      <Ellipsis size={18} />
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
                        {audit?.definitionMissing(k.startsWith("p:") ? k.slice(2) : "", columnDefinitions?.get(k)?.name || "")
                          ? <bdi data-translation-missing>{label(k)}</bdi> : label(k)}{" "}
                        {sort?.key === k && (sort.dir === 1 ? "↑" : "↓")}
                      </button>
                    </div>
                    <div className="column-filter">
                      <FilterValueInput
                        rule={filterRule(k)}
                        {...fieldInfo(k)}
                        label={$tr(messages.filter) + label(k)}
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
                    <ColumnResizeHandle
                      label={$tr(messages.resizeTableColumn, label(k))}
                      width={Math.round(widths[k] || (fixed ? renderedWidth(k) : defaultWidth(k)))}
                      direction={direction}
                      onPreview={(width) => {
                        if (width === undefined) setPreview(undefined);
                        else setPreview((current) => ({ key: k, width, basis: current?.key === k ? current.basis : measuredWidths() }));
                      }}
                      onCommit={(width) => adjustWidth(k, width)}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows
                .slice(0, displayLimit)
                .map(({ node: n, depth: d }) => (
                  <TableDragRow
                    key={n.id}
                    nodeId={n.id}
                    enabled={canDragRows}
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
                      n.name + ":" + n.color + ":" + (n.status ?? !!n.done)
                    }
                    draggable={canDragRows}
                    onPointerDownCapture={(e) => {
                      e.currentTarget.draggable = canDragRows && e.pointerType === "mouse";
                    }}
                    onClick={(event) => {
                      if (event.defaultPrevented) return;
                      const target = event.target as Element;
                      // Existing controls, including keyboard selection by name, handle their own clicks.
                      if (target.closest?.("button, input, select, textarea, label, a, summary, [contenteditable=true]")) return;
                      setSelected(n.id);
                    }}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      if (!canDragRows) { e.preventDefault(); return; }
                      drag.current = n.id;
                      e.dataTransfer.setData("application/x-aghsan-node", n.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(e) => {
                      if (canDragRows) nodeDragOver(e, n);
                    }}
                    onDrop={(e) => { if (canDragRows) drop(e, n); }}
                    onDragEnd={finishNodeDrag}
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
                            aria-label={$tr(messages.noValue2)}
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
                            {owned && <NodeSelection id={n.id} name={translatedTreeText(n, n.name, activeLanguage, dataDictionary)} />}
                            {!sortActive && !searchActive && !favoritesOnly && (
                              <button
                                className="disclosure"
                                aria-label={$tr(messages.expandOrCollapse) + translatedTreeText(n, n.name, activeLanguage, dataDictionary)}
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
                            {!favoritesOnly && <BranchMovement id={n.id} />}
                            <button
                              className="node-name"
                              data-drag-row-trigger
                              data-translation-missing={missingCell(n, k)}
                              onClick={() => setSelected(n.id)}
                            >
                              <StyledNodeName node={n} />
                            </button>
                          </div>
                        ) : k === "status" ? (
                          <TaskStatusField node={n} />
                        ) : k === "image" ? (
                          n.image ? (
                            <MediaPreview className="table-image" src={n.image} label={translatedTreeText(n, n.name, activeLanguage, dataDictionary)} compact />
                          ) : (
                            "—"
                          )
                        ) : k === "color" ? (
                          <span className="color-value">
                            <i style={{ background: n.color }} />
                            {n.color}
                          </span>
                        ) : (
                          <span className="table-cell-text" title={isQuizColumn(k) ? cell(n, k) : undefined}>
                            <bdi dir={quizAnswerColumns.has(k) ? direction : undefined} data-translation-missing={missingCell(n, k)}>{String(cell(n, k) ?? "")}</bdi>
                          </span>
                        )}
                      </td>
                    ))}
                  </TableDragRow>
                ))}
            </tbody>
          </table>
        </div>
        {settingsOpen && (
          <Dialog
            open
            className="bulk-dialog column-order-dialog"
            title={$tr(messages.tableSettingsMenu)}
            onCloseRequest={closeSettings}
          >
            <div className="inline table-settings-actions">
              <ActionButton type="button" className="button" disabled={!sortActive && !searchActive}
                onClick={() => { clearFilters(); closeSettings(); }}>
                {$tr(messages.clearFiltersAndSorting)}
              </ActionButton>
              <ActionButton type="button" className="button" disabled={!columns.hidden.some((key) => keys.includes(key))}
                onClick={columns.showAll}>
                {$tr(messages.showAllColumns)}
              </ActionButton>
              <ActionButton type="button" className="button" disabled={!Object.keys(columns.widths).length}
                onClick={columns.resetWidths}>
                {$tr(messages.resetTableColumnWidths)}
              </ActionButton>
            </div>
            {[
              { name: $tr(messages.pinnedColumns), keys: columns.pinned },
              { name: $tr(messages.unpinnedColumns), keys: columns.free },
            ].filter((region) => region.keys.length > 0).map((region) => (
              <section className="column-order-region" key={region.name}>
                <h3>{region.name}</h3>
                {region.keys.map((key, index) => (
                  <div className="column-order-row" key={key}>
                    <label className="column-visibility-option">
                      <input type="checkbox" checked disabled={requiredColumns.includes(key)}
                        title={requiredColumns.includes(key) ? $tr(messages.requiredTableColumn) : undefined}
                        onChange={() => columns.toggleVisibility(key)} />
                      <bdi>{label(key)}</bdi>
                    </label>
                    <button type="button" className="icon-button"
                      aria-label={pinLabel(key)} title={pinLabel(key)} aria-pressed={pinned.has(key)}
                      onClick={() => columns.togglePin(key)}>
                      {pinned.has(key) ? <PinOff size={16} /> : <Pin size={16} />}
                    </button>
                    <button type="button" className="icon-button" disabled={index === 0}
                      aria-label={$tr(messages.moveColumnEarlier) + " " + label(key)}
                      title={$tr(messages.moveColumnEarlier)}
                      onClick={() => columns.move(key, region.keys[index - 1])}>
                      <ChevronUp size={18} />
                    </button>
                    <button type="button" className="icon-button" disabled={index === region.keys.length - 1}
                      aria-label={$tr(messages.moveColumnLater) + " " + label(key)}
                      title={$tr(messages.moveColumnLater)}
                      onClick={() => columns.move(key, region.keys[index + 1])}>
                      <ChevronDown size={18} />
                    </button>
                  </div>
                ))}
              </section>
            ))}
            {keys.filter((key) => columns.hidden.includes(key)).map((key) => (
              <label className="column-visibility-option" key={key}>
                <input type="checkbox" checked={false} onChange={() => columns.toggleVisibility(key)} />
                <bdi>{label(key)}</bdi>
              </label>
            ))}
          </Dialog>
        )}
      </>
    )
  );
}
