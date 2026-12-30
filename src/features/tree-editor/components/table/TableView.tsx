"use client";
import { isForeignDialogTarget } from "../../../../shared/ui/dialog-event-boundary";
import {MultiSortRepeat} from "../MultiSortRepeat";
import {propertyValues} from "../../../../domain/properties/multiple-property-values";
import type {MultiOccurrenceRow} from "../../multi-sort-occurrences";
import {LinkPropertyValues} from "../fields/LinkPropertyInput";
import {FilePropertyValue} from "../fields/FilePropertyInput";
import { isChoiceFilter } from "../../../../domain/filtering/filtering";
import { useCallback } from "react";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
} from "../../../../domain/trees/node-relations";
import { shortcutOriginalColumn } from "../../../../domain/trees/node-shortcuts";
import { isInterfaceConditionColumn, isInterfaceIconColumn, interfaceVisibilityProperty } from "../../../app-management/interface-condition-keys";
import { messages } from "../../../../shared/i18n/translations";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import BranchMovement from "../node-actions/BranchMovement";
import NodeSelection from "../NodeSelection";
import ColumnResizeHandle from "./ColumnResizeHandle";

import { PropertyOperationsProvider, PropertyOperationsCell, propertyOperationColumnLabel } from "../../property-management/PropertyOperationsTable";
import TableDragRow from "./TableDragRow";
import { useTablePinchZoom } from "../../hooks/useTablePinchZoom";
import { useTableColumnLayout } from "../../hooks/useTableColumnLayout";
import {fieldRichText} from "../field-rich-text";
import FieldValueText from "../FieldValueText";
import {fieldTextStyle} from "../../../../domain/trees/card-faces";
import { contentColumnWidths, fullColumnHeaderMinWidth, tableValueFormat } from "../../table-columns";
import { getLocale } from "../../../../shared/i18n/locales";
import { usePreferences } from "../../../preferences/preferences";
import { quizOptionValues, isQuizColumn, quizAnswerColumns } from "../../../../domain/trees/quiz-columns";
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, Pin, PinOff } from "lucide-react";
import { useColumnHeaderDrag } from "../../hooks/useColumnHeaderDrag";
import type { Node } from "../../../../domain/trees/model";
import { findNodeProperty, localizedPropertyValues } from "../../../../domain/properties/localized-tree-properties";
import { definitionColumns } from "../../../../domain/properties/tree-properties";
import { quizChoiceIndices } from "../../../../domain/trees/quiz";
import { children } from "../../../../domain/trees/model";
import { useTranslationAudit } from "../../../../workspace/components/WorkspaceTranslationAudit";
import { SystemIconValue, useSystemNodeContext } from "../../../app-management/SystemNodeContext";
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

export default function TableView({ desktop = false }: { desktop?: boolean } = {}) {
  const { propertySource, tableColumns } = useWorkspace();
  const entry = useDirectEntry();
  const operations = !!propertySource && !!tableColumns.operationsTable && !entry?.active;
  return operations ? <PropertyOperationsProvider><TableContents operations desktop={desktop} /></PropertyOperationsProvider> : <TableContents desktop={desktop} />;
}

function TableContents({ operations = false, desktop }: { operations?: boolean; desktop: boolean }) {
  const {
    tableColumns: regularColumns, propertyOperationsColumns,textReplacement,
    view,
    $tr,
    visibleRows,
    tableOccurrenceRows,
    repeatedSortKey,
    displayLimit,
    sortActive,
    projectedFilteredHierarchy,
    filterContextIds,
    filterBranchIds,
    filterExpanded,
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
    canEdit,selectionOnly,
    clipboard,
    clipboardIds,
    selected,
    tree,
    propertySource,
    toggleBranchForNode,
    expanded,
    setSelected,
    markNavigation,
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
      key === "nodePosition" ||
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
    if (definition && (definition.type === "select" || definition.type === "selectText")) {
      const value = findNodeProperty(node.props, definition.id)?.value;
      if (definition.type === "select" || (value && definition.options.includes(value)))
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
    !key.startsWith("p:") ||
    (isInterfaceIconColumn(tree?.id, key) && visibleRows.some(({node}) => appliesTo(node, key))) ||
    [...levelsInRows.values()].some((node) => appliesTo(node, key));
  const savedColumns = operations ? propertyOperationsColumns : regularColumns;
  const columns = operations ? savedColumns : {
    ...savedColumns,
    ordered: (entry?.active && !savedColumns.ordered.includes("name")
      ? ["name", ...savedColumns.ordered]
      : savedColumns.ordered
    ).filter(hasApplicableRow),
    pinned: savedColumns.pinned.filter(hasApplicableRow),
  };
  const iconColumnVisible = columns.ordered.some(key => isInterfaceIconColumn(tree?.id,key));
  const contentKeys = JSON.stringify(columns.ordered);
  const contentRows = entry?.active ? entry.rows : (repeatedSortKey&&tableOccurrenceRows?tableOccurrenceRows:visibleRows);
  const entryActive = !!entry?.active;
  // Keep the scanner stable across layout-only renders and resize previews.
  const measureContent = useCallback((measure: (text: string,key?:string) => number) =>
    contentColumnWidths(JSON.parse(contentKeys) as string[], contentRows, ({node, depth}, key) => {
      const base = 14; // cell padding and edge
      if (key.startsWith("ops:")) return {text:"",extra:key==="ops:filter" ? 250 : key==="ops:sort" ? 90 : 300};
      if (key === "image") return { text: "", extra: node.image ? 30 + base : base };
      if (columnDefinitions.get(key)?.type === "file") {
        const count = propertyValues(findNodeProperty(node.props,key.slice(2))).length;
        return {text:"",extra:base+Math.min(count,4)*34};
      }
      const text = key === "name" ? translatedTreeText(node, node.name, activeLanguage, dataDictionary) : String(cell(node, key) ?? "");
      if (key === "name") {
        const indent = !groupedShortcutView && (sortActive || searchActive) && !projectedFilteredHierarchy ? 0 : depth * 14;
        const disclosure = projectedFilteredHierarchy || groupedShortcutView || (!sortActive && !searchActive && !favoritesOnly && !flatShortcutView) ? 34 : 0;
        const selection = canEdit || selectionOnly || system?.movable?.(node.id) ? 24 : 0;
        const movement = !projectedFilteredHierarchy && !entryActive && !favoritesOnly && !flatShortcutView ? 36 : 0;
        const icon = (node.shortcutTo ? 20 : 0) +
          (!iconColumnVisible && system?.iconFor?.(node.id) ? 20 : 0);
        return { text, extra: base + indent + disclosure + selection + movement + icon + 16 + Math.ceil(measure(text,key) * .06) + (entryActive ? 38 : 0) };
      }
      const listed=!!columns.formats?.[key]?.listStyle;
      return { text:listed?(listValues(node,key)?.join("\n")??text):text, extra: base + (listed?20:0) + (key === "color" || isInterfaceIconColumn(tree?.id,key) ? 20 : key === "status" ? 34 : 0) };
    }, measure), [contentKeys, contentRows, entryActive, activeLanguage,
    dataDictionary, cell, groupedShortcutView, sortActive, searchActive, projectedFilteredHierarchy, favoritesOnly,
    flatShortcutView, canEdit, selectionOnly, system, tree?.id, iconColumnVisible,columns.formats,definitions]);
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
  useTablePinchZoom(tableRef,view==="table"&&!desktop,tree?.id);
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
  // Header geometry/sort/pinning controls remain unformatted. Only table
  // values receive the same text style as a card field.
  const columnTypes=new Map(columns.ordered.map(key=>[key,columnDefinitions.get(key)?.type??fieldInfo(key).type]));
  const valueFormats=new Map(columns.ordered.map(key=>[key,key.startsWith("ops:")?undefined:fieldTextStyle(tableValueFormat(columns.formats?.[key],key,columnTypes.get(key)))]));
  function textStyle(key:string){return valueFormats.get(key);}
  function formattedCell(key:string,node:Node,occurrence?:string) {
    const drag=dragCell(key),base=textStyle(key);
    // Numeric text is inferred per cell only in actual free-text properties.
    const type=columnDefinitions.get(key)?.type;
    const format=!base?.textAlign&&type==="text"
      ?fieldTextStyle(tableValueFormat(columns.formats?.[key],key,type,occurrence??String(cell(node,key)??"")))
      :base;
    if(key.startsWith("ops:"))return drag;
    if(!format)return {...drag,"data-column-text":true};
    return {...drag,"data-column-text":true,style:{...drag.style,...format},
      "data-column-align":format.textAlign,
      "data-column-format-color":format.color!==undefined||undefined,
      "data-column-format-size":format.fontSize!==undefined||undefined,
      "data-column-format-weight":format.fontWeight!==undefined||undefined,
      "data-column-format-italic":format.fontStyle!==undefined||undefined,
      "data-column-format-decoration":format.textDecorationLine!==undefined||undefined};
  }
  function listValues(n:Node,key:string){
    if(key==="quizOptions")return quizOptionValues(n,source=>translatedTreeText(n,source,activeLanguage,dataDictionary));
    const definition=columnDefinitions.get(key),property=key.startsWith("p:")?findNodeProperty(n.props,key.slice(2)):undefined;
    return definition?.multiple&&property?localizedPropertyValues(n,property,activeLanguage,definition.type,dataDictionary,definition):undefined;
  }
  function headerPin(key: string, name: string) {
    if (!desktop) return null;
    const active = pinned.has(key);
    const pinLabel = $tr(active ? messages.unpinColumn : messages.pinColumn) + " " + name;
    return (
      <button type="button" className="column-pin"
        data-column-pin={key} aria-pressed={active} aria-label={pinLabel} title={pinLabel}
        disabled={!savedColumns.ordered.includes(key)}
        onClick={(event) => {
          event.stopPropagation();
          savedColumns.togglePin(key);
        }}>
        {active ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />}
      </button>
    );
  }
  const entryColumns = columns.ordered;
  const canDragRows =
    !operations && !entry?.active &&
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
        <div className="data-table-wrap" data-table-pinch={!desktop||undefined}>
          <table
            ref={tableRef}
            className={"data-table" + (operations ? " property-operations-table" : "")}
            data-column-preview={headerDrag.previewing || undefined}
            data-desktop-header-pins={desktop || undefined}
            data-fixed-widths={tableWidth !== undefined || undefined}
            data-fit-content={Object.keys(columns.widths).length > 0 || undefined}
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
                  if (operations) return (
                    <th key={k} data-column-key={k}
                      data-property-operation-group={propertyOperationColumnLabel(k) ? k : undefined}
                      className={pinned.has(k) ? "table-pinned" : undefined}
                      {...dragCell(k)} data-column-drop={headerDrag.item(k).edge}>
                      <div className="column-operation-header">
                        <button type="button" className="column-title column-title-simple" {...headerDrag.grip(k)}><bdi>{propertyOperationColumnLabel(k) ? $tr(propertyOperationColumnLabel(k)!) : label(k)}</bdi></button>
                        {headerPin(k, propertyOperationColumnLabel(k) ? $tr(propertyOperationColumnLabel(k)!) : label(k))}
                      </div>
                      <ColumnResizeHandle label={$tr(messages.resizeTableColumn, propertyOperationColumnLabel(k) ? $tr(propertyOperationColumnLabel(k)!) : label(k))}
                        width={handleWidth(k)} direction={direction}
                        onPreview={width=>previewWidth(k,width)} onCommit={width=>adjustWidth(k,width)} />
                    </th>
                  );
                  const field = fieldInfo(k);
                  const alignFilterPin = desktop && !isChoiceFilter(field.type);
                  const filterOptions = !isChoiceFilter(field.type) && (
                    <ColumnFilterOptions rule={filterRule(k)} {...field} label={label(k)}
                      onChange={(r) => setFilterRule(k, r)} />
                  );
                  const columnSort = sortForColumn(k, isChoiceFilter(field.type) && !field.swatches);
                  const compact = !!columns.simpleHeader || handleWidth(k) < fullColumnHeaderMinWidth + (desktop ? 21 : 0);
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
                            <span className="column-title-simple-label">{title}</span>
                            <span className="column-title-simple-sort" aria-hidden="true">
                              {columnSort.criterion && (columnSort.criterion.dir > 0
                                ? <ArrowUp size={14} />
                                : <ArrowDown size={14} />)}
                            </span>
                          </button>
                          {headerPin(k, label(k))}
                        </div>
                      ) : (<div className={"column-header-layout" + (alignFilterPin ? " column-header-aligned" : "")}>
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
                          onReorder={columnSort.reorder} onCancel={columnSort.cancel}
                        />
                        {headerPin(k, label(k))}
                        {!desktop && <ColumnFilterJoin column={k} firstVisible={columns.ordered[0] === k} />}
                      </div>
                      <div className="column-filter-row">
                      <div className="column-filter">
                        {desktop && <ColumnFilterJoin column={k} firstVisible={columns.ordered[0] === k} />}
                        <FilterValueInput
                          rule={filterRule(k)}
                          {...field}
                          valueOrder={columnSort.valueOrder}
                          label={$tr(messages.filter) + label(k)}
                          onChange={(r) => setFilterRule(k, r)}
                        />
                        {!alignFilterPin && filterOptions}
                      </div>
                      {alignFilterPin && filterOptions}
                      </div>
                      </div>)}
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
              {(entry?.active ? entry.rows : (repeatedSortKey&&tableOccurrenceRows?tableOccurrenceRows:visibleRows))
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
                            {...formattedCell(key,n)}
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
                  const occurrence=(row as MultiOccurrenceRow).occurrence;
                  const rowKey=occurrence?.id??n.id;
                  const original = n.shortcutTo ? shortcutTarget(n) : undefined;
                  const groupParent = groupedShortcutView && shortcutGroupParents?.has(n.id);
                  const groupOpen = groupParent && !closedShortcutGroups?.has(n.id);
                  const contextOnly=!!filterContextIds?.has(n.id);
                  const hasBranch=projectedFilteredHierarchy?!!filterBranchIds?.has(n.id):!!(entry?.pending?entry.draftParents.has(n.id):children(tree.nodes,n.id).length);
                  const branchOpen=projectedFilteredHierarchy?!!filterExpanded?.has(n.id):expanded.has(n.id);
                  const systemMovable = !!system?.movable?.(n.id);
                  const draggable = !projectedFilteredHierarchy && !repeatedSortKey && (canDragRows || (systemMovable && !!system?.canDragLayout));
                  const acceptsDrop = !projectedFilteredHierarchy && !repeatedSortKey && (canDragRows || !!system?.canDragLayout);
                  return (
                    <TableDragRow
                      key={rowKey}
                      nodeId={n.id}
                      tabIndex={-1}
                      enabled={canDragRows && !projectedFilteredHierarchy && !contextOnly}
                      data-node-id={n.id}
                      data-filter-context={contextOnly||undefined}
                      data-entry-row-id={entry?.active ? n.id : undefined}
                      data-shortcut-group-parent={
                        groupedShortcutView && parentId ? parentId : undefined
                      }
                      data-motion-key={"node:" + tree.id + ":" + rowKey}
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
                      draggable={draggable}
                      data-layout-draggable={(systemMovable && draggable) || undefined}
                      onPointerDownCapture={(e) => {
                        if (isForeignDialogTarget(e.target, e.currentTarget)) return;
                        e.currentTarget.draggable = draggable && e.pointerType === "mouse";
                      }}
                      onClick={(event) => {
                        if (event.defaultPrevented||contextOnly) return;
                        const target = event.target as Element;
                        // Existing controls, including keyboard selection by name, handle their own clicks.
                        if (
                          target.closest?.(
                            "button, input, select, textarea, label, a, summary, [contenteditable=true]",
                          )
                        )
                          return;
                        if(selected!==n.id) markNavigation?.();
                        setSelected(n.id);
                      }}
                      onDragStart={(e) => {
                        e.stopPropagation();
                        if (!draggable) {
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
                          "--ui-node-indent": ((sortActive || searchActive) && !projectedFilteredHierarchy ? 0 : d * 14) + "px",
                          "--ui-drop-indent":
                            nodeDropTarget?.id === n.id && nodeDropTarget.depth !== undefined
                              ? nodeDropTarget.depth * 14 + "px"
                              : undefined,
                        } as React.CSSProperties
                      }
                      className={
                        (!contextOnly && selected === n.id ? "selected" : "") +
                        (!contextOnly&&multiIds.has(n.id) ? " multi-selected" : "")
                      }
                    >
                      {showRowActions && (
                        <td className="table-pinned table-actions"><NodeActions node={n} disabled={contextOnly} />{occurrence&&!contextOnly&&!columns.ordered.includes(occurrence.key)&&<MultiSortRepeat occurrence={occurrence} label={label(occurrence.key)} t={$tr} file={columnDefinitions.get(occurrence.key)?.type==="file"} link={columnDefinitions.get(occurrence.key)?.type==="link"} showValue iconOnly/>}</td>
                      )}
                      {columns.ordered.map((k) => (
                        <td
                          key={k}
                          data-column-key={k}
                          tabIndex={!contextOnly && k !== "name" && k !== "status" ? -1 : undefined}
                          data-arrow-stop={!contextOnly && k !== "name" && k !== "status" ? "" : undefined}
                          data-motion-key={"cell:" + tree.id + ":" + rowKey + ":" + k}
                          className={[
                            pinned.has(k) ? "table-pinned" : "",
                            (!operations || !propertyOperationColumnLabel(k)) && emptyCell(n, k) ? "table-empty" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          {...formattedCell(k,n,occurrence?.key===k?occurrence.display:undefined)}
                        >
                          {contextOnly && k !== "name" ? <span className="filtered-context-value">{String(cell(n,k)||"—")}</span> : operations && propertyOperationColumnLabel(k) ? (
                            <PropertyOperationsCell node={n} column={k} />
                          ) : entry?.active &&
                          k !== "name" &&
                          (k === "description" || k.startsWith("p:")) ? (
                            <EntryCell node={n} column={k} columns={entryColumns} label={label(k)}>
                              {appliesTo(n, k) ? String(cell(n, k) || "—") : "—"}
                            </EntryCell>
                          ) : occurrence?.key===k ? (
                            <MultiSortRepeat occurrence={occurrence} label={label(k)} t={$tr} file={columnDefinitions.get(k)?.type==="file"} link={columnDefinitions.get(k)?.type==="link"} showValue iconOnly/>
                          ) : emptyCell(n, k) ? (
                            <span
                              className="table-empty-value"
                              style={textStyle(k)}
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
                                  !groupedShortcutView && (sortActive || searchActive) && !projectedFilteredHierarchy ? 0
                                    : entry?.active ? `min(${d * 14}px, 42%)` : d * 14,
                              }}
                            >
                              <EntryInactiveControls>
                                  {(canEdit || selectionOnly || systemMovable) && (
                                    <NodeSelection
                                      disabled={contextOnly}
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
                              {(projectedFilteredHierarchy||(!sortActive && !searchActive)) &&
                                !favoritesOnly &&
                                !flatShortcutView && (
                                  <button
                                    className="disclosure"
                                    aria-label={
                                      $tr(messages.expandOrCollapse) +
                                      translatedTreeText(n, n.name, activeLanguage, dataDictionary)
                                    }
                                    aria-expanded={
                                      hasBranch ? branchOpen : undefined
                                    }
                                    disabled={!hasBranch}
                                    onClick={() => toggleBranchForNode(n.id)}
                                  >
                                    {branchOpen ? (
                                      <ChevronDown size={14} />
                                    ) : (
                                      <ChevronLeft size={14} />
                                    )}
                                  </button>
                                )}
                              <EntryInactiveControls>
                                  {!favoritesOnly &&
                                    !flatShortcutView && !repeatedSortKey && !projectedFilteredHierarchy &&
                                    (system?.movable || selectionOnly ? (
                                      system?.branchActions?.(n.id)
                                    ) : (
                                      <BranchMovement id={n.id} />
                                    ))}
                              </EntryInactiveControls>
                              {entry?.active && !contextOnly ? (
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
                                  disabled={contextOnly}
                                  style={{...textStyle(k),...(columns.formats?.[k]?.lineSpacing!==undefined?{lineHeight:columns.formats[k].lineSpacing}:{})}}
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
                                    if (!contextOnly&&(!n.shortcutTo || !openNodeShortcut(n))) {if(selected!==n.id) markNavigation?.();setSelected(n.id);}
                                  }}
                                >
                                  <StyledNodeName node={n} showSystemIcon={!iconColumnVisible} />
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
                                style={textStyle(k)}
                                aria-label={$tr(messages.nodeShortcutOpen) + ": " + cell(n, k)}
                                onClick={() => openNodeShortcut(n)}
                              >
                                <bdi>{cell(n, k)}</bdi>
                              </button>
                            ) : (
                              <span className="muted">{cell(n, k)}</span>
                            )
                          ) : isInterfaceIconColumn(tree.id,k) ? (
                            <SystemIconValue node={n} value={String(cell(n,k) ?? "")} />
                          ) : columnDefinitions?.get(k)?.type === "link" ? <LinkPropertyValues values={propertyValues(findNodeProperty(n.props,k.slice(2)))}/> : columnDefinitions?.get(k)?.type === "file" ? (columnDefinitions.get(k)?.multiple?<>{propertyValues(findNodeProperty(n.props,k.slice(2))).map((value,index)=><FilePropertyValue key={index} label={label(k)} value={value} compact iconOnly/>)}</>:<FilePropertyValue label={label(k)} value={cell(n,k)} compact iconOnly/>) : k === "status" ? (
                            <TaskStatusField node={n} />
                          ) : k === "image" ? (
                            n.image ? (
                              <MediaPreview
                                src={n.image}
                                label={translatedTreeText(
                                  n,
                                  n.name,
                                  activeLanguage,
                                  dataDictionary,
                                )}
                                compact
                                iconOnly
                              />
                            ) : (
                              "—"
                            )
                          ) : k === "color" ? (
                            <span className="color-value" style={textStyle(k)}>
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
                              <FieldValueText dir={k==="nodePosition"?"ltr":quizAnswerColumns.has(k) ? direction : undefined}
                                missing={missingCell(n,k)} format={columns.formats?.[k]} richText={fieldRichText(n,k,String(cell(n,k)??""))}
                                nodeId={textReplacement?n.id:undefined} field={k}
                                values={columns.formats?.[k]?.listStyle||textReplacement?listValues(n,k):undefined}
                                text={appliesTo(n,k)?String(cell(n,k)??""):"—"}/>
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
