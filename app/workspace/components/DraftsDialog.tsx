"use client";
import { Trash2 } from "lucide-react";
import { useWorkspace } from "../context";
import ActionButton from "./ui/ActionButton";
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
  } = useWorkspace();
  const draftItems = allDrafts.filter(
    (d) => d.owner === user?.id && (!draftTreeId || d.treeId === draftTreeId),
  );
  return (
    <div className="multi-filter-options">
      <p>
        {$tr(
          "المسودات شخصية ومحفوظة على هذا الجهاز. استعادتها لا تحفظ الشجرة تلقائياً.",
        )}
      </p>
      {draftError && <p role="alert">{draftError}</p>}
      {!draftItems.length && <p>{$tr("لا توجد مسودات محفوظة.")}</p>}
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
              {$tr("استعادة المسودة")}
            </ActionButton>
            <ActionButton
              className="button"
              disabled={busy}
              onClick={() => restoreDraft(d, true)}
            >
              {$tr("استعادة كنسخة خاصة")}
            </ActionButton>
            <button
              type="button"
              className="icon-button danger"
              aria-label={$tr("حذف المسودة")}
              title={$tr("حذف المسودة")}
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
