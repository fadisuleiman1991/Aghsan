"use client";
import { ContextHelpButton } from "../../../workspace/components/DialogHelp";
import {Fragment,useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {ChevronLeft,Folder,FolderPlus,GitBranch,Shield,Users,UserPlus,UserMinus,PencilLine,Plus,X,RefreshCw,Check} from "lucide-react";
import {useWorkspace} from "../../../workspace/context";
import {messages as m} from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import Dialog from "../../../shared/ui/Dialog";
import {useDialogChild} from "../../../shared/ui/hooks/useDialogChild";
import {outlineIndentStep} from "../../tree-editor/hooks/useViewFormatting";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {libraryTreeChoices} from "../../library/tree-choice";
import {selectionTree} from "../../../shared/ui/selection-tree";
import {libraryName} from "../../../domain/library/localized-library-name";
import {usePreferences} from "../../preferences/preferences";
import {useAppPrompts} from "../../../shared/ui/AppPrompts";
import {api} from "../../../infrastructure/browser/workspace-api";
import {builtinKeys,type Role,type ScopeMode} from "../../../domain/permissions/policy";
import {definitionEntries} from "../../../domain/properties/tree-properties";
import type {Tree} from "../../../domain/trees/model";
import ScopedPermissionTree,{builtinLabel,roleLabel} from "./ScopedPermissionTree";
import PermissionOperationMatrixDialog,{type PermissionOperationMatrix,type PermissionOperationCommand} from "./PermissionOperationMatrixDialog";
import {PermissionMatrixOwnerRequests,PermissionMatrixMemberRequest,type PermissionMatrixReadRequest,type PermissionMatrixReadCommand} from "./PermissionMatrixReadRequests";

type FolderRow={id:string;name:string;parentId:string|null};
type GroupRow={id:string;name:string;folderId:string|null;own:number;ownerName?:string;memberCount?:number};
type TreeRow={treeId:string;name:string|null;wholeRole?:Role;scopeMode?:ScopeMode;operations?:PermissionOperationMatrix;readApprovalRequired?:boolean;readRequestPending?:boolean};
type GroupDetail={group:GroupRow;trees:TreeRow[];members?:{email:string}[];fields?:{treeId:string;fieldKey:string;role:Role;operations?:PermissionOperationMatrix}[];readRequests?:PermissionMatrixReadRequest[]};
type Index={folders:FolderRow[];groups:GroupRow[]};
type Proposal={id:string;authorId:string;version:number;createdAt:number;patches?:{nodeId:string;field:string;value:unknown}[];structuralPatches?:{op:string;id:string;name?:string;parentId?:string|null;beforeId?:string|null}[]};
const endpoint="/api/permission-groups";
const outlineStep=outlineIndentStep();
type PermissionRowKind="folder"|"group"|"tree";
function PermissionOutlineRow({kind,depth,name,childrenOpen,selected,onToggle,onSelect,users,owner,scope,actions}: {
 kind:PermissionRowKind;depth:number;name:string;childrenOpen?:boolean;selected?:boolean;
 onToggle?:()=>void;onSelect:()=>void;users?:ReactNode;owner?:ReactNode;scope?:ReactNode;actions?:ReactNode;
}){
 const {$tr:t}=useWorkspace();
 return <div role="row" aria-level={depth+1} aria-expanded={childrenOpen} aria-selected={!!selected} data-permission-level={kind}
  className={"outline-row permission-outline-row"+(selected?" selected":"")}
  style={{"--ui-node-indent":16+Math.min(depth,30)*outlineStep+"px"} as CSSProperties}>
  <div role="gridcell" className="permission-name-cell">
   <button type="button" className="disclosure" disabled={!onToggle} aria-expanded={childrenOpen} aria-label={t(m.expandOrCollapse)+name} onClick={onToggle}>{onToggle?<ChevronLeft size={15} style={{transform:childrenOpen?"rotate(-90deg)":undefined}}/>:<span/>}</button>
   <span className="kind-icon" aria-hidden="true">{kind==="folder"?<Folder size={18}/>:kind==="group"?<Users size={18}/>:<GitBranch size={17}/>}</span>
   <button type="button" className="node-name" onClick={onSelect} title={name}><bdi>{name}</bdi></button>
  </div>
  <div role="gridcell" className="permission-row-property permission-users-cell" data-present={users!=null||undefined}><small>{t(m.permissionGroupUsers)}</small>{users}</div>
  <div role="gridcell" className="permission-row-property permission-owner-cell" data-present={owner!=null||undefined}><small>{t(m.permissionGroupOwner)}</small>{owner}</div>
  <div role="gridcell" className="permission-row-property permission-scope-cell" data-present={scope!=null||undefined}><small>{t(m.permissionOperationScope)}</small>{scope}</div>
  <div role="gridcell" className="node-buttons permission-row-actions">{actions}</div>
 </div>;
}
function PermissionMembersDialog({detail,working,error,onClose,email,setEmail,onAdd,onRevoke}: {
 detail:GroupDetail;working:boolean;error:string;onClose:()=>void;email:string;setEmail:(v:string)=>void;
 onAdd:()=>void;onRevoke:(email:string)=>void;
}){
 const {$tr:t}=useWorkspace();const child=useDialogChild(true);
 if(!detail.group.own)return null;
 return child.render(<Dialog open={child.active} className="modal permission-members-dialog collab-dialog" title={<>{t(m.permissionGroupUsers)} · <bdi>{detail.group.name}</bdi></>} onCloseRequest={onClose} busy={working} headingActions={<ContextHelpButton topic="permissionMembers" disabled={working}/>} footer={<ActionButton disabled={working} onClick={onClose}>{t(m.close)}</ActionButton>}>
   {(detail.members??[]).map(x=><div className="collab-row collab-email-row" key={x.email}><bdi dir="ltr">{x.email}</bdi><ActionButton disabled={working} aria-label={t(m.collaborationRevoke)+" "+x.email} title={t(m.collaborationRevoke)} onClick={()=>onRevoke(x.email)}><UserMinus size={17}/></ActionButton></div>)}
   <div className="collab-row collab-email-row collab-email-add"><input aria-label={t(m.collaborationEmailAddress)} type="email" placeholder={t(m.collaborationEmailAddress)} dir="ltr" value={email} onChange={e=>setEmail(e.target.value)}/><ActionButton title={t(m.collaborationGrant)} aria-label={t(m.collaborationGrant)} disabled={working||!email.trim()} onClick={onAdd}><UserPlus size={17}/></ActionButton></div>
   {error&&<p role="alert" className="error">{t(error)}</p>}
 </Dialog>);
}
export default function PermissionGroupsPanel({focusTreeId,focusGroupId,focusFolderId,onOpenTree,assetMode=false,focusMembers=false,onAssetClose,directMatrix=false,requestsOnly=false}:{focusTreeId?:string;focusGroupId?:string;focusFolderId?:string;assetMode?:boolean;focusMembers?:boolean;onAssetClose?:()=>void;directMatrix?:boolean;requestsOnly?:boolean;onOpenTree?:(id:string)=>void}){
 const {user,trees,folders,tree,dirty,$tr:t,workspace,requestLeave,openTree,setModal}=useWorkspace();
 const {activeLanguage}=usePreferences();
 const {confirmAction}=useAppPrompts();
 const [index,setIndex]=useState<Index|null>(null),[groupId,setGroupId]=useState<string|null>(null),[detail,setDetail]=useState<GroupDetail|null>(null);
 const [selectedTree,setSelectedTree]=useState<string|null>(focusTreeId??null),[ownedTree,setOwnedTree]=useState<Tree|null>(null);
 const [openGroups,setOpenGroups]=useState<Set<string>>(new Set()),[groupCache,setGroupCache]=useState<Record<string,GroupDetail>>({});
 const [membersTarget,setMembersTarget]=useState<string|null>(null);
 const requestEpoch=useRef(0);
 const [scopeTree,setScopeTree]=useState<string|null>(null),[policy,setPolicy]=useState<{wholeTreeRole:Role;fields:{fieldKey:string;role:Role;label?:string;operations?:PermissionOperationMatrix}[]}|null>(null);
 const [closed,setClosed]=useState<Set<string>>(new Set()),[form,setForm]=useState<{kind:"folder"|"group";id?:string;name:string;parent:string|null}|null>(null);
 const [email,setEmail]=useState(""),[chooseTree,setChooseTree]=useState(focusTreeId??""),[matrixTarget,setMatrixTarget]=useState<{groupId:string;treeId:string}|null>(null);
 const [working,setWorking]=useState(false),[error,setError]=useState(""),[proposals,setProposals]=useState<Proposal[]>([]),[review,setReview]=useState<Proposal|null>(null);
 const refreshIndex=async()=>{const value=await api(endpoint) as Index;setIndex(value);const visible=new Set(value.groups.map(g=>g.id));setGroupCache(old=>Object.fromEntries(Object.entries(old).filter(([id])=>visible.has(id))));setOpenGroups(old=>new Set([...old].filter(id=>visible.has(id))));if(groupId&&!visible.has(groupId)){setGroupId(null);setDetail(null);}return value;};
 const receiveDetail=(value:GroupDetail)=>{setDetail(value);setGroupCache(old=>({...old,[value.group.id]:value}));};
 const readGroup=(id:string)=>api(endpoint+"?"+new URLSearchParams({groupId:id})) as Promise<GroupDetail>;
 useEffect(()=>{let active=true;requestEpoch.current++;setIndex(null);setDetail(null);setGroupCache({});setOpenGroups(new Set(focusGroupId?[focusGroupId]:[]));setClosed(new Set());setGroupId(focusGroupId??null);setMembersTarget(focusMembers?focusGroupId??null:null);setMatrixTarget(!requestsOnly&&focusGroupId&&focusTreeId?{groupId:focusGroupId,treeId:focusTreeId}:null);setSelectedTree(focusTreeId??null);void api(endpoint).then((x:Index)=>{if(active){setIndex(x);const f=x.folders.find(f=>f.id===focusFolderId);if(f)setForm({kind:"folder",id:f.id,name:f.name,parent:f.parentId});}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[user?.id]);
 useEffect(()=>{let active=true;const epoch=requestEpoch.current;setDetail(null);setScopeTree(null);setPolicy(null);setEmail("");setReview(null);
   if(groupId)void readGroup(groupId).then(x=>{if(epoch!==requestEpoch.current)return;setGroupCache(old=>({...old,[x.group.id]:x}));if(active){setDetail(x);setSelectedTree(prior=>prior&&x.trees.some(y=>y.treeId===prior)?prior:focusTreeId&&x.trees.some(y=>y.treeId===focusTreeId)?focusTreeId:null);}}).catch(e=>{if(active)setError(e.message);});
   return()=>{active=false;};
 },[groupId,focusTreeId]);
 const own=Boolean(detail?.group.own),selected=detail?.trees.find(x=>x.treeId===selectedTree);
 useEffect(()=>{let active=true;setOwnedTree(null);setPolicy(null);setProposals([]);setReview(null);setScopeTree(null);
   if(!selectedTree||!groupId||!detail?.trees.some(x=>x.treeId===selectedTree))return;
   if(own){
      void api("/api/trees?"+new URLSearchParams({id:selectedTree})).then(x=>{if(active)setOwnedTree(x);}).catch(e=>{if(active)setError(e.message);});
      if(!directMatrix)void api("/api/permission-proposals?"+new URLSearchParams({id:selectedTree})).then(x=>{if(active)setProposals(x.rows);}).catch(e=>{if(active)setError(e.message);});
   }else if(selected?.name!==null)void api(endpoint+"?"+new URLSearchParams({groupId,treeId:selectedTree})).then(x=>{if(active)setPolicy(x);}).catch(e=>{if(active)setError(e.message);});
   return()=>{active=false;};
 },[selectedTree,groupId,own,detail?.group.id,selected?.treeId,selected?.name,selected?.readApprovalRequired,selected?.readRequestPending]);
 const availableTrees=useMemo(()=>trees.filter(x=>x.owner===user?.id&&!x.archived&&x.id!=="system-code"&&
   !detail?.trees.some(y=>y.treeId===x.id)),[trees,user?.id,detail]);
 async function act(command:Record<string,unknown>,after?:()=>void){
   if(working)return;
   setWorking(true);setError("");
   try{await api(endpoint,command);if(after)after();await refreshIndex();
    const changedGroup=typeof command.groupId==="string"?command.groupId:groupId;
    if(changedGroup&&command.action!=="deleteGroup"){const value=await readGroup(changedGroup);if(changedGroup===groupId)receiveDetail(value);else setGroupCache(old=>({...old,[changedGroup]:value}));}await workspace();}
   catch(e){setError((e as Error).message);}
   finally{setWorking(false);}
 }
 async function saveMatrix(command:PermissionOperationCommand|PermissionMatrixReadCommand){
   if(working)throw Error("Busy");setWorking(true);setError("");setScopeTree(null);setPolicy(null);
   try{await api(endpoint,command);try{await refreshIndex();receiveDetail(await readGroup(command.groupId));await workspace();}catch(e){setError((e as Error).message);}}
   finally{setWorking(false);}
 }
 const confirmGroupChange=async(message:string,command:Record<string,unknown>,after?:()=>void)=>{
   if(await confirmAction(t(message),false,{tone:"warning",submitLabel:t(m.permissionGroupConfirmChange)}))await act(command,after);
 };
 const folderTree=(exclude?:string)=>selectionTree((index?.folders??[]).map(f=>({key:f.id,parent:f.parentId,name:f.name,...(f.id===exclude?{}:{value:f.id})})));
 const folderOptions=(exclude?:string)=><><option value="">{t(m.treeRoot)}</option>{index?.folders.filter(x=>x.id!==exclude).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</>;
 const selectGroup=(id:string,treeId?:string)=>{
   setOpenGroups(old=>new Set(old).add(id));
   if(groupId!==id){setGroupId(id);setSelectedTree(treeId??null);setChooseTree(focusTreeId??"");}
   else setSelectedTree(treeId??null);
 };
 const toggleGroup=(id:string)=>{
   if(openGroups.has(id)){setOpenGroups(old=>{const next=new Set(old);next.delete(id);return next;});if(groupId===id){setGroupId(null);setSelectedTree(null);setMembersTarget(null);setMatrixTarget(null);}}
   else selectGroup(id);
 };
 const selectTree=(id:string,treeId:string,openMatrix=false)=>{setMembersTarget(null);setMatrixTarget(openMatrix?{groupId:id,treeId}:null);selectGroup(id,treeId);};
 const icon=(message:string,label:string,content:ReactNode,onClick:()=>void,disabled=working)=><button type="button" className="icon-button" title={t(message)} aria-label={t(message)+(label?": "+label:"")} disabled={disabled} onClick={onClick}>{content}</button>;
 function branch(parent:string|null,depth=0,seen=new Set<string>()):ReactNode{
   if(depth>1000)return null;
   return <>{index?.folders.filter(x=>x.parentId===parent&&!seen.has(x.id)).map(f=>{
     const open=!closed.has(f.id),nextSeen=new Set(seen).add(f.id),toggle=()=>setClosed(old=>{const v=new Set(old);open?v.add(f.id):v.delete(f.id);return v;});
     return <Fragment key={"folder:"+f.id}>
      <PermissionOutlineRow kind="folder" depth={depth} name={f.name} childrenOpen={open} onToggle={toggle} onSelect={toggle} actions={<>{icon(m.permissionGroupNew,f.name,<Plus size={16}/>,()=>setForm({kind:"group",name:"",parent:f.id}))}{icon(m.editFolder,f.name,<PencilLine size={16}/>,()=>setForm({kind:"folder",id:f.id,name:f.name,parent:f.parentId}))}</>}/>
      {open&&branch(f.id,depth+1,nextSeen)}
     </Fragment>;
    })}{index?.groups.filter(g=>Boolean(g.own)&&g.folderId===parent).map(g=>groupRow(g,depth))}</>;
 }
 async function saveForm(){
   if(!form||!form.name.trim())return;
   const body=form.kind==="folder"
      ?form.id?{action:"updateFolder",folderId:form.id,name:form.name,parentId:form.parent}:{action:"createFolder",name:form.name,parentId:form.parent}
      :form.id?{action:"updateGroup",groupId:form.id,name:form.name,folderId:form.parent}:{action:"createGroup",name:form.name,folderId:form.parent};
   await act(body,()=>setForm(null));
 }
 function openNormal(id:string){if(onOpenTree){onOpenTree(id);return;}requestLeave(async()=>{await openTree(id,true);setModal(null);});}
 const fields=useMemo(()=>[...builtinKeys.map(k=>({key:"builtin:"+k,label:builtinLabel[k]??k})),...definitionEntries(ownedTree?.propertyDefinitions??[]).map(x=>({key:"custom:"+x.definition.id,label:x.label}))],[ownedTree]);
 const overrides=detail?.fields?.filter(x=>x.treeId===selectedTree)??[];
 const availableMatrix=own&&groupId&&selected&&selected.operations&&ownedTree?.id===selected.treeId&&selected.name!==null&&!overrides.some(f=>!f.operations||!fields.some(q=>q.key===f.fieldKey));
 const permissionMatrix=()=>availableMatrix&&groupId&&selected&&ownedTree&&selected.name!==null&&selected.operations?<PermissionOperationMatrixDialog key={`matrix:${groupId}:${selected.treeId}`} groupId={groupId} treeId={selected.treeId} treeName={selected.name} scopeMode={selected.scopeMode??"scoped"} treeOperations={selected.operations} definitions={ownedTree.propertyDefinitions??[]} language={activeLanguage} fields={fields.map(f=>({...f,operations:overrides.find(x=>x.fieldKey===f.key)?.operations}))} onSave={saveMatrix} onClose={()=>{setMatrixTarget(null);if(directMatrix)onAssetClose?.();}}/>:null;

 async function readReview(p:Proposal){
   if(!selectedTree)return;setError("");
   try{setReview(await api("/api/permission-proposals?"+new URLSearchParams({id:selectedTree,proposalId:p.id})));}catch(e){setError((e as Error).message);}
 }
 async function decide(action:"approve"|"reject"){
   if(!review||!selectedTree||working||action==="approve"&&(review.version!==ownedTree?.version||tree?.id===selectedTree&&dirty))return;
   if(!await confirmAction(t(action==="approve"?m.collaborationConfirmApprove:m.collaborationConfirmReject),false,{tone:action==="reject"?"warning":undefined,submitLabel:t(action==="approve"?m.collaborationReviewApprove:m.collaborationReviewReject)}))return;
   setWorking(true);setError("");
   try{await api("/api/permission-proposals",{id:selectedTree,proposalId:review.id,action});setReview(null);
    const [next,items]=await Promise.all([api("/api/trees?"+new URLSearchParams({id:selectedTree})),api("/api/permission-proposals?"+new URLSearchParams({id:selectedTree}))]);setOwnedTree(next);setProposals(items.rows);
    if(action==="approve"&&tree?.id===selectedTree&&!dirty)await openTree(selectedTree,true);await workspace();
   }catch(e){setError((e as Error).message);}finally{setWorking(false);}
 }
 const treeHasBroad=Boolean(selectedTree&&trees.some(x=>x.id===selectedTree&&(x.collaborationRole||x.visibility==="public"||x.owner===user?.id)));
 function treeDetails(g:GroupRow,x:TreeRow,depth:number){
  if(groupId!==g.id||selectedTree!==x.treeId||!selected||!detail||detail.group.id!==g.id)return null;
  return <>
   {!requestsOnly&&matrixTarget?.groupId===groupId&&matrixTarget?.treeId===selected.treeId&&permissionMatrix()}
   {own&&(detail.readRequests?.some(r=>r.treeId===x.treeId)||proposals.length>0)&&<div className="permission-tree-row-extra" role="row"><section role="gridcell" aria-colspan={5} className="permission-row-content" style={{"--ui-node-indent":16+Math.min(depth,30)*outlineStep+"px"} as CSSProperties}>
    {groupId&&<PermissionMatrixOwnerRequests key={`read-requests:${groupId}:${selected.treeId}`} groupId={groupId} treeId={selected.treeId} requests={detail.readRequests??[]} onAction={saveMatrix} disabled={working}/>}
    {proposals.length>0&&<details open><summary>{t(m.collaborationReview)}</summary>{proposals.map(p=><div className="permission-line" key={p.id}><span>{new Date(p.createdAt).toLocaleString()}</span><ActionButton onClick={()=>void readReview(p)}>{t(m.collaborationReviewOpen)}</ActionButton></div>)}
        {review&&<div className="permission-editor">{review.patches?.map((p,i)=><div className="permission-field" key={i}><span>{fields.find(f=>f.key===p.field)?.label??p.field}</span><bdi>{typeof p.value==="string"?p.value:JSON.stringify(p.value)}</bdi></div>)}
        {review.structuralPatches?.map((p,i)=><div className="permission-field" key={"structure:"+i}><span>{t(p.op==="add"?m.assistantAdd:p.op==="delete"?m.permissionOperationDelete:m.moveNode)}</span><bdi>{p.name??ownedTree?.nodes.find(n=>n.id===p.id)?.name??p.id}{p.parentId!==undefined?" → "+(ownedTree?.nodes.find(n=>n.id===p.parentId)?.name??t(m.treeRoot)):""}</bdi></div>)}<div className="permission-line"><ActionButton disabled={working||ownedTree?.version!==review.version||tree?.id===selectedTree&&dirty} onClick={()=>void decide("approve")}><Check size={16}/>{t(m.collaborationReviewApprove)}</ActionButton><ActionButton disabled={working} onClick={()=>void decide("reject")}><X size={16}/>{t(m.collaborationReviewReject)}</ActionButton></div></div>}</details>}
   </section></div>}
   {!own&&<div className="permission-tree-row-extra" role="row"><section role="gridcell" aria-colspan={5} className="permission-row-content" style={{"--ui-node-indent":16+Math.min(depth,30)*outlineStep+"px"} as CSSProperties}>
    {groupId&&<PermissionMatrixMemberRequest key={`${groupId}:${selected.treeId}`} groupId={groupId} tree={selected} onAction={saveMatrix} disabled={working}/>}
    {selected.name!==null&&policy&&<>
     <details><summary>{t(m.permissionGroupFieldOverrides)}</summary>{policy.fields.map(f=><div className="permission-field" key={f.fieldKey}><span>{t(f.label??builtinLabel[f.fieldKey.slice(8)]??f.fieldKey)}</span><span>{t(roleLabel(f.role))}</span></div>)}</details>
     <div className="permission-line">{(treeHasBroad)&&<ActionButton onClick={()=>openNormal(selected.treeId)}><GitBranch size={16}/>{t(m.desktopOpen)}</ActionButton>}
       <ActionButton onClick={()=>setScopeTree(selected.treeId)}><Shield size={16}/>{treeHasBroad?t(m.permissionGroupScoped):t(m.desktopOpen)}</ActionButton></div></>}
     {scopeTree&&selected.name!==null&&<ScopedPermissionTree key={scopeTree} treeId={scopeTree}/>}
   </section></div>}
  </>;
 }
 function treeRow(g:GroupRow,x:TreeRow,depth:number){
  const name=x.name??t(m.permissionOperationProtectedTree),scopeName=x.scopeMode?t(x.scopeMode==="whole"?m.permissionGroupWhole:m.permissionGroupScoped):undefined;
  const isSelected=groupId===g.id&&selectedTree===x.treeId;
  const owner=Boolean(g.own),canConfigure=owner&&!!x.operations&&x.name!==null;
  return <Fragment key={`tree:${g.id}:${x.treeId}`}>
   <PermissionOutlineRow kind="tree" depth={depth} name={name} selected={isSelected} onSelect={()=>selectTree(g.id,x.treeId)}
     scope={canConfigure?<button type="button" className="permission-property-button" title={t(m.permissionOperationMatrix)} aria-label={t(m.permissionOperationMatrix)+": "+name} disabled={working} onClick={()=>selectTree(g.id,x.treeId,true)}><Shield size={15}/><span>{scopeName??t(m.permissionGroupScoped)}</span><span className="permission-visually-hidden">{t(m.permissionOperationMatrix)}</span></button>:scopeName&&x.name!==null?<bdi>{scopeName}</bdi>:null}
     actions={owner?<>{icon(m.desktopOpen,name,<GitBranch size={16}/>,()=>openNormal(x.treeId))}{icon(m.permissionGroupRemoveTree,name,<X size={16}/>,()=>void confirmGroupChange(m.permissionGroupRemoveTreeConfirm,{action:"removeTree",groupId:g.id,treeId:x.treeId},()=>{if(isSelected)setSelectedTree(null);}))}</>:null}/>
   {isSelected&&treeDetails(g,x,depth)}
  </Fragment>;
 }
 function groupRow(g:GroupRow,depth:number){
   const expanded=openGroups.has(g.id),cached=groupId===g.id&&detail?.group.id===g.id?detail:groupCache[g.id];
   const isOwn=Boolean(g.own),active=groupId===g.id,memberCount=isOwn?(cached?.members?.length??g.memberCount):undefined;
   return <Fragment key={"group:"+g.id}>
    <PermissionOutlineRow kind="group" depth={depth} name={g.name} childrenOpen={expanded} selected={active&&!selectedTree} onToggle={()=>toggleGroup(g.id)} onSelect={()=>{setMembersTarget(null);setMatrixTarget(null);selectGroup(g.id);}}
      users={isOwn?<button type="button" className="permission-property-button" disabled={working} aria-label={t(m.permissionGroupUsers)+": "+g.name} title={t(m.permissionGroupUsers)} onClick={()=>{setMatrixTarget(null);selectGroup(g.id);setMembersTarget(g.id);}}><Users size={15}/><span>{memberCount===undefined?"—":memberCount}</span></button>:null}
      owner={<bdi>{cached?.group.ownerName||g.ownerName||(isOwn?user?.email:undefined)||"—"}</bdi>}
      actions={isOwn?<>{icon(m.rename,g.name,<PencilLine size={16}/>,()=>setForm({kind:"group",id:g.id,name:g.name,parent:g.folderId}))}{icon(m.permissionGroupDelete,g.name,<X size={16}/>,()=>void confirmGroupChange(m.permissionGroupDeleteConfirm,{action:"deleteGroup",groupId:g.id},()=>{if(active){setGroupId(null);setDetail(null);}}))}</>:null}/>
    {expanded&&<>
     {!cached&&<div className="permission-tree-row-extra" role="row"><div role="gridcell" aria-colspan={5} className="permission-row-content" ><span role="status">{t(m.communityLoading)}</span></div></div>}
     {cached?.trees.map(x=>treeRow(g,x,depth+1))}
     {active&&detail?.group.id===g.id&&isOwn&&<div role="row" className="permission-tree-row-extra"><div role="gridcell" aria-colspan={5} className="permission-row-content permission-tree-add" style={{"--ui-node-indent":16+Math.min(depth+1,30)*outlineStep+"px"} as CSSProperties}>
       <FieldMenu aria-label={t(m.permissionGroupAddTree)} value={chooseTree} onValueChange={setChooseTree} optionTree={libraryTreeChoices(availableTrees,(folders??[]).filter(f=>!f.owner||f.owner===user?.id),activeLanguage)}><option value="">{t(m.permissionGroupAddTree)}</option>{availableTrees.map(x=><option key={x.id} value={x.id}>{libraryName(x,activeLanguage)}</option>)}</FieldMenu>
       <ActionButton title={t(m.permissionGroupAddTree)} aria-label={t(m.permissionGroupAddTree)} disabled={working||!availableTrees.some(x=>x.id===chooseTree)} onClick={()=>void act({action:"attachTree",groupId:g.id,treeId:chooseTree},()=>{setSelectedTree(chooseTree);setMatrixTarget({groupId:g.id,treeId:chooseTree});setChooseTree("");})}><Plus size={17}/></ActionButton>
     </div></div>}
    </>}
   </Fragment>;
 }
 async function refresh(){
  try{requestEpoch.current++;setGroupCache({});setOpenGroups(groupId?new Set([groupId]):new Set());setDetail(null);const value=await refreshIndex();if(groupId&&value.groups.some(g=>g.id===groupId))receiveDetail(await readGroup(groupId));}
  catch(e){setError((e as Error).message);}
 }
 if(directMatrix){
   if(availableMatrix)return permissionMatrix();
   const unavailable=!!detail&&(!own||!selected||selected.name===null||!selected.operations||!!ownedTree&&!availableMatrix);
   return <Dialog open className="modal permission-matrix-dialog" title={t(m.permissionOperationMatrix)} onCloseRequest={()=>onAssetClose?.()} footer={<ActionButton onClick={()=>onAssetClose?.()}>{t(m.cancel)}</ActionButton>}>
     {error||unavailable?<p role="alert" className="error">{t(error||m.permissionOperationSaveError)}</p>:<p role="status">{t(m.communityLoading)}</p>}
   </Dialog>;
 }
 if(requestsOnly){
   const ready=!!detail&&!!selected&&own&&ownedTree?.id===selected.treeId;
   return <div className="permission-groups-panel">
     {error?<p role="alert" className="error">{t(error)}</p>:!ready?<p role="status">{t(m.communityLoading)}</p>:detail&&selected?<>{!detail.readRequests?.some(r=>r.treeId===selected.treeId)&&!proposals.length?<p>{t(m.noPendingRequests)}</p>:<div role="grid">{treeDetails(detail.group,selected,0)}</div>}</>:null}
   </div>;
 }
 return <section className="operation-group permission-groups-panel" data-focus-group="permission-hierarchy">
   {!assetMode&&<div className="permission-line permission-tree-toolbar">
    <ActionButton disabled={working} title={t(m.newFolder)} onClick={()=>setForm({kind:"folder",name:"",parent:assetMode?focusFolderId??null:null})}><FolderPlus size={17}/>{t(m.newFolder)}</ActionButton>
    <ActionButton disabled={working} onClick={()=>setForm({kind:"group",name:"",parent:assetMode?focusFolderId??null:null})}><Plus size={17}/>{t(m.permissionGroupNew)}</ActionButton>
    <ActionButton disabled={working} aria-label={t(m.permissionGroupRefresh)} title={t(m.permissionGroupRefresh)} onClick={()=>void refresh()}><RefreshCw size={16}/></ActionButton>
   </div>}
   {error&&<p className="error" role="alert">{t(error)}</p>}
   {!index&&!error&&<p role="status">{t(m.communityLoading)}</p>}
   {index&&<>
     {(!assetMode||focusGroupId)&&!focusMembers&&<div className="outline permission-outline" data-outline-density="compact" role="treegrid" aria-label={t(m.permissionGroupsTree)}>
       <div className="permission-outline-header" role="row"><span role="columnheader">{t(m.name)}</span><span role="columnheader">{t(m.permissionGroupUsers)}</span><span role="columnheader">{t(m.permissionGroupOwner)}</span><span role="columnheader">{t(m.permissionOperationScope)}</span><span role="columnheader" aria-label={t(m.actions)}/></div>
       {assetMode?(
          focusGroupId&&index.groups.find(g=>g.id===focusGroupId)?(()=>{
            const g=index.groups.find(g=>g.id===focusGroupId)!;
            const x=focusTreeId&&detail?.group.id===g.id?detail.trees.find(x=>x.treeId===focusTreeId):undefined;
            return focusTreeId?(x?treeRow(g,x,0):<p role="status">{t(m.communityLoading)}</p>):groupRow(g,0);
          })():null
        ):<>{branch(null)}{index.groups.filter(g=>!g.own).map(g=>groupRow(g,0))}</>}
     </div>}
     {form&&<div className="permission-editor"><strong>{t(form.kind==="folder"?form.id?m.editFolder:m.newFolder:form.id?m.rename:m.permissionGroupNew)}</strong>
       <input aria-label={t(m.name)} placeholder={t(m.name)} value={form.name} maxLength={100} onChange={e=>setForm({...form,name:e.target.value})}/>
       <FieldMenu aria-label={t(m.permissionGroupMoveFolder)} value={form.parent??""} optionTree={folderTree(form.kind==="folder"?form.id:undefined)} onValueChange={v=>setForm({...form,parent:v||null})}>{folderOptions(form.kind==="folder"?form.id:undefined)}</FieldMenu>
       <div className="permission-line"><ActionButton disabled={working||!form.name.trim()} onClick={()=>void saveForm()}><Check size={16}/>{t(m.save)}</ActionButton><ActionButton disabled={working} onClick={()=>setForm(null)}>{t(m.cancel)}</ActionButton>
       {form.kind==="folder"&&form.id&&!index.folders.some(x=>x.parentId===form.id)&&!index.groups.some(x=>x.folderId===form.id)&&<ActionButton disabled={working} onClick={()=>void confirmGroupChange(m.permissionGroupEmptyFolder,{action:"deleteFolder",folderId:form.id},()=>setForm(null))}><X size={16}/>{t(m.permissionGroupEmptyFolder)}</ActionButton>}</div>
     </div>}
   </>}
   {detail&&own&&membersTarget===groupId&&detail.group.id===membersTarget&&<PermissionMembersDialog key={membersTarget} detail={detail} working={working} error={error} email={email} setEmail={setEmail} onClose={()=>{setMembersTarget(null);if(focusMembers)onAssetClose?.();}} onAdd={()=>void act({action:"addMember",groupId,email},()=>setEmail(""))} onRevoke={address=>void confirmGroupChange(m.collaborationConfirmRevoke,{action:"revokeMember",groupId,email:address})}/>}
 </section>;
}
