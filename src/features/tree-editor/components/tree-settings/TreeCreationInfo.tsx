"use client";
import { useState } from "react";
import { Info } from "lucide-react";
import { treeExampleCopy } from "../../../../domain/trees/tree-example";
import Dialog from "../../../../shared/ui/Dialog";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";

export default function TreeCreationInfo() {
  const { $tr, newTree, types } = useWorkspace();
  const example = treeExampleCopy(newTree.type, types);
  const [open, setOpen] = useState(false);
  const title = $tr(messages.treeCreationInfo);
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
          <p>{$tr(messages.newTreesArePrivatePublicAccessRequires)}</p>
          {example && (
            <>
              <p>{$tr(messages.treeCreationExampleInfo)}</p>
              <p>{$tr(example.hint)}</p>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
