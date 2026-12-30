"use client";
import { useEffect,useState } from "react";
import { Check, Undo2 } from "lucide-react";
import ActionButton from "../../../shared/ui/ActionButton";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../workspace/context";
import { messages as m } from "../../../shared/i18n/translations";
import { termsVersion } from "../../../shared/accounts/moderation";

type State={accepted:boolean;version:string;blocks:{id:string;name:string}[]};
export default function AccountSafetySettings(){
 const {$tr,user}=useWorkspace(),[data,setData]=useState<State|null>(null),[checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;setData(null);setChecked(false);setError("");if(user&&!user.must_change)void api("/api/moderation").then(value=>{if(active)setData(value);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[user?.id,user?.must_change]);
 async function submit(action:"acceptTerms"|"unblock",target?:string){
  if(!data||busy||action==="acceptTerms"&&!checked)return;setBusy(true);setError("");
  try{await api("/api/moderation",action==="acceptTerms"?{action,version:termsVersion,confirm:true}:{action,target});setData(await api("/api/moderation"));}
  catch(e){setError(e instanceof Error?e.message:m.couldNotCompleteTheOperation);}finally{setBusy(false);}
 }
 if(!user||user.must_change)return null;
 return <section aria-label={$tr(m.termsOfUse)}>
  {data&&!data.accepted&&<div>
   <p>{$tr(m.termsAcceptanceRequired)}</p>
   <label className="inline-preference-check terms-consent-row"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/><span>{$tr(m.termsAccept)} <span className="terms-consent-link">(<a href="/terms" target="_blank" rel="noopener noreferrer">{$tr(m.termsOfUse)}</a>)</span></span></label>
   <ActionButton type="button" disabled={!checked||busy} onClick={()=>void submit("acceptTerms")}><Check size={16}/>{$tr(m.termsAccept)}</ActionButton>
  </div>}
  {data?.accepted&&<small role="status">{$tr(m.termsAccepted)}</small>}
  {!!data?.blocks.length&&<details><summary>{$tr(m.moderationBlocked)}</summary><ul className="community-person-list">{data.blocks.map(block=><li key={block.id}><bdi>{block.name||$tr(m.moderationBlockedUser)}</bdi><ActionButton type="button" disabled={busy} onClick={()=>void submit("unblock",block.id)}><Undo2 size={16}/>{$tr(m.moderationUnblock)}</ActionButton></li>)}</ul></details>}
  {error&&<p role="alert" className="form-error">{$tr(error)}</p>}
 </section>;
}
