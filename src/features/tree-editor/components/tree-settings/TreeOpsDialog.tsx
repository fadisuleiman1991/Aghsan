"use client";
import { useState,useRef,useEffect } from "react";
import DuplicateArchivePanel from "./DuplicateArchivePanel";
import TreeTypeChangePreview from "./TreeTypeChangePreview";
import { previewTypeChange } from "../../../../domain/trees/type-change-impact";
import type { Tree } from "../../../../domain/trees/model";
import ModerationControls from "../../../accounts/components/ModerationControls";
import { canArchiveDuplicateLinks } from "../../../../domain/external-sources/duplicate-archive";
import ProgressiveClassificationPreview from "./ProgressiveClassificationPreview";
import { canProgressivelyClassify,previewProgressiveClassification,confirmProgressiveClassification,type ProgressivePreview } from "../../../../domain/external-sources/progressive-classification";
import {CompactField} from "../../../../shared/ui/CompactField";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import ColorField from "../../../../shared/ui/ColorField";
import { useAppPrompts } from "../../../../shared/ui/AppPrompts";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { selectableTreeTypes } from "../../../../domain/trees/model";
import { propertyTreeBackLabel, typePropertySourceId } from "../../../../domain/properties/property-tree";
import { messages } from "../../../../shared/i18n/translations";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import ActionButton from "../../../../shared/ui/ActionButton";
import {
  ArrowLeft,
  Archive,
  ArchiveRestore,
  RotateCcw,
  ClipboardPaste,
  ArrowLeftRight,
  Ellipsis,
  Copy,
  FileDown,
  Folder,
  Palette,
  Globe,
  History,
  ListTree,
  Link2,
  MessageSquare,
  Lock,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../../workspace/context";
import CardExpressionControl from "../toolbar/CardExpressionControl";
import {currentViewExportState} from "../toolbar/ViewFormatControl";
import {useCurrentNodeOperations} from "../../hooks/useTreeCommandActions";
import ShareTreeButton from "./ShareTreeButton";
import {currentLibraryTreeMovementAvailable} from "../node-actions/BranchMovement";
import {validTreeAddressId} from "../../../../workspace/navigation/tree-address";

export default function TreeOpsDialog({onExportCurrentView}:{onExportCurrentView?:()=>void}={}) {
  const { confirmAction } = useAppPrompts();
  const w=useWorkspace();
  const {
    activeType,
    types,
    typeName,
    resetTreePreferences,
    clearDeletedTreeDrafts,
    trees,
    moveLibraryItem,
    busy,
    modal,
    startImport,
    setChatPlan,
    tree,
    setModal,
    openChildModal,
    saveAs,saveAsType,preferences,filterSession,taskCollaboration,
    filters,tableSettingsSort,searchOptions,
    $tr,
    owned,
    canEdit,
    setTree,
    setDirty,
    folders,
    clipboard,
    paste,
    scope,
    user,
    visibility,
    folderRequest,
    run,
    workspace,
    propertySource,
    returnToPropertySource,
    deleteTreeType,
    commit,language,setNotice,
  } = w;
  const { shows } = useInterfaceProfile();
  const currentNodeOperations=useCurrentNodeOperations();
  const nodeOperationsAction=<ActionButton disabled={currentNodeOperations.disabled} onClick={currentNodeOperations.run}>
    <Ellipsis size={18}/>{$tr(messages.nodeOperations)}
  </ActionButton>;
  const directExport=currentViewExportState(w,shows("transfer"));
  const directExportAction=onExportCurrentView&&directExport.available&&<ActionButton disabled={directExport.disabled} onClick={onExportCurrentView}>
    <FileDown size={18}/>{$tr(messages.exportCurrentViewAction)}
  </ActionButton>;
  const archived = trees?.find((item) => item.id === tree?.id)?.archived === 1;
  const [duplicateArchive,setDuplicateArchive]=useState(false);
  const [classificationPreview,setClassificationPreview]=useState<ProgressivePreview|null>(null);
  const [typeReview,setTypeReview]=useState<{snapshot:Tree;target:string;userId:string|undefined;targetSchemaVersion?:number;targetSemantics?:string}|null>(null);
  const settingsReady=!!preferences?.ready&&(user?.id?preferences.owner===user.id:preferences.owner==null);
  const latest=useRef({tree,user,owned,canEdit,modal,archived,types,busy,settingsReady});
  latest.current={tree,user,owned,canEdit,modal,archived,types,busy,settingsReady};
  const typeStillCurrent=(review:NonNullable<typeof typeReview>)=>{
    const current=latest.current;
    const target=selectableTreeTypes(current.types,review.snapshot.type).find(t=>t.id===review.target);
    return current.tree===review.snapshot&&current.user?.id===review.userId&&current.owned&&current.canEdit&&current.modal==="treeOps"&&
      !!target&&target.semantics===review.targetSemantics&&
      ("schemaVersion" in target?target.schemaVersion:undefined)===review.targetSchemaVersion;
  };
  useEffect(()=>setTypeReview(null),[tree?.id,modal]);
  function reviewType(targetId:string){
    if(!tree||busy||!owned||!canEdit)return;
    const target=selectableTreeTypes(types,tree.type).find(t=>t.id===targetId);
    if(!target||target.id===tree.type){setTypeReview(null);return;}
    setTypeReview({snapshot:tree,target:target.id,userId:user?.id,targetSemantics:target.semantics,
      targetSchemaVersion:"schemaVersion" in target?Number(target.schemaVersion):undefined});
  }
  function applyTypeReview(){
    if(!typeReview||latest.current.busy||!latest.current.settingsReady||!typeStillCurrent(typeReview))return;
    setTree({...typeReview.snapshot,type:typeReview.target});setDirty(true);setTypeReview(null);
    setNotice?.(messages.treeTypeChangeStaged);
  }
  async function copyTypeReview(){
    if(!typeReview||latest.current.busy||!typeStillCurrent(typeReview)||!saveAsType)return;
    const review=typeReview;
    if(await saveAsType(review.target,review.snapshot))setTypeReview(state=>state===review?null:state);
  }
  useEffect(()=>{setClassificationPreview(null);setDuplicateArchive(false);},[tree?.id,modal]);
  const mayClassify=owned&&canEdit&&!archived&&canProgressivelyClassify(tree,user?.id);
  async function prepareClassification(){
    if(!tree||!user||!mayClassify)return;
    const snapshot=tree;
    setClassificationPreview(null);
    await run(async()=>{
      const proposal=await previewProgressiveClassification(snapshot,user.id,language);
      if(latest.current.tree!==snapshot||latest.current.modal!=="treeOps"||!latest.current.owned||!latest.current.canEdit||latest.current.archived)throw Error(messages.progressiveClassificationStale);
      setClassificationPreview(proposal);
    });
  }
  async function confirmClassification(){
    if(!tree||!user||!mayClassify||!classificationPreview)return;
    const snapshot=tree;
    await run(async()=>{
      const nodes=await confirmProgressiveClassification(snapshot,user.id,classificationPreview);
      if(latest.current.tree!==snapshot||latest.current.modal!=="treeOps"||latest.current.user?.id!==user.id||!latest.current.owned||!latest.current.canEdit||latest.current.archived)throw Error(messages.progressiveClassificationStale);
      if(!commit(nodes))return;
      setClassificationPreview(null);
      setNotice(messages.progressiveClassificationApplied);
    });
  }
  const meta = isMetaTree(tree);
  const managedTypeId = propertySource ? typePropertySourceId(propertySource.id) : null;
  if (modal === "treeOps" && propertySource)
    return (
      <div className="operation-menu embedded tree-operations-menu">
        <ActionButton disabled={busy} onClick={returnToPropertySource}>
          <ArrowLeft size={18} className="property-tree-return-icon" />
          {$tr(propertyTreeBackLabel(propertySource))}
        </ActionButton>
        <ActionButton disabled={busy} onClick={() => openChildModal("export")}>
          <FileDown size={18} />
          {$tr(messages.export)}
        </ActionButton>
        {directExportAction}
        {nodeOperationsAction}
        <ActionButton disabled={!owned || busy} onClick={resetTreePreferences}>
          <RotateCcw size={18} />
          {$tr(messages.restoreThisTreeSDefaultSettings)}
        </ActionButton>
        {managedTypeId && owned && canEdit && <ActionButton className="danger" disabled={busy} onClick={()=>deleteTreeType(managedTypeId)}>
          <Trash2 size={18}/>{$tr(messages.deleteTreeType)}
        </ActionButton>}
      </div>
    );
  return (
    modal === "treeOps" &&
    tree && (
      <div className="operation-menu embedded tree-operations-menu">
        <div
          className="operation-group"
          data-focus-group="tree-data"
          role="group"
          aria-label={$tr(messages.editData)}
        >
          {nodeOperationsAction}
          {owned && !meta && (
            <CompactField label={$tr(messages.treeType)} leadingIcon={<ListTree />}>
              <FieldMenu
                aria-label={$tr(messages.treeType)}
                disabled={busy||!canEdit}
                value={tree.type}
                onValueChange={reviewType}
              >
                {!types.some((t) => t.id === tree.type) && (
                  <option value={tree.type} disabled>
                    {$tr(messages.treeTypeNotFound)}
                  </option>
                )}
                {selectableTreeTypes(types, tree.type).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.icon} {typeName(t)}
                  </option>
                ))}
              </FieldMenu>
            </CompactField>
          )}
          {owned&&!meta&&typeReview&&<TreeTypeChangePreview
            impact={previewTypeChange(typeReview.snapshot,types,typeReview.target,{
              values:settingsReady?preferences.values:{},
              filter:filterSession?.forTree(tree.id)??{filters,sort:tableSettingsSort,searchOptions},
              task:taskCollaboration?.data,
            })}
            sourceName={types.find(t=>t.id===typeReview.snapshot.type)?typeName(types.find(t=>t.id===typeReview.snapshot.type)!):typeReview.snapshot.type}
            targetName={types.find(t=>t.id===typeReview.target)?typeName(types.find(t=>t.id===typeReview.target)!):typeReview.target}
            settingsReady={settingsReady}
            t={$tr} busy={busy} stale={!typeStillCurrent(typeReview)} cancel={()=>setTypeReview(null)}
            copy={()=>void copyTypeReview()} apply={applyTypeReview}/>}
          {owned && (
            <CompactField label={$tr(messages.treeColor)} leadingIcon={<Palette />}>
              <ColorField
                aria-label={$tr(messages.treeColor)}
                disabled={busy}
                value={tree.color || activeType.color}
                onValueChange={(fieldValue) => {
                  setTree({ ...tree, color: fieldValue });
                  setDirty(true);
                }}
              />
            </CompactField>
          )}
          {owned && !meta && (
            <CompactField label={$tr(messages.treeFolder)} leadingIcon={<Folder />}>
              <FieldMenu
                value={tree.folder || ""}
                onValueChange={(fieldValue) => {
                  setTree({ ...tree, folder: fieldValue || null });
                  setDirty(true);
                }}
              >
                <option value="">{$tr(messages.mainLibrary)}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    <bdi>{f.name}</bdi>
                  </option>
                ))}
              </FieldMenu>
            </CompactField>
          )}
          {!owned && tree.visibility === "public" && user && !user.must_change && (
            <CompactField label={$tr(messages.treeFolder)} leadingIcon={<Folder />}>
              <FieldMenu
                disabled={busy}
                value={trees.find((t) => t.id === tree.id)?.folder || ""}
                onValueChange={(fieldValue) =>
                  void moveLibraryItem({ kind: "tree", id: tree.id }, fieldValue || null)
                }
              >
                <option value="">{$tr(messages.mainLibrary)}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </FieldMenu>
            </CompactField>
          )}
          {currentLibraryTreeMovementAvailable(w)&&<ActionButton disabled={busy} onClick={()=>openChildModal("libraryTreeMovement")}><ArrowLeftRight size={18}/>{$tr(messages.libraryTreeMovement)}</ActionButton>}
          {owned && !meta && (
            <ActionButton onClick={() => openChildModal("treeName")}>
              <Pencil />
              {$tr(messages.rename)}
            </ActionButton>
          )}
        </div>
        <div
          className="operation-group"
          data-focus-group="tree-save"
          role="group"
          aria-label={$tr(messages.copyAndMove)}
        >
          <ActionButton
            disabled={meta}
            onClick={() => {
              saveAs();
            }}
          >
            <Copy />
            {$tr(messages.saveAsPrivateCopy)}
          </ActionButton>
          <ActionButton
            disabled={meta}
            onClick={() => {
              saveAs(true);
            }}
          >
            <Save />
            {$tr(messages.saveACopyUsingCurrentFilters)}
          </ActionButton>
          {canEdit && clipboard && (
            <ActionButton
              onClick={() => {
                paste(scope);
                setModal(null);
              }}
            >
              <ClipboardPaste />
              {$tr(messages.pasteAtCurrentLevel)}
            </ActionButton>
          )}
        </div>
        {(shows("transfer") || (shows("expressions")&&!meta)) && (
          <div
            className="operation-group"
            data-focus-group="tree-transfer"
            role="group"
            aria-label={$tr(shows("transfer")?messages.importAndExport:messages.treeRichExpressions)}
          >
            {shows("transfer")&&<>
            <ActionButton disabled={!owned} onClick={() => startImport(!meta)}>
              <Upload />
              {$tr(messages.import)}
            </ActionButton>
            <ActionButton onClick={() => openChildModal(meta ? "exportScope" : "export")}>
              <FileDown />
              {$tr(messages.export)}
            </ActionButton>
            {directExportAction}
            </>}

            {!meta&&<CardExpressionControl scope="tree"/>}
            {shows("transfer")&&<>
            {mayClassify&&!archived&&<ActionButton disabled={busy} onClick={()=>{setDuplicateArchive(false);void prepareClassification();}}>
              <ListTree size={18}/>{$tr(messages.progressiveClassification)}
            </ActionButton>}
            {mayClassify&&!archived&&classificationPreview&&<ProgressiveClassificationPreview preview={classificationPreview}
              busy={busy} t={$tr} confirm={()=>void confirmClassification()} cancel={()=>setClassificationPreview(null)}/>}
            {owned&&canEdit&&!archived&&canArchiveDuplicateLinks(tree,user?.id)&&<ActionButton disabled={busy} onClick={()=>{setClassificationPreview(null);setDuplicateArchive(value=>!value);}}>
              <Archive size={18}/>{$tr(messages.duplicateArchive)}
            </ActionButton>}
            {duplicateArchive&&<DuplicateArchivePanel cancel={()=>setDuplicateArchive(false)}/>}
            </>}

          </div>
        )}
        <div
          className="operation-group"
          data-focus-group="tree-management"
          role="group"
          aria-label={$tr(messages.advancedActions)}
        >
          {!meta&&validTreeAddressId(tree.id)&&<ShareTreeButton tree={tree} labeled disabled={busy}/>}
          {owned && !meta && (
            <ActionButton
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await folderRequest({
                    action: "archiveLibraryItem",
                    kind: "tree",
                    id: tree.id,
                    archived: !archived,
                  });
                  setModal(null);
                })
              }
            >
              {archived ? <ArchiveRestore /> : <Archive />}
              {$tr(archived ? messages.libraryUnarchiveItem : messages.libraryArchiveItem)}
            </ActionButton>
          )}
          {owned &&
            !meta &&
            (tree.visibility === "private" ? (
              user?.role === "admin" ? (
                <ActionButton onClick={() => visibility("approve")}>
                  <Globe />
                  {$tr(messages.publishPublicly)}
                </ActionButton>
              ) : (
                <ActionButton disabled={!!tree.pending} onClick={() => visibility("requestPublic")}>
                  <Globe />{" "}
                  {tree.pending
                    ? $tr(messages.awaitingAdministratorApproval)
                    : $tr(messages.requestPublication)}
                </ActionButton>
              )
            ) : (
              <ActionButton onClick={() => visibility("private")}>
                <Lock />
                {$tr(messages.makePrivate)}
              </ActionButton>
            ))}
          {owned && !!tree.version && !meta && (
            <ActionButton aria-haspopup="dialog" onClick={() => openChildModal("treeActivity")}>
              <History size={18} />
              {$tr(messages.treeActivity)}
            </ActionButton>
          )}
          {user && !user.must_change && !meta && (
            <ActionButton aria-haspopup="dialog" onClick={() => openChildModal("treePermissions")}>
              <ShieldCheck size={18} />
              {$tr(messages.collaborationPermissions)}
            </ActionButton>
          )}
        </div>
        {!owned&&!meta&&tree.visibility==="public"&&user&&!user.must_change&&<><ModerationControls kind="tree" target={tree.id} blockTarget={tree.owner} onBlocked={()=>{setModal(null);if(!canEdit)setTree(null);void workspace();}}/><ModerationControls kind="user" target={tree.owner} includeBlock={false}/></>}
        <DialogAdvancedToggle />
        <div className="operation-menu embedded" data-focus-group="tree-advanced">
          {shows("schema") && (
            <DialogAdvanced>
              <ActionButton onClick={() => openChildModal("properties")}>
                <ListTree size={18} />
                {$tr(messages.treeProperties)}
              </ActionButton>
              {canEdit && !meta && (
                <ActionButton onClick={() => openChildModal("nodeLevels")}>
                  <ListTree size={18} />
                  {$tr(messages.nodeLevels)}
                </ActionButton>
              )}
              {canEdit && !meta && (
                <ActionButton onClick={() => openChildModal("relationTypes")}>
                  <Link2 size={18} />
                  {$tr(messages.relationTypes)}
                </ActionButton>
              )}
            </DialogAdvanced>
          )}
          <DialogAdvanced>
            {shows("assistant") && owned && !meta && (
              <ActionButton
                onClick={() => {
                  setChatPlan(null);
                  openChildModal("chat");
                }}
              >
                <MessageSquare size={18} />
                {$tr(messages.dataAssistant)}
              </ActionButton>
            )}
            <ActionButton disabled={busy} onClick={resetTreePreferences}>
              <RotateCcw />
              {$tr(messages.restoreThisTreeSDefaultSettings)}
            </ActionButton>
            {owned && !meta && (
              <ActionButton
                className="danger"
                onClick={async () => {
                  const owner = user?.id, id = tree.id;
                  if (!owner || tree.owner !== owner || !(await confirmAction($tr(messages.permanentlyDeleteThisTreeAndAllIts), true, {
                    submitLabel: $tr(messages.deleteTree),
                  }))) return;
                  if (latest.current.user?.id !== owner || latest.current.tree?.id !== id || !latest.current.owned) return;
                  run(async () => {
                    const result = await api("/api/trees", { id }, "DELETE");
                    if (result?.ok !== true) throw Error(messages.couldNotCompleteTheOperation);
                    await clearDeletedTreeDrafts(owner, id);
                    if (latest.current.user?.id !== owner || latest.current.tree?.id !== id) return;
                    setTree(null);
                    setDirty(false);
                    setModal(null);
                    await workspace();
                  });
                }}
              >
                <Trash2 />
                {$tr(messages.deleteTree)}
              </ActionButton>
            )}
          </DialogAdvanced>
        </div>
      </div>
    )
  );
}
