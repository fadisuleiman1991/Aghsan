"use client";
import { messages } from "../../../shared/i18n/translations";
import { Save, FileClock, Trash2, X } from "lucide-react";
import { useTreeControlsState } from "../../../workspace/context";
import Dialog from "../../../shared/ui/Dialog";
import ActionButton from "../../../shared/ui/ActionButton";
export default function LeaveTreeDialog() {
  const { $tr, leaveOpen, leaving, busy, cancelLeave, resolveLeave, error } =
    useTreeControlsState();
  if (!leaveOpen) return null;
  const disabled = leaving || busy;
  return (
    <Dialog
      open
      title={$tr(messages.unsavedChanges)}
      busy={disabled}
      onCloseRequest={cancelLeave}
    >
      <p>{$tr(messages.whatWouldYouLikeToDoWith)}</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="operation-menu">
        <ActionButton disabled={disabled} onClick={() => resolveLeave("save")}>
          <Save size={17} />
          {$tr(messages.save)}
        </ActionButton>
        <ActionButton disabled={disabled} onClick={() => resolveLeave("draft")}>
          <FileClock size={17} />
          {$tr(messages.saveAsDraft)}
        </ActionButton>
        <ActionButton disabled={disabled} onClick={cancelLeave}>
          <X size={17} />
          {$tr(messages.cancel)}
        </ActionButton>
        <ActionButton
          disabled={disabled}
          onClick={() => resolveLeave("discard")}
        >
          <Trash2 size={17} />
          {$tr(messages.discardChanges)}
        </ActionButton>
      </div>
    </Dialog>
  );
}
