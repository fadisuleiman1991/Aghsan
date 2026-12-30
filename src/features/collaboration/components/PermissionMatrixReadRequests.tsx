"use client";
import {useRef,useState} from "react";
import {Check,Eye,Lock,X} from "lucide-react";
import {useWorkspace} from "../../../workspace/context";
import {messages as m} from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
export type PermissionMatrixReadRequest={treeId:string;userId:string;email:string;status:"pending"|"approved";requestedAt:number};
export type PermissionMatrixReadCommand={action:"requestMatrixRead";groupId:string;treeId:string}|{action:"approveMatrixRead"|"revokeMatrixRead";groupId:string;treeId:string;userId:string};
export type PermissionMatrixReadTree={treeId:string;name:string|null;readApprovalRequired?:boolean;readRequestPending?:boolean};

type OwnerProps={groupId:string;treeId:string;requests:PermissionMatrixReadRequest[];onAction:(command:PermissionMatrixReadCommand)=>Promise<void>;disabled?:boolean};
export function PermissionMatrixOwnerRequests({groupId,treeId,requests,onAction,disabled}:OwnerProps){
 const {$tr:t}=useWorkspace();const [working,setWorking]=useState(false),[error,setError]=useState("");const busy=useRef(false);
 const rows=requests.filter(r=>r.treeId===treeId);
 async function act(r:PermissionMatrixReadRequest){
  if(disabled||busy.current)return;busy.current=true;setWorking(true);setError("");
  try{await onAction({action:r.status==="pending"?"approveMatrixRead":"revokeMatrixRead",groupId,treeId,userId:r.userId});}
  catch{setError(t(m.permissionOperationReadActionError));}
  finally{busy.current=false;setWorking(false);}
 }
 if(rows.length===0)return null;
 return <section className="permission-matrix-read-requests"><h4>{t(m.permissionOperationReadRequests)}</h4><ul>
  {rows.map(r=><li key={r.userId}><bdi>{r.email}</bdi><span>{t(r.status==="pending"?m.permissionOperationReadPending:m.permissionOperationReadApproved)}</span><ActionButton aria-label={`${r.email}: ${t(r.status==="pending"?m.permissionOperationReadApprove:m.permissionOperationReadRevoke)}`} title={t(r.status==="pending"?m.permissionOperationReadApprove:m.permissionOperationReadRevoke)} disabled={disabled||working} onClick={()=>void act(r)}>{r.status==="pending"?<Check size={16}/>:<X size={16}/>}<span>{t(r.status==="pending"?m.permissionOperationReadApprove:m.permissionOperationReadRevoke)}</span></ActionButton></li>)}
 </ul>{error&&<p role="alert">{error}</p>}</section>;
}

type MemberProps={groupId:string;tree:PermissionMatrixReadTree;onAction:(command:PermissionMatrixReadCommand)=>Promise<void>;disabled?:boolean};
export function PermissionMatrixMemberRequest({groupId,tree,onAction,disabled}:MemberProps){
 const {$tr:t}=useWorkspace();const [working,setWorking]=useState(false),[requested,setRequested]=useState(false),[error,setError]=useState("");const busy=useRef(false);
 async function request(){
  if(disabled||requested||tree.readRequestPending||busy.current||!tree.readApprovalRequired)return;busy.current=true;setWorking(true);setError("");
  try{await onAction({action:"requestMatrixRead",groupId,treeId:tree.treeId});setRequested(true);}
  catch{setError(t(m.permissionOperationReadActionError));}
  finally{busy.current=false;setWorking(false);}
 }
 if(!tree.readApprovalRequired)return null;
 return <div className="permission-matrix-member-request"><span><Lock size={16} aria-hidden="true"/>{t(m.permissionOperationReadRequired)}</span>
  <ActionButton disabled={Boolean(disabled||working||requested||tree.readRequestPending)} onClick={()=>void request()}><Eye size={16} aria-hidden="true"/>{t(requested||tree.readRequestPending?m.permissionOperationReadRequested:m.permissionOperationReadRequest)}</ActionButton>
  {error&&<p role="alert">{error}</p>}
 </div>;
}
