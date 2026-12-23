"use client";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import { useAppPrompts } from "../../../../shared/ui/AppPrompts";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import DataTranslationEditor from "../../../../shared/ui/DataTranslationEditor";
import {
  definitionTranslationFields,
  definitionTranslationValue,
  updateDefinitionTranslation,
} from "../../../../domain/trees/manual-data-translations";
import { messages } from "../../../../shared/i18n/translations";
import RequiredMark from "../../../../shared/ui/RequiredMark";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { supportsPropertyExpression } from "../../../../domain/properties/property-types";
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
                <label>
                  {$tr(messages.propertyType)}
                  <FieldMenu
                    value={d.type}
                    onValueChange={(fieldValue) =>
                      update(i, {
                        type: fieldValue as PropertyType,
                        ...(fieldValue === "heading" ? {options:[],defaultMode:undefined,defaultValue:undefined,readOnly:false,required:false,translatable:false} :
                        ((d.defaultMode === "childrenSum" && fieldValue !== "number") || (d.defaultMode === "expression" && !supportsPropertyExpression(fieldValue))
                          ? { defaultMode: undefined, defaultValue: "", readOnly: false }
                          : {})),
                      })
                    }
                  >
                    <option value="text">{$tr(messages.text)}</option>
                    <option value="multiline">{$tr(messages.multilineTextField)}</option>
                    <option value="number">{$tr(messages.number)}</option>
                    <option value="select">{$tr(messages.allowedValues)}</option>
                    <option value="heading">{$tr(messages.propertyHeadingOnly)}</option>
                  </FieldMenu>
                </label>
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
                <label>
                  {$tr(messages.propertyAppliesTo)}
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
                </label>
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
              {d.type === "select" && (
                <label>
                  <span>
                    {$tr(messages.allowedValuesOnePerLine)}
                    <RequiredMark />
                  </span>
                  <textarea
                    required
                    rows={3}
                    value={d.options.join("\n")}
                    onChange={(e) => update(i, { options: e.target.value.split("\n") })}
                  />
                </label>
              )}
            </>
          )}
          {advanced && d.type !== "heading" && (
            <>
              <div className="form-grid">
                <label>
                  {$tr(messages.defaultFill)}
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
                      <option value="expression" disabled={!supportsPropertyExpression(d.type)}>
                        {$tr(messages.expressionFromOtherProperties)}
                      </option>
                    )}
                    {d.type === "number" && (
                      <option value="childrenSum">{$tr(messages.sumOfChildValues)}</option>
                    )}
                  </FieldMenu>
                </label>
                {d.defaultMode === "constant" && (
                  <label>
                    {$tr(messages.defaultValue)}
                    {d.type === "select" ? (
                      <FieldMenu
                        value={d.defaultValue || ""}
                        onValueChange={(fieldValue) => update(i, { defaultValue: fieldValue })}
                      >
                        <option value="">{$tr(messages.noValue)}</option>
                        {d.options.filter(Boolean).map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </FieldMenu>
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
              {d.defaultMode === "childrenSum" && (
                <p className="action-hint">{$tr(messages.childSumExplanation)}</p>
              )}
              {(d.defaultMode === "constant" || d.defaultMode === "expression") && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={!!d.readOnly}
                    onChange={(e) => update(i, { readOnly: e.target.checked })}
                  />
                  {$tr(messages.readOnlyValueUpdatesAutomatically)}
                </label>
              )}
              {(d.defaultMode === "constant" || d.defaultMode === "expression") && (
                <p className="action-hint">
                  {$tr(messages.editableValuesAreFilledInitiallyAndKeep)}
                </p>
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
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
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
        <button className="button primary full" disabled={busy}>
          {$tr(messages.applyTreeProperties)}
        </button>
      )}
    </form>
  );
}
