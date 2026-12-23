"use client";
import { messages as m } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";
import FieldMenu from "../../../shared/ui/FieldMenu";
import RequiredMark from "../../../shared/ui/RequiredMark";
import NameField from "../../../shared/ui/NameField";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import DataTranslationEditor from "../../../shared/ui/DataTranslationEditor";
import {
  findTranslation,
  definitionTranslationFields,
  updateDefinitionTranslation,
} from "../../../domain/trees/manual-data-translations";
import { defaultNodeLevels, nodeLevelLabel } from "../../../domain/trees/node-levels";
import { canonicalPropertyType, propertyTypes, supportsPropertyExpression } from "../../../domain/properties/property-types";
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
  const optionsLabel = [m.text, m.multilineTextField, m.number, m.allowedValues, m.propertyHeadingOnly];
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
    <form onSubmit={submitNode}>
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
        <NameField
          label={$tr(m.propertyName)}
          autoFocus
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <label>
          {$tr(m.propertyType)}
          <FieldMenu
            value={type}
            disabled={busy}
            onValueChange={(value) =>
              update({
                [propertyMeta.type]: value,
                ...(value === "heading" ? {[propertyMeta.options]:"",[propertyMeta.defaultMode]:"",[propertyMeta.defaultValue]:"",[propertyMeta.required]:"no",[propertyMeta.readonly]:"no",[propertyMeta.translatable]:"no"} :
                ((value !== "number" && mode === "childrenSum") || (mode === "expression" && !supportsPropertyExpression(value))
                  ? { [propertyMeta.defaultMode]: "", [propertyMeta.defaultValue]: "", [propertyMeta.readonly]: "no" }
                  : {})),
              })
            }
          >
            {propertyTypes.map((key, i) => (
              <option key={key} value={key}>
                {$tr(optionsLabel[i])}
              </option>
            ))}
          </FieldMenu>
        </label>
        {!heading && <>
        {type === "select" && (
          <label>
            <span>
              {$tr(m.allowedValuesOnePerLine)}
              <RequiredMark />
            </span>
            <textarea
              required
              rows={3}
              value={get(propertyMeta.options)}
              onChange={(e) => update({ [propertyMeta.options]: e.target.value })}
            />
          </label>
        )}
        {check(propertyMeta.required, m.propertyRequiredValue)}
        <label>
          {$tr(m.defaultFill)}
          <FieldMenu
            value={mode}
            disabled={busy}
            onValueChange={(value) =>
              update({
                [propertyMeta.defaultMode]: value,
                [propertyMeta.defaultValue]: "",
                [propertyMeta.readonly]: "no",
                ...(value === "childrenSum" ? { [propertyMeta.translatable]: "no" } : {}),
              })
            }
          >
            <option value="">{$tr(m.noDefaultFill)}</option>
            <option value="constant">{$tr(m.constantValue)}</option>
            {(supportsPropertyExpression(type) || mode === "expression") && (
              <option value="expression" disabled={!supportsPropertyExpression(type)}>{$tr(m.defaultValueExpression)}</option>
            )}
            {type === "number" && <option value="childrenSum">{$tr(m.sumOfChildValues)}</option>}
          </FieldMenu>
        </label>
        {mode === "constant" && (
          <label>
            {$tr(m.defaultValue)}
            {type === "select" ? (
              <FieldMenu
                value={get(propertyMeta.defaultValue)}
                disabled={busy}
                onValueChange={(value) => update({ [propertyMeta.defaultValue]: value })}
              >
                <option value="">{$tr(m.noValue)}</option>
                {get(propertyMeta.options)
                  .split(/\r?\n/)
                  .map((option) => option.trim())
                  .filter(Boolean)
                  .map((option) => (
                    <option key={option} value={option}>
                      {findTranslation(draft.dataTranslations, option, activeLanguage) || option}
                    </option>
                  ))}
              </FieldMenu>
            ) : type === "multiline" ? (
              <textarea
                rows={4}
                maxLength={10000}
                disabled={busy}
                value={get(propertyMeta.defaultValue)}
                onChange={(e) => update({ [propertyMeta.defaultValue]: e.target.value })}
              />
            ) : (
              <input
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
          check(propertyMeta.readonly, m.readOnlyValueUpdatesAutomatically)}
        {viewSettings}
        </>}
        <DialogAdvancedToggle />
        <DialogAdvanced>
          <label>
            {$tr(m.propertyAppliesTo)}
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
          </label>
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
          {!heading && mode !== "childrenSum" && check(propertyMeta.translatable, m.propertyTreeTranslatable)}
        </DialogAdvanced>
        {nodeFormError && (
          <p role="alert" className="form-error">
            {nodeFormError}
          </p>
        )}
      </DataTranslationEditor>
      <button className="button primary full" disabled={busy}>
        {$tr(m.applyNode)}
      </button>
    </form>
  );
}
