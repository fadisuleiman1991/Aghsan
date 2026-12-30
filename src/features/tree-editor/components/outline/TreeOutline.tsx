"use client";
import { MultiSortRepeat } from "../MultiSortRepeat";
import {definitionEntries} from "../../../../domain/properties/tree-properties";
import type {MultiOccurrenceRow} from "../../multi-sort-occurrences";
import { messages } from "../../../../shared/i18n/translations";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { outlineIndentStep } from "../../hooks/useViewFormatting";
import BranchMovement from "../node-actions/BranchMovement";
import NodeDragHandle from "./NodeDragHandle";
import NodeSelection from "../NodeSelection";
import { Box, ChevronLeft, Folder } from "lucide-react";
import { children } from "../../../../domain/trees/model";
import { useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import NodeIndicators, { StyledNodeName } from "../NodeIndicators";
import NodeActions from "../node-actions/NodeActions";
import { EntryBlankDisclosure, EntryCell, EntryInactiveControls, entryRowId, useDirectEntry } from "../DirectEntry";

const entryColumns = ["name"] as const;

export default function TreeOutline({print = false}: {print?:boolean} = {}) {
  const {
    outlineRows,
    outlineOccurrenceRows,
    repeatedSortKey,
    label,
    definitions,
    outlineFormat,
    projectedFilteredHierarchy,
    filterContextIds,
    filterBranchIds,
    filterExpanded,
    favoritesOnly,
    flatShortcutView,
    groupedShortcutView,
    shortcutGroupParents,
    closedShortcutGroups,
    toggleShortcutGroup,
    searchActive,
    displayLimit,
    multiIds,
    toggleMulti,
    selected,
    canEdit,selectionOnly,
    clipboard,
    clipboardIds,
    startNodeDrag,
    finishNodeDrag,
    drop,
    nodeDropTarget,
    nodeDragOver,
    $tr,
    toggleBranchForNode,
    tree,
    expanded,
    setSelected,
    markNavigation,
    openNodeShortcut,
    shortcutTarget,
  } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const system = useSystemNodeContext();
  const propertyTypes=new Map(definitionEntries(definitions??[]).map(({definition})=>[definition.id,definition.type]));
  const step = outlineIndentStep(outlineFormat?.spacing);
  const liveEntry = useDirectEntry();
  const entry = print ? undefined : liveEntry;
  return (
    <>
      {(entry?.active?entry.rows:(repeatedSortKey&&outlineOccurrenceRows?outlineOccurrenceRows:outlineRows))
        .slice(0, print ? undefined : displayLimit)
        .map(({ node: n, depth: level, parentId, ...row }) => {
          if ("draft" in row && row.draft && entry)
            return (
              <div
                key={n.id}
                className="outline-row direct-entry-new"
                data-entry-row-id={n.id}
                onBlur={(event) => {
                  if (!event.target.hasAttribute("data-entry-editor"))
                    entry.blurDraftControls(entryRowId(event.relatedTarget));
                }}
                style={
                  {
                    "--ui-node-indent": 16 + Math.min(level, 30) * step + "px",
                  } as React.CSSProperties
                }
              >
                <EntryBlankDisclosure node={n} />
                <EntryCell
                  node={n}
                  column="name"
                  columns={entryColumns}
                  label={$tr(messages.directEntryNodeName)}
                />
              </div>
            );
          const occurrence=(row as MultiOccurrenceRow).occurrence;
          const rowKey=occurrence?.id??n.id;
          const primary=(row as MultiOccurrenceRow).primary!==false;
          const groupParent = primary&&groupedShortcutView && shortcutGroupParents?.has(n.id);
          const groupOpen = groupParent && !closedShortcutGroups?.has(n.id);
          const contextOnly=!!filterContextIds?.has(n.id);
          const hasBranch=projectedFilteredHierarchy?!!filterBranchIds?.has(n.id):!!(entry?.pending?entry.draftParents.has(n.id):children(tree!.nodes,n.id).length);
          const branchOpen=projectedFilteredHierarchy?!!filterExpanded?.has(n.id):expanded.has(n.id);
          const systemMovable = !!system?.movable?.(n.id);
          const draggable = !print && !contextOnly && !projectedFilteredHierarchy && !repeatedSortKey && canEdit && !favoritesOnly && !flatShortcutView && !entry?.active;
          return (
            <div
              key={rowKey}
              tabIndex={-1}
              className={
                "outline-row " +
                (!contextOnly && n.id === selected ? "selected" : "") +
                (!contextOnly&&multiIds.has(n.id) ? " multi-selected" : "")
              }
              style={
                {
                  "--ui-node-indent": 16 + Math.min(level, 30) * step + "px",
                  "--ui-tree-guide-step": step + "px",
                  "--ui-drop-indent":
                    nodeDropTarget?.id === n.id && nodeDropTarget.depth !== undefined
                      ? 16 + Math.min(nodeDropTarget.depth, 30) * step + "px"
                      : undefined,
                } as React.CSSProperties
              }
              data-node-id={n.id}
              data-filter-context={contextOnly||undefined}
              data-entry-row-id={entry?.active ? n.id : undefined}
              data-shortcut-group-parent={groupedShortcutView && parentId ? parentId : undefined}
              data-motion-key={"node:" + tree?.id + ":" + rowKey}
              data-motion-item
              data-motion-parent={n.parentId || ""}
              data-motion-cut={
                (clipboard?.cut && clipboard.tree === tree?.id && clipboardIds?.has(n.id)) ||
                undefined
              }
              data-motion-copy={
                (clipboard?.root === n.id && clipboard.tree === tree?.id && !clipboard.cut) ||
                undefined
              }
              data-motion-content={n.name + ":" + n.color + ":" + !!n.done}
              draggable={draggable}
              data-layout-draggable={(!projectedFilteredHierarchy&&!repeatedSortKey&&systemMovable && system?.canDragLayout) || undefined}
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
              onDragOver={(e) => !projectedFilteredHierarchy&&!repeatedSortKey&&nodeDragOver?.(e, n)}
              onDragEnd={finishNodeDrag}
              data-drop-invalid={
                nodeDropTarget?.id === n.id && nodeDropTarget.invalid ? true : undefined
              }
              data-drop-zone={nodeDropTarget?.id === n.id ? nodeDropTarget.zone : undefined}
              data-drop-option={
                nodeDropTarget?.alternate?.id === n.id ? nodeDropTarget.alternate.zone : undefined
              }
              onDrop={(e) => !projectedFilteredHierarchy&&!repeatedSortKey&&drop?.(e, n)}
            >
              {level > 0 && !favoritesOnly && outlineFormat?.guides && (
                <span className="outline-depth-guides" aria-hidden="true" />
              )}
              <EntryInactiveControls>
                  {(!print && (canEdit || selectionOnly || systemMovable)) && (
                    <NodeSelection
                      disabled={contextOnly}
                      includeBranch={!systemMovable && !flatShortcutView}
                      id={n.id}
                      name={translatedTreeText(n, n.name, activeLanguage, dataDictionary)}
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
                  <ChevronLeft
                    size={15}
                    style={{ transform: groupOpen ? "rotate(-90deg)" : undefined }}
                  />
                </button>
              )}
              {!favoritesOnly && !flatShortcutView && primary && (
                <button
                  className="disclosure"
                  aria-expanded={hasBranch?branchOpen:undefined}
                  disabled={!hasBranch}
                  aria-label={
                    $tr(messages.expandOrCollapse) +
                    translatedTreeText(n, n.name, activeLanguage, dataDictionary)
                  }
                  onClick={() => toggleBranchForNode(n.id)}
                >
                  {hasBranch ? (
                    <ChevronLeft
                      size={15}
                      style={{
                        transform: branchOpen ? "rotate(-90deg)" : undefined,
                      }}
                    />
                  ) : (
                    <span />
                  )}
                </button>
              )}
              <EntryInactiveControls>
                  <NodeDragHandle
                    id={n.id}
                    activation={systemMovable ? "hold" : "move"}
                    nativeDrag={!systemMovable}
                    enabled={!print&&!projectedFilteredHierarchy&&!repeatedSortKey&&!systemMovable}
                  >
                    <span className="kind-icon" style={{ color: n.color }}>
                      {n.kind === "category" ? <Folder size={18} /> : <Box size={17} />}
                    </span>
                  </NodeDragHandle>
                  {!print && !favoritesOnly &&
                    !flatShortcutView && !repeatedSortKey && !projectedFilteredHierarchy &&
                    (system?.movable || selectionOnly ? system?.branchActions?.(n.id) : <BranchMovement id={n.id} />)}
              </EntryInactiveControls>
              {entry?.active && !contextOnly ? (
                <EntryCell
                  node={n}
                  column="name"
                  columns={entryColumns}
                  label={$tr(messages.directEntryNodeName)}
                >
                  {translatedTreeText(n, n.name, activeLanguage, dataDictionary)}
                </EntryCell>
              ) : (
                <button
                  className="node-name"
                  disabled={contextOnly}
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
                    if (!contextOnly && (!n.shortcutTo || !openNodeShortcut(n))) {if(selected!==n.id) markNavigation?.();setSelected(n.id);}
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
              {occurrence&&!contextOnly&&<MultiSortRepeat occurrence={occurrence} label={label(occurrence.key)} t={$tr} file={propertyTypes.get(occurrence.key.slice(2))==="file"} link={propertyTypes.get(occurrence.key.slice(2))==="link"} showValue={true}/>}
              <EntryInactiveControls>
                <NodeIndicators node={n} />
                {!print && <NodeActions node={n} disabled={contextOnly} />}
              </EntryInactiveControls>
            </div>
          );
        })}
    </>
  );
}
