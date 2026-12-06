"use client";
import { messages } from "../../../shared/i18n/translations";
import type { Property } from "../../../domain/trees/model";
import type { PropertyDefinition } from "../../../domain/properties/tree-properties";
import { supportedLanguages, locales } from "../../../shared/i18n/locales";
import { usePreferences } from "../../preferences/preferences";
export function PropertyValueFields({
  definitions,
  value,
  onChange,
  hasChildren = false,
}: {
  definitions: PropertyDefinition[];
  value: Property[];
  onChange: (v: Property[]) => void;
  hasChildren?: boolean;
}) {
  const { t: $tr } = usePreferences();
  const locked = (d: PropertyDefinition) =>
    !!d.readOnly || (d.defaultMode === "childrenSum" && hasChildren);
  function update(d: PropertyDefinition, patch: Partial<Property>) {
    if (locked(d)) return;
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
            disabled={locked(d)}
          >
            <label>
              {d.name}
              <span className="muted property-type">
                {$tr(
                  d.type === "number"
                    ? messages.number
                    : d.type === "select"
                      ? messages.allowedValues
                      : d.type === "tree"
                        ? messages.nestedProperty
                        : messages.text,
                )}
              </span>
              {d.type === "select" ? (
                <select
                  aria-label={d.name}
                  value={p?.value || ""}
                  onChange={(e) => update(d, { value: e.target.value })}
                >
                  <option value="">{$tr(messages.noValue)}</option>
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
            {d.translatable && <details><summary>{$tr(messages.valueTranslations)}</summary>{supportedLanguages.map(code=><label key={code}>{locales[code].name}<input maxLength={10000} value={p?.translations?.[code]||""} onChange={e=>update(d,{translations:{...p?.translations,[code]:e.target.value}})}/></label>)}</details>}
            {d.type === "tree" && (
              <PropertyValueFields
                definitions={d.children}
                value={p?.children || []}
                hasChildren={hasChildren}
                onChange={(children) => update(d, { children })}
              />
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
