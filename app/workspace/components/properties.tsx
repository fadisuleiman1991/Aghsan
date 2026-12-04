"use client";
import type { Property } from "../../lib/model";
import type { PropertyDefinition } from "../../lib/tree-properties";
import { supportedLanguages, locales } from "../../lib/locales";
import { usePreferences } from "../../preferences";
export function PropertyValueFields({
  definitions,
  value,
  onChange,
}: {
  definitions: PropertyDefinition[];
  value: Property[];
  onChange: (v: Property[]) => void;
}) {
  const { t: $tr, language } = usePreferences();
  function update(d: PropertyDefinition, patch: Partial<Property>) {
    if (d.readOnly) return;
    const existing = value.find((p) => p.id === d.id) || {
      id: d.id,
      name: d.name,
      value: "",
      children: [],
    };
    const next = { ...existing, ...patch, name: d.name };
    const rest = value.filter((p) => p.id !== d.id);
    onChange([...rest, next]);
  }
  return (
    <div className="property-values">
      {definitions.map((d) => {
        const p = value.find((p) => p.id === d.id);
        return (
          <fieldset
            key={d.id}
            className="typed-property"
            disabled={!!d.readOnly}
          >
            <label>
              {d.name}
              <span className="muted property-type">
                {$tr(
                  d.type === "number"
                    ? "رقم"
                    : d.type === "select"
                      ? "قيم محددة"
                      : d.type === "tree"
                        ? "خاصية شجرية"
                        : "نص",
                )}
              </span>
              {d.type === "select" ? (
                <select
                  aria-label={d.name}
                  value={p?.value || ""}
                  onChange={(e) => update(d, { value: e.target.value })}
                >
                  <option value="">{$tr("بدون قيمة")}</option>
                  {d.options.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  aria-label={d.name}
                  type={d.type === "number" ? "number" : "text"}
                  step={d.type === "number" ? "any" : undefined}
                  maxLength={d.type === "number" ? undefined : 10000}
                  value={p?.value || ""}
                  onChange={(e) => update(d, { value: e.target.value })}
                />
              )}
            </label>
            {d.translatable && <details><summary>{$tr("ترجمات القيمة")}</summary>{supportedLanguages.map(code=><label key={code}>{locales[code].name}<input maxLength={10000} value={p?.translations?.[code]||""} onChange={e=>update(d,{translations:{...p?.translations,[code]:e.target.value}})}/></label>)}</details>}
            {d.type === "tree" && (
              <PropertyValueFields
                definitions={d.children}
                value={p?.children || []}
                onChange={(children) => update(d, { children })}
              />
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
export function PropertyList({ value }: { value: Property[] }) {
  const { t: $tr, language } = usePreferences();
  return (
    <dl className="properties">
      {value.map((p) => (
        <div key={p.id}>
          <div className="prop-pair">
            <dt>
              <bdi>{p.name || $tr("خاصية")}</bdi>
            </dt>
            <dd>
              <bdi>{p.translations?.[language] || p.value || "—"}</bdi>
            </dd>
          </div>
          {p.children?.length > 0 && <PropertyList value={p.children} />}
        </div>
      ))}
    </dl>
  );
}
