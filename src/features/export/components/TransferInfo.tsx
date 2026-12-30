"use client";
import { messages } from "../../../shared/i18n/translations";
import { ContextHelpButton } from "../../../workspace/components/DialogHelp";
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
  const { $tr, modal, busy } = useWorkspace();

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
      lines: [messages.exportDocumentHelp, messages.wordItemsBeforeCategoriesHelp, messages.balanceDocumentColumnsHelp, messages.exportPdfAndTextHelp],
    },
    { title: "Excel", lines: [messages.exportExcelHelp,messages.wordItemsBeforeCategoriesHelp] },
    { title: "JSON / YAML / ZIP", lines: [messages.exportDataHelp,messages.exportTreeZipHelp] },
    { title: $tr(messages.exportLanguage), lines: [messages.exportLanguageFallback] },
  ];
  return (
    <ContextHelpButton topic={kind === "export" ? (archive ? "exportLibrary" : "exportTree") : (archive ? "importArchive" : modal === "importPreview" ? "importPreview" : "importData")}
      label={title} disabled={busy}>
        {archive ? (
          <>
            <p>{$tr(kind === "export" ? messages.libraryArchiveExportHint : messages.libraryArchiveImportHint)}</p>
            {kind === "export"&&<><p>{$tr(messages.exportLibraryZipHelp)}</p><p>{$tr(messages.archiveWordItemsBeforeCategoriesHelp)}</p><p>{$tr(messages.balanceDocumentColumnsHelp)}</p></>}
          </>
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
          <>
            {text.map((p) => <p key={p}>{p}</p>)}
            <section>
              <h3>{$tr(messages.externalLinks)}</h3>
              <p>{$tr(messages.externalLinksHelp)}</p>
              <p>{$tr(messages.externalLinksClassifyHelp)}</p>
            </section>
          </>
        )}
        {kind === "import" &&
          importWarnings.map((w) => (
            <p className="import-warning" key={w}>
              {$tr(w)}
            </p>
          ))}
    </ContextHelpButton>
  );
}
