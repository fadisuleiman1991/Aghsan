"use client";
import LinkPropertyInput from "../fields/LinkPropertyInput";
import DatePropertyInput from "../../../../shared/ui/DatePropertyInput";
import FilePropertyInput from "../fields/FilePropertyInput";
import ChoiceTextInput from "../../../../shared/ui/ChoiceTextInput";
import { usePreferences } from "../../../preferences/preferences";
import { findTranslation } from "../../../../domain/trees/manual-data-translations";
import type { PropertyDefinition } from "../../../../domain/properties/tree-properties";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";
import BulkField from "./BulkField";
import {MultiplePropertyInput} from "../fields/TypedPropertyInput";

export default function BulkPropertyFields({
  definitions,
  values,
  set,
  disabledSums,
  prefix = "",
  ancestorLocked = false,
}: {
  definitions: PropertyDefinition[];
  values: ReadonlyMap<string, string|string[]>;
  set: (id: string, value?: string|string[]) => void;
  disabledSums: boolean;
  prefix?: string;
  ancestorLocked?: boolean;
}) {
  const { $tr } = useWorkspace();
  const { activeLanguage } = usePreferences();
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
              onToggle={() => set(def.id, value === undefined ? (def.multiple?[]:"") : undefined)}
            >
              {def.multiple ? <MultiplePropertyInput definition={def} label={label} values={Array.isArray(value)?value:typeof value==="string"&&value?[value]:[]} disabled={locked} onChange={values=>set(def.id,values)}/> : def.type === "date" ? <DatePropertyInput label={label} value={typeof value==="string"?value:""} disabled={locked} t={$tr} onValueChange={v=>set(def.id,v)}/> : def.type === "link" ? <LinkPropertyInput label={label} value={typeof value==="string"?value:""} disabled={locked} onChange={v=>set(def.id,v)}/> : def.type === "file" ? <FilePropertyInput label={label} value={typeof value==="string"?value:""} disabled={locked} t={$tr} onValueChange={v=>set(def.id,v)}/> : (def.type === "select" || def.type === "selectText") ? (
                <ChoiceTextInput aria-label={label} value={typeof value==="string"?value:""} options={def.options}
                  allowFreeText={def.type === "selectText"}
                  optionLabels={Object.fromEntries(def.options.map(v=>[v,findTranslation(def.dataTranslations,v,activeLanguage)||v]))}
                  onValueChange={value=>set(def.id,value)}/>
              ) : def.type === "multiline" ? (
                <textarea
                  aria-label={label}
                  rows={3}
                  maxLength={10000}
                  value={typeof value==="string"?value:""}
                  onChange={(e) => set(def.id, e.target.value)}
                />
              ) : (
                <input
                  aria-label={label}
                  type={def.type === "number" ? "number" : "text"}
                  step={def.type === "number" ? "any" : undefined}
                  value={typeof value==="string"?value:""}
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
