"use client";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { selectableTreeTypes } from "../../../domain/trees/model";
import { useId } from "react";
import { DataTranslationTrigger } from "../../../shared/ui/DataLanguagePicker";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import ImportDestination from "./ImportDestination";
import ImportOptions from "./ImportOptions";
import { Upload } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";

export default function ImportDialog() {
  const manualTextLabel = useId();
  const { modal, $tr, newTree, setNewTree, types, typeName, busy, importFlow } = useWorkspace();
  const {
    importTarget,
    selectFile,
    importFormat,
    setImportFormat,
    ocrLanguage,
    setOcrLanguage,
    forceOcr,
    setForceOcr,
    fileRef,
    importProgress,
    importText,
    setImportText,
    importTranslationsOpen,
    setImportTranslationsOpen,
    allowLibraryZip,
  } = importFlow;
  return (
    modal === "import" && (
      <div>
        <label>
          {$tr(messages.fileType)}
          <FieldMenu
            value={importFormat}
            onValueChange={(fieldValue) => setImportFormat(fieldValue)}
          >
            <option value="auto">{$tr(messages.automatic)}</option>
            <option value="yaml">YAML / YML</option>
            <option value="json">JSON</option>
            <option value="txt">TXT</option>
            <option value="pdf">PDF</option>
            <option value="image">JPG / PNG (OCR)</option>
            <option value="word">Word .docx</option>
            <option value="excel">Excel .xlsx</option>
            {allowLibraryZip && <option value="zip">ZIP</option>}
          </FieldMenu>
        </label>
        <ImportDestination />
        {importTarget !== "current" && (
          <label>
            {$tr(messages.treeType)}
            <FieldMenu
              value={newTree.type}
              onValueChange={(fieldValue) => setNewTree({ ...newTree, type: fieldValue })}
            >
              {selectableTreeTypes(types).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.icon} {typeName(t)}
                </option>
              ))}
            </FieldMenu>
          </label>
        )}
        <ActionButton
          className="button primary full"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={17} />
          {$tr(messages.chooseFile)}
        </ActionButton>
        {importProgress && <p role="status">{importProgress}</p>}
        {importFormat !== "zip" && (
          <>
            <h3 className="section-gap" id={manualTextLabel}>
              {$tr(messages.manualTextEntry)}
              <RequiredMark />
            </h3>
            <textarea
              aria-labelledby={manualTextLabel}
              aria-required="true"
              rows={6}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={$tr(messages.treeTitleNSectionNItem)}
            />
            <button
              className="button full"
              disabled={busy || !importText.trim()}
              onClick={() =>
                selectFile(
                  new File([importText], $tr(messages.treeFromText) + ".txt", {
                    type: "text/plain",
                  }),
                  true,
                )
              }
            >
              {$tr(messages.previewTextAsATree)}
            </button>
          </>
        )}
        <DataTranslationTrigger
          label={$tr(messages.dataTranslationEdit)}
          active={importTranslationsOpen}
          onClick={() => setImportTranslationsOpen(!importTranslationsOpen)}
          disabled={busy}
        />
        <DialogAdvancedToggle />
        <DialogAdvanced>
          {["image", "pdf", "zip"].includes(importFormat) && (
            <label>
              {$tr(messages.ocrLanguage)}
              <FieldMenu
                value={ocrLanguage}
                onValueChange={(fieldValue) => setOcrLanguage(fieldValue)}
              >
                <option value="ara+eng">{$tr(messages.arabicEnglish)}</option>
                <option value="eng">{$tr(messages.english)}</option>
                <option value="deu+eng">{$tr(messages.germanEnglish)}</option>
              </FieldMenu>
            </label>
          )}
          {["pdf", "zip"].includes(importFormat) && (
            <label className="check-label">
              <input
                type="checkbox"
                checked={forceOcr}
                onChange={(e) => setForceOcr(e.target.checked)}
              />
              {$tr(messages.readEveryPdfPageVisuallyOcr)}
            </label>
          )}
          <ImportOptions />
        </DialogAdvanced>
      </div>
    )
  );
}
