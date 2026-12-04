"use client";
import BranchMovement from "./BranchMovement";
import NodeDragHandle from "./NodeDragHandle";
import NodeSelection from "./NodeSelection";
import { Box, ChevronLeft, Folder } from "lucide-react";
import { children } from "../../lib/model";
import { useWorkspace } from "../context";
import NodeActions from "./NodeActions";

export default function TreeOutline() {
  const {
    outlineRows,
    displayLimit,
    multiIds,
    toggleMulti,
    selected,
    owned,
    clipboard,
    clipboardIds,
    drag,
    drop,
    nodeDropTarget,
    nodeDragOver,
    setNodeDropTarget,
    $tr,
    toggle,
    tree,
    expanded,
    setSelected,
  } = useWorkspace();
  return outlineRows.slice(0, displayLimit).map(({ node: n, depth: level }) => (
    <div
      key={n.id}
      className={
        "outline-row " +
        (n.id === selected || multiIds.has(n.id) ? "selected" : "")
      }
      style={{ paddingInlineStart: 16 + Math.min(level, 30) * 22 }}
      data-node-id={n.id}
      data-motion-key={"node:" + tree?.id + ":" + n.id}
      data-motion-item
      data-motion-parent={n.parentId || ""}
      data-motion-cut={
        (clipboard?.cut &&
          clipboard.tree === tree?.id &&
          clipboardIds?.has(n.id)) ||
        undefined
      }
      data-motion-copy={
        (clipboard?.root === n.id &&
          clipboard.tree === tree?.id &&
          !clipboard.cut) ||
        undefined
      }
      data-motion-content={n.name + ":" + n.color + ":" + !!n.done}
      draggable={owned}
      onDragStart={(e) => {
        e.stopPropagation();
        drag.current = n.id;
        e.dataTransfer.setData("application/x-aghsan-node", n.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(e) => nodeDragOver(e, n)}
      onDragEnd={() => {
        drag.current = null;
        setNodeDropTarget(null);
      }}
      data-drop-zone={
        nodeDropTarget?.id === n.id ? nodeDropTarget.zone : undefined
      }
      onDrop={(e) => drop(e, n)}
    >
      {owned && <NodeSelection id={n.id} name={n.name} />}
      <button
        className="disclosure"
        aria-expanded={expanded.has(n.id)}
        aria-label={$tr("فتح أو إغلاق ") + n.name}
        onClick={() => toggle(n.id)}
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
      <NodeDragHandle id={n.id}>
        <span className="kind-icon" style={{ color: n.color }}>
          {n.kind === "category" ? <Folder size={18} /> : <Box size={17} />}
        </span>
      </NodeDragHandle>
      <BranchMovement id={n.id} />
      <button className="node-name" onClick={() => setSelected(n.id)}>
        <bdi>{n.name}</bdi>
      </button>
      {<NodeActions node={n} />}
    </div>
  ));
}
