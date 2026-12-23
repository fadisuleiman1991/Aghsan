"use client";
import { messages } from "../../../../shared/i18n/translations";
import { FileClock, Trash2 } from "lucide-react";
import { useWorkspace } from "../../../../workspace/context";
import Dialog from "../../../../shared/ui/Dialog";
import ConfirmationContent from "../../../../shared/ui/ConfirmationContent";
import ActionButton from "../../../../shared/ui/ActionButton";
export default function LeaveTreeDialog() {
  const {
    $tr,
    leaveOpen,
    leaving,
    busy,
    cancelLeave,
    resolveLeave,
    error,
    owned,
    proposesEdits,
    savingInPlace,
  } = useWorkspace();
  if (!leaveOpen) return null;
  const disabled = leaving || busy;
  return (
    <Dialog open title={$tr(messages.unsavedChanges)} busy={disabled} onCloseRequest={cancelLeave}>
      <ConfirmationContent
        question={$tr(
          savingInPlace ? messages.unsavedChangesSaveOptions : messages.whatWouldYouLikeToDoWith,
        )}
        details={
          error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )
        }
        confirmLabel={$tr(proposesEdits ? messages.collaborationSubmit : messages.save)}
        cancelLabel={$tr(messages.cancel)}
        busy={disabled}
        onConfirm={() => resolveLeave("save")}
        onCancel={cancelLeave}
        alternatives={
          <>
            {owned && (
              <ActionButton
                className="button"
                disabled={disabled}
                onClick={() => resolveLeave("draft")}
              >
                <FileClock size={17} aria-hidden="true" />
                {$tr(messages.saveAsDraft)}
              </ActionButton>
            )}
            <ActionButton
              className="button danger"
              disabled={disabled}
              onClick={() => resolveLeave("discard")}
            >
              <Trash2 size={17} aria-hidden="true" />
              {$tr(messages.discardChanges)}
            </ActionButton>
          </>
        }
      />
    </Dialog>
  );
}
