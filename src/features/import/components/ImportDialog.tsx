"use client";
import {CompactField,CompactFieldGroup} from "../../../shared/ui/CompactField";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../shared/ui/Dialog";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { selectableTreeTypes } from "../../../domain/trees/model";
import { useEffect, useId, useState } from "react";
import ImportLanguageTrigger from "./ImportLanguagesDialog";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import ImportDestination from "./ImportDestination";
import ImportOptions from "./ImportOptions";
import { Upload, Link2, Cloud } from "lucide-react";
import { isExternalFolder } from "../../../domain/external-sources/source-library";
import { useWorkspace } from "../../../workspace/context";
import {ImageAssignments} from "../../tree-editor/components/tree-settings/BulkImagesDialog";
import SourceExportImport from "../../external-sources/components/SourceExportImport";
import BulkPropertyUpdates from "../../tree-editor/components/tree-settings/BulkPropertyUpdates";

export default function ImportDialog() {
  const manualTextLabel = useId();
  const [classify,setClassify] = useState(true);
  const [semantic,setSemantic] = useState(false);
  const [sourceLibrary,setSourceLibrary]=useState(false);
  const [sourceFolder,setSourceFolder]=useState("");
  const { modal, $tr, newTree, setNewTree, types, typeName, busy, importFlow, user, capabilities, openChildModal, folders } = useWorkspace();
  const {
    importTarget,
    importMode="add",setImportMode,
    selectFile, previewExternalLinks, sharedFile, previewSharedFile,
    sharedBatch=[],updateSharedBatch,previewSharedBatch,
    importFormat,
    setImportFormat,
    fileRef,
    importProgress,
    importText,
    setImportText,
    allowLibraryZip,
  } = importFlow;
  const batchActive=sharedBatch.length>1;
  const linkSource=!batchActive&&importFormat==="externalLinks";
  const candidateFolders=(folders??[]).filter(f=>(!f.owner||f.owner===user?.id)&&isExternalFolder(f));
  const useSourceLibrary=linkSource&&importTarget==="new"&&sourceLibrary;
  const semanticAvailable=!!capabilities?.semanticClassificationEnabled&&user?.role==="admin"&&!user.must_change;
  const semanticConsentId=useId();
  useEffect(()=>{ if(modal!=="import"||!linkSource||!classify||!semanticAvailable) setSemantic(false); },[modal,linkSource,classify,semanticAvailable]);
  useEffect(()=>{if(modal!=="import") {setSourceLibrary(false);setSourceFolder("");}},[modal]);
  const pathFormat=importTarget==="current"&&(importFormat==="pathTable"||importFormat==="pathFiles");
  const pathMode=importMode==="replace"?"replace":"merge";
  function changeFormat(value:string){
    setImportFormat(value);
    if(value==="externalLinks")setImportMode?.("add");
    if((value==="pathTable"||value==="pathFiles")&&importMode==="add")setImportMode?.("merge");
  }
  function previewText() {
    return selectFile(
      new File([importText], $tr(messages.treeFromText) + ".txt", { type: "text/plain" }),
      true,
    );
  }
  return (
    modal === "import" && (
      <div>
        <div className="import-entry-fields">
        {!batchActive&&<CompactFieldGroup columns={2}>
        <CompactField label={$tr(messages.importSourceType)}>
          <FieldMenu value={linkSource?"externalLinks":"file"} onValueChange={value=>changeFormat(value==="externalLinks"?"externalLinks":"auto")}>
            <option value="file">{$tr(messages.importSourceFile)}</option>
            <option value="externalLinks">{$tr(messages.externalLinks)}</option>
          </FieldMenu>
        </CompactField>
        {!linkSource&&<CompactField label={$tr(messages.fileType)}>
              <FieldMenu
            value={importFormat}
            onValueChange={changeFormat}
          >
            <option value="auto">{$tr(messages.automatic)}</option>
            <option value="yaml">YAML / YML</option>
            <option value="json">JSON</option>
            <option value="txt">TXT</option>
            <option value="csv">CSV</option>
            <option value="tsv">TSV</option>
            <option value="pdf">PDF</option>
            <option value="image">JPG / PNG (OCR)</option>
            <option value="word">Word .docx</option>
            <option value="excel">Excel .xlsx</option>
            <option value="zip">ZIP</option>
            {importTarget==="current"&&<><option value="pathTable">{$tr(messages.importPathTable)}</option>
            <option value="pathFiles">{$tr(messages.importPathFiles)}</option></>}
          </FieldMenu>
        </CompactField>}
        </CompactFieldGroup>}
        <ImportDestination absolutePaths={pathFormat} externalLinks={linkSource} classify={classify} />
        {linkSource&&importTarget==="new"&&<label className="check-label"><input type="checkbox" checked={sourceLibrary} onChange={e=>setSourceLibrary(e.target.checked)}/>{$tr(messages.sourceLibraryRoute)}</label>}
        {useSourceLibrary&&candidateFolders.length>1&&<CompactField label={$tr(messages.sourceLibraryFolder)}><FieldMenu value={sourceFolder} onValueChange={setSourceFolder}><option value="">—</option>{candidateFolders.map(folder=><option key={folder.id} value={folder.id}>{folder.name} · {folder.id.slice(-8)}</option>)}</FieldMenu></CompactField>}
        {importTarget !== "current" && !useSourceLibrary && (
          <CompactField label={$tr(messages.treeType)}>
              <FieldMenu
              value={newTree.type}
              onValueChange={(fieldValue) => setNewTree({ ...newTree, type: fieldValue })}
            >
              {selectableTreeTypes(types).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.icon} {typeName(t)}
                </option>
              ))}
            </FieldMenu>
          </CompactField>
        )}
        </div>
        {batchActive?<div className="import-entry-fields" role="group" aria-label={$tr(messages.sharedMediaTitle)}>
          <p className="muted">{$tr(messages.sharedMediaHelp)}</p>
          {sharedBatch.map(row=><div key={row.file.id} className="import-entry-fields">
            <label className="check-label"><input type="checkbox" aria-label={$tr(messages.sharedMediaInclude)+": "+row.file.name} checked={row.selected} disabled={busy}
              onChange={event=>updateSharedBatch(row.file.id,{selected:event.target.checked})}/><bdi>{row.file.name}</bdi></label>
            <CompactField label={$tr(messages.name)}><input type="text" value={row.title} maxLength={200} disabled={busy||!row.selected}
              aria-label={$tr(messages.name)+": "+row.file.name} onChange={event=>updateSharedBatch(row.file.id,{title:event.target.value})}/></CompactField>
          </div>)}
          {importProgress&&<p role="status">{importProgress}</p>}
          <ActionButton className="button primary full" disabled={busy||!sharedBatch.some(row=>row.selected)||sharedBatch.some(row=>row.selected&&!row.title.trim())}
            onClick={()=>void previewSharedBatch()}><Upload size={17}/>{$tr(messages.sharedMediaPreview)}</ActionButton>
        </div>:importFormat==="externalLinks"?<>
          <label>
            <span>{$tr(messages.externalLinksInput)}</span>
            <textarea rows={5} value={importText} onChange={e=>setImportText(e.target.value)} dir="ltr" aria-label={$tr(messages.externalLinksInput)} />
          </label>
          <p className="muted">{$tr(messages.externalLinksMetadataUnavailable)}</p>
          <label className="check-label"><input type="checkbox" checked={classify} onChange={e=>setClassify(e.target.checked)} />{$tr(messages.externalLinksClassify)}</label>
          {semanticAvailable&&classify&&<>
            <label className="check-label"><input type="checkbox" checked={semantic} disabled={busy} aria-describedby={semanticConsentId} onChange={e=>setSemantic(e.target.checked)} />{$tr(messages.semanticClassification)}</label>
            <p className="muted" id={semanticConsentId}>{$tr(messages.semanticClassificationConsent)}</p>
          </>}
          {importProgress&&<p role="status">{importProgress}</p>}
          <ActionButton className="button primary full" disabled={busy||!importText.trim()||(useSourceLibrary&&candidateFolders.length>1&&!sourceFolder)} onClick={()=>{const useSemantic=semanticAvailable&&classify&&semantic;setSemantic(false);void previewExternalLinks(importText,false,classify,useSemantic,useSourceLibrary,sourceFolder||undefined);}}><Link2 size={17}/>{$tr(messages.externalLinksPreview)}</ActionButton>
          <SourceExportImport/>
          {user?.role==="admin"&&!user.must_change&&<ActionButton className="button full" disabled={busy} onClick={()=>openChildModal("googleSources")}><Cloud size={17}/>{$tr(messages.googleSources)}</ActionButton>}
        </>:pathFormat?importFormat==="pathFiles"?<ImageAssignments importMode={pathMode}/>:<BulkPropertyUpdates importMode={pathMode}/>:<>
        <div className="import-entry-fields">
        {sharedFile && <>
          <p><bdi>{sharedFile.name}</bdi></p>
          <ActionButton className="button primary full" disabled={busy} onClick={()=>void previewSharedFile()}>
            <Upload size={17} />{$tr(messages.sharedFilePreview)}
          </ActionButton>
        </>}
        <ActionButton
          className={"button full"+(sharedFile?"":" primary")}
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={17} />
          {$tr(messages.chooseFile)}
        </ActionButton>
        </div>
        {importProgress && <p role="status">{importProgress}</p>}
        {importFormat !== "zip" && (
          <>
            <h3 className="section-gap" id={manualTextLabel}>
              {$tr(messages.manualTextEntry)}
              <RequiredMark />
            </h3>
            <textarea
              aria-labelledby={manualTextLabel}
              aria-required="true"
              rows={6}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={$tr(messages.treeTitleNSectionNItem)}
            />
            <button
              className="button full"
              disabled={busy || !importText.trim()}
              onClick={previewText}
            >
              {$tr(messages.previewTextAsATree)}
            </button>
          </>
        )}
        {importFormat !== "zip" && <ImportLanguageTrigger text={importText} />}
        <DialogAdvancedToggle />
        <DialogAdvanced>
          <ImportOptions />
        </DialogAdvanced>
        </>}
      </div>
    )
  );
}
