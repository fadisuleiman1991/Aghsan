"use client";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import type { PropertyDefinition } from "../../../../domain/properties/tree-properties";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";
import BulkField from "./BulkField";

export default function BulkPropertyFields({
  definitions,
  values,
  set,
  disabledSums,
  prefix = "",
  ancestorLocked = false,
}: {
  definitions: PropertyDefinition[];
  values: ReadonlyMap<string, string>;
  set: (id: string, value?: string) => void;
  disabledSums: boolean;
  prefix?: string;
  ancestorLocked?: boolean;
}) {
  const { $tr } = useWorkspace();
  return (
    <>
      {definitions.map((def) => {
        const label = prefix ? prefix + " / " + def.name : def.name;
        const locked = ancestorLocked || !!def.readOnly;
        const value = values.get(def.id);
        return (
          <div key={def.id}>
            {def.type === "heading" ? <strong>{label}</strong> : <BulkField
              label={label}
              enabled={value !== undefined}
              locked={locked || (def.defaultMode === "childrenSum" && disabledSums)}
              onToggle={() => set(def.id, value === undefined ? "" : undefined)}
            >
              {def.type === "select" ? (
                <FieldMenu
                  aria-label={label}
                  value={value ?? ""}
                  onValueChange={(fieldValue) => set(def.id, fieldValue)}
                >
                  <option value="">{$tr(messages.noValue)}</option>
                  {def.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </FieldMenu>
              ) : def.type === "multiline" ? (
                <textarea
                  aria-label={label}
                  rows={3}
                  maxLength={10000}
                  value={value ?? ""}
                  onChange={(e) => set(def.id, e.target.value)}
                />
              ) : (
                <input
                  aria-label={label}
                  type={def.type === "number" ? "number" : "text"}
                  step={def.type === "number" ? "any" : undefined}
                  value={value ?? ""}
                  maxLength={10000}
                  onChange={(e) => set(def.id, e.target.value)}
                />
              )}
            </BulkField>}
            {def.children.length > 0 && (
              <BulkPropertyFields
                definitions={def.children}
                values={values}
                set={set}
                disabledSums={disabledSums}
                prefix={label}
                ancestorLocked={ancestorLocked}
              />
            )}
          </div>
        );
      })}
    </>
  );
}
