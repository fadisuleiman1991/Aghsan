"use client";
import {useEffect,useState} from 'react';
import {api} from '../../../infrastructure/browser/workspace-api';
import {messages as m,languageNames} from '../../../shared/i18n/translations';
import {translateText} from '../../../shared/i18n/i18n';
import {type Language,isLanguage} from '../../../shared/i18n/locales';
type RequestRow={id:string;email:string;requestedAt:number;source:'manual'|'account'};
type JobRow={id:string;startedAt:number};
type State={authenticated:boolean;admin?:boolean;protected?:boolean;requestedAt?:number|null;requests?:RequestRow[];jobs?:JobRow[]};
export default function AccountErasurePanel(){
 const [lang,setLang]=useState<Language>('ar'),[data,setData]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [password,setPassword]=useState(''),[accepted,setAccepted]=useState(false),[email,setEmail]=useState(''),[confirmation,setConfirmation]=useState(''),[verified,setVerified]=useState(false),[selected,setSelected]=useState<RequestRow|null>(null),[typed,setTyped]=useState('');
 const t=(s:string)=>translateText(s,lang);
 async function refresh(){setData(await api('/api/account-erasure'));}
 useEffect(()=>{const l=navigator.language.split('-')[0];if(isLanguage(l))setLang(l);void refresh().catch(e=>setError(e.message));},[]);
 async function perform(body:Record<string,unknown>,success?:string){
  if(busy)return;setBusy(true);setError('');setNotice('');
  try{const response=await api('/api/account-erasure',body);setPassword('');setAccepted(false);setSelected(null);setTyped('');setEmail('');setConfirmation('');setVerified(false);if(success)setNotice(success);else if(typeof response.complete==='boolean')setNotice(response.complete?m.accountErasureFinished:m.accountErasureCleanupPending);await refresh();}
  catch(e){setError(e instanceof Error?e.message:m.couldNotCompleteTheOperation);}
  finally{setBusy(false);}
 }
 return <section lang={lang} dir={lang==='ar'?'rtl':'ltr'} style={{border:'1px solid var(--border)',borderRadius:10,padding:16,marginBlock:16}}>
  <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center'}}><h2>{t(m.accountErasureTitle)}</h2><div role="group" aria-label={t(m.languageSettings)} style={{display:"flex",gap:4}}>{(["ar","en","de"] as const).map(l=><button type="button" className={"button"+(lang===l?" primary":"")} aria-pressed={lang===l} key={l} onClick={()=>setLang(l)}>{languageNames[l]}</button>)}</div></div>
  {error&&<p role="alert">{t(error)}</p>}{notice&&<p role="status">{t(notice)}</p>}
  {!data?<p role="status">{t(m.communityLoading)}</p>:!data.authenticated||data.protected?<p>{t(m.accountErasureSignIn)}</p>:data.admin?<>
   <h3>{t(m.accountErasureAdmin)}</h3><p>{t(m.accountErasureAdminWarning)}</p>
   {!data.requests?.length&&!data.jobs?.length&&<p>{t(m.accountErasureAdminEmpty)}</p>}
   {data.requests?.map(r=><div key={r.id} style={{display:'flex',justifyContent:'space-between',gap:12,marginBlock:8}}><bdi>{r.email}</bdi><button type="button" className="button danger" disabled={busy} onClick={()=>{setSelected(r);setTyped('')}}>{t(m.accountErasureExecute)}</button></div>)}
   {selected&&<form onSubmit={e=>{e.preventDefault();if(typed===selected.email)void perform({action:'erase',id:selected.id,confirmation:selected.id})}}><p>{t(m.accountErasureAdminWarning)} <bdi>{selected.email}</bdi></p><label>{t(m.accountErasureTypeEmail)}<input type="email" autoComplete="off" value={typed} onChange={e=>setTyped(e.target.value)}/></label><div style={{display:'flex',gap:8}}><button type="submit" className="button danger" disabled={busy||typed!==selected.email}>{t(m.accountErasureExecute)}</button><button type="button" className="button" onClick={()=>setSelected(null)}>{t(m.cancel)}</button></div></form>}
   {data.jobs?.map(j=><div key={j.id}><p>{t(m.accountErasureCleanupPending)}</p><button className="button" disabled={busy} onClick={()=>void perform({action:'finish',id:j.id})}>{t(m.accountErasureFinish)}</button></div>)}
   <details><summary>{t(m.accountErasureEmailRequest)}</summary><form onSubmit={e=>{e.preventDefault();if(email===confirmation&&verified)void perform({action:'manual',email,confirmation,identityVerified:verified},m.accountErasureManualSaved)}}><label>{t(m.emailAddress)}<input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>{t(m.accountErasureTypeEmail)}<input type="email" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><label><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>{t(m.accountErasureVerifyEmail)}</label><button className="button" disabled={busy||!email||email!==confirmation||!verified}>{t(m.accountErasureEmailRequest)}</button></form></details>
  </>:<form onSubmit={e=>{e.preventDefault();if(data.requestedAt)void perform({action:'cancel',password});else if(accepted)void perform({action:'request',password,confirmation:accepted});}}>
   <p>{t(data.requestedAt?m.accountErasurePending:m.accountErasureIntro)}</p>
   {!data.requestedAt&&<label><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>{t(m.accountErasureConfirm)}</label>}
   <label>{t(m.password)}<input type="password" autoComplete="current-password" value={password} maxLength={128} onChange={e=>setPassword(e.target.value)}/></label>
   <button className="button primary" disabled={busy||!password||(!data.requestedAt&&!accepted)}>{t(data.requestedAt?m.accountErasureCancel:m.accountErasureRequest)}</button>
  </form>}
 </section>;
}
