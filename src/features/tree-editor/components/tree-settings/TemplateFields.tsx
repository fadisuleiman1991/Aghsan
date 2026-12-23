"use client";
import { isPropertyTree } from "../../../../domain/properties/property-tree";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { messages } from "../../../../shared/i18n/translations";
import { useRef, useState } from "react";
import { useWorkspace } from "../../../../workspace/context";
import { propertyTokens } from "../../../../domain/properties/template-fields";
import ExpressionInput, { type ExpressionInputControls } from "../../../../shared/ui/ExpressionInput";
import { fieldsWithParentKeys, groupedPropertyFields } from "../../property-field-tree";
import { PropertyFieldBranches } from "../../../../shared/ui/PropertyFieldBranches";
import { usePreferences } from "../../../preferences/preferences";
import { libraryArchiveMode } from "../../../library/archive-dialog-mode";
export default function TemplateFields({
  overrideKeys,
  overrideLabel,
}: { overrideKeys?: string[]; overrideLabel?: (key: string) => string } = {}) {
  const {
    $tr,
    exportOptions: o,
    setExportOptions: set,
    keys: standardKeys,
    tree,
    definitions,
    modal,
    archiveParentKeys,
    archiveLabels,
    label: standardLabel,
  } = useWorkspace();

  const { activeLanguage } = usePreferences();
  const keys = overrideKeys ?? standardKeys,
    label = overrideLabel ?? standardLabel;
  const [chosen, setChosen] = useState<string[]>([]),
    [separator, setSeparator] = useState(" | "),
    [customSeparator, setCustomSeparator] = useState(" / "),
    [withLabels, setWithLabels] = useState(false);
  const expression = useRef<ExpressionInputControls>(null);
  const customKeys = keys.filter((k) => k.startsWith("p:")),
    selected = chosen.filter((k) => customKeys.includes(k));
  const delimiter = separator === "custom" ? customSeparator : separator;
  const fields = [...new Set([...keys, "depth"])].map((key) => ({
    key, label: key === "depth" ? $tr(messages.depth) : label(key),
  }));
  // Archive keys can span multiple trees. Do not borrow the open tree's
  // unrelated schema if they were calculated from the library archive.
  const archive = libraryArchiveMode(modal);
  const schema = archive ? [] : definitions ?? tree?.propertyDefinitions ?? [];
  const customReferences = fields.filter(({ key }) => customKeys.includes(key));
  const managed = !archive && !!(tree?.id?.startsWith("system-") || isPropertyTree(tree));
  const customGroups = groupedPropertyFields(customReferences, schema, $tr, managed, activeLanguage);
  const customFields = archive && archiveParentKeys
    ? fieldsWithParentKeys(customReferences, archiveParentKeys, archiveLabels)
    : customGroups.flatMap(({ fields }) => fields);
  const groups = groupedPropertyFields(fields, schema, $tr, managed, activeLanguage)
    .map(group => archive && group.id === "custom" ? { ...group, fields: customFields } : group);
  return (
    <>
      <ExpressionInput
        ref={expression}
        label={$tr(messages.nodeTemplate)}
        className="export-template"
        value={o.template}
        onChange={(template) => set({ ...o, template })}
        referenceJoiner=" "
        references={fields}
        referenceGroups={groups}
      />
      <fieldset className="template-property-picker">
        <legend>{$tr(managed ? messages.tableColumnsTreeType : messages.selectedCustomProperties)}</legend>
        {customKeys.length ? (
          <>
            <div className="export-actions">
              <button type="button" className="button" onClick={() => setChosen([...customKeys])}>
                {$tr(messages.selectAll)}
              </button>
              <button
                type="button"
                className="button"
                disabled={!selected.length}
                onClick={() => setChosen([])}
              >
                {$tr(messages.clearSelection)}
              </button>
            </div>
            <div className="expression-reference-tree">
              <PropertyFieldBranches fields={customFields} disclosureLabel={(name) => $tr(messages.expandOrCollapse) + ": " + name}
                defaultOpen render={({ key }, name) => (
                  <label key={key} className="check-label">
                    <input type="checkbox" checked={selected.includes(key)}
                      onChange={(e) => setChosen(e.target.checked ? [...chosen, key] : chosen.filter((c) => c !== key))} />
                    <bdi>{name}</bdi>
                  </label>
                )} />
            </div>
            <div className="form-grid">
              <label>
                {$tr(messages.propertySeparator)}
                <FieldMenu
                  value={separator}
                  onValueChange={(fieldValue) => setSeparator(fieldValue)}
                >
                  <option value=" | "> | </option>
                  <option value="، ">،</option>
                  <option value="; ">;</option>
                  <option value=" ">{$tr(messages.space)}</option>
                  <option value={"\n"}>{$tr(messages.newLineWordPdf)}</option>
                  <option value="custom">{$tr(messages.customSeparator)}</option>
                </FieldMenu>
              </label>
              {separator === "custom" && (
                <label>
                  {$tr(messages.customSeparatorText)}
                  <input
                    value={customSeparator}
                    onChange={(e) => setCustomSeparator(e.target.value)}
                  />
                </label>
              )}
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                checked={withLabels}
                onChange={(e) => setWithLabels(e.target.checked)}
              />
              {$tr(messages.showPropertyNamesBeforeValues)}
            </label>
            <button
              className="button"
              type="button"
              disabled={!selected.length}
              onClick={() =>
                expression.current?.insert(
                  propertyTokens(
                    selected,
                    delimiter,
                    withLabels ? Object.fromEntries(selected.map((k) => [k, label(k)])) : undefined,
                  ),
                  delimiter,
                )
              }
            >
              {$tr(messages.insertSelectedProperties)}
            </button>
          </>
        ) : (
          <p className="muted">{$tr(messages.noCustomProperties)}</p>
        )}
      </fieldset>
    </>
  );
}
