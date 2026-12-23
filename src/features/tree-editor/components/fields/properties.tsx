"use client";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { messages } from "../../../../shared/i18n/translations";
import type { Property } from "../../../../domain/trees/model";
import type { PropertyDefinition } from "../../../../domain/properties/tree-properties";
import { usePreferences } from "../../../preferences/preferences";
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
    if (locked(d) && patch.value !== undefined) return;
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
          <fieldset key={d.id} className="typed-property" disabled={locked(d) && !d.children.length}>
            <label>
              <span>
                {d.name}
                {d.required && <RequiredMark />}
              </span>
              <span className="muted property-type">
                {$tr(
                  d.type === "number"
                    ? messages.number
                    : d.type === "select"
                      ? messages.allowedValues
                      : d.type === "heading"
                        ? messages.propertyHeadingOnly
                        : d.type === "multiline"
                          ? messages.multilineTextField
                          : messages.text,
                )}
              </span>
              {d.type === "heading" ? null : d.type === "select" ? (
                <FieldMenu
                  aria-label={d.name}
                  aria-required={!!d.required}
                  disabled={locked(d)}
                  value={p?.value || ""}
                  onValueChange={(fieldValue) => update(d, { value: fieldValue })}
                >
                  <option value="">{$tr(messages.noValue)}</option>
                  {d.options.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </FieldMenu>
              ) : d.type === "multiline" ? (
                <textarea
                  aria-label={d.name}
                  aria-required={!!d.required}
                  disabled={locked(d)}
                  rows={4}
                  maxLength={10000}
                  value={p?.value || ""}
                  onChange={(e) => update(d, { value: e.target.value })}
                />
              ) : (
                <input
                  aria-label={d.name}
                  aria-required={!!d.required}
                  disabled={locked(d)}
                  type={d.type === "number" ? "number" : "text"}
                  step={d.type === "number" ? "any" : undefined}
                  maxLength={d.type === "number" ? undefined : 10000}
                  value={p?.value || ""}
                  onChange={(e) => update(d, { value: e.target.value })}
                />
              )}
            </label>
            {d.children.length > 0 && (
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
