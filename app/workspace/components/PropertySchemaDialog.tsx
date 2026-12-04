"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type {
  PropertyDefinition,
  PropertyType,
} from "../../lib/tree-properties";
import {
  normalizeProperties,
  projectProperties,
  validateDefinitions,
  definitionColumns,
} from "../../lib/tree-properties";
import { usePreferences } from "../../preferences";
import { useWorkspace } from "../context";
function SchemaFields({
  value,
  onChange,
  level = 0,
  allDefinitions = value,
}: {
  value: PropertyDefinition[];
  onChange: (v: PropertyDefinition[]) => void;
  level?: number;
  allDefinitions?: PropertyDefinition[];
}) {
  const { t: $tr } = usePreferences();
  const update = (i: number, patch: Partial<PropertyDefinition>) =>
    onChange(value.map((d, j) => (i === j ? { ...d, ...patch } : d)));
  return (
    <div className="schema-fields">
      {value.map((d, i) => (
        <fieldset className="schema-definition" key={d.id}>
          <div className="schema-definition-header">
            <label>
              {$tr("اسم الخاصية")}
              <input
                required
                maxLength={200}
                value={d.name}
                onChange={(e) => update(i, { name: e.target.value })}
              />
            </label>
            <label>
              {$tr("نوع الخاصية")}
              <select
                value={d.type}
                onChange={(e) =>
                  update(i, { type: e.target.value as PropertyType })
                }
              >
                <option value="text">{$tr("نص")}</option>
                <option value="number">{$tr("رقم")}</option>
                <option value="select">{$tr("قيم محددة")}</option>
                <option value="tree">{$tr("خاصية شجرية")}</option>
              </select>
            </label>
            <button
              type="button"
              className="icon-button danger schema-remove"
              aria-label={$tr("حذف تعريف الخاصية") + " " + d.name}
              onClick={() => onChange(value.filter((_, j) => i !== j))}
            >
              <Trash2 size={17} />
            </button>
          </div>
          <label className="check-label"><input type="checkbox" checked={!!d.translatable} onChange={e=>update(i,{translatable:e.target.checked})}/>{$tr("تقبل تخزين ترجمتها للغات الأخرى")}</label>
          {d.type === "select" && (
            <label>
              {$tr("القيم المسموحة — قيمة في كل سطر")}
              <textarea
                required
                rows={3}
                value={d.options.join("\n")}
                onChange={(e) =>
                  update(i, { options: e.target.value.split("\n") })
                }
              />
            </label>
          )}
          <div className="form-grid">
            <label>
              {$tr("التعبئة الافتراضية")}
              <select
                value={d.defaultMode || "none"}
                onChange={(e) =>
                  update(i, {
                    defaultMode:
                      e.target.value === "none"
                        ? undefined
                        : (e.target.value as "constant" | "expression"),
                    defaultValue: "",
                    readOnly: false,
                  })
                }
              >
                <option value="none">{$tr("بدون تعبئة افتراضية")}</option>
                <option value="constant">{$tr("قيمة ثابتة")}</option>
                <option value="expression">{$tr("تعبير من خصائص أخرى")}</option>
              </select>
            </label>
            {d.defaultMode && (
              <label
                className={
                  d.defaultMode === "expression"
                    ? "property-expression-field"
                    : undefined
                }
              >
                {$tr(
                  d.defaultMode === "expression"
                    ? "تعبير القيمة الافتراضية"
                    : "القيمة الافتراضية",
                )}
                {d.defaultMode === "expression" ? (
                  <textarea
                    aria-label={$tr("تعبير القيمة الافتراضية")}
                    rows={5}
                    className="property-expression-input"
                    dir="ltr"
                    maxLength={2000}
                    value={d.defaultValue || ""}
                    onChange={(e) =>
                      update(i, { defaultValue: e.target.value })
                    }
                  />
                ) : d.type === "select" ? (
                  <select
                    value={d.defaultValue || ""}
                    onChange={(e) =>
                      update(i, { defaultValue: e.target.value })
                    }
                  >
                    <option value="">{$tr("بدون قيمة")}</option>
                    {d.options.filter(Boolean).map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={
                      d.defaultMode === "constant" && d.type === "number"
                        ? "number"
                        : "text"
                    }
                    step="any"
                    maxLength={10000}
                    value={d.defaultValue || ""}
                    onChange={(e) =>
                      update(i, { defaultValue: e.target.value })
                    }
                  />
                )}
              </label>
            )}
          </div>
          {d.defaultMode === "expression" && (
            <>
              <label>
                {$tr("إدراج مرجع في التعبير")}
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value)
                      update(i, {
                        defaultValue:
                          (d.defaultValue || "") + "{{" + e.target.value + "}}",
                      });
                  }}
                >
                  <option value="">{$tr("اختر الخاصية")}</option>
                  {["name", "description", "color", "image", "kind"].map(
                    (key) => (
                      <option key={key} value={key}>
                        {$tr(
                          (
                            {
                              name: "الاسم",
                              description: "الوصف",
                              color: "اللون",
                              image: "الصورة",
                              kind: "التمثيل",
                            } as Record<string, string>
                          )[key],
                        )}
                      </option>
                    ),
                  )}
                  {definitionColumns(allDefinitions)
                    .filter((c) => c.definition.id !== d.id)
                    .map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                </select>
              </label>
              <p className="muted">
                {$tr(
                  "استخدم + و - و * و / والأقواس للحساب، و + مع نص بين علامتي اقتباس لدمج النصوص. أدرج المراجع من القائمة.",
                )}
              </p>
            </>
          )}
          {d.defaultMode && (
            <label className="check-label">
              <input
                type="checkbox"
                checked={!!d.readOnly}
                onChange={(e) => update(i, { readOnly: e.target.checked })}
              />
              {$tr("للقراءة فقط — تتحدث القيمة تلقائياً")}
            </label>
          )}
          {d.defaultMode && (
            <p className="muted">
              {$tr(
                "القيمة القابلة للتعديل تعبئة أولية فقط؛ تُحفظ تعديلات المستخدم. تُملأ القيم الغائبة عند اعتماد التعريف، ولا تستبدل القيم الموجودة.",
              )}
            </p>
          )}
          {d.type === "tree" && level < 12 && (
            <SchemaFields
              value={d.children}
              allDefinitions={allDefinitions}
              level={level + 1}
              onChange={(children) => update(i, { children })}
            />
          )}
        </fieldset>
      ))}
      <button
        type="button"
        className="button"
        onClick={() =>
          onChange([
            ...value,
            {
              id: crypto.randomUUID(),
              name: "",
              type: "text",
              options: [],
              children: [],
            },
          ])
        }
      >
        <Plus size={16} />
        {$tr(level ? "إضافة خاصية فرعية مشتركة" : "إضافة خاصية للشجرة")}
      </button>
    </div>
  );
}
export default function PropertySchemaDialog() {
  const {
    tree,
    definitions,
    commitSchema,
    setModal,
    clearFilters,
    owned,
    busy,
    $tr,
  } = useWorkspace();
  const [draft, setDraft] = useState(() => structuredClone(definitions)),
    [error, setError] = useState("");
  if (!tree) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        try {
          const schema = validateDefinitions(draft);
          const projected = projectProperties(tree.nodes, schema);
          normalizeProperties(projected, schema);
          const count = (nodes: typeof tree.nodes) => {
            const countProps = (props: (typeof nodes)[0]["props"]): number =>
              props.reduce((sum, p) => sum + 1 + countProps(p.children), 0);
            return nodes.reduce((sum, n) => sum + countProps(n.props), 0);
          };
          if (
            count(projected) < count(tree.nodes) &&
            !confirm(
              $tr(
                "سيؤدي حذف تعريف أو تغيير نوعه إلى إزالة قيم غير متوافقة. يمكنك التراجع قبل الحفظ. متابعة؟",
              ),
            )
          )
            return;
          if (commitSchema(schema)) {
            clearFilters();
            setModal(null);
          }
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      <p>
        {$tr(
          "عرّف الخصائص هنا مرة واحدة لكل الشجرة. تدخل كل عقدة قيمها فقط حسب النوع والقيم المسموحة.",
        )}
      </p>
      <p className="muted">
        {$tr(
          "تغييرات التعريفات وقيم العقد تُحفظ معًا بزر حفظ التغييرات، ويمكن التراجع عنها.",
        )}
      </p>
      {error && (
        <p role="alert" className="form-error">
          {$tr(error)}
        </p>
      )}
      <fieldset disabled={!owned || busy} className="schema-fieldset">
        <SchemaFields value={draft} onChange={setDraft} />
      </fieldset>
      {owned && (
        <button className="button primary full" disabled={busy}>
          {$tr("اعتماد خصائص الشجرة")}
        </button>
      )}
    </form>
  );
}
