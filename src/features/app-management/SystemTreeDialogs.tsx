"use client";
import type { ReactNode } from "react";
import type { Node } from "../../domain/trees/model";
import type { Translate } from "../../workspace/contracts";
import { messages as m } from "../../shared/i18n/translations";
import Dialog from "../../shared/ui/Dialog";
import ActionButton from "../../shared/ui/ActionButton";
import ConfirmationContent from "../../shared/ui/ConfirmationContent";
import type { DropZone } from "../tree-editor/drop-zone";
import type { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";
import type { Binding, SystemEntry } from "./system-tree-model";
import type { useInterfaceLayoutEditor } from "./useInterfaceLayoutEditor";
import SystemLayoutActions from "./SystemLayoutActions";
import SystemNodeEditor from "./SystemNodeEditor";
import CodeFileDialog from "./CodeFileDialog";
import InterfacePositionsDialog from "./InterfacePositionsDialog";
import InterfaceCapabilityFilter from "./InterfaceCapabilityFilter";
import { assignCapabilityFilters, type InterfaceCapability } from "./interface-capabilities";

export default function SystemTreeDialogs({
  treeId,
  treeNodes,
  t,
  layout,
  editLayout,
  interfaceMode,
  canReadSource,
  optionsNode,
  optionsEntry,
  editNode,
  editBinding,
  capabilityFilterOpen,
  capabilities,
  positionsOpen,
  leave,
  file,
  setFile,
  setEditing,
  setEditingShortcut,
  setCapabilityFilterOpen,
  setPositionsOpen,
  setFilters,
  applyMove,
  closeOptions,
  branchActions,
  openFile,
  onApplied,
  cancelNavigation,
  finishNavigation,
  saveLayout,
}: {
  treeId: string;
  treeNodes: Node[];
  t: Translate;
  layout: ReturnType<typeof useInterfaceLayoutEditor>;
  editLayout: boolean;
  interfaceMode: boolean;
  canReadSource: boolean;
  optionsNode: Node | undefined;
  optionsEntry: SystemEntry | undefined;
  editNode: Node | undefined;
  editBinding: Binding | undefined;
  capabilityFilterOpen: boolean;
  capabilities: InterfaceCapability[];
  positionsOpen: boolean;
  leave: boolean;
  file: string | null;
  setFile: (value: string | null) => void;
  setEditing: (value: string | null) => void;
  setEditingShortcut: (value: boolean) => void;
  setCapabilityFilterOpen: (value: boolean) => void;
  setPositionsOpen: (value: boolean) => void;
  setFilters: ReturnType<typeof useTreePresentation>["setFilters"];
  applyMove: (id: string, zone: DropZone) => void;
  closeOptions: () => void;
  branchActions: (id: string) => ReactNode;
  openFile: (path: string) => void;
  onApplied: () => void;
  cancelNavigation: () => void;
  finishNavigation: () => void;
  saveLayout: () => boolean;
}) {
  return (
    <>
      {optionsNode && editLayout && (
        <SystemLayoutActions
          node={optionsNode}
          t={t}
          layout={layout.layout}
          size={layout.size}
          targets={layout.targets(optionsNode.id)}
          move={applyMove}
          close={closeOptions}
          branchActions={branchActions(optionsNode.id)}
          operationNodes={!interfaceMode ? treeNodes : undefined}
          canMove={(id, zone) =>
            layout.canMove(layout.targets(optionsNode.id), id, zone, treeNodes)
          }
          toggle={() => {
            layout.toggleVisibility(optionsNode.id);
            closeOptions();
          }}
          editSetting={
            optionsEntry?.binding &&
            optionsEntry.binding.kind !== "group" &&
            optionsEntry.binding.kind !== "utility" &&
            optionsEntry.binding.kind !== "shortcut" &&
            !layout.dirty
              ? () => {
                  setEditingShortcut(false);
                  setEditing(optionsNode.id);
                  closeOptions();
                }
              : undefined
          }
          editShortcut={
            optionsEntry?.shortcutCommand
              ? () => {
                  setEditingShortcut(true);
                  setEditing(optionsNode.id);
                  closeOptions();
                }
              : undefined
          }
          openFile={
            optionsEntry?.path && canReadSource
              ? () => {
                  openFile(optionsEntry.path!);
                  closeOptions();
                }
              : undefined
          }
        />
      )}
      {editNode && editBinding && (
        <SystemNodeEditor
          key={editNode.id + ":" + editBinding.kind}
          node={editNode}
          binding={editBinding}
          onClose={() => setEditing(null)}
          onApplied={onApplied}
        />
      )}
      {capabilityFilterOpen && (
        <InterfaceCapabilityFilter
          chosen={capabilities}
          t={t}
          onClose={() => setCapabilityFilterOpen(false)}
          onApply={(next) => {
            setFilters((filters) => assignCapabilityFilters(filters, next));
            setCapabilityFilterOpen(false);
          }}
        />
      )}
      {positionsOpen && (
        <InterfacePositionsDialog
          config={layout.layout}
          size={layout.size}
          onClose={() => setPositionsOpen(false)}
          onApply={(next, size) => {
            layout.stage(() => next);
            layout.changeSize(size);
          }}
        />
      )}
      {leave && (
        <Dialog open title={t(m.systemLayoutPending)} onCloseRequest={cancelNavigation}>
          <ConfirmationContent
            question={t(m.whatWouldYouLikeToDoWith)}
            confirmLabel={t(m.saveChanges)}
            cancelLabel={t(m.cancel)}
            confirmDisabled={!layout.canSave}
            onConfirm={() => {
              if (saveLayout()) finishNavigation();
            }}
            onCancel={cancelNavigation}
            alternatives={
              <ActionButton
                type="button"
                className="button danger"
                onClick={() => {
                  layout.discard();
                  finishNavigation();
                }}
              >
                {t(m.systemLayoutDiscard)}
              </ActionButton>
            }
          />
        </Dialog>
      )}
      <CodeFileDialog path={file} onClose={() => setFile(null)} />
    </>
  );
}
