"use client";
import { TypedPropertyInput, MultiplePropertyInput } from "./TypedPropertyInput";
import { propertyValues, withPropertyValues } from "../../../../domain/properties/multiple-property-values";
import RequiredMark from "../../../../shared/ui/RequiredMark";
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
        const FieldShell=d.multiple||d.type==="link"?"div":"label";
        return (
          <fieldset key={d.id} className="typed-property" disabled={locked(d) && !d.children.length}>
            <FieldShell className={d.multiple?"multiple-property-field":undefined}>
              <span className="property-value-title">
                <span className="property-value-name">
                  <bdi>{d.name}</bdi>
                  {d.required && <RequiredMark />}
                </span>
                <span className="muted property-type">
                  {$tr(
                    d.type === "date" ? messages.datePropertyType : d.type === "file" ? messages.nodeAttachment : d.type === "link" ? messages.linkPropertyType : d.type === "number"
                      ? messages.number
                      : d.type === "select"
                        ? messages.allowedValues
                        : d.type === "selectText" ? messages.allowedValuesAndText
                        : d.type === "heading"
                          ? messages.propertyHeadingOnly
                          : d.type === "multiline"
                            ? messages.multilineTextField
                            : messages.text,
                  )}
                </span>
              </span>
              {d.type === "heading" ? null : d.multiple ? <MultiplePropertyInput definition={d} label={d.name} values={propertyValues(p)} disabled={locked(d)} required={d.required}
                richDocs={p?.richText} onRichValuesChange={d.type==="multiline"?(values,richText)=>update(d,{...withPropertyValues(p??{id:d.id,name:d.name,value:"",children:[]},values),richText}):undefined} onChange={values=>update(d,withPropertyValues(p??{id:d.id,name:d.name,value:"",children:[]},values))}/> : <TypedPropertyInput definition={d} label={d.name} value={p?.value??""} disabled={locked(d)} required={d.required} doc={p?.richText?.find(doc=>doc.text===p.value)} onRichChange={(d.type==="multiline")?(value,doc)=>update(d,{value,richText:doc?[doc]:undefined}):undefined} onChange={value=>update(d,{value})}/>}
            </FieldShell>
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
