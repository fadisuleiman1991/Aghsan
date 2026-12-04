"use client";
import ActionButton from "./ui/ActionButton";
import ImportDestination from "./ImportDestination";
import ImportOptions from "./ImportOptions";
import { Upload } from "lucide-react";
import { useWorkspace } from "../context";

export default function ImportDialog() {
  const {
    modal,
    importTarget,
    importFile,
    $tr,
    importFormat,
    setImportFormat,
    newTree,
    setNewTree,
    types,
    typeName,
    ocrLanguage,
    setOcrLanguage,
    forceOcr,
    setForceOcr,
    busy,
    fileRef,
    importProgress,
    importText,
    setImportText,
  } = useWorkspace();
  return (
    modal === "import" && (
      <div>
        <label>
          {$tr("نوع الملف")}
          <select
            value={importFormat}
            onChange={(e) => setImportFormat(e.target.value)}
          >
            <option value="auto">{$tr("تلقائي")}</option>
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
            {$tr("نوع الشجرة")}
            <select
              value={newTree.type}
              onChange={(e) => setNewTree({ ...newTree, type: e.target.value })}
            >
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.icon} {typeName(t)}
                </option>
              ))}
            </select>
          </label>
        )}
        {["image", "pdf"].includes(importFormat) && (
          <label>
            {$tr("لغة قراءة الصور")}
            <select
              value={ocrLanguage}
              onChange={(e) => setOcrLanguage(e.target.value)}
            >
              <option value="ara+eng">{$tr("العربية + English")}</option>
              <option value="eng">English</option>
              <option value="deu+eng">Deutsch + English</option>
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
            {$tr("قراءة PDF بصريًا بالكامل (OCR)")}
          </label>
        )}
        <ImportOptions />
        <ActionButton
          className="button primary full"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={17} />
          {$tr("اختيار الملف")}
        </ActionButton>
        {importProgress && <p role="status">{importProgress}</p>}
        <h3 className="section-gap">{$tr("إدخال نص يدوي")}</h3>
        <textarea
          rows={6}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder={$tr("عنوان الشجرة:\\n  قسم:\\n    عنصر")}
        />
        <button
          className="button full"
          disabled={busy || !importText.trim()}
          onClick={() =>
            importFile(
              new File([importText], $tr("شجرة من نص") + ".txt", {
                type: "text/plain",
              }),
              true,
            )
          }
        >
          {$tr("معاينة النص كشجرة")}
        </button>
      </div>
    )
  );
}
