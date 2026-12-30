"use client";
import {CompactField, CompactFieldGroup} from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { importFields, importTemplatePropertyReferences } from "../import-mapping";
import ExpressionInput from "../../../shared/ui/ExpressionInput";
import { usePreferences } from "../../preferences/preferences";
import { groupedPropertyFields } from "../../tree-editor/property-field-tree";
import { PropertyFieldBranch, PropertyFieldBranches } from "../../../shared/ui/PropertyFieldBranches";
import { importPropertyFieldTree } from "../import-field-tree";
export default function ImportOptions() {
  const { $tr, definitions, importFlow, tree } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const {
    importSettings: s,
    setImportSettings: set,
    importSource: source,
    importFormat,
    ocrLanguage,
    setOcrLanguage,
    forceOcr,
    setForceOcr,
    importTarget,
  } = importFlow;

  const labels: Record<string, string> = {
    name: $tr(messages.name),
    id: $tr(messages.id),
    parentId: $tr(messages.parentIdOrUniqueName),
    kind: $tr(messages.categoryOrItem),
    description: $tr(messages.description),
    color: $tr(messages.color),
    image: $tr(messages.image),
    depth: $tr(messages.depthWithoutParent),
  };
  const m = s.mapping;
  const sourcePropertyGroups = source ? [{id:"source",label:$tr(messages.properties),
    fields:importPropertyFieldTree(source.columns,source.definitions??[],[],activeLanguage)}] : [];
  const templateDefinitions = importTarget === "current" ? definitions ?? [] : [];
  const { references: customReferences, definitionKey } = importTemplatePropertyReferences(templateDefinitions, activeLanguage);
  const templateReferences = [
    { key: "name", label: labels.name },
    { key: "description", label: labels.description },
    { key: "color", label: labels.color },
    { key: "image", label: labels.image },
    { key: "props", label: $tr(messages.customProperties) },
    ...customReferences,
  ];
  const textSettings = !source || !source.columns.length;
  const showOcr = ["pdf", "image", "zip"].includes(importFormat) || !!source && ["pdf", "image"].includes(source.format);
  const showForceOcr = ["pdf", "zip"].includes(importFormat) || source?.format === "pdf";
  return (
    <div className="import-options">
      <CompactFieldGroup columns={2} className="import-format-fields">
        {textSettings && (
          <CompactField className="compact-numeric-field" label={$tr(messages.indentationSpacesTab)}>
            <input type="number" min="1" max="16" value={s.indent}
              onChange={e=>set({...s,indent:Math.min(16,Math.max(1,Number(e.target.value)||4))})}/>
          </CompactField>
        )}
        {(!source || source.format === "excel") && (
          <CompactField className="compact-numeric-field" label={$tr(messages.excelHeaderRow)}>
            <input type="number" min="1" max="1000" value={s.headerRow}
              onChange={e=>set({...s,headerRow:Math.min(1000,Math.max(1,Number(e.target.value)||1))})}/>
          </CompactField>
        )}
        {(!source || source.format === "pdf") && (
          <CompactField className="compact-numeric-field" label={$tr(messages.pdfHeadingFontSize0ToDisable)}>
            <input type="number" min="0" max="72" value={s.headingSize}
              onChange={e=>set({...s,headingSize:Math.min(72,Math.max(0,Number(e.target.value)||0))})}/>
          </CompactField>
        )}
        {(!source || source.format === "pdf") && (
          <CompactField className="compact-numeric-field" label={$tr(messages.pdfPageColumns)}>
            <FieldMenu value={s.documentColumns} onValueChange={fieldValue=>set({...s,documentColumns:Number(fieldValue)})}>
              {[1,2,3,4].map(n=><option key={n}>{n}</option>)}
            </FieldMenu>
          </CompactField>
        )}
        {showOcr && (
          <CompactField label={$tr(messages.ocrLanguage)}>
            <FieldMenu value={ocrLanguage} onValueChange={setOcrLanguage}>
              <option value="ara+eng">{$tr(messages.arabicEnglish)}</option>
              <option value="eng">{$tr(messages.english)}</option>
              <option value="deu+eng">{$tr(messages.germanEnglish)}</option>
            </FieldMenu>
          </CompactField>
        )}
        {showForceOcr && (
          <label className="check-label">
            <input type="checkbox" checked={forceOcr} onChange={e=>setForceOcr(e.target.checked)}/>
            {$tr(source?.format==="pdf"?messages.forcePdfOcr:messages.readEveryPdfPageVisuallyOcr)}
          </label>
        )}
      </CompactFieldGroup>
      {source?.metadata && (
        <label className="check-label">
          <input
            type="checkbox"
            checked={s.useMetadata}
            onChange={(e) => set({ ...s, useMetadata: e.target.checked })}
          />
          {$tr(messages.restoreSavedAghsanStructureAndProperties)}
        </label>
      )}
      {!!source?.columns.length && m && (
        <>
          <div className="property-field-selection import-field-mappings">
            {groupedPropertyFields(importFields.map(key => ({ key, label: labels[key] })), [], $tr)
              .filter(group => group.fields.length > 0).map(group => (
              <PropertyFieldBranch key={group.id} name={group.label} label={$tr(messages.expandOrCollapse) + group.label}
                row={<strong>{group.label}</strong>}>
                <PropertyFieldBranches fields={group.fields} depth={1} disclosureLabel={name => $tr(messages.expandOrCollapse) + name}
                  render={({ key: k }, name) => (
                    <label className="property-field-mapping-row">
                      <bdi>{name}</bdi>
                      <FieldMenu value={m[k]} aria-label={labels[k]}
                        propertyGroups={sourcePropertyGroups}
                        onValueChange={(fieldValue) => set({ ...s, useMetadata: false, mapping: { ...m, [k]: fieldValue } })}>
                        <option value="">{$tr(messages.notMapped)}</option>
                        {source.columns.map(c => <option key={c} value={c}>{c}</option>)}
                      </FieldMenu>
                    </label>
                  )} />
              </PropertyFieldBranch>
            ))}
          </div>
          <CompactField label={$tr(messages.valueMeaningCategory)}>
            <input
              value={m.categoryValue}
              onChange={(e) => set({ ...s, useMetadata: false, mapping: { ...m, categoryValue: e.target.value } })}
            />
          </CompactField>
          <div className="property-field-selection import-field-properties">
            <PropertyFieldBranch name={$tr(messages.fieldsImportedAsCustomProperties)}
              label={$tr(messages.expandOrCollapse) + $tr(messages.fieldsImportedAsCustomProperties)}
              row={<strong>{$tr(messages.fieldsImportedAsCustomProperties)}</strong>}>
              <PropertyFieldBranches fields={importPropertyFieldTree(source.columns, source.definitions ?? [], importFields.map(key => m[key]), activeLanguage)}
                depth={1} disclosureLabel={name => $tr(messages.expandOrCollapse) + name}
                render={({ key: c, label }, name) => (
                  <label className="check-label" title={label}>
                    <input type="checkbox" checked={m.properties.includes(c)}
                      onChange={(e) => set({ ...s, useMetadata: false, mapping: { ...m,
                        properties: e.target.checked ? [...m.properties, c] : m.properties.filter(k => k !== c),
                      } })} />
                    <bdi>{name}</bdi>
                  </label>
                )} />
            </PropertyFieldBranch>
          </div>
        </>
      )}
      {textSettings && (
            <ExpressionInput
              label={$tr(messages.fieldTemplateMatchExport)}
              savedUse={{treeId:tree?.id,mode:"import",keys:templateReferences.map(f=>f.key)}}
              className="property-expression-input import-field-template"
              rows={2}
              value={s.template}
              onChange={(template) => set({ ...s, template })}
              references={templateReferences}
              referenceGroups={groupedPropertyFields(templateReferences, templateDefinitions, $tr, false, activeLanguage, definitionKey)}
              referenceGroupLabel={$tr(messages.insertFieldIntoImportTemplate)}
              adjacentTokenSeparator=" | "
              placeholder="{{name}} | {{description}} | {{p:Property}}"
            />
      )}
      {source?.text && <pre className="import-sample">{source.text.slice(0, 1600)}</pre>}
    </div>
  );
}
