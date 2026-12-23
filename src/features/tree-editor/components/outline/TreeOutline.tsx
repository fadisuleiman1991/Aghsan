"use client";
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

export default function TreeOutline() {
  const {
    outlineRows,
    outlineFormat,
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
    canEdit,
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
    openNodeShortcut,
    shortcutTarget,
  } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const system = useSystemNodeContext();
  const step = outlineIndentStep(outlineFormat?.spacing);
  const entry = useDirectEntry();
  return (
    <>
      {(entry?.rows ?? outlineRows)
        .slice(0, displayLimit)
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
          const groupParent = groupedShortcutView && shortcutGroupParents?.has(n.id);
          const groupOpen = groupParent && !closedShortcutGroups?.has(n.id);
          const systemMovable = !!system?.movable?.(n.id);
          const draggable = canEdit && !favoritesOnly && !flatShortcutView && !entry?.active;
          return (
            <div
              key={n.id}
              tabIndex={-1}
              className={
                "outline-row " +
                (n.id === selected ? "selected" : "") +
                (multiIds.has(n.id) ? " multi-selected" : "")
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
              data-entry-row-id={entry?.active ? n.id : undefined}
              data-shortcut-group-parent={groupedShortcutView && parentId ? parentId : undefined}
              data-motion-key={"node:" + tree?.id + ":" + n.id}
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
              data-layout-draggable={(systemMovable && system?.canDragLayout) || undefined}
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
              onDragOver={(e) => nodeDragOver?.(e, n)}
              onDragEnd={finishNodeDrag}
              data-drop-invalid={
                nodeDropTarget?.id === n.id && nodeDropTarget.invalid ? true : undefined
              }
              data-drop-zone={nodeDropTarget?.id === n.id ? nodeDropTarget.zone : undefined}
              data-drop-option={
                nodeDropTarget?.alternate?.id === n.id ? nodeDropTarget.alternate.zone : undefined
              }
              onDrop={(e) => drop?.(e, n)}
            >
              {level > 0 && !favoritesOnly && outlineFormat?.guides && (
                <span className="outline-depth-guides" aria-hidden="true" />
              )}
              <EntryInactiveControls>
                  {(canEdit || systemMovable) && (
                    <NodeSelection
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
              {!favoritesOnly && !flatShortcutView && (
                <button
                  className="disclosure"
                  aria-expanded={expanded.has(n.id)}
                  aria-label={
                    $tr(messages.expandOrCollapse) +
                    translatedTreeText(n, n.name, activeLanguage, dataDictionary)
                  }
                  onClick={() => toggleBranchForNode(n.id)}
                >
                  {(entry?.pending ? entry.draftParents.has(n.id) : children(tree!.nodes, n.id).length) ? (
                    <ChevronLeft
                      size={15}
                      style={{
                        transform: expanded.has(n.id) ? "rotate(-90deg)" : undefined,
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
                    enabled={!systemMovable}
                  >
                    <span className="kind-icon" style={{ color: n.color }}>
                      {n.kind === "category" ? <Folder size={18} /> : <Box size={17} />}
                    </span>
                  </NodeDragHandle>
                  {!favoritesOnly &&
                    !flatShortcutView &&
                    (system?.movable ? system.branchActions?.(n.id) : <BranchMovement id={n.id} />)}
              </EntryInactiveControls>
              {entry?.active ? (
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
              <EntryInactiveControls>
                <NodeIndicators node={n} />
                <NodeActions node={n} />
              </EntryInactiveControls>
            </div>
          );
        })}
    </>
  );
}
