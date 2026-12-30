"use client";
import { propertyTypeOptions } from "../../../../shared/ui/PropertyTypeOptions";
import LinkPropertyInput from "../fields/LinkPropertyInput";
import DatePropertyInput from "../../../../shared/ui/DatePropertyInput";
import {CompactField} from "../../../../shared/ui/CompactField";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import { useAppPrompts } from "../../../../shared/ui/AppPrompts";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import DataTranslationEditor from "../../../../shared/ui/DataTranslationEditor";
import {
  definitionTranslationFields,
  findTranslation,
  definitionTranslationValue,
  updateDefinitionTranslation,
} from "../../../../domain/trees/manual-data-translations";
import { messages } from "../../../../shared/i18n/translations";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import AllowedValuesInput from "../../../../shared/ui/AllowedValuesInput";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import ChoiceTextInput from "../../../../shared/ui/ChoiceTextInput";
import { duplicateAllowedValue, hasPropertyOptions, supportsPropertyExpression } from "../../../../domain/properties/property-types";
import type { PropertyDefinition, PropertyType } from "../../../../domain/properties/tree-properties";
import {
  normalizeProperties,
  projectProperties,
  validateDefinitions,
  definitionEntries,
} from "../../../../domain/properties/tree-properties";
import { usePreferences } from "../../../preferences/preferences";
import { useWorkspace } from "../../../../workspace/context";
import { defaultNodeLevels, type NodeLevel } from "../../../../domain/trees/node-levels";
import { nodeLevelLabel } from "../../../../domain/trees/node-levels";
import { validatePropertyLevels } from "../../../../domain/properties/property-applicability";
import PropertyDefaultExpressionInput from "./PropertyDefaultExpressionInput";

function SchemaFields({
  value,
  onChange,
  level = 0,
  nodeLevels,
  allDefinitions = value,
  advanced = false,
}: {
  value: PropertyDefinition[];
  onChange: (v: PropertyDefinition[]) => void;
  level?: number;
  nodeLevels: readonly NodeLevel[];
  allDefinitions?: PropertyDefinition[];
  advanced?: boolean;
}) {
  const { t: $tr, activeLanguage } = usePreferences();
  const update = (i: number, patch: Partial<PropertyDefinition>) =>
    onChange(value.map((d, j) => (i === j ? { ...d, ...patch } : d)));
  return (
    <div className="schema-fields">
      {value.map((d, i) => (
        <fieldset className="schema-definition" key={d.id}>
          {advanced && (
            <legend>
              <bdi>{d.name || $tr(messages.propertyName)}</bdi>
            </legend>
          )}
          {!advanced && (
            <>
              <div className="schema-definition-header">
                <label>
                  <span>
                    {$tr(messages.propertyName)}
                    <RequiredMark />
                  </span>
                  <input
                    required
                    maxLength={200}
                    value={d.name}
                    onChange={(e) => update(i, { name: e.target.value })}
                  />
                </label>
                <CompactField label={$tr(messages.propertyType)}>
              <FieldMenu
                    value={d.type}
                    onValueChange={(fieldValue) =>
                      update(i, {
                        type: fieldValue as PropertyType,
                        ...(fieldValue === "date" || fieldValue === "file" || fieldValue === "link" ? {options:[],defaultMode:undefined,defaultValue:undefined,readOnly:false,translatable:false} : fieldValue === "heading" ? {multiple:false,options:[],defaultMode:undefined,defaultValue:undefined,readOnly:false,required:false,translatable:false} :
                        ((d.defaultMode === "childrenSum" && fieldValue !== "number") || (d.defaultMode === "expression" && !supportsPropertyExpression(fieldValue))
                          ? { defaultMode: undefined, defaultValue: "", readOnly: false }
                          : {})),
                      })
                    }
                  >
                    {propertyTypeOptions($tr)}
                  </FieldMenu>
                </CompactField>
                <button
                  type="button"
                  className="icon-button danger schema-remove"
                  aria-label={$tr(messages.deletePropertyDefinition) + " " + d.name}
                  onClick={() => onChange(value.filter((_, j) => i !== j))}
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <div className="form-grid">
                <CompactField label={$tr(messages.propertyAppliesTo)}>
              <FieldMenu
                    value={d.levelIds ? "selected" : "all"}
                    onValueChange={(choice) =>
                      update(i, {
                        levelIds:
                          choice === "selected" ? nodeLevels.map(({ id }) => id) : undefined,
                      })
                    }
                  >
                    <option value="all">{$tr(messages.propertyAllLevels)}</option>
                    <option value="selected">{$tr(messages.propertySelectedLevels)}</option>
                  </FieldMenu>
                </CompactField>
                {d.type !== "heading" && <label className="check-label inline-preference-check">
                  <input
                    type="checkbox"
                    checked={!!d.required}
                    onChange={(event) => update(i, { required: event.target.checked })}
                  />
                  <span>{$tr(messages.propertyRequiredValue)}</span>
                </label>}
              </div>
              {d.levelIds && (
                <fieldset className="inline">
                  <legend>{$tr(messages.nodeLevels)}</legend>
                  {nodeLevels.map((level) => {
                    const { id } = level;
                    return (
                      <label key={id} className="check-label">
                        <input
                          type="checkbox"
                          checked={d.levelIds!.includes(id)}
                          onChange={(event) =>
                            update(i, {
                              levelIds: event.target.checked
                                ? [...d.levelIds!, id]
                                : d.levelIds!.filter((levelId) => levelId !== id),
                            })
                          }
                        />
                        <bdi>
                          {nodeLevelLabel(level, activeLanguage) ||
                            $tr(id === "category" ? messages.category : messages.item)}
                        </bdi>
                      </label>
                    );
                  })}
                </fieldset>
              )}
              {d.type!=="heading"&&<label className="check-label"><input type="checkbox" checked={!!d.multiple} disabled={d.readOnly||d.defaultMode==="expression"||d.defaultMode==="childrenSum"} onChange={e=>update(i,{multiple:e.target.checked})}/>{$tr(messages.propertyMultipleValues)}</label>}
              {hasPropertyOptions(d.type) && (
                <AllowedValuesInput value={d.options.join("\n")} t={$tr}
                  onChange={value=>update(i,{options:value.split(/\r?\n/)})}/>
              )}
            </>
          )}
          {advanced && d.type !== "heading" && d.type !== "file" && (
            <>
              <div className="form-grid">
                <CompactField label={$tr(messages.defaultFill)}>
              <FieldMenu
                    value={d.defaultMode || "none"}
                    onValueChange={(fieldValue) =>
                      update(i, {
                        defaultMode:
                          fieldValue === "none"
                            ? undefined
                            : (fieldValue as PropertyDefinition["defaultMode"]),
                        defaultValue: "",
                        readOnly: false,
                        ...(fieldValue === "childrenSum" ? { translatable: false } : {}),
                      })
                    }
                  >
                    <option value="none">{$tr(messages.noDefaultFill)}</option>
                    <option value="constant">{$tr(messages.constantValue)}</option>
                    {(supportsPropertyExpression(d.type) || d.defaultMode === "expression") && (
                      <option value="expression" disabled={!supportsPropertyExpression(d.type)||!!d.multiple}>
                        {$tr(messages.expressionFromOtherProperties)}
                      </option>
                    )}
                    {d.type === "number" && (
                      <option value="childrenSum" disabled={!!d.multiple}>{$tr(messages.sumOfChildValues)}</option>
                    )}
                  </FieldMenu>
                </CompactField>
                {d.defaultMode === "constant" && (d.type === "link" ? <div className="compact-field-group"><span>{$tr(messages.defaultValue)}</span><LinkPropertyInput label={$tr(messages.defaultValue)} value={d.defaultValue||""} onChange={defaultValue=>update(i,{defaultValue})}/></div> :
                  <label>
                    {$tr(messages.defaultValue)}
                    {d.type === "date" ? <DatePropertyInput label={$tr(messages.defaultValue)} value={d.defaultValue||""} t={$tr} onValueChange={defaultValue=>update(i,{defaultValue})}/> : (d.type === "select" || d.type === "selectText") ? (
                      <ChoiceTextInput value={d.defaultValue || ""} options={d.options}
                        allowFreeText={d.type === "selectText"}
                        optionLabels={Object.fromEntries(d.options.map(v=>[v,findTranslation(d.dataTranslations,v,activeLanguage)||v]))}
                        onValueChange={defaultValue=>update(i,{defaultValue})}/>
                    ) : d.type === "multiline" ? (
                      <textarea
                        rows={4}
                        maxLength={10000}
                        value={d.defaultValue || ""}
                        onChange={(e) => update(i, { defaultValue: e.target.value })}
                      />
                    ) : (
                      <input
                        type={
                          d.defaultMode === "constant" && d.type === "number" ? "number" : "text"
                        }
                        step="any"
                        maxLength={10000}
                        value={d.defaultValue || ""}
                        onChange={(e) => update(i, { defaultValue: e.target.value })}
                      />
                    )}
                  </label>
                )}
              </div>
              {d.defaultMode === "expression" && (
                <>
                  <PropertyDefaultExpressionInput definitionId={d.id} definitionType={d.type} definitions={allDefinitions}
                    value={d.defaultValue || ""} onChange={(defaultValue) => update(i, { defaultValue })} />
                  <p className="action-hint">
                    {$tr(d.type === "number" ? messages.numericPropertyExpressionOnly : supportsPropertyExpression(d.type) ? messages.useAndParenthesesForCalculationsAndWith : messages.unsupportedPropertyExpressionType)}
                  </p>
                </>
              )}
              {(d.defaultMode === "constant" || d.defaultMode === "expression") && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={!!d.readOnly}
                    disabled={!!d.multiple}
                    onChange={(e) => update(i, { readOnly: e.target.checked })}
                  />
                  {$tr(messages.readOnlyValueUpdatesAutomatically)}
                </label>
              )}
            </>
          )}
          {level < 12 && (
            <SchemaFields
              value={d.children}
              advanced={advanced}
              allDefinitions={allDefinitions}
              level={level + 1}
              nodeLevels={
                d.levelIds ? nodeLevels.filter(({ id }) => d.levelIds!.includes(id)) : nodeLevels
              }
              onChange={(children) => update(i, { children })}
            />
          )}
        </fieldset>
      ))}
      {!advanced && (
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
          {$tr(level ? messages.addSharedSubproperty : messages.addTreeProperty)}
        </button>
      )}
    </div>
  );
}
export default function PropertySchemaDialog() {
  const { confirmAction } = useAppPrompts();
  const { tree, definitions, commitSchema, setModal, clearFilters, canEdit, busy, $tr } =
    useWorkspace();
  const [draft, setDraft] = useState(() => structuredClone(definitions)),
    [error, setError] = useState("");
  if (!tree) return null;
  const duplicateOptions=definitionEntries(draft).some(({definition:d})=>
    hasPropertyOptions(d.type)&&duplicateAllowedValue(d.options)!==undefined);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy||duplicateOptions) return;
        try {
          const schema = validateDefinitions(draft, definitions);
          validatePropertyLevels(schema, tree.nodeLevels);
          const projected = projectProperties(tree.nodes, schema);
          normalizeProperties(projected, schema);
          const count = (nodes: typeof tree.nodes) => {
            const countProps = (props: (typeof nodes)[0]["props"]): number =>
              props.reduce((sum, p) => sum + 1 + countProps(p.children), 0);
            return nodes.reduce((sum, n) => sum + countProps(n.props), 0);
          };
          if (
            count(projected) < count(tree.nodes) &&
            !(await confirmAction($tr(messages.deletingADefinitionOrChangingItsType), true))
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
      <DataTranslationEditor
        disabled={!canEdit || busy}
        fields={definitionTranslationFields(draft)}
        read={(field, code) => {
          const definition = definitionEntries(draft).find(
            (entry) => entry.definition.id === field.definitionId,
          )?.definition;
          return definition
            ? definitionTranslationValue([{ ...definition, children: [] }], field.source, code)
            : "";
        }}
        apply={(edits) =>
          setDraft((prior) =>
            edits.reduce(
              (schema, { field, code, value }) =>
                updateDefinitionTranslation(schema, field, code, value),
              prior,
            ),
          )
        }
      >
        {error && (
          <p role="alert" className="form-error">
            {$tr(error)}
          </p>
        )}
        <fieldset disabled={!canEdit || busy} className="schema-fieldset">
          <SchemaFields
            value={draft}
            onChange={setDraft}
            nodeLevels={tree.nodeLevels ?? defaultNodeLevels}
          />
        </fieldset>
        <DialogAdvancedToggle />
        <DialogAdvanced revealWhen={!!error}>
          <fieldset disabled={!canEdit || busy} className="schema-fieldset">
            <SchemaFields
              advanced
              value={draft}
              onChange={setDraft}
              nodeLevels={tree.nodeLevels ?? defaultNodeLevels}
            />
          </fieldset>
        </DialogAdvanced>
      </DataTranslationEditor>
      {canEdit && (
        <button className="button primary full" disabled={busy||duplicateOptions}>
          {$tr(messages.applyTreeProperties)}
        </button>
      )}
    </form>
  );
}
