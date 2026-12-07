"use client";
import { messages } from "../../../shared/i18n/translations";
import DataLanguagePicker from "../../../shared/ui/DataLanguagePicker";
import ActionButton from "../../../shared/ui/ActionButton";
import TemplateFields from "../../tree-editor/components/TemplateFields";
import { FileDown } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import { exportFields } from "../export-data";
export default function ExportDialog() {
  const {
    $tr,
    preferences,
    setNotice,
    modal,
    exportOptions: o,
    setExportOptions: set,
    keys,
    columns,
    setColumns,
    label,
    busy,
    exportFile,
  } = useWorkspace();

  const check = (
    key: "compact" | "pageNumbers" | "toc" | "rtl" | "excelStyled" | "sum",
    text: string,
  ) => (
    <label className="check-label">
      <input
        type="checkbox"
        checked={o[key]}
        onChange={(e) => set({ ...o, [key]: e.target.checked })}
      />
      {text}
    </label>
  );
  const names: Record<string, string> = {
    id: $tr(messages.id),
    parentId: $tr(messages.parent),
    props: $tr(messages.customProperties),
    order: $tr(messages.order),
    done: $tr(messages.done),
    status: $tr(messages.taskStatusLabel),
    quiz: $tr(messages.quizType),
    quizPassMinimum: $tr(messages.quizPassMinimum),
    dataTranslations: $tr(messages.treeDataTranslations),
  };
  if (modal !== "export") return null;
  return (
    <div className="export-settings">
      <DataLanguagePicker label={$tr(messages.exportLanguage)} placeholder={$tr(messages.exportOriginalLanguage)}
        value={o.dataLanguage || ""} onChange={(dataLanguage) => set({ ...o, dataLanguage })} disabled={busy} />
      {o.dataLanguage && <p className="muted">{$tr(messages.exportLanguageFallback)}</p>}
      <h3>Word / PDF / TXT</h3>
      <TemplateFields />
      <div className="form-grid three">
        <label>
          {$tr(messages.pageColumns)}
          <select
            value={o.pageColumns}
            onChange={(e) => set({ ...o, pageColumns: Number(e.target.value) })}
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          {$tr(messages.font)}
          <select
            value={o.font}
            onChange={(e) => set({ ...o, font: e.target.value })}
          >
            {["Arial", "Tahoma", "Times New Roman"].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          {$tr(messages.size)}
          <input
            type="number"
            min="8"
            max="32"
            value={o.size}
            onChange={(e) =>
              set({
                ...o,
                size: Math.min(32, Math.max(8, Number(e.target.value) || 12)),
              })
            }
          />
        </label>
        <label>
          {$tr(messages.textColor)}
          <input
            type="color"
            value={o.color}
            onChange={(e) => set({ ...o, color: e.target.value })}
          />
        </label>
        <label>
          {$tr(messages.imagesInFiles)}
          <select
            value={o.imageMode}
            onChange={(e) =>
              set({ ...o, imageMode: e.target.value as "link" | "icon" })
            }
          >
            <option value="link">{$tr(messages.linkDefault)}</option>
            <option value="icon">{$tr(messages.embeddedIcon)}</option>
          </select>
        </label>
      </div>
      <div className="form-grid">
        <label>
          {$tr(messages.headingColor)}
          <select
            value={o.headingColor ? "custom" : "default"}
            onChange={(e) =>
              set({
                ...o,
                headingColor: e.target.value === "default" ? "" : "#2e74b5",
              })
            }
          >
            <option value="default">{$tr(messages.wordDefaultColor)}</option>
            <option value="custom">{$tr(messages.customColor)}</option>
          </select>
        </label>
        {o.headingColor && (
          <label>
            {$tr(messages.customHeadingColor)}
            <input
              type="color"
              value={o.headingColor}
              onChange={(e) => set({ ...o, headingColor: e.target.value })}
            />
          </label>
        )}
      </div>
      <div className="check-grid">
        {check("compact", $tr(messages.narrowMarginsNormalByDefault))}
        {check("pageNumbers", $tr(messages.pageNumbers))}
        {check("toc", $tr(messages.tableOfContents))}
        {check("rtl", $tr(messages.rightToLeft))}
      </div>
      <h3>Excel</h3>
      <div className="check-grid">
        {keys.map((k) => (
          <label className="check-label" key={k}>
            <input
              type="checkbox"
              checked={columns.includes(k)}
              onChange={(e) =>
                setColumns(
                  e.target.checked
                    ? [...columns, k]
                    : columns.filter((c) => c !== k),
                )
              }
            />
            {label(k)}
          </label>
        ))}
      </div>
      <div className="check-grid">
        {check(
          "excelStyled",
          $tr(messages.lightThemeStylingUncheckForPlain),
        )}
        {check("sum", $tr(messages.sumNumericColumns))}
      </div>
      <h3>JSON / YAML</h3>
      <div className="check-grid">
        {[...exportFields, ...keys.filter((k) => k.startsWith("p:"))].map(
          (k) => (
            <label className="check-label" key={k}>
              <input
                type="checkbox"
                checked={
                  o.fields.includes(k) ||
                  (k.startsWith("p:") && o.fields.includes("props"))
                }
                onChange={(e) => {
                  let fields = o.fields;
                  if (k.startsWith("p:") && fields.includes("props"))
                    fields = [
                      ...fields.filter((c) => c !== "props"),
                      ...keys.filter((c) => c.startsWith("p:")),
                    ];
                  if (k === "props" && e.target.checked)
                    fields = fields.filter((c) => !c.startsWith("p:"));
                  set({
                    ...o,
                    fields: e.target.checked
                      ? [...new Set([...fields, k])]
                      : fields.filter((c) => c !== k),
                  });
                }}
              />
              {names[k] || label(k)}
            </label>
          ),
        )}
      </div>

      <button
        className="button"
        disabled={!preferences.ready}
        onClick={() => {
          preferences.set("account:export", o);
          setNotice(messages.defaultExportSettingsSaved);
        }}
      >
        {$tr(messages.useTheseSettingsAsDefaultsForTrees)}
      </button>
      <div className="export-actions">
        {[
          ["word", "Word"],
          ["pdf", "PDF"],
          ["word-pdf", "Word + PDF"],
          ["excel", "Excel"],
          ["json", "JSON"],
          ["yaml", "YAML"],
          ["txt", "TXT"],
        ].map(([format, title]) => (
          <ActionButton
            className="button"
            key={format}
            disabled={
              busy ||
              (format === "excel" && !columns.length) ||
              (["json", "yaml"].includes(format) && !o.fields.length)
            }
            onClick={() => exportFile(format)}
          >
            <FileDown />
            {title}
          </ActionButton>
        ))}
      </div>
    </div>
  );
}
