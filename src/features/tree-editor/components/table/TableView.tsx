"use client";
import { useCallback } from "react";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
} from "../../../../domain/trees/node-relations";
import { shortcutOriginalColumn } from "../../../../domain/trees/node-shortcuts";
import { isInterfaceConditionColumn, interfaceVisibilityProperty } from "../../../app-management/interface-condition-keys";
import { messages } from "../../../../shared/i18n/translations";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import BranchMovement from "../node-actions/BranchMovement";
import NodeSelection from "../NodeSelection";
import ColumnResizeHandle from "./ColumnResizeHandle";
import PropertyViewTableCell from "../../property-management/PropertyViewTableCell";
import { isPropertyViewToggleColumn } from "../../property-management/PropertyViewToggle";
import TableDragRow from "./TableDragRow";
import { useTableColumnLayout } from "../../hooks/useTableColumnLayout";
import { contentColumnWidths, fullColumnHeaderMinWidth } from "../../table-columns";
import { getLocale } from "../../../../shared/i18n/locales";
import { usePreferences } from "../../../preferences/preferences";
import { isQuizColumn, quizAnswerColumns } from "../../../../domain/trees/quiz-columns";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { useColumnHeaderDrag } from "../../hooks/useColumnHeaderDrag";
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
import { useTableSorting } from "../../hooks/useTableSorting";
import ColumnSortControl from "./ColumnSortControl";
import MediaPreview from "../cards/MediaPreview";
import { isNodeCountColumn } from "../../../../domain/trees/node-count-columns";
import { temporaryLevelColumn } from "../../../../domain/trees/presentation-columns";
import { EntryBlankDisclosure, EntryCell, EntryInactiveControls, entryRowId, useDirectEntry } from "../DirectEntry";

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
    propertySource,
    toggleBranchForNode,
    expanded,
    setSelected,
    cell,
    definitions,
    appliesTo,
    openNodeShortcut,
    shortcutTarget,
  } = useWorkspace();
  const { sortForColumn, pinnedCount } = useTableSorting(tree?.id, sort, setSort);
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
      key === temporaryLevelColumn ||
      isNodeCountColumn(key) ||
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
  const entry = useDirectEntry();
  const entryDraft = entry?.pending?.node;
  const showRowActions = !entry?.active;
  const levelsInRows = new Map(
    (entryDraft ? [...visibleRows, { node: entryDraft }] : visibleRows)
      .filter(({ node }) => !node.shortcutTo)
      .map(({ node }) => [node.levelId ?? node.kind, node]),
  );
  const hasApplicableRow = (key: string) =>
    !key.startsWith("p:") || [...levelsInRows.values()].some((node) => appliesTo(node, key));
  const columns = {
    ...savedColumns,
    ordered: (entry?.active && !savedColumns.ordered.includes("name")
      ? ["name", ...savedColumns.ordered]
      : savedColumns.ordered
    ).filter(hasApplicableRow),
    pinned: savedColumns.pinned.filter(hasApplicableRow),
  };
  const contentKeys = JSON.stringify(columns.ordered);
  const contentRows = entry?.active ? entry.rows : visibleRows;
  const entryActive = !!entry?.active;
  const hasPropertySource = !!propertySource;
  // Keep the scanner stable across layout-only renders and resize previews.
  const measureContent = useCallback((measure: (text: string) => number) =>
    contentColumnWidths(JSON.parse(contentKeys) as string[], contentRows, ({node, depth}, key) => {
      const base = 14; // cell padding and edge
      if (key === "image") return { text: "", extra: node.image ? 36 + base : base };
      if (hasPropertySource && isPropertyViewToggleColumn(key)) return { text: "", extra: 35 + base };
      const text = key === "name" ? translatedTreeText(node, node.name, activeLanguage, dataDictionary) : String(cell(node, key) ?? "");
      if (key === "name") {
        const indent = !groupedShortcutView && (sortActive || searchActive) ? 0 : depth * 14;
        const disclosure = groupedShortcutView || (!sortActive && !searchActive && !favoritesOnly && !flatShortcutView) ? 34 : 0;
        const selection = canEdit || system?.movable?.(node.id) ? 24 : 0;
        const movement = !entryActive && !favoritesOnly && !flatShortcutView ? 36 : 0;
        const icon = node.shortcutTo || system?.iconFor?.(node.id) ? 20 : 0;
        return { text, extra: base + indent + disclosure + selection + movement + icon + 16 + Math.ceil(measure(text) * .06) + (entryActive ? 38 : 0) };
      }
      return { text, extra: base + (key === "color" ? 20 : key === "status" ? 34 : 0) };
    }, measure), [contentKeys, contentRows, hasPropertySource, entryActive, activeLanguage,
    dataDictionary, cell, groupedShortcutView, sortActive, searchActive, favoritesOnly,
    flatShortcutView, canEdit, system]);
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
  } = useTableColumnLayout(columns, view, tree?.id, showRowActions, measureContent);
  const headerDrag = useColumnHeaderDrag(
    tableRef,
    columns.ordered.filter((key) => savedColumns.ordered.includes(key)),
    columns.pinned,
    direction,
    savedColumns.move,
  );
  const dragCell = (key: string) => {
    const preview = headerDrag.item(key);
    return {
      style: columnStyle(key),
      "data-column-held": preview?.held || undefined,
    };
  };
  const entryColumns = columns.ordered;
  const canDragRows =
    !entry?.active &&
    canEdit &&
    !sortActive &&
    !searchActive &&
    !favoritesOnly &&
    !flatShortcutView;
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
            data-column-preview={headerDrag.previewing || undefined}
            data-fixed-widths={tableWidth !== undefined || undefined}
            data-fit-content={columns.fitContent || undefined}
            style={tableWidth !== undefined ? { width: tableWidth } : undefined}
          >
            {tableWidth !== undefined && (
              <colgroup>
                {showRowActions && <col style={{ width: actionsWidth }} />}
                {columns.ordered.map((key) => (
                  <col key={key} style={{ width: renderedWidth(key) }} />
                ))}
              </colgroup>
            )}
            <thead>
              <tr>
                {showRowActions && <th className="table-pinned table-actions" />}
                {columns.ordered.map((k) => {
                  const field = fieldInfo(k);
                  const columnSort = sortForColumn(k, field.type === "select" && !field.swatches);
                  const compact = !!columns.simpleHeader || handleWidth(k) < fullColumnHeaderMinWidth;
                  const title = audit?.definitionMissing(
                    k.startsWith("p:") ? k.slice(2) : "",
                    columnDefinitions.get(k)?.name || "",
                  ) ? (
                    <bdi data-translation-missing>{label(k)}</bdi>
                  ) : (
                    label(k)
                  );
                  return (
                    <th
                      key={k}
                      data-column-key={k}
                      data-motion-key={"column:" + k}
                      className={pinned.has(k) ? "table-pinned" : ""}
                      {...dragCell(k)}
                      aria-sort={columnSort.ariaSort}
                      data-column-drop={headerDrag.item(k).edge}
                      data-compact-column={compact || undefined}
                    >
                      {compact ? (
                        <div className="column-header column-header-simple">
                          <button type="button" className="column-title column-title-simple"
                            title={$tr(messages.sortColumnBy, label(k))}
                            aria-label={$tr(messages.sortColumnBy, label(k))}
                            onClick={columnSort.simpleCycle}
                            {...(savedColumns.ordered.includes(k) ? headerDrag.grip(k) : {})}>
                            {title}
                          </button>
                        </div>
                      ) : (<>
                      <div className="column-header">
                        {savedColumns.ordered.includes(k) ? (
                          <button
                            type="button"
                            className="column-title column-title-draggable"
                            aria-label={$tr(messages.dragColumnHeader, label(k))}
                            title={tree.id==="system-interface" && k==="p:"+interfaceVisibilityProperty
                              ? $tr(messages.interfaceConditionVisibilityHint)
                              : $tr(messages.dragColumnHeader, label(k))}
                            {...headerDrag.grip(k)}
                          >
                            {title}
                          </button>
                        ) : (
                          <span className="column-title" title={tree.id==="system-interface" && k==="p:"+interfaceVisibilityProperty ? $tr(messages.interfaceConditionVisibilityHint) : label(k)}>
                            {title}
                          </span>
                        )}
                        <ColumnSortControl
                          label={label(k)}
                          criterion={columnSort.criterion}
                          priority={columnSort.priority}
                          count={pinnedCount}
                          onClick={columnSort.cycle}
                          onReorder={columnSort.reorder}
                        />
                        <ColumnFilterJoin column={k} />
                      </div>
                      <div className="column-filter">
                        <FilterValueInput
                          rule={filterRule(k)}
                          {...field}
                          valueOrder={columnSort.valueOrder}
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
                      </>)}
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
              {(entry?.rows ?? visibleRows)
                .slice(0, displayLimit)
                .map(({ node: n, depth: d, parentId, ...row }) => {
                  if ("draft" in row && row.draft && entry)
                    return (
                      <tr
                        className="direct-entry-new"
                        key={n.id}
                        data-entry-row-id={n.id}
                        onBlur={(event) => {
                          if (!event.target.hasAttribute("data-entry-editor"))
                            entry.blurDraftControls(entryRowId(event.relatedTarget));
                        }}
                      >
                        {columns.ordered.map((key) => (
                          <td
                            key={key}
                            className={pinned.has(key) ? "table-pinned" : undefined}
                            {...dragCell(key)}
                          >
                            <div
                              className={key === "name" ? "table-node" : undefined}
                              style={key === "name" ? { paddingInlineStart: `min(${d * 14}px, 42%)` } : undefined}
                            >
                              {key === "name" && <EntryBlankDisclosure node={n} />}
                              <EntryCell
                                node={n}
                                column={key}
                                columns={entryColumns}
                                label={label(key)}
                              >
                                {key === temporaryLevelColumn && $tr(entry.isGap(n.id) && !n.name.trim()
                                  ? messages.directEntryTemporaryStatus : messages.directEntryPermanentStatus)}
                              </EntryCell>
                            </div>
                          </td>
                        ))}
                      </tr>
                    );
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
                      data-entry-row-id={entry?.active ? n.id : undefined}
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
                        (clipboard?.root === n.id &&
                          clipboard.tree === tree?.id &&
                          !clipboard.cut) ||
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
                      {showRowActions && (
                        <td className="table-pinned table-actions"><NodeActions node={n} /></td>
                      )}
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
                          {...dragCell(k)}
                        >
                          {propertySource && isPropertyViewToggleColumn(k) ? (
                            <PropertyViewTableCell node={n} column={k} editing={entry?.active} />
                          ) : entry?.active &&
                          k !== "name" &&
                          (k === "description" || k.startsWith("p:")) ? (
                            <EntryCell node={n} column={k} columns={entryColumns} label={label(k)}>
                              {appliesTo(n, k) ? String(cell(n, k) || "—") : "—"}
                            </EntryCell>
                          ) : emptyCell(n, k) ? (
                            <span
                              className="table-empty-value"
                              aria-label={$tr(
                                appliesTo(n, k)
                                  ? messages.noValue2
                                  : messages.propertyNotApplicable,
                              )}
                            >
                              {appliesTo(n, k) && columnDefinitions.get(k)?.levelIds ? "·" : "—"}
                            </span>
                          ) : k === "name" ? (
                            <div
                              className="table-node"
                              style={{
                                paddingInlineStart:
                                  !groupedShortcutView && (sortActive || searchActive) ? 0
                                    : entry?.active ? `min(${d * 14}px, 42%)` : d * 14,
                              }}
                            >
                              <EntryInactiveControls>
                                  {(canEdit || systemMovable) && (
                                    <NodeSelection
                                      includeBranch={!systemMovable && !flatShortcutView}
                                      id={n.id}
                                      name={translatedTreeText(
                                        n,
                                        n.name,
                                        activeLanguage,
                                        dataDictionary,
                                      )}
                                    />
                                  )}
                              </EntryInactiveControls>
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
                                  {groupOpen ? (
                                    <ChevronDown size={14} />
                                  ) : (
                                    <ChevronLeft size={14} />
                                  )}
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
                                      (entry?.pending ? entry.draftParents.has(n.id) : children(tree.nodes, n.id).length)
                                        ? expanded.has(n.id)
                                        : undefined
                                    }
                                    disabled={!(entry?.pending ? entry.draftParents.has(n.id) : children(tree.nodes, n.id).length)}
                                    onClick={() => toggleBranchForNode(n.id)}
                                  >
                                    {expanded.has(n.id) ? (
                                      <ChevronDown size={14} />
                                    ) : (
                                      <ChevronLeft size={14} />
                                    )}
                                  </button>
                                )}
                              <EntryInactiveControls>
                                  {!favoritesOnly &&
                                    !flatShortcutView &&
                                    (system?.movable ? (
                                      system.branchActions?.(n.id)
                                    ) : (
                                      <BranchMovement id={n.id} />
                                    ))}
                              </EntryInactiveControls>
                              {entry?.active ? (
                                <EntryCell
                                  node={n}
                                  column={k}
                                  columns={entryColumns}
                                  label={label(k)}
                                >
                                  {translatedTreeText(n, n.name, activeLanguage, dataDictionary)}
                                </EntryCell>
                              ) : (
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
                              )}
                            </div>
                          ) : k === shortcutOriginalColumn ? (
                            original && showRowActions ? (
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
                                label={translatedTreeText(
                                  n,
                                  n.name,
                                  activeLanguage,
                                  dataDictionary,
                                )}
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
                              data-interface-condition={isInterfaceConditionColumn(tree.id,k)||undefined}
                              title={
                                !appliesTo(n, k)
                                  ? $tr(messages.propertyNotApplicable)
                                  : tree.id==="system-interface" && k==="p:"+interfaceVisibilityProperty
                                    ? $tr(messages.interfaceConditionVisibilityHint)
                                    : isQuizColumn(k) || isInterfaceConditionColumn(tree.id,k)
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
