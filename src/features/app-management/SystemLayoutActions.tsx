"use client";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FileText,
  Keyboard,
  Pencil,
  ArrowLeftRight,
} from "lucide-react";
import type { ReactNode } from "react";
import Dialog from "../../shared/ui/Dialog";
import ActionButton from "../../shared/ui/ActionButton";
import { messages as m } from "../../shared/i18n/translations";
import type { Node } from "../../domain/trees/model";
import type { Translate } from "../../workspace/contracts";
import type { ManagementConfig, ToolbarSize } from "../../shared/preferences/management-config";
import {
  canHideInterfaceItem,
  interfaceItem,
  interfaceItemHidden,
  listSiblingInterfaceNodes,
  primaryUtilityNode,
  secondaryUtilityNode,
} from "./interface-layout";
import type { DropZone } from "../tree-editor/drop-zone";

export default function SystemLayoutActions({
  node,
  t,
  layout,
  size,
  targets,
  move,
  toggle,
  close,
  editSetting,
  editShortcut,
  openFile,
  operationNodes,
  canMove,
  branchActions,
}: {
  node: Node;
  t: Translate;
  layout: ManagementConfig;
  size: ToolbarSize;
  targets: string[];
  move: (target: string, zone: DropZone) => void;
  toggle: () => void;
  close: () => void;
  canMove: (id: string, zone: DropZone) => boolean;
  operationNodes?: Node[];
  branchActions?: ReactNode;
  editSetting?: () => void;
  editShortcut?: () => void;
  openFile?: () => void;
}) {
  const item = interfaceItem(node.id);
  const siblings = operationNodes
    ? operationNodes
        .filter((n) => n.parentId === node.parentId)
        .sort((a, b) => a.order - b.order)
        .map((n) => n.id)
    : listSiblingInterfaceNodes(layout, node.id, size);
  const own = siblings.indexOf(node.id);
  // A block moves as a single unit. Skip other rows of that block when seeking an adjacent target.
  const prev = siblings
    .slice(0, own)
    .reverse()
    .find((id) => !targets.includes(id));
  const next = own >= 0 ? siblings.slice(own + 1).find((id) => !targets.includes(id)) : undefined;
  const available = (target: string | undefined, zone: DropZone) =>
    !!target && canMove(target, zone);
  const hidden = interfaceItemHidden(layout, node.id, size);
  const label = t(m.nodeOperations) + ": " + node.name;
  return (
    <Dialog open title={label} onCloseRequest={close} className="modal system-node-editor">
      <div className="operation-menu embedded">
        {(item || (operationNodes && node.parentId)) && (
          <>
            <ActionButton
              type="button"
              disabled={!available(prev, "before")}
              onClick={() => prev && move(prev, "before")}
            >
              <ArrowUp size={17} aria-hidden="true" />
              {t(m.systemLayoutMoveEarlier)}
            </ActionButton>
            <ActionButton
              type="button"
              disabled={!available(next, "after")}
              onClick={() => next && move(next, "after")}
            >
              <ArrowDown size={17} aria-hidden="true" />
              {t(m.systemLayoutMoveLater)}
            </ActionButton>
            {item?.kind === "utility" &&
              (
                [
                  [primaryUtilityNode, m.systemLayoutToPrimary],
                  [secondaryUtilityNode, m.systemLayoutToSecondary],
                ] as const
              ).map(([id, label]) => (
                <ActionButton
                  key={id}
                  type="button"
                  disabled={!available(id, "inside")}
                  onClick={() => move(id, "inside")}
                >
                  <ArrowLeftRight size={17} aria-hidden="true" />
                  {t(label)}
                </ActionButton>
              ))}
            {branchActions}
            {canHideInterfaceItem(node.id) && (
              <ActionButton type="button" onClick={toggle}>
                {hidden ? (
                  <Eye size={17} aria-hidden="true" />
                ) : (
                  <EyeOff size={17} aria-hidden="true" />
                )}
                {t(hidden ? m.systemLayoutShowControl : m.systemLayoutHideControl)}
              </ActionButton>
            )}
          </>
        )}
        {editSetting && (
          <ActionButton type="button" onClick={editSetting}>
            <Pencil size={17} aria-hidden="true" />
            {t(m.systemNodeSettings)}
          </ActionButton>
        )}
        {editShortcut && (
          <ActionButton type="button" onClick={editShortcut}>
            <Keyboard size={17} aria-hidden="true" />
            {t(m.systemEditShortcut)}
          </ActionButton>
        )}
        {openFile && (
          <ActionButton type="button" onClick={openFile}>
            <FileText size={17} aria-hidden="true" />
            {t(m.systemOpenFile)}
          </ActionButton>
        )}
        {!item &&
          !(operationNodes && node.parentId) &&
          !editSetting &&
          !editShortcut &&
          !openFile && <p>{t(m.systemLockedStructure)}</p>}
      </div>
    </Dialog>
  );
}
