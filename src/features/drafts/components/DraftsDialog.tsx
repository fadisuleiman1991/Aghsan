"use client";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { Trash2 } from "lucide-react";
import { useDraftsState } from "../../../workspace/context";
import ActionButton from "../../../shared/ui/ActionButton";
export default function DraftsDialog() {
  const {
    $tr,
    draftItems: allDrafts,
    draftError,
    restoreDraft,
    busy,
    language,
    user,
    draftTreeId,
    deleteSavedDraft,
  } = useDraftsState();
  const draftItems = allDrafts.filter(
    (d) => d.owner === user?.id && (!draftTreeId || d.treeId === draftTreeId),
  );
  return (
    <div className="multi-filter-options">
      <p>
        {$tr(
          messages.draftsArePrivateAndStoredOnThis,
        )}
      </p>
      {draftError && <p role="alert">{draftError}</p>}
      {!draftItems.length && <p>{$tr(messages.noSavedDrafts)}</p>}
      {draftItems.map((d) => (
        <section key={d.key}>
          <strong>{d.tree.name}</strong>
          <p>{new Date(d.updated).toLocaleString(language)}</p>
          <div className="inline">
            <ActionButton
              className="button"
              disabled={busy}
              onClick={() => restoreDraft(d)}
            >
              {$tr(messages.restoreDraft)}
            </ActionButton>
            <ActionButton
              className="button"
              disabled={busy || isMetaTree(d.tree)}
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
      ))}
    </div>
  );
}
