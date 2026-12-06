"use client";
import { messages } from "../../../shared/i18n/translations";
import Dialog from "../../../shared/ui/Dialog";
import { useRef } from "react";
import { Info } from "lucide-react";
import { useExportState } from "../../../workspace/context";
export default function TransferInfo({ kind, importWarnings = [] }: { kind: "import" | "export"; importWarnings?: string[] }) {
  const { $tr } = useExportState();
  const dialog = useRef<HTMLDialogElement>(null);

  const title =
    kind === "import" ? $tr(messages.importInformation) : $tr(messages.exportInformation);
  const text =
    kind === "import"
      ? [
          $tr(
            messages.generalImportCreatesANewPrivateTree,
          ),
          $tr(
            messages.insertionIntoAnExistingTreeCanBe,
          ),
          $tr(
            messages.automaticDetectsFilenameExtensionsOrFileTypes,
          ),
          $tr(
            messages.mapNameParentAndPropertyFieldsThen,
          ),
        ]
      : [
          $tr(
            messages.chooseNodePropertiesAndSeparatorsInThe,
          ),
          $tr(
            messages.theContentsSectionUsesSeparatePagesAnd,
          ),
          $tr(
            messages.pdfUsesThePrintDialogPageNumbering,
          ),
          $tr(
            messages.jsonAndYamlAllowFieldSelectionPartial,
          ),
        ];
  return (
    <>
      <button
        type="button"
        className="icon-button transfer-info-button"
        aria-label={title}
        title={title}
        onClick={() => dialog.current?.showModal()}
      >
        <Info size={18} />
      </button>
      <Dialog
        ref={dialog}
        className="transfer-info-dialog"
        aria-label={title}
        title={title}
      >
        {text.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {kind === "import" &&
          importWarnings.map((w) => (
            <p className="import-warning" key={w}>
              {$tr(w)}
            </p>
          ))}
      </Dialog>
    </>
  );
}
