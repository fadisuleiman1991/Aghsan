"use client";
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
    importTarget, selectFile, importFormat, setImportFormat, ocrLanguage, setOcrLanguage,
    forceOcr, setForceOcr, fileRef, importProgress, importText, setImportText,
    importTranslationsOpen, setImportTranslationsOpen,
  } = importFlow;
  return (
    modal === "import" && (
      <div>
        <DataTranslationTrigger label={$tr(messages.dataTranslationEdit)}
          active={importTranslationsOpen} onClick={() => setImportTranslationsOpen(!importTranslationsOpen)}
          disabled={busy} />
        <label>
          {$tr(messages.fileType)}
          <select
            value={importFormat}
            onChange={(e) => setImportFormat(e.target.value)}
          >
            <option value="auto">{$tr(messages.automatic)}</option>
            <option value="yaml">YAML / YML</option>
            <option value="json">JSON</option>
            <option value="txt">TXT</option>
            <option value="pdf">PDF</option>
            <option value="image">JPG / PNG (OCR)</option>
            <option value="word">Word .docx</option>
            <option value="excel">Excel .xlsx</option>
          </select>
        </label>
        <ImportDestination />
        {importTarget !== "current" && (
          <label>
            {$tr(messages.treeType)}
            <select
              value={newTree.type}
              onChange={(e) => setNewTree({ ...newTree, type: e.target.value })}
            >
              {selectableTreeTypes(types).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.icon} {typeName(t)}
                </option>
              ))}
            </select>
          </label>
        )}
        {["image", "pdf"].includes(importFormat) && (
          <label>
            {$tr(messages.ocrLanguage)}
            <select
              value={ocrLanguage}
              onChange={(e) => setOcrLanguage(e.target.value)}
            >
              <option value="ara+eng">{$tr(messages.arabicEnglish)}</option>
              <option value="eng">{$tr(messages.english)}</option>
              <option value="deu+eng">{$tr(messages.germanEnglish)}</option>
            </select>
          </label>
        )}
        {importFormat === "pdf" && (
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
        <ActionButton
          className="button primary full"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={17} />
          {$tr(messages.chooseFile)}
        </ActionButton>
        {importProgress && <p role="status">{importProgress}</p>}
        <h3 className="section-gap" id={manualTextLabel}>
          {$tr(messages.manualTextEntry)}<RequiredMark />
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
      </div>
    )
  );
}
