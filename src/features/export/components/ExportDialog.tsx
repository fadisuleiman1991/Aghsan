"use client";
import { isPropertyTree } from "../../../domain/properties/property-tree";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import ColorField from "../../../shared/ui/ColorField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { messages } from "../../../shared/i18n/translations";
import DataLanguagePicker from "../../../shared/ui/DataLanguagePicker";
import ActionButton from "../../../shared/ui/ActionButton";
import TemplateFields from "../../tree-editor/components/tree-settings/TemplateFields";
import { FileDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useWorkspace } from "../../../workspace/context";
import { libraryArchiveMode } from "../../library/archive-dialog-mode";
import { exportScopes, type ExportScope } from "../export-scope";
import { exportFields } from "../export-data";
import { usePreferences } from "../../preferences/preferences";
import { groupedPropertyFields, fieldsWithParentKeys, selectablePropertyFields } from "../../tree-editor/property-field-tree";
import { PropertyFieldBranch, PropertyFieldBranches } from "../../../shared/ui/PropertyFieldBranches";
export default function ExportDialog() {
  const {
    $tr,
    preferences,
    setNotice,
    modal,
    exportOptions: o,
    setExportOptions: set,
    archiveKeys,
    keys: standardKeys,
    archiveLabels,
    archiveParentKeys,
    tree,
    definitions,
    columns,
    setColumns,
    label: standardLabel,
    busy,
    exportFile,
    preparedWord,
    canSortExport,
  } = useWorkspace();

  const { activeLanguage } = usePreferences();
  const keys = archiveKeys ?? standardKeys;
  const label = (key: string) => archiveLabels?.[key] || standardLabel(key);
  const check = (
    key: "compact" | "pageNumbers" | "toc" | "rtl" | "excelStyled" | "sum",
    text: string,
  ) => (
    <label className="check-label">
      <input
        type="checkbox"
        checked={o[key]}
        onChange={(e) => set({ ...o, [key]: e.target.checked })}
      />
      {text}
    </label>
  );
  const names: Record<string, string> = {
    id: $tr(messages.id),
    parentId: $tr(messages.parent),
    props: $tr(messages.customProperties),
    order: $tr(messages.order),
    done: $tr(messages.done),
    status: $tr(messages.taskStatusLabel),
    quiz: $tr(messages.quizType),
    quizPassMinimum: $tr(messages.quizPassMinimum),
    dataTranslations: $tr(messages.treeDataTranslations),
  };
  const archive = libraryArchiveMode(modal);
  const appManaged = !archive && ((tree?.id?.startsWith("system-") || isPropertyTree(tree)) ?? false);
  const fieldGroups = (fieldKeys: readonly string[], labelFor: (key:string)=>string) => {
    const groups = groupedPropertyFields(fieldKeys.map(key => ({ key, label: labelFor(key) })),
      archive ? [] : tree?.propertyDefinitions ?? definitions ?? [], $tr, appManaged, activeLanguage);
    // Archive metadata supplies actual parent field identities; do not infer
    // grouping by splitting a user-authored display name on punctuation.
    return archive && archiveParentKeys ? groups.map(group => ({
      ...group, fields: fieldsWithParentKeys(selectablePropertyFields(group.fields), archiveParentKeys, archiveLabels),
    })) : groups;
  };
  const excelGroups = fieldGroups(keys, label);
  const dataGroups = fieldGroups([...exportFields.filter(k => k !== "props"), ...keys.filter(k => k.startsWith("p:"))], k => names[k] || label(k));
  function dataField(k: string, name: string) {
    return <label className="check-label">
      <input type="checkbox" checked={o.fields.includes(k) || (k.startsWith("p:") && o.fields.includes("props"))}
        onChange={(e) => {
          let fields = o.fields;
          if (k.startsWith("p:") && fields.includes("props"))
            fields = [...fields.filter(c => c !== "props"), ...keys.filter(c => c.startsWith("p:"))];
          if (k === "props" && e.target.checked) fields = fields.filter(c => !c.startsWith("p:"));
          set({ ...o, fields: e.target.checked ? [...new Set([...fields, k])] : fields.filter(c => c !== k) });
        }} />
      <bdi>{name}</bdi>
    </label>;
  }
  const [scope, setScope] = useState<ExportScope>("all");
  const [sortExport, setSortExport] = useState(false);
  const [includeShortcuts, setIncludeShortcuts] = useState(true);
  useEffect(() => {
    setScope("all");
    setSortExport(false);
    setIncludeShortcuts(true);
  }, [modal]);
  const scopeLabels: Record<ExportScope, string> = {
    all: messages.exportScopeAll,
    filtered: messages.exportScopeFiltered,
    view: messages.exportScopeView,
    favorites: messages.exportScopeFavorites,
    selected: messages.exportScopeSelected,
  };
  const [wordLink, setWordLink] = useState("");
  useEffect(() => {
    if (!preparedWord || modal !== "export") {
      setWordLink("");
      return;
    }
    const url = URL.createObjectURL(preparedWord.blob);
    setWordLink(url);
    return () => URL.revokeObjectURL(url);
  }, [preparedWord, modal]);
  if (modal !== "export" && !archive) return null;
  const actions = (formats: ReadonlyArray<readonly [string, string]>) =>
    formats.map(([format, title]) => (
      <ActionButton
        className="button"
        key={format}
        disabled={
          busy ||
          (format === "excel" && !columns.some((k) => keys.includes(k))) ||
          (["json", "yaml"].includes(format) && !o.fields.length)
        }
        onClick={() => exportFile(format, scope, sortExport && canSortExport, includeShortcuts)}
      >
        <FileDown />
        {title}
      </ActionButton>
    ));
  return (
    <div className="export-settings">
      {archive && (
        <p className="service-note">
          {$tr(
            archive.scope === "selected" ? messages.exportSelectedTrees : messages.exportAllTrees,
          )}{" "}
          · ZIP
        </p>
      )}
      <section
        className="export-group"
        data-focus-group="export-scope"
        aria-label={$tr(messages.exportNodeScope)}
      >
        <div className="export-scope-options">
          {!archive && (
            <label>
              {$tr(messages.exportNodeScope)}
              <FieldMenu
                value={scope}
                onValueChange={(value) => setScope(value as ExportScope)}
                disabled={busy}
              >
                {exportScopes.map((value) => (
                  <option key={value} value={value}>
                    {$tr(scopeLabels[value])}
                  </option>
                ))}
              </FieldMenu>
            </label>
          )}
        </div>
      </section>
      <section
        className="export-group"
        data-focus-group="export-word"
        aria-labelledby="export-word-format"
      >
        <h3 id="export-word-format">Word / PDF / TXT</h3>
        <div className="export-actions">
          {actions([
            ["word", "Word"],
            ["pdf", "PDF"],
            ["word-pdf", "Word + PDF"],
            ["txt", "TXT"],
          ])}
          {preparedWord && wordLink && !archive && (
            <a className="button primary" href={wordLink} download={preparedWord.name}>
              <FileDown aria-hidden="true" />
              {$tr(messages.downloadPreparedWord)}
            </a>
          )}
        </div>
      </section>
      <section
        className="export-group"
        data-focus-group="export-excel"
        aria-labelledby="export-excel-format"
      >
        <h3 id="export-excel-format">Excel</h3>
        <div className="export-actions">{actions([["excel", "Excel"]])}</div>
      </section>
      <section
        className="export-group"
        data-focus-group="export-data"
        aria-labelledby="export-data-format"
      >
        <h3 id="export-data-format">JSON / YAML</h3>
        <div className="export-actions">
          {actions([
            ["json", "JSON"],
            ["yaml", "YAML"],
          ])}
        </div>
      </section>
      <DataLanguagePicker
        label={$tr(messages.exportLanguage)}
        placeholder={$tr(messages.exportOriginalLanguage)}
        value={o.dataLanguage || ""}
        onChange={(dataLanguage) => set({ ...o, dataLanguage })}
        disabled={busy}
      />
      <DialogAdvancedToggle />
      <DialogAdvanced>
        <label className="inline-preference-check">
          <input
            type="checkbox"
            checked={includeShortcuts}
            disabled={busy}
            onChange={(event) => setIncludeShortcuts(event.currentTarget.checked)}
          />
          <span>{$tr(messages.exportIncludeShortcuts)}</span>
        </label>
        {!archive && canSortExport && (
          <label className="inline-preference-check">
            <input
              type="checkbox"
              checked={sortExport}
              onChange={(event) => setSortExport(event.target.checked)}
            />
            <span>{$tr(messages.exportApplySort)}</span>
          </label>
        )}
      </DialogAdvanced>
      <DialogAdvanced>
        <section
          className="export-group"
          data-focus-group="export-advanced-word"
          aria-labelledby="export-advanced-word"
        >
          <h3 id="export-advanced-word">Word / PDF / TXT</h3>
          <TemplateFields overrideKeys={keys} overrideLabel={label} />
          <div className="form-grid three">
            <label>
              {$tr(messages.pageColumns)}
              <FieldMenu
                value={o.pageColumns}
                onValueChange={(fieldValue) => set({ ...o, pageColumns: Number(fieldValue) })}
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </FieldMenu>
            </label>
            <label>
              {$tr(messages.font)}
              <FieldMenu
                value={o.font}
                onValueChange={(fieldValue) => set({ ...o, font: fieldValue })}
              >
                {["Arial", "Tahoma", "Times New Roman"].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </FieldMenu>
            </label>
            <label>
              {$tr(messages.size)}
              <input
                type="number"
                min="8"
                max="32"
                value={o.size}
                onChange={(e) =>
                  set({
                    ...o,
                    size: Math.min(32, Math.max(8, Number(e.target.value) || 12)),
                  })
                }
              />
            </label>
            <label>
              {$tr(messages.textColor)}
              <ColorField
                value={o.color}
                onValueChange={(fieldValue) => set({ ...o, color: fieldValue })}
              />
            </label>
            <label>
              {$tr(messages.imagesInFiles)}
              <FieldMenu
                value={o.imageMode}
                onValueChange={(fieldValue) =>
                  set({ ...o, imageMode: fieldValue as "link" | "icon" })
                }
              >
                <option value="link">{$tr(messages.linkDefault)}</option>
                <option value="icon">{$tr(messages.embeddedIcon)}</option>
              </FieldMenu>
            </label>
          </div>
          <div className="form-grid">
            <label>
              {$tr(messages.headingColor)}
              <FieldMenu
                value={o.headingColor ? "custom" : "default"}
                onValueChange={(fieldValue) =>
                  set({
                    ...o,
                    headingColor: fieldValue === "default" ? "" : "#2e74b5",
                  })
                }
              >
                <option value="default">{$tr(messages.wordDefaultColor)}</option>
                <option value="custom">{$tr(messages.customColor)}</option>
              </FieldMenu>
            </label>
            {o.headingColor && (
              <label>
                {$tr(messages.customHeadingColor)}
                <ColorField
                  value={o.headingColor}
                  onValueChange={(fieldValue) => set({ ...o, headingColor: fieldValue })}
                />
              </label>
            )}
          </div>
          <div className="check-grid">
            {check("compact", $tr(messages.narrowMarginsNormalByDefault))}
            {check("pageNumbers", $tr(messages.pageNumbers))}
            {check("toc", $tr(messages.tableOfContents))}
            {check("rtl", $tr(messages.rightToLeft))}
          </div>
        </section>
      </DialogAdvanced>
      <DialogAdvanced>
        <section
          className="export-group"
          data-focus-group="export-advanced-excel"
          aria-labelledby="export-advanced-excel"
        >
          <h3 id="export-advanced-excel">Excel</h3>
          <div className="property-field-selection export-field-selection" data-export-field-tree="excel">
            {excelGroups.filter(group => group.fields.length > 0).map(group => (
              <PropertyFieldBranch key={group.id} name={group.label} label={$tr(messages.expandOrCollapse) + group.label}
                row={<strong>{group.label}</strong>}>
                <PropertyFieldBranches fields={group.fields} depth={1} disclosureLabel={name => $tr(messages.expandOrCollapse) + name}
                  render={({ key: k, label: fullLabel }, name) => (
                    <label className="check-label" title={fullLabel}>
                      <input type="checkbox" checked={columns.includes(k)} onChange={(e) =>
                        setColumns(e.target.checked ? [...columns, k] : columns.filter(c => c !== k))} />
                      <bdi>{name}</bdi>
                    </label>
                  )} />
              </PropertyFieldBranch>
            ))}
          </div>
          <div className="check-grid">
            {check("excelStyled", $tr(messages.lightThemeStylingUncheckForPlain))}
            {check("sum", $tr(messages.sumNumericColumns))}
          </div>
        </section>
      </DialogAdvanced>
      <DialogAdvanced>
        <section
          className="export-group"
          data-focus-group="export-advanced-data"
          aria-labelledby="export-advanced-data"
        >
          <h3 id="export-advanced-data">JSON / YAML</h3>
          <div className="property-field-selection export-field-selection" data-export-field-tree="data">
            {dataGroups.filter(group => group.fields.length > 0 || group.id === "custom").map(group => (
              <PropertyFieldBranch key={group.id} name={group.label} label={$tr(messages.expandOrCollapse) + group.label}
                row={group.id === "custom" ? dataField("props", names.props) : <strong>{group.label}</strong>}>
                {group.fields.length > 0 ? <PropertyFieldBranches fields={group.fields} depth={1}
                  disclosureLabel={name => $tr(messages.expandOrCollapse) + name}
                  render={({ key }, name) => dataField(key, name)} /> : undefined}
              </PropertyFieldBranch>
            ))}
          </div>
        </section>
      </DialogAdvanced>
      <DialogAdvanced>
        <section
          className="export-group"
          data-focus-group="export-other"
          aria-label={$tr(messages.exportOtherOptions)}
        >
          <div className="export-default-actions">
            <button
              className="button"
              disabled={!preferences.ready}
              onClick={() => {
                preferences.set("account:export", o);
                setNotice(messages.defaultExportSettingsSaved);
              }}
            >
              {$tr(messages.useTheseSettingsAsDefaultsForTrees)}
            </button>
          </div>
        </section>
      </DialogAdvanced>
    </div>
  );
}
