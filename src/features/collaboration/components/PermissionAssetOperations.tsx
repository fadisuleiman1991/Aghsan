"use client";
import { ContextHelpButton } from "../../../workspace/components/DialogHelp";
import {useState} from "react";
import {Users,GitBranch,Plus,Pencil,Shield,Trash2,List,Layers,ListTree,FileCheck,FolderInput,LogOut} from "lucide-react";
import type {Node,Tree} from "../../../domain/trees/model";
import {messages as m} from "../../../shared/i18n/translations";
import {useWorkspace} from "../../../workspace/context";
import {usePreferences} from "../../preferences/preferences";
import {useAppPrompts} from "../../../shared/ui/AppPrompts";
import ActionButton from "../../../shared/ui/ActionButton";
import Dialog from "../../../shared/ui/Dialog";
import NameField from "../../../shared/ui/NameField";
import {CompactField} from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {libraryTreeChoices} from "../../library/tree-choice";
import {selectionTree} from "../../../shared/ui/selection-tree";
import {libraryName} from "../../../domain/library/localized-library-name";
import {api} from "../../../infrastructure/browser/workspace-api";
import {permissionAssetAddCommand,permissionAssetCanManage,permissionAssetChildKinds,permissionAssetParent,type PermissionAssetKind} from "../permission-asset-operations";
import type {PermissionAssetTarget} from "../permission-asset-tree";

export type PermissionAssetDialog={mode:"tree"|"node"|"add"|"edit"|"move";id:string|null};
export default function PermissionAssetOperations({dialog,asset,targets,ownedGroups,onChange,onClose,onRefresh,onDetail,onDepth,onAdvanced,onOpenTree,onProperties,onAdded}:{
 dialog:PermissionAssetDialog;asset:Tree;targets:ReadonlyMap<string,PermissionAssetTarget>;ownedGroups:ReadonlySet<string>;
 onChange:(next:PermissionAssetDialog)=>void;onClose:()=>void;onRefresh:()=>void;onDetail:(node:Node)=>void;
 onDepth:(node:Node)=>void;onAdvanced:(target:PermissionAssetTarget,purpose?:"matrix"|"requests")=>void;onOpenTree?:(id:string)=>void;onProperties?:()=>void;onAdded?:(parent:string|null)=>void;
}){
 const {$tr:t,user,trees,folders,workspace}=useWorkspace();
 const {activeLanguage}=usePreferences();const {confirmAction}=useAppPrompts();
 const node=asset.nodes.find(n=>n.id===dialog.id)??null,target=node?targets.get(node.id):undefined;
 const parent=permissionAssetParent(asset,node),parentTarget=parent?targets.get(parent.id):undefined;
 const canManage=permissionAssetCanManage(target,ownedGroups);
 const incomingGroup=target?.kind==="group"&&!ownedGroups.has(target.groupId);
 const childKinds=permissionAssetChildKinds(target,ownedGroups);
 const siblingKinds=permissionAssetChildKinds(parentTarget,ownedGroups);
 const [kind,setKind]=useState<PermissionAssetKind>(dialog.mode==="edit"||dialog.mode==="move"?target?.kind??"folder":childKinds[0]??"folder");
 const [name,setName]=useState(dialog.mode==="edit"?node?.name??"":"");
 const [destination,setDestination]=useState(parentTarget?.kind==="folder"?parentTarget.folderId:"");
 const [treeId,setTreeId]=useState("");const [working,setWorking]=useState(false),[error,setError]=useState("");
 const kindLabel=(k:PermissionAssetKind)=>t(k==="folder"?m.folder:k==="group"?m.permissionAssetGroupLevel:m.tree2);
 const assigned=new Set(asset.nodes.filter(n=>n.parentId===node?.id).map(n=>targets.get(n.id)).flatMap(x=>x?.kind==="tree"?[x.treeId]:[]));
 const available=(trees??[]).filter(x=>x.owner===user?.id&&!x.archived&&x.id!=="system-code"&&!assigned.has(x.id));
 const forbidden=new Set<string>();if(target?.kind==="folder"){forbidden.add(node!.id);let changed=true;while(changed){changed=false;for(const row of asset.nodes)if(row.parentId&&forbidden.has(row.parentId)&&!forbidden.has(row.id)){forbidden.add(row.id);changed=true;}}}
 const eligibleFolders=asset.nodes.filter(n=>targets.get(n.id)?.kind==="folder"&&!forbidden.has(n.id));
 const folderId=(id:string)=>{const entry=targets.get(id);return entry?.kind==="folder"?entry.folderId:"";};
 const folderChoices=selectionTree(eligibleFolders.map(n=>({key:folderId(n.id),parent:n.parentId?folderId(n.parentId):null,name:n.name,value:folderId(n.id)})));
 async function execute(command:Record<string,unknown>){
  if(working)return;setWorking(true);setError("");
  try{await api("/api/permission-groups",command);}
  catch(e){setError((e as Error).message);setWorking(false);return;}
  // A refresh failure cannot make a committed permission operation look uncommitted.
  onRefresh();onClose();void workspace().catch(()=>{});
  if(dialog.mode==="add"){
    onAdded?.(dialog.id);
    if(command.action==="attachTree"&&typeof command.groupId==="string"&&typeof command.treeId==="string")onAdvanced({kind:"tree",groupId:command.groupId,treeId:command.treeId},"matrix");
  }
 }
 const remove=async()=>{
  if(!target||!canManage)return;
  const message=target.kind==="folder"?m.permissionAssetDeleteFolderConfirm:target.kind==="group"?m.permissionGroupDeleteConfirm:m.permissionGroupRemoveTreeConfirm;
  if(!await confirmAction(t(message),false,{tone:"warning",submitLabel:t(m.permissionGroupConfirmChange)}))return;
  await execute(target.kind==="folder"?{action:"deleteFolder",folderId:target.folderId}:target.kind==="group"?{action:"deleteGroup",groupId:target.groupId}:{action:"removeTree",groupId:target.groupId,treeId:target.treeId});
 };
 const addCommand=dialog.id&&!target?null:permissionAssetAddCommand(kind,target,name,treeId,ownedGroups);
 const editCommand=target?.kind==="folder"?{action:"updateFolder",folderId:target.folderId,name:name.trim(),parentId:destination||null}:target?.kind==="group"?{action:"updateGroup",groupId:target.groupId,name:name.trim(),folderId:destination||null}:null;
 const isMove=dialog.mode==="move";
 const isForm=dialog.mode==="add"||dialog.mode==="edit"||isMove,isEdit=dialog.mode==="edit";
 const command=isMove?(incomingGroup&&target?.kind==="group"?{action:"moveIncomingGroup",groupId:target.groupId,folderId:destination||null}:null):isEdit?(canManage&&name.trim()?editCommand:null):addCommand;
 const title=isForm?t(isMove?m.permissionGroupMoveIncoming:isEdit?m.editData:m.addNode):dialog.mode==="tree"?t(m.treeOperations):node?.name??t(m.nodeOperations);
 const openAdd=(id:string|null)=>onChange({mode:"add",id});
 return <Dialog open title={title} className={isForm?"modal node-dialog":dialog.mode==="tree"?"modal tree-operations-dialog":"node-operations-dialog"} onCloseRequest={onClose} busy={working} headingActions={isForm?<ContextHelpButton topic="permissionAsset" title={title} disabled={working} />:undefined} footer={isForm?<><ActionButton className="primary" type="button" disabled={working||!command||(kind==="tree"&&!available.some(x=>x.id===treeId))} onClick={()=>command&&void execute(command)}>{t(m.save)}</ActionButton><ActionButton disabled={working} onClick={onClose}>{t(m.cancel)}</ActionButton></>:undefined}>
 {error&&<p role="alert" className="error">{t(error)}</p>}
 {isForm?<div className="form-grid node-identity-fields">
   {!isMove&&<><CompactField label={t(m.permissionAssetLevel)}><FieldMenu value={kind} disabled={working||isEdit} onValueChange={v=>setKind(v as PermissionAssetKind)}>{(isEdit?[kind]:childKinds).map(k=><option key={k} value={k}>{kindLabel(k)}</option>)}</FieldMenu></CompactField>
   {kind==="tree"?<CompactField label={t(m.tree2)}><FieldMenu aria-label={t(m.permissionGroupAddTree)} value={treeId} disabled={working} onValueChange={setTreeId} optionTree={libraryTreeChoices(available,(folders??[]).filter(f=>!f.owner||f.owner===user?.id),activeLanguage)}><option value="">{t(m.permissionGroupChoose)}</option>{available.map(x=><option key={x.id} value={x.id}>{libraryName(x,activeLanguage)}</option>)}</FieldMenu></CompactField>:<NameField label={t(m.name)} disabled={working} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/>}</>}
   {(isEdit||isMove)&&<CompactField label={t(m.permissionGroupMoveFolder)}><FieldMenu value={destination} disabled={working} onValueChange={setDestination} optionTree={folderChoices}><option value="">{t(m.treeRoot)}</option>{eligibleFolders.map(n=><option key={n.id} value={folderId(n.id)}>{n.name}</option>)}</FieldMenu></CompactField>}
  </div>:<div className={"operation-menu embedded"+(dialog.mode==="tree"?" tree-operations-menu":"")}>
   {dialog.mode==="tree"?<><div className="operation-group" role="group" aria-label={t(m.editData)}>
    <ActionButton onClick={()=>openAdd(null)}><Plus size={16}/>{t(m.addNode)}</ActionButton>
   </div>{onProperties&&<div className="operation-group" role="group" aria-label={t(m.viewAndNavigate)}><ActionButton onClick={()=>{onClose();onProperties();}}><ListTree size={17}/>{t(m.treeProperties)}</ActionButton></div>}</>:node&&target&&<>
    {canManage&&<div className="operation-group" role="group" aria-label={t(m.editData)}>
     {target.kind!=="tree"&&<ActionButton onClick={()=>onChange({mode:"edit",id:node.id})}><Pencil size={16}/>{t(m.editData)}</ActionButton>}
     {childKinds.length>0&&<ActionButton onClick={()=>openAdd(node.id)}><Plus size={16}/>{t(m.addBranch)}</ActionButton>}
     {siblingKinds.length>0&&<ActionButton onClick={()=>openAdd(parent?.id??null)}><Plus size={16}/>{t(m.addSibling)}</ActionButton>}
     {target.kind==="group"&&<ActionButton onClick={()=>onAdvanced(target)}><Users size={16}/>{t(m.permissionGroupUsers)}</ActionButton>}
     {target.kind==="tree"&&<><ActionButton onClick={()=>onAdvanced(target,"matrix")}><Shield size={16}/>{t(m.permissionOperationMatrix)}</ActionButton>
     <ActionButton onClick={()=>onAdvanced(target,"requests")}><FileCheck size={16}/>{t(m.permissionAssetRequests)}</ActionButton></>}
    </div>}
    {incomingGroup&&<div className="operation-group" role="group" aria-label={t(m.editData)}><ActionButton onClick={()=>onChange({mode:"move",id:node.id})}><FolderInput size={16}/>{t(m.permissionGroupMoveIncoming)}</ActionButton></div>}
    <div className="operation-group" role="group" aria-label={t(m.viewAndNavigate)}>
     {target.kind==="tree"&&<ActionButton onClick={()=>canManage&&onOpenTree?(onClose(),onOpenTree(target.treeId)):onAdvanced(target)}><GitBranch size={16}/>{t(m.openTree)}</ActionButton>}
     {asset.nodes.some(x=>x.parentId===node.id)&&<ActionButton onClick={()=>{onClose();onDepth(node);}}><Layers size={16}/>{t(m.openDescendants)}</ActionButton>}
     <ActionButton onClick={()=>onDetail(node)}><List size={16}/>{t(m.fullDetails)}</ActionButton>
    </div>
    {incomingGroup&&target.kind==="group"&&<div className="operation-group" role="group" aria-label={t(m.advancedActions)}><ActionButton className="danger" disabled={working} onClick={async()=>{if(await confirmAction(t(m.permissionGroupLeaveConfirm),false,{tone:"warning",submitLabel:t(m.permissionGroupLeave)}))await execute({action:"leaveGroup",groupId:target.groupId});}}><LogOut size={16}/>{t(m.permissionGroupLeave)}</ActionButton></div>}
    {canManage&&<div className="operation-group" role="group" aria-label={t(m.advancedActions)}><ActionButton className="danger" disabled={working} onClick={()=>void remove()}><Trash2 size={16}/>{t(target.kind==="folder"?m.permissionAssetDeleteFolder:target.kind==="group"?m.permissionGroupDelete:m.permissionGroupRemoveTree)}</ActionButton></div>}
   </>}
  </div>}
 </Dialog>;
}
