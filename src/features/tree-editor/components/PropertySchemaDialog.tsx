"use client";
import DataTranslationEditor from "../../../shared/ui/DataTranslationEditor";
import { definitionTranslationFields, definitionTranslationValue, updateDefinitionTranslation } from "../../../domain/trees/manual-data-translations";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type {
  PropertyDefinition,
  PropertyType,
} from "../../../domain/properties/tree-properties";
import {
  normalizeProperties,
  projectProperties,
  validateDefinitions,
  definitionColumns,
} from "../../../domain/properties/tree-properties";
import { usePreferences } from "../../preferences/preferences";
import { useWorkspace } from "../../../workspace/context";
import ExpressionInput from "../../../shared/ui/ExpressionInput";

const standardReferences = {
  name: messages.name,
  description: messages.description,
  color: messages.color,
  image: messages.image,
  kind: messages.representation,
};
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
              <span>{$tr(messages.propertyName)}<RequiredMark /></span>
              <input
                required
                maxLength={200}
                value={d.name}
                onChange={(e) => update(i, { name: e.target.value })}
              />
            </label>
            <label>
              {$tr(messages.propertyType)}
              <select
                value={d.type}
                onChange={(e) =>
                  update(i, {
                    type: e.target.value as PropertyType,
                    ...(d.defaultMode === "childrenSum" && e.target.value !== "number"
                      ? { defaultMode: undefined } : {}),
                  })
                }
              >
                <option value="text">{$tr(messages.text)}</option>
                <option value="multiline">{$tr(messages.multilineTextField)}</option>
                <option value="number">{$tr(messages.number)}</option>
                <option value="select">{$tr(messages.allowedValues)}</option>
                <option value="tree">{$tr(messages.nestedProperty)}</option>
              </select>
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
          {d.type === "select" && (
            <label>
              <span>{$tr(messages.allowedValuesOnePerLine)}<RequiredMark /></span>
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
              {$tr(messages.defaultFill)}
              <select
                value={d.defaultMode || "none"}
                onChange={(e) =>
                  update(i, {
                    defaultMode:
                      e.target.value === "none"
                        ? undefined
                        : (e.target.value as PropertyDefinition["defaultMode"]),
                    defaultValue: "",
                    readOnly: false,
                    ...(e.target.value === "childrenSum" ? { translatable: false } : {}),
                  })
                }
              >
                <option value="none">{$tr(messages.noDefaultFill)}</option>
                <option value="constant">{$tr(messages.constantValue)}</option>
                <option value="expression">{$tr(messages.expressionFromOtherProperties)}</option>
                {d.type === "number" && <option value="childrenSum">{$tr(messages.sumOfChildValues)}</option>}
              </select>
            </label>
            {d.defaultMode === "constant" && (
              <label>
                {$tr(messages.defaultValue)}
                {d.type === "select" ? (
                  <select
                    value={d.defaultValue || ""}
                    onChange={(e) =>
                      update(i, { defaultValue: e.target.value })
                    }
                  >
                    <option value="">{$tr(messages.noValue)}</option>
                    {d.options.filter(Boolean).map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                ) : d.type === "multiline" ? (
                  <textarea rows={4} maxLength={10000} value={d.defaultValue || ""}
                    onChange={(e) => update(i, { defaultValue: e.target.value })} />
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
              <ExpressionInput
                label={$tr(messages.defaultValueExpression)}
                required
                value={d.defaultValue || ""}
                onChange={(defaultValue) => update(i, { defaultValue })}
                maxLength={2000}
                references={[
                  ...Object.entries(standardReferences).map(([key, token]) => ({ key, label: $tr(token) })),
                  ...definitionColumns(allDefinitions).filter((c) => c.definition.id !== d.id),
                ]}
              />
              <p className="muted">
                {$tr(
                  messages.useAndParenthesesForCalculationsAndWith,
                )}
              </p>
            </>
          )}
          {d.defaultMode === "childrenSum" && (
            <p className="muted">{$tr(messages.childSumExplanation)}</p>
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
            <p className="muted">
              {$tr(
                messages.editableValuesAreFilledInitiallyAndKeep,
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
        {$tr(level ? messages.addSharedSubproperty : messages.addTreeProperty)}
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
                messages.deletingADefinitionOrChangingItsType,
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
      <DataTranslationEditor disabled={!owned || busy}
        fields={definitionTranslationFields(draft)}
        read={(field, code) => {
          const definition = definitionColumns(draft).find((entry) => entry.definition.id === field.definitionId)?.definition;
          return definition ? definitionTranslationValue([{ ...definition, children: [] }], field.source, code) : "";
        }}
        apply={(edits) => setDraft((prior) => edits.reduce((schema, { field, code, value }) =>
          updateDefinitionTranslation(schema, field, code, value), prior))}>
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
          {$tr(messages.applyTreeProperties)}
        </button>
      )}
      </DataTranslationEditor>
    </form>
  );
}
