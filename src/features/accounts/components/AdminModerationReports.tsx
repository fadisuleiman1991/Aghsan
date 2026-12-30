"use client";
import { useEffect,useState } from "react";
import { Check,X,ShieldAlert,Lock } from "lucide-react";
import ActionButton from "../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../workspace/context";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { api } from "../../../infrastructure/browser/workspace-api";
import { messages as m } from "../../../shared/i18n/translations";
import { reasonLabels } from "./ModerationControls";
import { type ModerationReason } from "../../../shared/accounts/moderation";

type Report={id:string;target:string;kind:"user"|"tree";reason:ModerationReason;created:number;status:"pending"|"reviewed"|"dismissed";publicTitle:string|null};
export default function AdminModerationReports(){
 const {$tr,user,language}=useWorkspace();const {confirmAction}=useAppPrompts();
 const [open,setOpen]=useState(false),[offset,setOffset]=useState(0),[revision,setRevision]=useState(0),[state,setState]=useState<{reports:Report[];more:boolean}|null>(null),[working,setWorking]=useState(false),[error,setError]=useState("");
 useEffect(()=>{if(!open||user?.role!=="admin"||user.must_change)return;let active=true;setState(null);setError("");void api("/api/moderation?review=1&offset="+offset).then(v=>{if(active)setState(v);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[open,offset,revision,user?.id,user?.role,user?.must_change]);
 if(user?.role!=="admin"||user.must_change)return null;
 async function decide(report:Report,status:"reviewed"|"dismissed",unpublish=false){
  if(working)return;
  if(unpublish&&!await confirmAction($tr(m.makePrivate),true))return;
  setWorking(true);setError("");
  try{
   if(unpublish)await api("/api/trees",{id:report.target,action:"unpublish"},"PUT");
   await api("/api/moderation",{action:"review",report:report.id,status});setRevision(v=>v+1);
  }catch(e){setError(e instanceof Error?e.message:m.couldNotCompleteTheOperation);}finally{setWorking(false);}
 }
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary><ShieldAlert size={16}/>{$tr(m.moderationReports)}</summary>
  {error&&<p className="form-error" role="alert">{$tr(error)}</p>}
  {state?.reports.length===0&&<p>{$tr(m.moderationEmpty)}</p>}
  {!!state?.reports.length&&<ul className="community-person-list">{state.reports.map(report=><li key={report.id} style={{flexWrap:"wrap"}}>
    <div><bdi>{report.publicTitle||report.target}</bdi> · {$tr(reasonLabels[report.reason])} · {$tr(report.status==="pending"?m.moderationPending:report.status==="reviewed"?m.moderationReviewed:m.moderationDismissed)} <time dateTime={new Date(report.created).toISOString()}>{new Date(report.created).toLocaleDateString(language)}</time></div>
    {report.status==="pending"&&<><ActionButton type="button" disabled={working} onClick={()=>void decide(report,"reviewed")}><Check size={16}/>{$tr(m.moderationReview)}</ActionButton><ActionButton type="button" disabled={working} onClick={()=>void decide(report,"dismissed")}><X size={16}/>{$tr(m.moderationDismiss)}</ActionButton>{report.kind==="tree"&&report.publicTitle&&<ActionButton type="button" disabled={working} onClick={()=>void decide(report,"reviewed",true)}><Lock size={16}/>{$tr(m.makePrivate)}</ActionButton>}</>}
  </li>)}</ul>}
  {offset>0&&<ActionButton type="button" disabled={working} onClick={()=>setOffset(v=>Math.max(0,v-50))}>{$tr(m.dataTranslationPreviousPage)}</ActionButton>}
  {state?.more&&<ActionButton type="button" disabled={working} onClick={()=>setOffset(v=>v+50)}>{$tr(m.dataTranslationNextPage)}</ActionButton>}
 </details>;
}
