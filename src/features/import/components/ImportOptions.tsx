"use client";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { importFields } from "../import-mapping";
import ExpressionInput from "../../../shared/ui/ExpressionInput";
export default function ImportOptions() {
  const { $tr, definitions, importFlow } = useWorkspace();
  const {
    importSettings: s, setImportSettings: set, importSource: source,
    ocrLanguage, setOcrLanguage, forceOcr, setForceOcr, importTarget,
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
  const templateReferences = [
    { key: "name", label: labels.name },
    { key: "description", label: labels.description },
    { key: "color", label: labels.color },
    { key: "image", label: labels.image },
    { key: "props", label: $tr(messages.customProperties) },
    ...(importTarget === "current" ? definitions || [] : [])
      .filter(field => field.type !== "tree" && !field.readOnly && !/[{}\r\n]/.test(field.name))
      .map(field => ({ key: "p:" + field.name, label: field.name })),
  ];
  return (
    <details className="import-options" open={!!source}>
      <summary>{$tr(messages.importSettingsAndFieldMapping)}</summary>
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
          <div className="mapping-grid">
            {importFields.map((k) => (
              <label key={k}>
                {labels[k]}
                <FieldMenu
                  value={m[k]}
                  onValueChange={fieldValue => set({
                      ...s,
                      useMetadata: false,
                      mapping: { ...m, [k]: fieldValue },
                    })}
                >
                  <option value="">{$tr(messages.notMapped)}</option>
                  {source.columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </FieldMenu>
              </label>
            ))}
          </div>
          <label>
            {$tr(messages.valueMeaningCategory)}
            <input
              value={m.categoryValue}
              onChange={(e) =>
                set({
                  ...s,
                  useMetadata: false,
                  mapping: { ...m, categoryValue: e.target.value },
                })
              }
            />
          </label>
          <h4>{$tr(messages.fieldsImportedAsCustomProperties)}</h4>
          <div className="check-grid">
            {source.columns
              .filter((c) => !c.startsWith("__"))
              .map((c) => (
                <label key={c} className="check-label">
                  <input
                    type="checkbox"
                    checked={m.properties.includes(c)}
                    onChange={(e) =>
                      set({
                        ...s,
                        useMetadata: false,
                        mapping: {
                          ...m,
                          properties: e.target.checked
                            ? [...m.properties, c]
                            : m.properties.filter((k) => k !== c),
                        },
                      })
                    }
                  />
                  {c}
                </label>
              ))}
          </div>
        </>
      )}
      {source && ["pdf", "image"].includes(source.format) && (
        <div className="mapping-grid">
          <label>
            {$tr(messages.ocrLanguage)}
            <FieldMenu
              value={ocrLanguage}
              onValueChange={fieldValue => setOcrLanguage(fieldValue)}
            >
              <option value="ara+eng">{$tr(messages.arabicEnglish)}</option>
              <option value="eng">{$tr(messages.english)}</option>
              <option value="deu+eng">{$tr(messages.germanEnglish)}</option>
            </FieldMenu>
          </label>
          {source.format === "pdf" && (
            <label className="check-label">
              <input
                type="checkbox"
                checked={forceOcr}
                onChange={(e) => setForceOcr(e.target.checked)}
              />
              {$tr(messages.forcePdfOcr)}
            </label>
          )}
        </div>
      )}
      <div className="mapping-grid">
        {(!source || source.format === "excel") && (
          <label>
            {$tr(messages.excelHeaderRow)}
            <input
              type="number"
              min="1"
              max="1000"
              value={s.headerRow}
              onChange={(e) =>
                set({
                  ...s,
                  headerRow: Math.min(
                    1000,
                    Math.max(1, Number(e.target.value) || 1),
                  ),
                })
              }
            />
          </label>
        )}
        {(!source || source.format === "pdf") && (
          <label>
            {$tr(messages.pdfHeadingFontSize0ToDisable)}
            <input
              type="number"
              min="0"
              max="72"
              value={s.headingSize}
              onChange={(e) =>
                set({
                  ...s,
                  headingSize: Math.min(
                    72,
                    Math.max(0, Number(e.target.value) || 0),
                  ),
                })
              }
            />
          </label>
        )}
        {(!source || source.format === "pdf") && (
          <label>
            {$tr(messages.pdfPageColumns)}
            <FieldMenu
              value={s.documentColumns}
              onValueChange={fieldValue => set({ ...s, documentColumns: Number(fieldValue) })}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </FieldMenu>
          </label>
        )}
        {(!source || !source.columns.length) && (
          <>
            <ExpressionInput
              label={$tr(messages.fieldTemplateMatchExport)}
              className="property-expression-input import-field-template"
              rows={2}
              value={s.template}
              onChange={(template) => set({ ...s, template })}
              references={templateReferences}
              referenceGroupLabel={$tr(messages.insertFieldIntoImportTemplate)}
              adjacentTokenSeparator=" | "
              placeholder="{{name}} | {{description}} | {{p:Property}}"
            />
            <label>
              {$tr(messages.indentationSpacesTab)}
              <input
                type="number"
                min="1"
                max="16"
                value={s.indent}
                onChange={(e) =>
                  set({
                    ...s,
                    indent: Math.min(
                      16,
                      Math.max(1, Number(e.target.value) || 4),
                    ),
                  })
                }
              />
            </label>
          </>
        )}
      </div>
      {source?.text && (
        <pre className="import-sample">{source.text.slice(0, 1600)}</pre>
      )}
    </details>
  );
}
