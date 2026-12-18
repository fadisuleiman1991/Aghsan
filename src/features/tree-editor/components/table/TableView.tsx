"use client";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
} from "../../../../domain/trees/node-relations";
import { shortcutOriginalColumn } from "../../../../domain/trees/node-shortcuts";
import { messages } from "../../../../shared/i18n/translations";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import BranchMovement from "../node-actions/BranchMovement";
import NodeSelection from "../NodeSelection";
import ColumnResizeHandle from "./ColumnResizeHandle";
import TableDragRow from "./TableDragRow";
import { useTableColumnLayout } from "../../hooks/useTableColumnLayout";
import { getLocale } from "../../../../shared/i18n/locales";
import { usePreferences } from "../../../preferences/preferences";
import { isQuizColumn, quizAnswerColumns } from "../../../../domain/trees/quiz-columns";
import { ChevronDown, ChevronLeft } from "lucide-react";
import type { Node } from "../../../../domain/trees/model";
import { findNodeProperty } from "../../../../domain/properties/localized-tree-properties";
import { definitionColumns } from "../../../../domain/properties/tree-properties";
import { quizChoiceIndices } from "../../../../domain/trees/quiz";
import { children } from "../../../../domain/trees/model";
import { useTranslationAudit } from "../../../../workspace/components/WorkspaceTranslationAudit";
import { useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { useWorkspace } from "../../../../workspace/context";
import { FilterValueInput } from "../toolbar/FilterControl";
import ColumnFilterOptions from "./ColumnFilterOptions";
import ColumnFilterJoin from "./ColumnFilterJoin";
import { StyledNodeName } from "../NodeIndicators";
import { taskAssigneeColumn } from "../../../../domain/trees/tasks";
import TaskStatusField from "../tasks/TaskStatusField";
import NodeActions from "../node-actions/NodeActions";
import { useSavedState } from "../../../preferences/settings-store";
import {
  cycleColumnSort,
  moveSortPriority,
  pinnedSortColumns,
  setColumnValueOrder,
  toggleSortPin,
  treeSortColumns,
} from "../../sort-priority";
import ColumnSortControl from "./ColumnSortControl";
import MediaPreview from "../cards/MediaPreview";

export default function TableView() {
  const {
    tableColumns: savedColumns,
    view,
    $tr,
    visibleRows,
    displayLimit,
    sortActive,
    setSort,
    label,
    sort,
    filterRule,
    setFilterRule,
    fieldInfo,
    searchActive,
    favoritesOnly,
    flatShortcutView,
    groupedShortcutView,
    shortcutGroupParents,
    closedShortcutGroups,
    toggleShortcutGroup,
    multiIds,
    startNodeDrag,
    drop,
    nodeDragOver,
    nodeDropTarget,
    finishNodeDrag,
    canEdit,
    clipboard,
    clipboardIds,
    selected,
    tree,
    toggleBranchForNode,
    expanded,
    setSelected,
    cell,
    definitions,
    appliesTo,
    openNodeShortcut,
    shortcutTarget,
  } = useWorkspace();
  const [valueOrders, saveValueOrders] = useSavedState<Record<string, string[]>>(
    "tree:" + (tree?.id ?? "none") + ":value-sort-orders",
    {},
  );
  const savedValueOrder = (key: string) =>
    Object.hasOwn(valueOrders ?? {}, key) ? valueOrders[key] : undefined;
  const { language, activeLanguage, dataDictionary } = usePreferences();
  const { direction } = getLocale(language);
  const audit = useTranslationAudit();
  const system = useSystemNodeContext();
  const columnDefinitions = new Map(
    // Use original labels to match the audit even if displayed labels are localized.
    definitionColumns(definitions).map(({ key, definition }) => [key, definition]),
  );
  function missingCell(node: Node, key: string) {
    if (
      key === taskAssigneeColumn ||
      key === shortcutOriginalColumn ||
      key === parentRelationColumn ||
      key === allowedParentRelationsColumn ||
      key === childRelationsColumn ||
      !audit?.code ||
      !appliesTo(node, key)
    )
      return undefined;
    const definition = columnDefinitions?.get(key);
    if (definition?.type === "select") {
      const value = findNodeProperty(node.props, definition.id)?.value;
      return (value && audit.definitionMissing(definition.id, value)) || undefined;
    }
    if (key === "quizOptions") return audit.nodeMissingFields(node, "quiz.choice.") || undefined;
    if (key === "quizCorrect" && node.quiz && node.quiz.kind !== "value")
      return (
        quizChoiceIndices(node.quiz, node.quiz.correct).some((i) =>
          audit.nodeMissingField(node, "quiz.choice." + i),
        ) || undefined
      );
    const field = key.startsWith("p:")
      ? "property." + key.slice(2)
      : key.startsWith("quiz") && key.length > 4
        ? "quiz." + key[4].toLowerCase() + key.slice(5)
        : key;
    return audit.nodeMissingField(node, field) || undefined;
  }
  const levelsInRows = new Map(
    visibleRows
      .filter(({ node }) => !node.shortcutTo)
      .map(({ node }) => [node.levelId ?? node.kind, node]),
  );
  const hasApplicableRow = (key: string) =>
    !key.startsWith("p:") || [...levelsInRows.values()].some((node) => appliesTo(node, key));
  const columns = {
    ...savedColumns,
    ordered: savedColumns.ordered.filter(hasApplicableRow),
    pinned: savedColumns.pinned.filter(hasApplicableRow),
  };
  const {
    tableRef,
    actionsWidth,
    pinned,
    columnStyle,
    renderedWidth,
    previewWidth,
    adjustWidth,
    handleWidth,
    tableWidth,
  } = useTableColumnLayout(columns, view, tree?.id);
  const canDragRows =
    canEdit && !sortActive && !searchActive && !favoritesOnly && !flatShortcutView;
  const sortColumns = treeSortColumns(sort);
  const pinnedSort = pinnedSortColumns(sort);
  const emptyCell = (n: Node, key: string) => {
    const value = key === "image" ? n.image : key === "color" ? n.color : cell(n, key);
    return key !== "name" && (value == null || String(value).trim() === "");
  };
  if (!tree) return null;
  return (
    view === "table" && (
      <>
        <div className="data-table-wrap">
          <table
            ref={tableRef}
            className="data-table"
            data-fixed-widths={tableWidth !== undefined || undefined}
            style={tableWidth !== undefined ? { width: tableWidth } : undefined}
          >
            {tableWidth !== undefined && (
              <colgroup>
                <col style={{ width: actionsWidth }} />
                {columns.ordered.map((key) => (
                  <col key={key} style={{ width: renderedWidth(key) }} />
                ))}
              </colgroup>
            )}
            <thead>
              <tr>
                <th className="table-pinned table-actions" style={{ insetInlineStart: 0 }}></th>
                {columns.ordered.map((k) => {
                  const field = fieldInfo(k);
                  const fixedValues = field.type === "select" && !field.swatches;
                  const criterion = sortColumns.find(({ key }) => key === k);
                  const priority = pinnedSort.findIndex(({ key }) => key === k);
                  const activeOrder = criterion?.valueOrder;
                  const rememberedOrder = fixedValues ? savedValueOrder(k) : undefined;
                  return (
                    <th
                      key={k}
                      data-column-key={k}
                      data-motion-key={"column:" + k}
                      className={pinned.has(k) ? "table-pinned" : ""}
                      style={columnStyle(k)}
                      aria-sort={
                        sortColumns[0]?.key === k
                          ? activeOrder
                            ? "other"
                            : criterion?.dir === 1
                              ? "ascending"
                              : "descending"
                          : "none"
                      }
                    >
                      <div className="column-header">
                        <ColumnSortControl
                          label={label(k)}
                          criterion={criterion}
                          priority={priority}
                          count={pinnedSort.length}
                          onClick={() =>
                            setSort((current) => cycleColumnSort(current, k, rememberedOrder))
                          }
                          onTogglePin={() =>
                            setSort((current) => toggleSortPin(current, k, rememberedOrder))
                          }
                          onReorder={(index) =>
                            setSort((current) => moveSortPriority(current, k, index))
                          }
                        >
                          {audit?.definitionMissing(
                            k.startsWith("p:") ? k.slice(2) : "",
                            columnDefinitions?.get(k)?.name || "",
                          ) ? (
                            <bdi data-translation-missing>{label(k)}</bdi>
                          ) : (
                            label(k)
                          )}
                        </ColumnSortControl>
                        <ColumnFilterJoin column={k} />
                      </div>
                      <div className="column-filter">
                        <FilterValueInput
                          rule={filterRule(k)}
                          {...field}
                          valueOrder={
                            fixedValues
                              ? {
                                  values: activeOrder ?? rememberedOrder,
                                  active: !!activeOrder,
                                  onApply: (valueOrder) => {
                                    saveValueOrders((old) => ({ ...old, [k]: valueOrder }));
                                    setSort((current) =>
                                      setColumnValueOrder(current, k, valueOrder),
                                    );
                                  },
                                  onReset: () => {
                                    saveValueOrders((old) => {
                                      const next = { ...old };
                                      delete next[k];
                                      return next;
                                    });
                                    setSort((current) => setColumnValueOrder(current, k));
                                  },
                                }
                              : undefined
                          }
                          label={$tr(messages.filter) + label(k)}
                          onChange={(r) => setFilterRule(k, r)}
                        />
                        {field.type !== "select" && (
                          <ColumnFilterOptions
                            rule={filterRule(k)}
                            {...field}
                            label={label(k)}
                            onChange={(r) => setFilterRule(k, r)}
                          />
                        )}
                      </div>
                      <ColumnResizeHandle
                        label={$tr(messages.resizeTableColumn, label(k))}
                        width={handleWidth(k)}
                        direction={direction}
                        onPreview={(width) => previewWidth(k, width)}
                        onCommit={(width) => adjustWidth(k, width)}
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleRows.slice(0, displayLimit).map(({ node: n, depth: d, parentId }) => {
                const original = n.shortcutTo ? shortcutTarget(n) : undefined;
                const groupParent = groupedShortcutView && shortcutGroupParents?.has(n.id);
                const groupOpen = groupParent && !closedShortcutGroups?.has(n.id);
                const systemMovable = !!system?.movable?.(n.id);
                const draggable = canDragRows || (systemMovable && !!system?.canDragLayout);
                const acceptsDrop = canDragRows || !!system?.canDragLayout;
                return (
                  <TableDragRow
                    key={n.id}
                    nodeId={n.id}
                    tabIndex={-1}
                    enabled={canDragRows}
                    data-node-id={n.id}
                    data-shortcut-group-parent={
                      groupedShortcutView && parentId ? parentId : undefined
                    }
                    data-motion-key={"node:" + tree.id + ":" + n.id}
                    data-motion-item
                    data-motion-parent={n.parentId || ""}
                    data-motion-cut={
                      (clipboard?.cut && clipboard.tree === tree.id && clipboardIds?.has(n.id)) ||
                      undefined
                    }
                    data-motion-copy={
                      (clipboard?.root === n.id && clipboard.tree === tree?.id && !clipboard.cut) ||
                      undefined
                    }
                    data-motion-content={n.name + ":" + n.color + ":" + (n.status ?? !!n.done)}
                    draggable={canDragRows}
                    data-layout-draggable={(systemMovable && draggable) || undefined}
                    onPointerDownCapture={(e) => {
                      e.currentTarget.draggable = canDragRows && e.pointerType === "mouse";
                    }}
                    onClick={(event) => {
                      if (event.defaultPrevented) return;
                      const target = event.target as Element;
                      // Existing controls, including keyboard selection by name, handle their own clicks.
                      if (
                        target.closest?.(
                          "button, input, select, textarea, label, a, summary, [contenteditable=true]",
                        )
                      )
                        return;
                      setSelected(n.id);
                    }}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      if (!canDragRows) {
                        e.preventDefault();
                        return;
                      }
                      e.dataTransfer.setData("application/x-aghsan-node", n.id);
                      e.dataTransfer.effectAllowed = "move";
                      startNodeDrag(n.id, e);
                    }}
                    onDragOver={(e) => {
                      if (acceptsDrop) nodeDragOver(e, n);
                    }}
                    onDrop={(e) => {
                      if (acceptsDrop) drop(e, n);
                    }}
                    onDragEnd={finishNodeDrag}
                    data-drop-invalid={
                      nodeDropTarget?.id === n.id && nodeDropTarget.invalid ? true : undefined
                    }
                    data-drop-zone={nodeDropTarget?.id === n.id ? nodeDropTarget.zone : undefined}
                    data-drop-option={
                      nodeDropTarget?.alternate?.id === n.id
                        ? nodeDropTarget.alternate.zone
                        : undefined
                    }
                    style={
                      {
                        "--ui-node-indent": (sortActive || searchActive ? 0 : d * 14) + "px",
                        "--ui-drop-indent":
                          nodeDropTarget?.id === n.id && nodeDropTarget.depth !== undefined
                            ? nodeDropTarget.depth * 14 + "px"
                            : undefined,
                      } as React.CSSProperties
                    }
                    className={
                      (selected === n.id ? "selected" : "") +
                      (multiIds.has(n.id) ? " multi-selected" : "")
                    }
                  >
                    <td className="table-pinned table-actions" style={{ insetInlineStart: 0 }}>
                      <NodeActions node={n} />
                    </td>
                    {columns.ordered.map((k) => (
                      <td
                        key={k}
                        data-column-key={k}
                        tabIndex={k !== "name" && k !== "status" ? -1 : undefined}
                        data-arrow-stop={k !== "name" && k !== "status" ? "" : undefined}
                        data-motion-key={"cell:" + tree.id + ":" + n.id + ":" + k}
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
                            aria-label={$tr(
                              appliesTo(n, k) ? messages.noValue2 : messages.propertyNotApplicable,
                            )}
                          >
                            {appliesTo(n, k) && columnDefinitions.get(k)?.levelIds ? "·" : "—"}
                          </span>
                        ) : k === "name" ? (
                          <div
                            className="table-node"
                            style={{
                              paddingInlineStart:
                                !groupedShortcutView && (sortActive || searchActive) ? 0 : d * 14,
                            }}
                          >
                            {(canEdit || systemMovable) && (
                              <NodeSelection
                                includeBranch={!systemMovable && !flatShortcutView}
                                id={n.id}
                                name={translatedTreeText(n, n.name, activeLanguage, dataDictionary)}
                              />
                            )}
                            {groupParent && (
                              <button
                                type="button"
                                className="disclosure"
                                aria-label={
                                  $tr(messages.expandOrCollapse) +
                                  translatedTreeText(n, n.name, activeLanguage, dataDictionary)
                                }
                                aria-expanded={groupOpen}
                                onClick={() => toggleShortcutGroup(n.id)}
                              >
                                {groupOpen ? <ChevronDown size={14} /> : <ChevronLeft size={14} />}
                              </button>
                            )}
                            {!sortActive &&
                              !searchActive &&
                              !favoritesOnly &&
                              !flatShortcutView && (
                                <button
                                  className="disclosure"
                                  aria-label={
                                    $tr(messages.expandOrCollapse) +
                                    translatedTreeText(n, n.name, activeLanguage, dataDictionary)
                                  }
                                  aria-expanded={
                                    children(tree.nodes, n.id).length
                                      ? expanded.has(n.id)
                                      : undefined
                                  }
                                  disabled={!children(tree.nodes, n.id).length}
                                  onClick={() => toggleBranchForNode(n.id)}
                                >
                                  {expanded.has(n.id) ? (
                                    <ChevronDown size={14} />
                                  ) : (
                                    <ChevronLeft size={14} />
                                  )}
                                </button>
                              )}
                            {!favoritesOnly &&
                              !flatShortcutView &&
                              (system?.movable ? (
                                system.branchActions?.(n.id)
                              ) : (
                                <BranchMovement id={n.id} />
                              ))}
                            <button
                              className="node-name"
                              data-drag-row-trigger
                              data-translation-missing={missingCell(n, k)}
                              title={
                                n.shortcutTo
                                  ? $tr(
                                      shortcutTarget(n)
                                        ? messages.nodeShortcutOpen
                                        : messages.nodeShortcutMissing,
                                    )
                                  : undefined
                              }
                              onClick={() => {
                                if (!n.shortcutTo || !openNodeShortcut(n)) setSelected(n.id);
                              }}
                            >
                              <StyledNodeName node={n} />
                              {system?.hidden?.(n.id) && (
                                <small className="system-hidden-tag">
                                  {$tr(messages.systemLayoutHiddenControl)}
                                </small>
                              )}
                            </button>
                          </div>
                        ) : k === shortcutOriginalColumn ? (
                          original ? (
                            <button
                              type="button"
                              className="original-node-cell"
                              aria-label={$tr(messages.nodeShortcutOpen) + ": " + cell(n, k)}
                              onClick={() => openNodeShortcut(n)}
                            >
                              <bdi>{cell(n, k)}</bdi>
                            </button>
                          ) : (
                            <span className="muted">{cell(n, k)}</span>
                          )
                        ) : k === "status" ? (
                          <TaskStatusField node={n} />
                        ) : k === "image" ? (
                          n.image ? (
                            <MediaPreview
                              className="table-image"
                              src={n.image}
                              label={translatedTreeText(n, n.name, activeLanguage, dataDictionary)}
                              compact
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
                          <span
                            className="table-cell-text"
                            title={
                              !appliesTo(n, k)
                                ? $tr(messages.propertyNotApplicable)
                                : isQuizColumn(k)
                                  ? cell(n, k)
                                  : undefined
                            }
                          >
                            <bdi
                              dir={quizAnswerColumns.has(k) ? direction : undefined}
                              data-translation-missing={missingCell(n, k)}
                            >
                              {appliesTo(n, k) ? String(cell(n, k) ?? "") : "—"}
                            </bdi>
                          </span>
                        )}
                      </td>
                    ))}
                  </TableDragRow>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    )
  );
}
