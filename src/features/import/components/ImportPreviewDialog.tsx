"use client";
import ImportSafetyReport from "./ImportSafetyReport";
import { importApproved } from "../import-safety";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import { useEffect, useMemo, useState } from "react";
import { CompactField } from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { messages } from "../../../shared/i18n/translations";
import CountLabel from "../../../shared/ui/CountLabel";
import ConfirmationContent from "../../../shared/ui/ConfirmationContent";
import ImportDestination from "./ImportDestination";
import ImportOptions from "./ImportOptions";
import DataTranslationEditor from "../../../shared/ui/DataTranslationEditor";
import { inferDefinitions } from "../../../domain/properties/tree-properties";
import type { NameVariants } from "../../../domain/library/localized-library-name";
import {
  importTranslationFields,
  importTranslationKey,
  applyImportTranslations,
  readImportTranslation,
} from "../import-translations";
import { flatten } from "../../../domain/trees/model";
import { useWorkspace } from "../../../workspace/context";

export default function ImportPreviewDialog() {
  const { modal, importFlow } = useWorkspace();
  const { importNodes, importSource } = importFlow;
  if (modal === "importArchivePreview" && importFlow.archivePreview)
    return <LibraryArchivePreview />;
  if(modal==="importPreview"&&importFlow.sourceLibraryPreview)return <SourceLibraryPreview/>;
  if(modal==="importPreview"&&importSource?.imagePathRows)return <ImagePathPreview/>;
  if (modal === "importPreview" && importSource?.settingsOnly)
    return <SettingsOnlyPreview />;
  return modal === "importPreview" && (importNodes || importSource || importFlow.importIssues?.length) ? (
    <ImportPreviewContent />
  ) : null;
}

function ImagePathPreview(){
  const {tree,$tr,busy,importFlow}=useWorkspace();
  const {importSource,importPlan,importPlanError,importNodes,importProgress,importIssues=[],importValidationIssue,repairsApproved,setRepairsApproved,confirmImport}=importFlow;
  const issues=[...importIssues,...(importValidationIssue?[importValidationIssue]:[])];
  const rows=importPlan??[];
  return <>
    <p><bdi>{tree?.name}</bdi> · {$tr(messages.applicationSettingsMerge)}</p>
    <p>{importSource?.imagePathRows?.length??0} {$tr(messages.embeddedImageSWillBeUploadedOn)}</p>
    {importProgress&&<p role="status">{importProgress}</p>}
    <ImportSafetyReport issues={issues} approved={!!repairsApproved} onApprove={setRepairsApproved??(()=>{})} t={$tr} disabled={busy}/>
    {importPlanError&&<p role="alert" className="form-error">{$tr(importPlanError)}</p>}
    <div className="import-preview" aria-label={$tr(messages.bulkUpdatePreview)}>
      {rows.slice(0,200).map((row,index)=><div key={index}><strong>{$tr(messages.importPathUpdated)}</strong> <bdi>{row.path}</bdi>
        {row.changes.map((change,n)=><div key={n}><bdi>{$tr(change.field)}: {change.before||"—"} → {importSource?.archiveMedia?.[change.after]?.name??change.after}</bdi></div>)}</div>)}
      {rows.length>200&&<small>{$tr(messages.previewShowsTheFirst200NodesThe)}</small>}
    </div>
    <p role="status">{$tr(messages.bulkUpdateCount,rows.length,importSource?.imagePathRows?.length??0)}</p>
    <button className="button primary full" disabled={busy||!importNodes?.length||!rows.length||!!importPlanError||!importApproved(importIssues,!!repairsApproved)} onClick={()=>void confirmImport()}>{$tr(messages.applicationSettingsMerge)}</button>
  </>;
}

function SourceLibraryPreview(){
  const {$tr,busy,importFlow}=useWorkspace();
  const preview=importFlow.sourceLibraryPreview!;
  return <>
    <p><bdi>{preview.folderName}</bdi></p>
    {preview.groups.map(group=><section key={group.id} className="import-entry-fields">
      <strong><bdi>{group.source}</bdi></strong>
      <p className="muted">{$tr(group.existing?messages.sourceLibraryExisting:messages.newTree)} · {$tr(messages.assistantAdd)} {group.added} · {$tr(messages.sourceLibrarySkipped)} {group.skipped}</p>
      <ul>{group.paths.map((path,index)=><li key={index}><bdi>{path}</bdi>{group.folderPaths?.[index]&&<small> · {$tr(messages.externalSourceFolderPath)}: <bdi>{group.folderPaths[index]}</bdi></small>}</li>)}</ul>
    </section>)}
    <button className="button primary full" disabled={busy||!preview.groups.some(group=>group.added)} onClick={()=>void importFlow.confirmSourceLibraryImport()}>{$tr(messages.sourceLibraryConfirm)}</button>
  </>;
}

function TreeSettingsChoice({only = false}:{only?:boolean}) {
  const {$tr,busy,importFlow} = useWorkspace();
  const {settingsMode,setSettingsMode} = importFlow;
  return <>
    <CompactField label={$tr(messages.treeSettingsImportMode)}>
      <FieldMenu value={settingsMode} disabled={busy} onValueChange={value=>setSettingsMode(value as typeof settingsMode)}>
        {!only && <option value="ignore">{$tr(messages.treeSettingsIgnore)}</option>}
        <option value="replace">{$tr(messages.treeSettingsReplace)}</option>
        <option value="merge">{$tr(messages.treeSettingsMerge)}</option>
      </FieldMenu>
    </CompactField>
    <p className="service-note">{$tr(messages.importSafetySettingsSeparate)}</p>
  </>;
}
function SettingsOnlyPreview(){
  const {$tr,busy,importFlow,tree}=useWorkspace();
  return <>
    <p><bdi>{tree?.name}</bdi></p>
    <TreeSettingsChoice only/>
    <button className="button primary full" disabled={busy} onClick={()=>void importFlow.confirmImport()}>
      {$tr(messages.treeSettingsImportMode)}
    </button>
  </>;
}
/** Local-only object URLs: preview the exact selected image, then revoke it
 * when the review closes. Other media show their original file name. */
function SharedPreviewImage({file,name}:{file:File;name:string}) {
  const [url,setUrl]=useState("");
  useEffect(()=>{
    const source=URL.createObjectURL(file);
    setUrl(source);
    return ()=>URL.revokeObjectURL(source);
  },[file]);
  return url?<img className="import-preview-media" src={url} alt={name}/>:null;
}

function ImportPreviewContent() {
  const [entries, setEntries] = useState<Record<string, NameVariants>>({});
  const { tree, $tr, busy, importFlow } = useWorkspace();
  const {
    importTarget,
    importMode="add",importPlan,importPlanError,
    importParent,
    importSource,
    importImageCount,
    importNeedsPreview,
    refreshPreview,
    importNodes,
    importDefinitions,
    importName,
    importNameVariants,
    setImportName,
    confirmImport,
    importIssues=[],
    importValidationIssue,
    repairsApproved,
    setRepairsApproved,
  } = importFlow;
  const displayFileNames=(value:string)=>Object.entries(importSource?.archiveMedia??{}).reduce((text,[ref,file])=>text.replaceAll(ref,file.name),value);
  const allIssues=[...importIssues,...(importValidationIssue?[importValidationIssue]:[])];
  const allowed=importApproved(importIssues,!!repairsApproved);
  const definitions = useMemo(
    () => importDefinitions ?? inferDefinitions(importNodes || []),
    [importDefinitions, importNodes],
  );
  const nodesById = useMemo(
    () => new Map(importNodes?.map((node) => [node.id, node])),
    [importNodes],
  );
  const fields = useMemo(
    () =>
      importTranslationFields(
        importNodes || [],
        definitions,
        importTarget !== "current" ? importName : "",
        $tr,
      ),
    [importNodes, definitions, importTarget, importName, $tr],
  );
  function save() {
    if (!importNodes || !Object.keys(entries).length) return confirmImport();
    const translated = applyImportTranslations(nodesById, definitions, fields, entries);
    return confirmImport({
      ...translated,
      nameVariants: importNameVariants
        ? { ...importNameVariants, ...translated.nameVariants }
        : translated.nameVariants,
    });
  }
  return (
    <>
      <DataTranslationEditor
        fields={fields}
        disabled={busy || importNeedsPreview}
        read={(field, language) =>
          entries[importTranslationKey(field)]?.[language] ??
          (field.kind === "name"
            ? (importNameVariants?.[language] ?? "")
            : readImportTranslation(field, language, nodesById, definitions))
        }
        apply={(edits) =>
          setEntries((prior) => {
            const next = { ...prior };
            for (const { field, code, value } of edits) {
              const key = importTranslationKey(field);
              next[key] = { ...next[key], [code]: value.trim() };
            }
            return next;
          })
        }
      >
        <ImportDestination absolutePaths={!!importSource?.matchedPathUpdate} externalLinks={importFlow.importFormat==="externalLinks"} locked={importFlow.importFormat==="externalLinks"} />
        {importSource?.settings && <TreeSettingsChoice />}
        {!!importSource && (
          <button className="button full" disabled={busy} onClick={refreshPreview}>
            {$tr(messages.updatePreview)}
          </button>
        )}
        {importNeedsPreview && (
          <p role="status">{$tr(messages.updateThePreviewBeforeCreatingTheTree)}</p>
        )}
        {!!importImageCount && (
          <p>
            {importImageCount} {$tr(messages.embeddedImageSWillBeUploadedOn)}
          </p>
        )}
        {!!importFlow.sharedBatch?.length&&importSource?.archiveMedia&&<div className="import-preview" aria-label={$tr(messages.sharedMediaPreview)}>
          {importNodes?.map(node=>{
            const file=importSource.archiveMedia?.[node.image];
            return file?<div key={node.id} className="import-preview-media-row">
              {file.type.startsWith("image/")&&<SharedPreviewImage file={file} name={node.name}/>}
              <div><bdi>{node.name}</bdi><div className="muted"><bdi>{file.name}</bdi></div></div>
            </div>:null;
          })}
        </div>}
        {importTarget !== "current" && (
          <>
            <label>
              <span>
                {$tr(messages.treeName)}
                <RequiredMark />
              </span>
              <input value={importName} onChange={(e) => setImportName(e.target.value)} required />
            </label>
          </>
        )}
        <ImportSafetyReport issues={allIssues} approved={!!repairsApproved}
          onApprove={setRepairsApproved??(()=>{})} t={$tr} disabled={busy}/>
        {importPlanError&&<p role="alert" className="form-error">{$tr(importPlanError)}</p>}
        {importPlan&&<div className="import-preview" aria-label={$tr(messages.bulkUpdatePreview)}>
          {importPlan.filter(row=>!importSource?.matchedPathUpdate||row.action!=="keep").map(row=><div key={row.path}>
            <strong>{$tr(row.action==="add"?messages.assistantAdd:row.action==="update"?messages.importPathUpdated:messages.importModeUnchanged)}</strong> <bdi>{row.path}</bdi>
            {row.changes.map((change,index)=><div key={index}><bdi>{$tr(change.field)}: {displayFileNames(change.before)||"—"} → {displayFileNames(change.after)||"—"}</bdi></div>)}
          </div>)}
        </div>}
        {importPlan&&importSource?.matchedPathUpdate?
          <p role="status">{$tr(messages.bulkUpdateCount,importPlan.filter(row=>row.action==="update").length,importSource.records?.length??importPlan.length)}</p>:
          <p><CountLabel count={importPlan?importPlan.filter(row=>row.action!=="keep").length:importNodes?.length||0} label={$tr(messages.nodes)} /></p>}
        {!importPlan&&<div className="import-preview">
          {flatten(importNodes || [])
            .slice(0, 200)
            .map(({ node, depth }) => (
              <div key={node.id} style={{ paddingInlineStart: Math.min(depth, 20) * 16 }}>
                {node.kind === "category" ? "▣" : "•"} <bdi>{node.name}</bdi>
              </div>
            ))}
          {(importNodes?.length || 0) > 200 && (
            <small>{$tr(messages.previewShowsTheFirst200NodesThe)}</small>
          )}
        </div>}
        {importFlow.importFormat!=="externalLinks"&&<>
        <DialogAdvancedToggle />
        <DialogAdvanced>
          <ImportOptions />
        </DialogAdvanced>
        </>}
      </DataTranslationEditor>
      <button
        type="button"
        className="button primary full"
        disabled={
          busy || !allowed || !!importPlanError ||
          (importTarget !== "current" && !importName.trim()) ||
          (importTarget === "current" &&
            !!importParent &&
            tree?.nodes.find((n) => n.id === importParent)?.kind === "item" &&
            !!importNodes?.some((n) => !n.parentId && n.kind === "category")) ||
          importNeedsPreview ||
          (!importNodes?.length && !(importSource?.settings && importTarget === "new" && importNodes))
        }
        onClick={save}
      >
        {importTarget === "current"
          ? $tr(importMode==="merge"?messages.applicationSettingsMerge:importMode==="replace"?messages.applicationSettingsReplace:messages.insertIntoTree)
          : $tr(messages.createTreeFromData)}
      </button>
    </>
  );
}

function LibraryArchivePreview() {
  const { $tr, busy, importFlow, closeModal } = useWorkspace();
  const data = importFlow.archivePreview!;
  const folders = new Map(data.folders.map((f) => [f.id, f]));
  const folderPath = (id: string | null) => {
    const parts: string[] = [];
    for (let current = id; current; current = folders.get(current)?.parent ?? null)
      parts.unshift(folders.get(current)?.name ?? "");
    return parts.join(" / ");
  };
  return (
    <ConfirmationContent
      question={$tr(messages.libraryArchiveImportConfirm)}
      details={
        <>
          <p className="confirmation-detail">{$tr(messages.libraryArchiveImportHint)}</p>
          <p>
            <CountLabel count={data.folders.length} label={$tr(messages.folders)} /> ·{" "}
            <CountLabel count={data.trees.length} label={$tr(messages.libraryArchiveTrees)} />
          </p>
          {data.warnings.map((w) => (
            <p className="import-warning" key={w}>
              {$tr(w)}
            </p>
          ))}
          <ImportSafetyReport issues={data.issues??[]} approved={!!importFlow.repairsApproved}
            onApprove={importFlow.setRepairsApproved} t={$tr} disabled={busy}/>
          <div className="import-preview">
            {data.folders.map((f) => (
              <div key={f.id}>
                📁 <bdi>{folderPath(f.id)}</bdi>
              </div>
            ))}
            {data.trees.map((t, i) => (
              <div key={i}>
                <bdi>
                  {t.folder ? folderPath(t.folder) + " / " : ""}
                  {t.name}
                </bdi>
              </div>
            ))}
          </div>
        </>
      }
      confirmLabel={$tr(messages.libraryArchiveImportCopies)}
      cancelLabel={$tr(messages.cancel)}
      busy={busy}
      confirmDisabled={(!data.trees.length && !data.folders.length)||!importApproved(data.issues??[],!!importFlow.repairsApproved)}
      onConfirm={() => void importFlow.confirmLibraryImport()}
      onCancel={closeModal}
    />
  );
}
