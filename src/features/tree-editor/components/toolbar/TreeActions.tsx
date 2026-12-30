"use client";
import type { ReactNode } from "react";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { Ellipsis, Save, Plus, Undo2, Redo2, ListTree } from "lucide-react";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import { managedShortcutProps } from "../../editor-shortcuts";
import { useTreeCommandActions } from "../../hooks/useTreeCommandActions";
import { useWorkspace } from "../../../../workspace/context";

/** One ordinary tree-operations action shared by normal and fullscreen toolbars. */
export function TreeOperationsControl({ iconOnly = false }: { iconOnly?: boolean }) {
  const { $tr, tree, busy, setModal } = useWorkspace();
  if (!tree) return null;
  return (
    <button
      type="button"
      className={iconOnly ? "icon-button tree-operations-action" : "button tree-operations-action"}
      aria-label={$tr(messages.treeOperations)}
      title={$tr(messages.treeOperations)}
      disabled={busy}
      onClick={() => setModal("treeOps")}
    >
      <Ellipsis size={18} />
      {!iconOnly && <span>{$tr(messages.treeOperations)}</span>}
    </button>
  );
}

export default function TreeActions({
  labeled = false,
  layoutOptions,
  readOnlySystem = false,
  operationsOverride,
  fullscreenControl,
}: { labeled?: boolean; layoutOptions?: ReactNode; readOnlySystem?: boolean; operationsOverride?: ReactNode; fullscreenControl?: ReactNode } = {}) {
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const { $tr, tree, canEdit, proposesEdits, busy, layoutHistory, openPropertyTree, propertySource } = useWorkspace();
  const commands = useTreeCommandActions();
  if (!tree) return null;
  const showEditing = !readOnlySystem || !!layoutHistory;
  const advanced = readOnlySystem || isMetaTree(tree);
  const saveLabel = proposesEdits ? messages.collaborationSubmit : messages.saveChanges;
  return (
    <div className="tree-heading-actions workspace-tree-actions" data-focus-group="edit-actions">
      {showEditing && canEdit && (
        <ActionButton
          className="button accent add-node-action"
          aria-label={$tr(labeled ? messages.addNode : messages.addBranch)}
          {...managedShortcutProps(
            $tr(labeled ? messages.addNode : messages.addBranch),
            "add",
            shortcuts,
          )}
          disabled={commands.add.disabled}
          onClick={commands.add.run}
        >
          <Plus size={17} />
          <span>{labeled ? $tr(messages.addNode) : $tr(messages.nodes)}</span>
        </ActionButton>
      )}
      {showEditing && (canEdit || layoutHistory) && (
        <ActionButton
          className="button primary tree-save-action"
          aria-label={busy ? $tr(messages.saving) : $tr(saveLabel)}
          {...managedShortcutProps($tr(saveLabel), "save", shortcuts)}
          disabled={commands.save.disabled}
          onClick={commands.save.run}
        >
          <Save size={17} />{" "}
          <span>
            {busy
              ? $tr(messages.saving)
              : $tr(labeled && !proposesEdits ? messages.save : saveLabel)}
          </span>
        </ActionButton>
      )}
      {showEditing && (
        <>
          <button
            className="icon-button"
            aria-label={$tr(messages.undo)}
            {...managedShortcutProps($tr(messages.undo), "undo", shortcuts)}
            disabled={commands.undo.disabled}
            onClick={commands.undo.run}
          >
            <Undo2 size={18} />
            {labeled && <span className="workspace-action-label">{$tr(messages.undo)}</span>}
          </button>
          <button
            className="icon-button"
            aria-label={$tr(messages.redo)}
            {...managedShortcutProps($tr(messages.redo), "redo", shortcuts)}
            disabled={commands.redo.disabled}
            onClick={commands.redo.run}
          >
            <Redo2 size={18} />
            {labeled && <span className="workspace-action-label">{$tr(messages.redo)}</span>}
          </button>
        </>
      )}
      {layoutHistory || readOnlySystem && layoutOptions ? (
        layoutOptions
      ) : !readOnlySystem && operationsOverride === undefined && (
        <TreeOperationsControl />
      )}
      {operationsOverride}
      {fullscreenControl}
      {advanced && !propertySource && openPropertyTree && (
        <button
          type="button"
          className="button tree-properties-action"
          aria-label={$tr(messages.treeProperties)}
          title={$tr(messages.treeProperties)}
          onClick={openPropertyTree}
          disabled={busy}
        >
          <ListTree size={18} />
          <span>{$tr(messages.treeProperties)}</span>
        </button>
      )}
    </div>
  );
}
