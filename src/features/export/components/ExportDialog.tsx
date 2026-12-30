"use client";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { isPropertyTree } from "../../../domain/properties/property-tree";
import {CompactField,CompactFieldGroup} from "../../../shared/ui/CompactField";
import ColorField from "../../../shared/ui/ColorField";
import BoundedNumberInput from "../../../shared/ui/BoundedNumberInput";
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
import {readGeneralRichExpressions} from "../../../domain/trees/rich-expressions";
import ExportColumnSettings, {exportColumnState} from "./ExportColumnSettings";
import { columnRegions } from "../../tree-editor/table-columns";
import { usePreferences } from "../../preferences/preferences";
import { groupedPropertyFields, fieldsWithParentKeys, selectablePropertyFields } from "../../tree-editor/property-field-tree";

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
    tableSettingsKeys, exportColumnKeys,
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
  const keys = archiveKeys??standardKeys;
  const label = (key: string) => archiveLabels?.[key] || standardLabel(key);
  const check = (
    key: "compact" | "pageNumbers" | "wordItemsBeforeCategories" | "balanceDocumentColumns" | "allowDocumentItemMerging" | "toc" | "rtl" | "excelStyled" | "sum",
    text: string,
  ) => (
    <label className={"check-label" + (key === "excelStyled" ? " export-app-colors" : "")}>
      <input
        type="checkbox"
        checked={key === "allowDocumentItemMerging" ? o[key] !== false : o[key] === true}
        disabled={key === "allowDocumentItemMerging" ? busy || o.balanceDocumentColumns !== true : undefined}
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
  const excelKeys = archive ? keys : [...new Set(exportColumnKeys ?? tableSettingsKeys ?? standardKeys)];
  const dataKeys = [...new Set([...exportFields,...excelKeys])];
  // Data selections include native structural fields alongside all permitted
  // presentation columns. "props" keeps the complete property hierarchy.
  const dataLabel=(key:string)=>key==="props"?$tr(messages.exportAllCustomProperties):names[key]||label(key);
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
  const excelGroups = fieldGroups(excelKeys,label);
  const dataGroups = fieldGroups(dataKeys.filter(key=>key!=="props"),dataLabel).map(group=>
    group.id===(appManaged?"treeType":"custom")?{...group,fields:[{
      key:"props",name:dataLabel("props"),label:dataLabel("props"),
      field:{key:"props",label:dataLabel("props")},children:[],
    },...group.fields]}:group);
  const excelLayout = exportColumnState(o,excelKeys,columns);
  const excelRegions = columnRegions(excelLayout,excelKeys,false);
  const [formatChoice,setFormatChoice]=useState("word");
  const [excelSection,setExcelSection]=useState<"categories"|"order"|"size">("categories");
  const [scope, setScope] = useState<ExportScope | "with-settings" | "settings-only">("all");
  const [sortExport, setSortExport] = useState(false);
  const [includeShortcuts, setIncludeShortcuts] = useState(true);
  useEffect(() => {
    setScope("all");
    setSortExport(false);
    setIncludeShortcuts(true);
    setFormatChoice("word");
    setExcelSection("categories");
  }, [modal]);
  const scopeLabels: Record<ExportScope | "with-settings" | "settings-only", string> = {
    all: messages.exportScopeAll,
    "with-settings": messages.treeExportWithSettings,
    "settings-only": messages.treeExportSettingsOnly,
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
  const portable = scope === "with-settings" || scope === "settings-only";
  const formats:ReadonlyArray<readonly [string,string]> = [
    ["word","Word"],["pdf","PDF"],["word-pdf","Word + PDF"],["txt","TXT"],["excel","Excel"],
    ["json","JSON"],["yaml","YAML"],...(archive||(!appManaged&&!isMetaTree(tree))?[["zip","ZIP"]] as const:[]),
  ];
  const format=portable?"json":formats.some(([id])=>id===formatChoice)?formatChoice:"word";
  const docFormat=["word","pdf","word-pdf"].includes(format);
  const templateFormat=docFormat||format==="txt";
  const structured=["json","yaml"].includes(format);
  const excel=format==="excel";
  const canExport = !busy && (portable?!!preferences.ready:!(
    excel&&!excelRegions.pinned.length&&!excelRegions.free.length ||
    structured&&!dataKeys.some(key=>o.fields.includes(key))
  ));
  const columnSettings = {options:o,change:set,selected:columns,changeSelected:setColumns};
  return (
    <div className="export-settings">
      {archive && <section className="export-scope-options" data-focus-group="export-scope" aria-label={$tr(messages.exportNodeScope)}>
        <CompactField label={$tr(messages.exportNodeScope)}><bdi>{$tr(archive.scope==="selected"?messages.exportSelectedTrees:messages.exportAllTrees)}</bdi></CompactField>
      </section>}
      {!archive&&<section className="export-scope-options" data-focus-group="export-scope" aria-label={$tr(messages.exportNodeScope)}>
        <CompactField label={$tr(messages.exportNodeScope)}>
          <FieldMenu aria-label={$tr(messages.exportNodeScope)} value={scope} onValueChange={value=>setScope(value as typeof scope)} disabled={busy}>
            {[...exportScopes, ...(!appManaged && !isMetaTree(tree) ? ["with-settings","settings-only"] as const : [])].map(value=><option key={value} value={value}>{$tr(scopeLabels[value])}</option>)}
          </FieldMenu>
        </CompactField>
      </section>}
      <section className="export-scope-options" data-focus-group="export-format" aria-label={$tr(messages.exportType)}>
        <CompactField label={$tr(messages.exportType)}>
          <FieldMenu aria-label={$tr(messages.exportType)} value={format} disabled={busy||portable} onValueChange={value=>{setFormatChoice(value);setExcelSection("categories");}}>
            {(portable?[["json","JSON"]] as const:formats).map(([id,title])=><option key={id} value={id}>{title}</option>)}
          </FieldMenu>
        </CompactField>
      </section>
      {!portable&&<section className="export-group" data-focus-group="export-general" aria-label={$tr(messages.formatGeneralSettings)}>
        <h3>{$tr(messages.formatGeneralSettings)}</h3>
        {format!=="zip"&&<DataLanguagePicker
          label={$tr(messages.exportLanguage)}
          placeholder={$tr(messages.exportOriginalLanguage)}
          value={o.dataLanguage || ""}
          onChange={(dataLanguage) => set({ ...o, dataLanguage })}
          disabled={busy}
        />}
        <label className="inline-preference-check">
          <input type="checkbox" checked={includeShortcuts} disabled={busy} onChange={(event) => setIncludeShortcuts(event.currentTarget.checked)} />
          <span>{$tr(messages.exportIncludeShortcuts)}</span>
        </label>
        {!archive&&canSortExport&&<label className="inline-preference-check">
          <input type="checkbox" checked={sortExport} disabled={busy} onChange={(event)=>setSortExport(event.currentTarget.checked)}/>
          <span>{$tr(messages.exportApplySort)}</span>
        </label>}
        {docFormat&&<>
          <CompactFieldGroup columns={2} className="export-document-format-fields">
            <CompactField label={$tr(messages.pageColumns)}>
              <FieldMenu
                value={o.pageColumns}
                onValueChange={(fieldValue) => set({ ...o, pageColumns: Number(fieldValue) })}
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </FieldMenu>
            </CompactField>
            <CompactField label={$tr(messages.font)}>
              <FieldMenu
                value={o.font}
                onValueChange={(fieldValue) => set({ ...o, font: fieldValue })}
              >
                {["Arial", "Tahoma", "Times New Roman"].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </FieldMenu>
            </CompactField>
            <CompactField label={$tr(messages.size)}>
              <BoundedNumberInput
                key={`${modal}:${tree?.id??"library"}`}
                min={8}
                max={32}
                value={o.size}
                onValueChange={size=>set(previous=>({...previous,size}))}
              />
            </CompactField>
            <CompactField label={$tr(messages.textColor)}>
              <ColorField
                value={o.color}
                onValueChange={(fieldValue) => set({ ...o, color: fieldValue })}
              />
            </CompactField>
            <CompactField label={$tr(messages.imagesInFiles)}>
              <FieldMenu
                value={o.imageMode}
                onValueChange={(fieldValue) =>
                  set({ ...o, imageMode: fieldValue as "link" | "icon" })
                }
              >
                <option value="link">{$tr(messages.linkDefault)}</option>
                <option value="icon">{$tr(messages.embeddedIcon)}</option>
              </FieldMenu>
            </CompactField>
            <CompactField label={$tr(messages.headingColor)}>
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
            </CompactField>
            {o.headingColor && (
              <CompactField label={$tr(messages.customHeadingColor)}>
                <ColorField
                  value={o.headingColor}
                  onValueChange={(fieldValue) => set({ ...o, headingColor: fieldValue })}
                />
              </CompactField>
            )}
          </CompactFieldGroup>
          <div className="check-grid">
            {check("compact", $tr(messages.narrowMarginsNormalByDefault))}
            {check("pageNumbers", $tr(messages.pageNumbers))}
            {check("toc", $tr(messages.tableOfContents))}
            {check("rtl", $tr(messages.rightToLeft))}
            {(!archive||format==="word"||format==="word-pdf")&&check("wordItemsBeforeCategories", $tr(messages.wordItemsBeforeCategories))}
            {check("balanceDocumentColumns", $tr(messages.balanceDocumentColumns))}
            {check("allowDocumentItemMerging", $tr(messages.allowDocumentItemMerging))}
          </div>
        </>}
        {format==="txt"&&<CompactField label={$tr(messages.imagesInFiles)}>
          <FieldMenu value={o.imageMode} onValueChange={(fieldValue)=>set({...o,imageMode:fieldValue as "link"|"icon"})}>
            <option value="link">{$tr(messages.linkDefault)}</option>
            <option value="icon">{$tr(messages.embeddedIcon)}</option>
          </FieldMenu>
        </CompactField>}
        {excel&&<div className="check-grid">
          {!archive&&check("wordItemsBeforeCategories",$tr(messages.wordItemsBeforeCategories))}
          {check("excelStyled",$tr(messages.lightThemeStylingUncheckForPlain))}
          {check("sum",$tr(messages.sumNumericColumns))}
        </div>}
      </section>}
      {!portable&&templateFormat&&<section className="export-group" data-focus-group="export-expression" aria-label={$tr(messages.savedContentTemplates)}>
        <h3>{$tr(messages.savedContentTemplates)}</h3>
        <TemplateFields overrideKeys={keys} overrideLabel={label} />
      </section>}
      {!portable&&excel&&<section className="export-group" data-focus-group="export-excel-columns" aria-label={$tr(messages.excelColumns)}>
        <CompactField label={$tr(messages.excelColumns)}>
          <FieldMenu aria-label={$tr(messages.excelColumns)} value={excelSection} onValueChange={v=>setExcelSection(v as typeof excelSection)} disabled={busy}>
            <option value="categories">{$tr(messages.tableColumnVisibilityOptions)}</option>
            <option value="order">{$tr(messages.tableColumnOrderOptions)}</option>
            <option value="size">{$tr(messages.tableColumnFormatOptions)}</option>
          </FieldMenu>
        </CompactField>
        <div data-export-field-tree="excel">
          <ExportColumnSettings {...columnSettings} keys={excelKeys} label={label} groups={excelGroups} section={excelSection} mode="excel"/>
        </div>
      </section>}
      {!portable&&structured&&<section className="export-group" data-focus-group="export-data-fields" aria-label={$tr(messages.tableColumnVisibilityOptions)}>
        <h3>{$tr(messages.tableColumnVisibilityOptions)}</h3>
        <p className="service-note">{$tr(messages.exportDataHelp)}</p>
        <div data-export-field-tree="data">
          <ExportColumnSettings {...columnSettings} keys={dataKeys} label={dataLabel} groups={dataGroups} section="categories" mode="data"/>
        </div>
      </section>}
      {!portable&&format!=="zip"&&<section
        className="export-group" data-focus-group="export-other" aria-label={$tr(messages.exportOtherOptions)}>
        <div className="export-default-actions">
          <button className="button" disabled={busy||!preferences.ready||/\{\{\s*expr:/.test(o.template)}
            title={/\{\{\s*expr:/.test(o.template)?$tr(messages.savedExpressionDefaultUnavailable):undefined}
            onClick={()=>{
              const generalIds=new Set(readGeneralRichExpressions(preferences.values??{}).map(def=>def.id));
              const defaults={...o,levelTemplates:undefined,excelColumns:undefined,richExpressionLibrary:undefined,
                expressionIds:o.expressionIds?.filter(id=>generalIds.has(id))};
              preferences.set("account:export", defaults);
              setNotice(messages.defaultExportSettingsSaved);
            }}>
            {$tr(messages.useTheseSettingsAsDefaultsForTrees)}
          </button>
        </div>
      </section>}
      <div className="export-format-actions" data-focus-group="export-submit">
        <ActionButton className="button primary" disabled={!canExport}
          onClick={()=>exportFile(format,scope,sortExport&&canSortExport,includeShortcuts)}>
          <FileDown />{$tr(messages.export)} · {formats.find(([id])=>id===format)?.[1]??"JSON"}
        </ActionButton>
        {preparedWord&&wordLink&&!archive&&<a className="button export-prepared-word" href={wordLink} download={preparedWord.name}><FileDown aria-hidden="true"/>{$tr(messages.downloadPreparedWord)}</a>}
      </div>
    </div>
  );
}
