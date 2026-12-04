"use client";
import { useWorkspace } from "../context";
import { importFields } from "../../lib/import-mapping";
export default function ImportOptions() {
  const {
    $tr,
    importSettings: s,
    setImportSettings: set,
    importSource: source,
    ocrLanguage,
    setOcrLanguage,
    forceOcr,
    setForceOcr,
  } = useWorkspace();

  const labels: Record<string, string> = {
    name: $tr("الاسم"),
    id: $tr("المعرّف"),
    parentId: $tr("الأصل (معرّف أو اسم فريد)"),
    kind: $tr("صنف أو عنصر"),
    description: $tr("الوصف"),
    color: $tr("اللون"),
    image: $tr("الصورة"),
    depth: $tr("العمق عند غياب الأصل"),
  };
  const m = s.mapping;
  return (
    <details className="import-options" open={!!source}>
      <summary>{$tr("إعدادات الاستيراد ومطابقة الخصائص")}</summary>
      {source?.metadata && (
        <label className="check-label">
          <input
            type="checkbox"
            checked={s.useMetadata}
            onChange={(e) => set({ ...s, useMetadata: e.target.checked })}
          />
          {$tr("استعادة بنية أغصان والخصائص المحفوظة كاملة")}
        </label>
      )}
      {!!source?.columns.length && m && (
        <>
          <div className="mapping-grid">
            {importFields.map((k) => (
              <label key={k}>
                {labels[k]}
                <select
                  value={m[k]}
                  onChange={(e) =>
                    set({
                      ...s,
                      useMetadata: false,
                      mapping: { ...m, [k]: e.target.value },
                    })
                  }
                >
                  <option value="">{$tr("غير مُطابَق")}</option>
                  {source.columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label>
            {$tr("القيمة التي تمثل صنفاً")}
            <input
              value={m.categoryValue}
              onChange={(e) =>
                set({
                  ...s,
                  useMetadata: false,
                  mapping: { ...m, categoryValue: e.target.value },
                })
              }
            />
          </label>
          <h4>{$tr("حقول تُستورد كخصائص خاصة")}</h4>
          <div className="check-grid">
            {source.columns
              .filter((c) => !c.startsWith("__"))
              .map((c) => (
                <label key={c} className="check-label">
                  <input
                    type="checkbox"
                    checked={m.properties.includes(c)}
                    onChange={(e) =>
                      set({
                        ...s,
                        useMetadata: false,
                        mapping: {
                          ...m,
                          properties: e.target.checked
                            ? [...m.properties, c]
                            : m.properties.filter((k) => k !== c),
                        },
                      })
                    }
                  />
                  {c}
                </label>
              ))}
          </div>
        </>
      )}
      {source && ["pdf", "image"].includes(source.format) && (
        <div className="mapping-grid">
          <label>
            {$tr("لغة قراءة الصور")}
            <select
              value={ocrLanguage}
              onChange={(e) => setOcrLanguage(e.target.value)}
            >
              <option value="ara+eng">العربية + English</option>
              <option value="eng">English</option>
              <option value="deu+eng">Deutsch + English</option>
            </select>
          </label>
          {source.format === "pdf" && (
            <label className="check-label">
              <input
                type="checkbox"
                checked={forceOcr}
                onChange={(e) => setForceOcr(e.target.checked)}
              />
              {$tr("قراءة PDF بصرياً بالكامل")}
            </label>
          )}
        </div>
      )}
      <div className="mapping-grid">
        {(!source || source.format === "excel") && (
          <label>
            {$tr("صف أسماء الأعمدة في Excel")}
            <input
              type="number"
              min="1"
              max="1000"
              value={s.headerRow}
              onChange={(e) =>
                set({
                  ...s,
                  headerRow: Math.min(
                    1000,
                    Math.max(1, Number(e.target.value) || 1),
                  ),
                })
              }
            />
          </label>
        )}
        {(!source || source.format === "pdf") && (
          <label>
            {$tr("حجم خط العناوين في PDF (0 لتعطيله)")}
            <input
              type="number"
              min="0"
              max="72"
              value={s.headingSize}
              onChange={(e) =>
                set({
                  ...s,
                  headingSize: Math.min(
                    72,
                    Math.max(0, Number(e.target.value) || 0),
                  ),
                })
              }
            />
          </label>
        )}
        {(!source || source.format === "pdf") && (
          <label>
            {$tr("أعمدة صفحة PDF")}
            <select
              value={s.documentColumns}
              onChange={(e) =>
                set({ ...s, documentColumns: Number(e.target.value) })
              }
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        {(!source || !source.columns.length) && (
          <>
            <label>
              {$tr("قالب الحقول (نفس قالب التصدير)")}
              <input
                dir="ltr"
                value={s.template}
                onChange={(e) => set({ ...s, template: e.target.value })}
              />
              <small>{"{{name}} | {{description}} | {{p:Property}}"}</small>
            </label>
            <label>
              {$tr("مسافات مستوى التفرع / Tab")}
              <input
                type="number"
                min="1"
                max="16"
                value={s.indent}
                onChange={(e) =>
                  set({
                    ...s,
                    indent: Math.min(
                      16,
                      Math.max(1, Number(e.target.value) || 4),
                    ),
                  })
                }
              />
            </label>
          </>
        )}
      </div>
      {source?.text && (
        <pre className="import-sample">{source.text.slice(0, 1600)}</pre>
      )}
    </details>
  );
}
