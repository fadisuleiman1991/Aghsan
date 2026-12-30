"use client";
import { useState } from "react";
import { Flag, Ban, Check, X } from "lucide-react";
import ActionButton from "../../../shared/ui/ActionButton";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { useWorkspace } from "../../../workspace/context";
import { api } from "../../../infrastructure/browser/workspace-api";
import { messages as m } from "../../../shared/i18n/translations";
import { moderationReasons, type ModerationReason } from "../../../shared/accounts/moderation";

export const reasonLabels:Record<ModerationReason,string>={abuse:m.moderationAbuse,harassment:m.moderationHarassment,illegal:m.moderationIllegal,spam:m.moderationSpam,privacy:m.moderationPrivacy,other:m.moderationOther};
export default function ModerationControls({kind,target,blockTarget,onBlocked,includeBlock=true}:{kind:"tree"|"user";target:string;blockTarget?:string;onBlocked?:()=>void;includeBlock?:boolean}){
 const {$tr,user}=useWorkspace();const {confirmAction}=useAppPrompts();
 const [report,setReport]=useState(false),[reason,setReason]=useState<ModerationReason>("abuse"),[working,setWorking]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 if(!user||user.must_change||user.id===target||user.id===blockTarget)return null;
 const label=kind==="tree"?m.moderationReportTree:m.moderationReportUser;
 async function act(action:"report"|"block"){
  if(working)return;
  if(!await confirmAction($tr(action==="report"?m.moderationReportConfirm:m.moderationBlockConfirm)))return;
  setWorking(true);setError("");setNotice("");
  try{
   if(action==="report"){
    await api("/api/moderation",{action,kind,target,reason});setNotice(m.moderationReportSent);setReport(false);
   }else{
    await api("/api/moderation",{action,target:blockTarget||target});onBlocked?.();
   }
  }catch(e){setError(e instanceof Error?e.message:m.couldNotCompleteTheOperation);}finally{setWorking(false);}
 }
 return <div className="community-safety-controls" style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:6}}>
  <ActionButton type="button" title={$tr(label)} aria-expanded={report} disabled={working} onClick={()=>setReport(!report)}><Flag size={16} aria-hidden="true"/>{$tr(label)}</ActionButton>
  {includeBlock&&(kind==="user"||blockTarget)&&<ActionButton type="button" disabled={working} onClick={()=>void act("block")}><Ban size={16} aria-hidden="true"/>{$tr(m.moderationBlockUser)}</ActionButton>}
  {report&&<div style={{display:"flex",flexWrap:"wrap",gap:6,alignItems:"center"}}>
   <label>{$tr(m.moderationReason)} <FieldMenu aria-label={$tr(m.moderationReason)} value={reason} disabled={working} onValueChange={v=>setReason(v as ModerationReason)}>{moderationReasons.map(r=><option key={r} value={r}>{$tr(reasonLabels[r])}</option>)}</FieldMenu></label>
   <ActionButton type="button" disabled={working} onClick={()=>void act("report")}><Check size={16}/>{$tr(m.moderationReport)}</ActionButton>
   <ActionButton type="button" disabled={working} onClick={()=>setReport(false)}><X size={16}/>{$tr(m.cancel)}</ActionButton>
  </div>}
  {notice&&<p role="status">{$tr(notice)}</p>}{error&&<p role="alert" className="form-error">{$tr(error)}</p>}
 </div>;
}
