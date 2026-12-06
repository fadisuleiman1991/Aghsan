"use client";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import CountLabel from "../../../shared/ui/CountLabel";
import ActionButton from "../../../shared/ui/ActionButton";
import { Ellipsis, Save, Plus, Undo2, Redo2 } from "lucide-react";
import { useTreeControlsState } from "../../../workspace/context";

export default function TreeHeading() {
  const {
    activeType,
    $tr,
    tree,
    setModal,
    owned,
    busy,
    dirty,
    save,
    past,
    future,
    undo,
    redo,
    addNode,
    scope,
  } = useTreeControlsState();
  if (!tree) return null;
  return (
    <div className="tree-heading">
      <div className="tree-title">
        <div className="eyebrow">
          <span style={{ color: tree.color || activeType.color }}>
            {activeType.icon}
          </span>{" "}
          {$tr(isMetaTree(tree) ? messages.advancedManagement : activeType.name)} <span className="separator">·</span>{" "}
          <CountLabel count={tree.nodes.length} label={$tr(messages.nodes)} />
        </div>
        <h1 title={tree.name}>
          <bdi>{isMetaTree(tree) ? $tr(messages.advancedManagement) : tree.name}</bdi>
        </h1>
      </div>
      <div className="inline tree-heading-actions">
        {owned && (
          <ActionButton
            className="button accent add-node-action"
            aria-label={$tr(messages.addBranch)}
            title={$tr(messages.addBranch)}
            disabled={busy}
            onClick={() => addNode(scope)}
          >
            <Plus size={17} />
            <span>{$tr(messages.nodes)}</span>
          </ActionButton>
        )}
        {owned && (
          <ActionButton
            className="button primary tree-save-action"
            aria-label={busy ? $tr(messages.saving) : $tr(messages.saveChanges)}
            title={$tr(messages.saveChanges)}
            disabled={busy || !dirty}
            onClick={save}
          >
            <Save size={17} />{" "}
            <span>{busy ? $tr(messages.saving) : $tr(messages.saveChanges)}</span>
          </ActionButton>
        )}
        <button
          className="icon-button"
          aria-label={$tr(messages.undo)}
          title={$tr(messages.undo)}
          disabled={busy || !owned || !past.length}
          onClick={undo}
        >
          <Undo2 size={18} />
        </button>
        <button
          className="icon-button"
          aria-label={$tr(messages.redo)}
          title={$tr(messages.redo)}
          disabled={busy || !owned || !future.length}
          onClick={redo}
        >
          <Redo2 size={18} />
        </button>
        <button
          className="button tree-operations-action"
          aria-label={$tr(messages.treeOperations)}
          title={$tr(messages.treeOperations)}
          disabled={busy}
          onClick={() => setModal("treeOps")}
        >
          <Ellipsis size={18} />
          <span>{$tr(messages.treeOperations)}</span>
        </button>
      </div>
    </div>
  );
}
