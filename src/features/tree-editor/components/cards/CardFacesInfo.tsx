"use client";
import { useState } from "react";
import { Info } from "lucide-react";
import Dialog from "../../../../shared/ui/Dialog";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";

export default function CardFacesInfo() {
  const { $tr } = useWorkspace();
  const [open, setOpen] = useState(false);
  const title = $tr(messages.cardFacesHelp);
  return (
    <>
      <button
        type="button"
        className="icon-button transfer-info-button"
        aria-label={title}
        title={title}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Info size={18} aria-hidden="true" />
      </button>
      {open && (
        <Dialog
          open
          className="transfer-info-dialog"
          title={title}
          onCloseRequest={() => setOpen(false)}
        >
          <p>{$tr(messages.cardFacesHelpSeparate)}</p>
          <p>{$tr(messages.clickAPropertyToShowOrHide)}</p>
          <p>{$tr(messages.leaveTheTemplateEmptyToShowThe)}</p>
        </Dialog>
      )}
    </>
  );
}
