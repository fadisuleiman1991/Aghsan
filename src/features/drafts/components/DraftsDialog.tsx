"use client";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { Trash2 } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import ActionButton from "../../../shared/ui/ActionButton";
import type { Draft } from "../../../infrastructure/browser/drafts";
export default function DraftsDialog() {
  const {
    $tr,
    draftItems: allDrafts,
    draftStatuses,
    draftError,
    restoreDraft,
    busy,
    language,
    user,
    draftTreeId,
    deleteSavedDraft,
  } = useWorkspace();
  const draftItems = allDrafts.filter(
    (d) => d.owner === user?.id && (!draftTreeId || d.treeId === draftTreeId),
  );
  // Unknown is not deleted. Keep a recoverable, separately disclosed section
  // for legacy orphan drafts, offline checks, and unavailable original trees.
  const unavailable = draftTreeId ? [] : draftItems.filter(d => draftStatuses.get(d.treeId) === "unavailable");
  const regular = draftItems.filter(d => !unavailable.includes(d));
  const renderDraft = (d: Draft) => (
    <section key={d.key}>
      <strong>{d.tree.name}</strong>
      <p>{new Date(d.updated).toLocaleString(language)}</p>
      <div className="inline">
        <ActionButton className="button" disabled={busy} onClick={() => restoreDraft(d)}>
          {$tr(messages.restoreDraft)}
        </ActionButton>
        <ActionButton
          className="button"
          disabled={busy || isMetaTree(d.tree) || d.treeId.startsWith("property_tree_")}
          onClick={() => restoreDraft(d, true)}
        >
          {$tr(messages.restoreAsAPrivateCopy)}
        </ActionButton>
        <button
          type="button"
          className="icon-button danger"
          aria-label={$tr(messages.deleteDraft)}
          title={$tr(messages.deleteDraft)}
          disabled={busy}
          onClick={() => deleteSavedDraft(d)}
        >
          <Trash2 size={17} />
        </button>
      </div>
    </section>
  );
  return (
    <div className="multi-filter-options">
      <p>{$tr(messages.draftsArePrivateAndStoredOnThis)}</p>
      {draftError && <p role="alert">{draftError}</p>}
      {!draftItems.length && <p>{$tr(messages.noSavedDrafts)}</p>}
      {regular.map(renderDraft)}
      {!!unavailable.length && <details>
        <summary>{$tr(messages.draftOriginalUnavailable)}</summary>
        <p>{$tr(messages.draftOriginalUnavailableHelp)}</p>
        <div className="multi-filter-options">{unavailable.map(renderDraft)}</div>
      </details>}
    </div>
  );
}
