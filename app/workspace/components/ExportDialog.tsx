"use client";
import ActionButton from "./ui/ActionButton";
import TemplateFields from "./TemplateFields";
import { FileDown } from "lucide-react";
import { useWorkspace } from "../context";
import { exportFields } from "../../lib/export-data";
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
    id: $tr("المعرّف"),
    parentId: $tr("الأصل"),
    props: $tr("الخصائص الخاصة"),
    order: $tr("الترتيب"),
    done: $tr("الإنجاز"),
  };
  if (modal !== "export") return null;
  return (
    <div className="export-settings">
      <h3>Word / PDF / TXT</h3>
      <TemplateFields />
      <div className="form-grid three">
        <label>
          {$tr("أعمدة الصفحة")}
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
          {$tr("الخط")}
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
          {$tr("الحجم")}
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
          {$tr("لون النص")}
          <input
            type="color"
            value={o.color}
            onChange={(e) => set({ ...o, color: e.target.value })}
          />
        </label>
        <label>
          {$tr("الصور في الملفات")}
          <select
            value={o.imageMode}
            onChange={(e) =>
              set({ ...o, imageMode: e.target.value as "link" | "icon" })
            }
          >
            <option value="link">{$tr("رابط (افتراضي)")}</option>
            <option value="icon">{$tr("أيقونة مضمنة")}</option>
          </select>
        </label>
      </div>
      <div className="form-grid">
        <label>
          {$tr("لون العناوين")}
          <select
            value={o.headingColor ? "custom" : "default"}
            onChange={(e) =>
              set({
                ...o,
                headingColor: e.target.value === "default" ? "" : "#2e74b5",
              })
            }
          >
            <option value="default">{$tr("لون Word الافتراضي")}</option>
            <option value="custom">{$tr("لون مخصص")}</option>
          </select>
        </label>
        {o.headingColor && (
          <label>
            {$tr("اللون المخصص للعناوين")}
            <input
              type="color"
              value={o.headingColor}
              onChange={(e) => set({ ...o, headingColor: e.target.value })}
            />
          </label>
        )}
      </div>
      <div className="check-grid">
        {check("compact", $tr("هوامش ضيقة (العادي افتراضياً)"))}
        {check("pageNumbers", $tr("ترقيم الصفحات"))}
        {check("toc", $tr("فهرس"))}
        {check("rtl", $tr("من اليمين لليسار"))}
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
          $tr("ستايل بألوان الموقع الفاتح (ألغِه لملف سادة)"),
        )}
        {check("sum", $tr("مجموع الأعمدة الرقمية"))}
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
          setNotice($tr("تم حفظ إعدادات التصدير الافتراضية."));
        }}
      >
        {$tr("اعتماد هذه الإعدادات كافتراضية للأشجار")}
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
