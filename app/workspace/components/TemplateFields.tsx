"use client";
import { useRef, useState } from "react";
import { useWorkspace } from "../context";
import { insertTemplateText, propertyTokens } from "../../lib/template-fields";
export default function TemplateFields() {
  const {
    $tr,
    exportOptions: o,
    setExportOptions: set,
    keys,
    label,
  } = useWorkspace();

  const [chosen, setChosen] = useState<string[]>([]),
    [separator, setSeparator] = useState(" | "),
    [customSeparator, setCustomSeparator] = useState(" / "),
    [withLabels, setWithLabels] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null),
    selection = useRef<{ start: number; end: number } | null>(null);
  const customKeys = keys.filter((k) => k.startsWith("p:")),
    selected = chosen.filter((k) => customKeys.includes(k));
  const delimiter = separator === "custom" ? customSeparator : separator;
  const insert = (text: string, joiner = " ") => {
    const range = selection.current || {
      start: o.template.length,
      end: o.template.length,
    };
    const prefix =
      range.start === range.end &&
      range.start > 0 &&
      !/\s/.test(o.template[range.start - 1])
        ? joiner
        : "";
    const result = insertTemplateText(
      o.template,
      prefix + text,
      range.start,
      range.end,
    );
    selection.current = { start: result.caret, end: result.caret };
    set({ ...o, template: result.value });
    requestAnimationFrame(() =>
      area.current?.setSelectionRange(result.caret, result.caret),
    );
  };
  return (
    <>
      <label>
        {$tr("تعبير عرض العقدة")}
        <textarea
          ref={area}
          className="export-template"
          value={o.template}
          onSelect={(e) => {
            selection.current = {
              start: e.currentTarget.selectionStart,
              end: e.currentTarget.selectionEnd,
            };
          }}
          onChange={(e) => {
            selection.current = {
              start: e.target.selectionStart,
              end: e.target.selectionEnd,
            };
            set({ ...o, template: e.target.value });
          }}
        />
      </label>
      <div className="export-actions">
        {[...keys.filter((k) => !k.startsWith("p:")), "depth"].map((k) => (
          <button
            type="button"
            className="button"
            key={k}
            onClick={() => insert("{{" + k + "}}")}
          >
            {k === "depth" ? $tr("العمق") : label(k)}
          </button>
        ))}
      </div>
      <fieldset className="template-property-picker">
        <legend>{$tr("الخصائص الخاصة المحددة")}</legend>
        {customKeys.length ? (
          <>
            <div className="export-actions">
              <button
                type="button"
                className="button"
                onClick={() => setChosen([...customKeys])}
              >
                {$tr("تحديد الكل")}
              </button>
              <button
                type="button"
                className="button"
                disabled={!selected.length}
                onClick={() => setChosen([])}
              >
                {$tr("إلغاء التحديد")}
              </button>
            </div>
            <div className="check-grid">
              {customKeys.map((k) => (
                <label key={k} className="check-label">
                  <input
                    type="checkbox"
                    checked={selected.includes(k)}
                    onChange={(e) =>
                      setChosen(
                        e.target.checked
                          ? [...chosen, k]
                          : chosen.filter((c) => c !== k),
                      )
                    }
                  />
                  {label(k)}
                </label>
              ))}
            </div>
            <div className="form-grid">
              <label>
                {$tr("الفاصل بين الخصائص")}
                <select
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value)}
                >
                  <option value=" | "> | </option>
                  <option value="، ">،</option>
                  <option value="; ">;</option>
                  <option value=" ">{$tr("مسافة")}</option>
                  <option value={"\n"}>{$tr("سطر جديد (Word / PDF)")}</option>
                  <option value="custom">{$tr("فاصل مخصص")}</option>
                </select>
              </label>
              {separator === "custom" && (
                <label>
                  {$tr("الفاصل المخصص")}
                  <input
                    value={customSeparator}
                    onChange={(e) => setCustomSeparator(e.target.value)}
                  />
                </label>
              )}
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                checked={withLabels}
                onChange={(e) => setWithLabels(e.target.checked)}
              />
              {$tr("إظهار اسم الخاصية قبل قيمتها")}
            </label>
            <button
              className="button"
              type="button"
              disabled={!selected.length}
              onClick={() =>
                insert(
                  propertyTokens(
                    selected,
                    delimiter,
                    withLabels
                      ? Object.fromEntries(selected.map((k) => [k, label(k)]))
                      : undefined,
                  ),
                  delimiter,
                )
              }
            >
              {$tr("إدراج الخصائص المختارة")}
            </button>
          </>
        ) : (
          <p className="muted">{$tr("لا توجد خصائص خاصة")}</p>
        )}
      </fieldset>
    </>
  );
}
