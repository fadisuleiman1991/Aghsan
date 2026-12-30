"use client";
import { propertyTypeOptions } from "../../../shared/ui/PropertyTypeOptions";
import LinkPropertyInput from "../components/fields/LinkPropertyInput";
import DatePropertyInput from "../../../shared/ui/DatePropertyInput";
import {CompactField, CompactFieldGroup} from "../../../shared/ui/CompactField";
import { messages as m } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";
import FieldMenu from "../../../shared/ui/FieldMenu";
import AllowedValuesInput from "../../../shared/ui/AllowedValuesInput";
import NameField from "../../../shared/ui/NameField";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import DataTranslationEditor from "../../../shared/ui/DataTranslationEditor";
import {
  findTranslation,
  definitionTranslationFields,
  updateDefinitionTranslation,
} from "../../../domain/trees/manual-data-translations";
import { defaultNodeLevels, nodeLevelLabel } from "../../../domain/trees/node-levels";
import ChoiceTextInput from "../../../shared/ui/ChoiceTextInput";
import { canonicalPropertyType, duplicateAllowedValue, hasPropertyOptions, supportsPropertyExpression } from "../../../domain/properties/property-types";
import {
  propertyMeta,
  propertyTreeDefinitions,
  propertyDefinitionsFromTree,
  isProtectedPropertyRow,
  propertyViewMeta,
} from "../../../domain/properties/property-tree";
import type { PropertyDefinition } from "../../../domain/properties/tree-properties";
import { propertyFaceVariants, propertyPresentationFieldDisabled } from "./property-view-projection";
import PropertyViewToggle from "./PropertyViewToggle";
import PropertyDefaultExpressionInput from "../components/tree-settings/PropertyDefaultExpressionInput";

/** A normal node form for the special property-tree type. It edits exactly
 * the row's stored definition fields, not another parallel schema copy. */
export default function PropertyNodeDialog() {
  const {
    tree,
    propertySource,
    draft,
    setDraft,
    submitNode,
    nodeFormError,
    modal,
    busy,
    $tr,
    types,
    preferences,
  } = useWorkspace();
  const { activeLanguage } = usePreferences();
  if (modal !== "node" || !tree || !propertySource || !draft)
    return null;
  const fixed = !!isProtectedPropertyRow(draft);
  const quiz = types.find((t) => t.id === propertySource.type)?.semantics === "quiz";
  const definitions = propertyTreeDefinitions();
  const get = (id: string) => draft.props.find((p) => p.id === id)?.value || "";
  const update = (patch: Record<string, string>) =>
    setDraft(
      (old) =>
        old && {
          ...old,
          props: [
            ...old.props.filter((p) => !Object.hasOwn(patch, p.id)),
            ...Object.entries(patch).map(([id, value]) => ({
              id,
              name: definitions.find((d) => d.id === id)!.name,
              value,
              children: [],
            })),
          ],
        },
    );
  const type = String(canonicalPropertyType(get(propertyMeta.type) || (draft.kind === "category" ? "heading" : "text")));
  const heading = type === "heading";
  const duplicateOptions=hasPropertyOptions(type)&&duplicateAllowedValue(get(propertyMeta.options))!==undefined;
  const mode = get(propertyMeta.defaultMode);
  const levels = propertySource.nodeLevels ?? defaultNodeLevels;
  const selectedLevels = get(propertyMeta.levels).split(/\r?\n/).filter(Boolean);
  let originalDefinitions = propertySource.propertyDefinitions ?? [];
  try {
    originalDefinitions = propertyDefinitionsFromTree(tree, propertySource);
  } catch {}
  const translated: PropertyDefinition = {
    id: draft.id,
    name: draft.name,
    type: type as PropertyDefinition["type"],
    options: get(propertyMeta.options).split(/\r?\n/).filter(Boolean),
    children: [],
    defaultMode: (mode || undefined) as PropertyDefinition["defaultMode"],
    defaultValue: get(propertyMeta.defaultValue),
    dataTranslations: draft.dataTranslations,
    translatable: get(propertyMeta.translatable) === "yes",
  };
  const check = (id: string, label: string, disabled = false, defaultValue = false) => (
    <label className="check-label">
      <input
        type="checkbox"
        disabled={busy || disabled}
        checked={get(id) === "yes" || (!get(id) && defaultValue)}
        onChange={(event) => update({ [id]: event.target.checked ? "yes" : "no" })}
      />
      {$tr(label)}
    </label>
  );
  const propertyLabel = (id: string) => $tr(definitions.find((d) => d.id === id)!.name);
  const disabledFor = (id: string) => propertyPresentationFieldDisabled(propertySource, draft, preferences.values, quiz, id);
  const viewToggle = (id: string, defaultValue = false) => {
    const active = get(id) === "yes" || (!get(id) && defaultValue);
    return <PropertyViewToggle id={id} label={propertyLabel(id)} active={active}
      disabled={busy || disabledFor(id)}
      onToggle={() => update({ [id]: active ? "no" : "yes" })} />;
  };
  const order = (id: string) => (
    <input
      className="property-view-order"
      aria-label={propertyLabel(id)}
      title={propertyLabel(id)}
      type="number"
      min={1}
      step={1}
      disabled={busy || disabledFor(id)}
      value={get(id)}
      onChange={(e) => update({ [id]: e.target.value })}
    />
  );
  const viewSettings = (
    <div className="property-view-settings">
      <h3>{$tr(m.propertyViewSettings)}</h3>
      <div className="property-view-row" role="group" aria-label={$tr(m.table)}>
        <span>{$tr(m.table)}</span>
        {viewToggle(propertyViewMeta.tableVisible, true)}
        {viewToggle(propertyViewMeta.tablePinned)}
        {order(propertyViewMeta.tableOrder)}
      </div>
      {propertyFaceVariants.map((v) => {
        const label = propertyLabel(v.visible);
        return (
          <div className="property-view-row" role="group" aria-label={label} key={v.visible}>
            <span>{label}</span>
            {viewToggle(v.visible)}
            {viewToggle(v.name)}
            {order(v.order)}
          </div>
        );
      })}
    </div>
  );
  if (fixed)
    return (
      <form onSubmit={submitNode}>
        <strong>
          <bdi>{$tr(draft.name)}</bdi>
        </strong>
        {viewSettings}
        <button className="button primary full" disabled={busy}>
          {$tr(m.applyNode)}
        </button>
      </form>
    );
  return (
    <form onSubmit={event=>{if(duplicateOptions)event.preventDefault();else submitNode(event);}}>
      <DataTranslationEditor
        disabled={busy}
        fields={definitionTranslationFields([translated])}
        read={(field, code) => findTranslation(draft.dataTranslations, field.source, code) || ""}
        apply={(edits) =>
          setDraft((old) => {
            if (!old) return old;
            let next = translated;
            for (const edit of edits) {
              next = updateDefinitionTranslation([next], edit.field, edit.code, edit.value)[0];
            }
            return { ...old, dataTranslations: next.dataTranslations };
          })
        }
      >
        <CompactFieldGroup className="node-identity-fields property-definition-fields">
        <NameField
          label={$tr(m.propertyName)}
          autoFocus
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <CompactField label={$tr(m.propertyType)}>
          <FieldMenu
            value={type}
            disabled={busy}
            onValueChange={(value) =>
              update({
                [propertyMeta.type]: value,
                ...(value === "heading" ? {[propertyMeta.multiple]:"no"} : {}),
                ...(value === "file" ? {[propertyMeta.options]:"",[propertyMeta.defaultMode]:"",[propertyMeta.defaultValue]:"",[propertyMeta.readonly]:"no",[propertyMeta.translatable]:"no"} : (value === "date" || value === "link") ? {[propertyMeta.options]:"",[propertyMeta.defaultMode]:"",[propertyMeta.defaultValue]:"",[propertyMeta.readonly]:"no",[propertyMeta.translatable]:"no"} : value === "heading" ? {[propertyMeta.options]:"",[propertyMeta.defaultMode]:"",[propertyMeta.defaultValue]:"",[propertyMeta.required]:"no",[propertyMeta.readonly]:"no",[propertyMeta.translatable]:"no"} :
                ((value !== "number" && mode === "childrenSum") || (mode === "expression" && !supportsPropertyExpression(value))
                  ? { [propertyMeta.defaultMode]: "", [propertyMeta.defaultValue]: "", [propertyMeta.readonly]: "no" }
                  : {})),
              })
            }
          >
            {propertyTypeOptions($tr)}
          </FieldMenu>
        </CompactField>
        {!heading && <>
        {hasPropertyOptions(type) && (
          <AllowedValuesInput value={get(propertyMeta.options)} disabled={busy} t={$tr}
            onChange={value=>update({[propertyMeta.options]:value})}/>
        )}
        {check(propertyMeta.required, m.propertyRequiredValue)}
        {check(propertyMeta.multiple, m.propertyMultipleValues, mode === "childrenSum" || mode === "expression" || get(propertyMeta.readonly) === "yes")}
        {type !== "date" && type !== "file" && type !== "link" && mode !== "childrenSum" && check(propertyMeta.translatable, m.propertyTreeTranslatable)}
        {type !== "file" && <CompactField label={$tr(m.defaultFill)}>
          <FieldMenu
            value={mode}
            disabled={busy}
            onValueChange={(value) =>
              update({
                [propertyMeta.defaultMode]: value,
                [propertyMeta.defaultValue]: "",
                [propertyMeta.readonly]: "no",
                ...(value === "childrenSum" ? { [propertyMeta.translatable]: "no" } : {}),
                ...(value === "childrenSum" || value === "expression" ? {[propertyMeta.multiple]:"no"} : {}),
              })
            }
          >
            <option value="">{$tr(m.noDefaultFill)}</option>
            <option value="constant">{$tr(m.constantValue)}</option>
            {(supportsPropertyExpression(type) || mode === "expression") && (
              <option value="expression" disabled={!supportsPropertyExpression(type) || get(propertyMeta.multiple)==="yes"}>{$tr(type === "number" ? m.defaultValueFormula : m.defaultValueExpression)}</option>
            )}
            {type === "number" && <option value="childrenSum" disabled={get(propertyMeta.multiple)==="yes"}>{$tr(m.sumOfChildValues)}</option>}
          </FieldMenu>
        </CompactField>}
        {mode === "constant" && (type === "link" ? <div className="compact-field-group"><span>{$tr(m.defaultValue)}</span><LinkPropertyInput label={$tr(m.defaultValue)} value={get(propertyMeta.defaultValue)} disabled={busy} onChange={value=>update({[propertyMeta.defaultValue]:value})}/></div> :
          <label>
            {$tr(m.defaultValue)}
            {type === "date" ? <DatePropertyInput label={$tr(m.defaultValue)} value={get(propertyMeta.defaultValue)} disabled={busy} t={$tr} onValueChange={value=>update({[propertyMeta.defaultValue]:value})}/> : (type === "select" || type === "selectText") ? (
              <ChoiceTextInput disabled={busy} value={get(propertyMeta.defaultValue)}
                allowFreeText={type === "selectText"}
                options={get(propertyMeta.options).split(/\r?\n/).map(v=>v.trim()).filter(Boolean)}
                optionLabels={Object.fromEntries(get(propertyMeta.options).split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(v=>[v,findTranslation(draft.dataTranslations,v,activeLanguage)||v]))}
                onValueChange={value=>update({[propertyMeta.defaultValue]:value})}/>
            ) : type === "multiline" ? (
              <textarea
                dir="auto"
                rows={4}
                maxLength={10000}
                disabled={busy}
                value={get(propertyMeta.defaultValue)}
                onChange={(e) => update({ [propertyMeta.defaultValue]: e.target.value })}
              />
            ) : (
              <input
                dir={type === "number" ? "ltr" : "auto"}
                type={type === "number" ? "number" : "text"}
                step={type === "number" ? "any" : undefined}
                maxLength={10000}
                disabled={busy}
                value={get(propertyMeta.defaultValue)}
                onChange={(e) => update({ [propertyMeta.defaultValue]: e.target.value })}
              />
            )}
          </label>
        )}
        {mode === "expression" && !supportsPropertyExpression(type) && <p className="action-hint">{$tr(m.unsupportedPropertyExpressionType)}</p>}
        {mode === "expression" && (
          <PropertyDefaultExpressionInput
            definitionId={draft.id}
            definitionType={type as PropertyDefinition["type"]}
            definitions={originalDefinitions}
            value={get(propertyMeta.defaultValue)}
            onChange={(value) => update({ [propertyMeta.defaultValue]: value })}
          />
        )}
        {(mode === "constant" || mode === "expression") &&
          check(propertyMeta.readonly, m.readOnlyValueUpdatesAutomatically, get(propertyMeta.multiple)==="yes")}
        </>}
          <CompactField label={$tr(m.propertyAppliesTo)}>
            <FieldMenu
              value={selectedLevels.length ? "selected" : "all"}
              onValueChange={(value) =>
                update({
                  [propertyMeta.levels]: value === "all" ? "" : levels.map((l) => l.id).join("\n"),
                })
              }
            >
              <option value="all">{$tr(m.propertyAllLevels)}</option>
              <option value="selected">{$tr(m.nodeLevels)}</option>
            </FieldMenu>
          </CompactField>
          {selectedLevels.length > 0 && (
            <fieldset>
              <legend>{$tr(m.nodeLevels)}</legend>
              {levels.map((l) => (
                <label key={l.id} className="check-label">
                  <input
                    type="checkbox"
                    checked={selectedLevels.includes(l.id)}
                    onChange={(e) => {
                      const values = e.target.checked
                        ? [...selectedLevels, l.id]
                        : selectedLevels.filter((x) => x !== l.id);
                      update({ [propertyMeta.levels]: values.join("\n") });
                    }}
                  />
                  {nodeLevelLabel(l, activeLanguage) ||
                    $tr(l.id === "category" ? m.category : m.item)}
                </label>
              ))}
            </fieldset>
          )}
        </CompactFieldGroup>
        {!heading && <>
          <DialogAdvancedToggle />
          <DialogAdvanced>{viewSettings}</DialogAdvanced>
        </>}
        {nodeFormError && (
          <p role="alert" className="form-error">
            {nodeFormError}
          </p>
        )}
      </DataTranslationEditor>
      <button className="button primary full" disabled={busy||duplicateOptions}>
        {$tr(m.applyNode)}
      </button>
    </form>
  );
}
