"use client";
import { messages } from "../../../shared/i18n/translations";
import Dialog from "../../../shared/ui/Dialog";
import { useRef } from "react";
import { Info } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
export default function TransferInfo({
  kind,
  importWarnings = [],
  archive = false,
}: {
  kind: "import" | "export";
  importWarnings?: string[];
  archive?: boolean;
}) {
  const { $tr } = useWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);

  const title =
    kind === "import" ? $tr(messages.importInformation) : $tr(messages.exportInformation);
  const text =
    kind === "import"
      ? [
          $tr(messages.generalImportCreatesANewPrivateTree),
          $tr(messages.insertionIntoAnExistingTreeCanBe),
          $tr(messages.automaticDetectsFilenameExtensionsOrFileTypes),
          $tr(messages.mapNameParentAndPropertyFieldsThen),
        ]
      : [];
  const formats = [
    {
      title: "Word / PDF / TXT",
      lines: [messages.exportDocumentHelp, messages.exportPdfAndTextHelp],
    },
    { title: "Excel", lines: [messages.exportExcelHelp] },
    { title: "JSON / YAML", lines: [messages.exportDataHelp] },
    { title: $tr(messages.exportLanguage), lines: [messages.exportLanguageFallback] },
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
      <Dialog ref={dialog} className="transfer-info-dialog" aria-label={title} title={title}>
        {archive ? (
          <p>
            {$tr(
              kind === "export"
                ? messages.libraryArchiveExportHint
                : messages.libraryArchiveImportHint,
            )}
          </p>
        ) : kind === "export" ? (
          <div className="export-info-sections">
            {formats.map((format) => (
              <section key={format.title}>
                <h3>{format.title}</h3>
                <ul>
                  {format.lines.map((line) => (
                    <li key={line}>{$tr(line)}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          text.map((p) => <p key={p}>{p}</p>)
        )}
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
