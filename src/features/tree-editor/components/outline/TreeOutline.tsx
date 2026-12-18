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
  return outlineRows.slice(0, displayLimit).map(({ node: n, depth: level, parentId }) => {
    const groupParent = groupedShortcutView && shortcutGroupParents?.has(n.id);
    const groupOpen = groupParent && !closedShortcutGroups?.has(n.id);
    const systemMovable = !!system?.movable?.(n.id);
    const draggable = canEdit && !favoritesOnly && !flatShortcutView;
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
        data-shortcut-group-parent={groupedShortcutView && parentId ? parentId : undefined}
        data-motion-key={"node:" + tree?.id + ":" + n.id}
        data-motion-item
        data-motion-parent={n.parentId || ""}
        data-motion-cut={
          (clipboard?.cut && clipboard.tree === tree?.id && clipboardIds?.has(n.id)) || undefined
        }
        data-motion-copy={
          (clipboard?.root === n.id && clipboard.tree === tree?.id && !clipboard.cut) || undefined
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
        data-drop-invalid={nodeDropTarget?.id === n.id && nodeDropTarget.invalid ? true : undefined}
        data-drop-zone={nodeDropTarget?.id === n.id ? nodeDropTarget.zone : undefined}
        data-drop-option={
          nodeDropTarget?.alternate?.id === n.id ? nodeDropTarget.alternate.zone : undefined
        }
        onDrop={(e) => drop?.(e, n)}
      >
        {level > 0 && !favoritesOnly && outlineFormat?.guides && (
          <span className="outline-depth-guides" aria-hidden="true" />
        )}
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
            {children(tree!.nodes, n.id).length ? (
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
        <button
          className="node-name"
          title={
            n.shortcutTo
              ? $tr(shortcutTarget(n) ? messages.nodeShortcutOpen : messages.nodeShortcutMissing)
              : undefined
          }
          onClick={() => {
            if (!n.shortcutTo || !openNodeShortcut(n)) setSelected(n.id);
          }}
        >
          <StyledNodeName node={n} />
          {system?.hidden?.(n.id) && (
            <small className="system-hidden-tag">{$tr(messages.systemLayoutHiddenControl)}</small>
          )}
        </button>
        <NodeIndicators node={n} />
        <NodeActions node={n} />
      </div>
    );
  });
}
