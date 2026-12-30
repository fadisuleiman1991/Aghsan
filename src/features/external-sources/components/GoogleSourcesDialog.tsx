"use client";
import {useEffect,useRef,useState} from "react";
import {Cloud,RefreshCw,Unplug,Upload} from "lucide-react";
import {useWorkspace} from "../../../workspace/context";
import {messages} from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import {CompactField,CompactFieldGroup} from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {api} from "../../../infrastructure/browser/workspace-api";
import type {GoogleItem,GooglePage,GoogleSource} from "../../../infrastructure/external-sources/google-oauth";
import {googleSelectedLinks,mergeGoogleSourceItems} from "../../../infrastructure/external-sources/google-snapshot";

import {externalLinkLimit} from "../../../domain/external-sources/link-source";
import {isExternalFolder} from "../../../domain/external-sources/source-library";

type SyncProfile={id:string;treeId:string;treeName:string;source:GoogleSource;enabled:boolean;currentConnection:boolean;revision:number;lastChecked:number|null;lastImported:number|null;lastStatus:string;scheduleIntervalMs?:number;nextCheck?:number|null;checking?:boolean;pendingPreview?:{id:string;expires:number}|null};
type SyncTarget={source:GoogleSource;treeId:string;treeName:string};
type SyncPreview={profileId:string;previewId?:string;expires?:number;status:string;added:number;skipped:number;treeName:string;paths?:string[];folderPaths?:string[]};
type Status={configured:boolean;personalPreview?:boolean;compliancePaused?:boolean;connected:boolean;sources:GoogleSource[];pending:boolean;sync?:{profiles:SyncProfile[];targets:SyncTarget[]}};
const syncLabels:Record<string,string>={never:messages.googleSyncNever,checking:messages.googleSyncChecking,complete:messages.googleSyncComplete,partial:messages.googleSyncPartial,failed:messages.googleSyncFailed,disconnected:messages.googleSyncDisconnected,cancelled:messages.googleSyncCancelled};
const names={youtube:messages.googleSourceYoutube,drive:messages.googleSourceDrive};
export default function GoogleSourcesDialog(){
  const {user,$tr,modal}=useWorkspace();
  // Mount the live provider view only in the authenticated admin's dialog.
  if(modal!=="googleSources"||!user||user.role!=="admin"||user.must_change)return null;
  return <GoogleSourcesContent key={user.id} translate={$tr}/>;
}
function GoogleSourcesContent({translate:t}:{translate:(text:string)=>string}){
  const [status,setStatus]=useState<Status|null>(null);
  const [selection,setSelection]=useState<GoogleSource[]>(["youtube","drive"]);
  const [source,setSource]=useState<GoogleSource>("youtube");
  const [page,setPage]=useState<GooglePage|null>(null);
  const [selected,setSelected]=useState<Set<string>>(new Set());
  const [folderId,setFolderId]=useState("");
  const {importFlow,folders,user,busy:workspaceBusy,dirty,tree,workspace,refreshCurrentTree,language}=useWorkspace();
  const [syncPreview,setSyncPreview]=useState<SyncPreview|null>(null);
  const candidateFolders=(folders??[]).filter(f=>(!f.owner||f.owner===user?.id)&&isExternalFolder(f));
  const [automatic,setAutomatic]=useState(true);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const active=useRef(true),pending=useRef(false),sequence=useRef(0);
  useEffect(()=>{
    active.current=true;
    void readStatus();
    return()=>{active.current=false;sequence.current++;};
  },[]);
  async function readStatus(){
    try{
      const data=await api("/api/google-sources") as Status;
      if(!active.current)return;
      setStatus(data);
      if(!data.connected||!data.configured){setPage(null);setSelected(new Set());}
      if(data.connected&&data.sources.length&&!data.sources.includes(source))setSource(data.sources[0]);
    }catch(e){if(active.current)setError(e instanceof Error?e.message:messages.couldNotCompleteTheOperation);}
  }
  async function read(append=false){
    if(pending.current||!status?.configured||!status.connected||!status.sources.includes(source))return;
    const token=++sequence.current;
    pending.current=true;setBusy(true);setError("");
    if(!append){setPage(null);setSelected(new Set());}
    try{
      const result=await api("/api/google-sources",{action:"read",source,...(append?{pageToken:page?.nextPageToken}:{})}) as GooglePage;
      if(active.current&&token===sequence.current)setPage(previous=>{
        return {...result,items:mergeGoogleSourceItems(append?previous?.items??[]:[],result.items)};
      });
    }catch(e){if(active.current&&token===sequence.current){setPage(null);setSelected(new Set());setError(e instanceof Error?e.message:messages.googleSourceProviderError);void readStatus();}}
    finally{pending.current=false;if(active.current)setBusy(false);}
  }
  useEffect(()=>{
    if(status?.configured&&status.connected&&status.sources.includes(source))void read();
  },[status?.configured,status?.connected,source]);
  useEffect(()=>{
    if(!status?.configured||!status.connected||!automatic||selected.size||syncPreview)return;
    const timer=setInterval(()=>{if(document.visibilityState==="visible")void read();},300000);
    return()=>clearInterval(timer);
  },[status?.configured,status?.connected,source,automatic,selected.size,syncPreview]);
  function toggle(id:string,checked:boolean){
    setSelected(old=>{const next=new Set(old);if(checked&&next.size<externalLinkLimit)next.add(id);else if(!checked)next.delete(id);return next;});
  }
  async function previewImport(){
    if(pending.current||workspaceBusy||!status?.connected||!status.configured||!page||!selected.size)return;
    if(candidateFolders.length>1&&!folderId)return;
    pending.current=true;setBusy(true);setError("");
    const token=++sequence.current;
    try{
      const links=googleSelectedLinks(source,page.items,selected);
      await importFlow.previewPreparedSourceLinks(links,folderId||undefined,()=>active.current&&token===sequence.current);
    }catch(e){if(active.current)setError(e instanceof Error?e.message:messages.externalLinksInvalid);}
    finally{pending.current=false;if(active.current)setBusy(false);}
  }
  async function syncAct(action:"profileEnable"|"profileDisable"|"profileRefresh"|"profileConfirm"|"profileSchedule"|"profileReview"|"profileCancel",input:Record<string,unknown>){
    if(pending.current||workspaceBusy||action==="profileConfirm"&&dirty)return;
    pending.current=true;setBusy(true);setError("");
    if(action!=="profileConfirm")setSyncPreview(null);
    try{
      const result=await api("/api/google-sources",{action,...input});
      if(!active.current)return;
      if(action==="profileRefresh"||action==="profileReview")setSyncPreview({...result,profileId:input.profileId as string});
      if(action==="profileConfirm"){
        setSyncPreview(null);
        await workspace();
        if(tree?.id===result.treeId)await refreshCurrentTree();
      }
      await readStatus();
    }catch(e){if(active.current){setSyncPreview(null);setError(e instanceof Error?e.message:messages.googleSyncFailed);await readStatus();}}
    finally{pending.current=false;if(active.current)setBusy(false);}
  }
  const sync=status?.sync;
  const currentTarget=sync?.targets.find(t=>t.source===source);
  const currentProfile=sync?.profiles.find(p=>p.source===source&&p.currentConnection&&p.treeId===currentTarget?.treeId);
  async function startPersonalPreview(){
    if(pending.current||workspaceBusy||!status?.personalPreview)return;
    if((window as Window & {NativeFiles?:object}).NativeFiles||/;\s*wv\b|\bWebView\b/i.test(navigator.userAgent)){
      setError(messages.googlePersonalPreviewBrowser);return;
    }
    pending.current=true;setBusy(true);setError("");
    try{
      const result=await api("/api/google-personal-preview",{action:"start",language});
      if(!active.current)return;
      if(typeof result.authorizationUrl!=="string"||!result.authorizationUrl.startsWith("https://accounts.google.com/o/oauth2/v2/auth?"))throw Error(messages.googleSourceResultError);
      window.location.assign(result.authorizationUrl);
    }catch(error){if(active.current)setError(error instanceof Error?error.message:messages.googleSourceResultError);}
    finally{pending.current=false;if(active.current)setBusy(false);}
  }
  async function act(action:"connect"|"disconnect"){
    if(pending.current)return;
    pending.current=true;setBusy(true);setError("");
    try{
      const result=await api("/api/google-sources",{action,...(action==="connect"?{sources:selection}:{})});
      if(!active.current)return;
      if(action==="connect"){
        if(typeof result.authorizationUrl!=="string"||!result.authorizationUrl.startsWith("https://accounts.google.com/o/oauth2/v2/auth?"))throw Error(messages.googleSourceResultError);
        // Top-level browser flow, never a hidden iframe or embedded password.
        window.location.assign(result.authorizationUrl);
      }else{
        setPage(null);setSelected(new Set());setSyncPreview(null);setError(result.revoked?"":messages.googleSourceRevokeError);
        await readStatus();
      }
    }catch(e){if(active.current)setError(e instanceof Error?e.message:messages.googleSourceResultError);}
    finally{pending.current=false;if(active.current)setBusy(false);}
  }
  return <div>
    <p className="service-note">{t(messages.googleSourcesInfo)}</p>
    {!status&&!error&&<p role="status">{t(messages.operationInProgress)}</p>}
    {status&&!status.configured&&<p role="status">{t(status.compliancePaused?messages.googleSourceCompliancePaused:messages.googleSourceNotConfigured)}</p>}
    {!!error&&<p className="form-error" role="alert">{t(error)}</p>}
    {status?.personalPreview&&<section className="import-entry-fields">
      <h3>{t(messages.googlePersonalPreviewTitle)}</h3>
      <p className="service-note">{t(messages.googlePersonalPreviewInfo)}</p>
      <ActionButton className="button primary full" disabled={busy||workspaceBusy||dirty} onClick={()=>void startPersonalPreview()}>
        <Cloud size={17}/>{t(messages.googlePersonalPreviewStart)}
      </ActionButton>
      {!!dirty&&<p className="service-note">{t(messages.googleSyncSaveFirst)}</p>}
    </section>}
    {status?.configured&&!status.connected&&!status.pending&&<>
      <CompactFieldGroup columns={1}>
        {(["youtube","drive"] as const).map(item=><label key={item} className="check-label">
          <input type="checkbox" checked={selection.includes(item)} onChange={event=>setSelection(old=>event.target.checked?[...old,item]:old.filter(x=>x!==item))}/>{t(names[item])}
        </label>)}
      </CompactFieldGroup>
      <ActionButton className="button primary full" disabled={busy||!selection.length} onClick={()=>void act("connect")}><Cloud size={17}/>{t(messages.googleSourceConnect)}</ActionButton>
    </>}
    {status?.pending&&!status.connected&&<>
      <p>{t(messages.googleSourcePending)}</p>
      <ActionButton className="button full" disabled={busy} onClick={()=>void act("disconnect")}><Unplug size={17}/>{t(messages.googleSourceCancel)}</ActionButton>
    </>}
    {status?.connected&&<>
      {status.configured&&<>
        <CompactField label={t(messages.googleSources)}>
          <FieldMenu value={source} disabled={busy} onValueChange={value=>{if(value==="youtube"||value==="drive"){setPage(null);setSelected(new Set());setSyncPreview(null);setSource(value);}}}>
            {status.sources.map(item=><option key={item} value={item}>{t(names[item])}</option>)}
          </FieldMenu>
        </CompactField>
        <ActionButton className="button full" disabled={busy} onClick={()=>void read()}><RefreshCw size={17}/>{t(messages.googleSourceRefresh)}</ActionButton>
        <label className="check-label"><input type="checkbox" checked={automatic} onChange={event=>setAutomatic(event.target.checked)}/>{t(messages.googleSourceAutoRefresh)}</label>
        {page&&<div className="import-preview">
          {page.items.length?<>
            <p className="service-note">{t(messages.googleSourceImportInfo)}</p>
            <div className="row" style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
              <button type="button" className="button" disabled={busy||page.items.length>externalLinkLimit||selected.size===page.items.length} onClick={()=>setSelected(new Set(page.items.map(item=>item.id)))}>{t(messages.selectAll)}</button>
              <button type="button" className="button" disabled={busy||!selected.size} onClick={()=>setSelected(new Set())}>{t(messages.clearSelection)}</button>
              <span className="muted" aria-live="polite">{selected.size} / {externalLinkLimit}</span>
            </div>
            <GoogleItemTree items={page.items} selected={selected} toggle={toggle} disabled={busy}/>
            {candidateFolders.length>1&&<CompactField label={t(messages.sourceLibraryFolder)}><FieldMenu value={folderId} onValueChange={setFolderId} disabled={busy}><option value="">—</option>{candidateFolders.map(folder=><option key={folder.id} value={folder.id}>{folder.name} · {folder.id.slice(-8)}</option>)}</FieldMenu></CompactField>}
            <ActionButton className="button primary full" disabled={busy||workspaceBusy||!selected.size||(candidateFolders.length>1&&!folderId)} onClick={()=>void previewImport()}><Upload size={17}/>{t(messages.googleSourceImportPreview)}</ActionButton>
          </>:<p>{t(messages.googleSourceEmpty)}</p>}
        </div>}
        {page?.nextPageToken&&<button type="button" className="button full" disabled={busy} onClick={()=>void read(true)}>{t(messages.googleSourceMore)}</button>}
      </>}
      <ActionButton className="button full" disabled={busy} onClick={()=>void act("disconnect")}><Unplug size={17}/>{t(messages.googleSourceDisconnect)}</ActionButton>
    </>}
    {sync&&<section className="import-preview">
      <h3>{t(messages.googleSyncTitle)}</h3><p className="service-note">{t(messages.googleSyncInfo)}</p>
      <ActionButton className="button full" disabled={busy||workspaceBusy} onClick={()=>void readStatus()}><RefreshCw size={17}/>{t(messages.googleSyncStatusRefresh)}</ActionButton>
      {status?.connected&&status.configured&&(!currentTarget?<p>{t(messages.googleSyncTargetRequired)}</p>:!currentProfile?.enabled&&<div className="import-entry-fields">
        <p><bdi>{t(names[currentTarget.source])}</bdi> · <bdi>{currentTarget.treeName}</bdi></p>
        <ActionButton className="button full" disabled={busy||workspaceBusy} onClick={()=>void syncAct("profileEnable",{source:currentTarget.source,treeId:currentTarget.treeId})}>
          {t(currentProfile?messages.googleSyncResume:messages.googleSyncEnable)}
        </ActionButton>
      </div>)}
      {sync.profiles.map(p=><div key={p.id} className="import-entry-fields">
        <strong><bdi>{t(names[p.source])}</bdi> · <bdi>{p.treeName}</bdi></strong>
        <p className="muted">{t(!p.currentConnection?messages.googleSyncDisconnected:p.enabled?messages.googleSyncEnabled:messages.googleSyncPaused)} · {t(syncLabels[p.lastStatus]??messages.googleSyncNever)}</p>
        <p className="muted">{t(messages.googleSyncLastChecked)}: {p.lastChecked?new Date(p.lastChecked).toLocaleString(language):"—"} · {t(messages.googleSyncLastImported)}: {p.lastImported?new Date(p.lastImported).toLocaleString(language):"—"}</p>
        {p.enabled&&p.currentConnection&&status?.configured&&<>
          <label className="check-label"><input type="checkbox" checked={p.scheduleIntervalMs===86400000} disabled={busy||workspaceBusy||!sync.targets.some(t=>t.treeId===p.treeId)} onChange={event=>void syncAct("profileSchedule",{profileId:p.id,revision:p.revision,intervalMs:event.target.checked?86400000:0})}/>{t(messages.googleSyncDailyCheck)}</label>
          <p className="service-note">{t(messages.googleSyncScheduleHint)}</p>
          {!!p.scheduleIntervalMs&&<p className="muted">{t(messages.googleSyncNextCheck)}: {p.nextCheck?new Date(p.nextCheck).toLocaleString(language):"—"}</p>}
        </>}
        {p.pendingPreview&&<div className="row" style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
          <span className="muted">{t(messages.googleSyncPreviewExpires)}: {new Date(p.pendingPreview.expires).toLocaleString(language)}</span>
          <ActionButton className="button" disabled={busy||workspaceBusy||!p.currentConnection||!status?.configured} onClick={()=>void syncAct("profileReview",{profileId:p.id,previewId:p.pendingPreview!.id})}>{t(messages.googleSyncPendingReview)}</ActionButton>
          <ActionButton className="button" disabled={busy||workspaceBusy} onClick={()=>void syncAct("profileCancel",{profileId:p.id,previewId:p.pendingPreview!.id})}>{t(messages.googleSyncPendingCancel)}</ActionButton>
        </div>}
        {p.enabled&&<div className="row" style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <ActionButton className="button" disabled={busy||workspaceBusy||p.checking||!!p.pendingPreview||!status?.configured||!p.currentConnection||!sync.targets.some(t=>t.treeId===p.treeId)} onClick={()=>void syncAct("profileRefresh",{profileId:p.id,revision:p.revision,language})}><RefreshCw size={17}/>{t(messages.googleSyncRefresh)}</ActionButton>
          <ActionButton className="button" disabled={busy||workspaceBusy} onClick={()=>void syncAct("profileDisable",{profileId:p.id,revision:p.revision})}>{t(messages.googleSyncPause)}</ActionButton>
        </div>}
      </div>)}
      {syncPreview&&<div className="import-entry-fields" role="region" aria-label={t(messages.googleSyncRefresh)}>
        <strong><bdi>{syncPreview.treeName}</bdi></strong>
        <p>{t(syncLabels[syncPreview.status]??messages.googleSyncNever)} · {t(messages.assistantAdd)} {syncPreview.added} · {t(messages.sourceLibrarySkipped)} {syncPreview.skipped}</p>
        {!!syncPreview.paths?.length&&<ul>{syncPreview.paths.map((path,index)=><li key={index}><bdi>{path}</bdi>{syncPreview.folderPaths?.[index]&&<small> · {t(messages.externalSourceFolderPath)}: <bdi>{syncPreview.folderPaths[index]}</bdi></small>}</li>)}</ul>}
        {!!dirty&&<p className="service-note">{t(messages.googleSyncSaveFirst)}</p>}
        <div className="row" style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          {syncPreview.previewId&&<ActionButton className="button primary" disabled={busy||workspaceBusy||dirty} onClick={()=>void syncAct("profileConfirm",{profileId:syncPreview.profileId,previewId:syncPreview.previewId})}>{t(messages.googleSyncConfirm)}</ActionButton>}
          <ActionButton className="button" disabled={busy} onClick={()=>syncPreview.previewId?void syncAct("profileCancel",{profileId:syncPreview.profileId,previewId:syncPreview.previewId}):setSyncPreview(null)}>{t(messages.cancel)}</ActionButton>
        </div>
      </div>}
    </section>}
    <a className="text-button" href="https://security.google.com/settings/security/permissions" target="_blank" rel="noopener noreferrer">{t(messages.googleSourceSecurity)}</a>
  </div>;
}
function GoogleItemTree({items,selected,toggle,disabled}:{items:GoogleItem[];selected:ReadonlySet<string>;toggle:(id:string,checked:boolean)=>void;disabled:boolean}){
  const byId=new Map(items.map(item=>[item.id,item]));
  const children=new Map<string,GoogleItem[]>();
  const root:GoogleItem[]=[];
  // A Drive folder only groups items actually returned to this authorized
  // view. Unknown parents remain roots until a later page arrives.
  for(const item of items){
    let parent=item.parentId,ancestor=parent;const seen=new Set([item.id]);
    while(ancestor&&byId.has(ancestor)&&!seen.has(ancestor)){seen.add(ancestor);ancestor=byId.get(ancestor)?.parentId;}
    if(ancestor&&seen.has(ancestor))parent=undefined;
    if(parent&&byId.get(parent)?.folder){const rows=children.get(parent)??[];rows.push(item);children.set(parent,rows);}
    else root.push(item);
  }
  function check(item:GoogleItem){return <input type="checkbox" aria-label={item.name} checked={selected.has(item.id)} disabled={disabled||(!selected.has(item.id)&&selected.size>=externalLinkLimit)} onChange={event=>toggle(item.id,event.target.checked)}/>;}
  function display(item:GoogleItem,depth:number):React.ReactNode {
    if(depth>32)return null;
    const descendants=children.get(item.id)??[];
    return item.folder?<details key={item.id} open={depth===0}>
      <summary><bdi>{item.name}</bdi></summary>
      <div style={{paddingInlineStart:16}}>{check(item)} <a href={item.url} target="_blank" rel="noopener noreferrer"><bdi>{item.name}</bdi></a>{descendants.map(n=>display(n,depth+1))}</div>
    </details>:<div key={item.id}>{check(item)} <a href={item.url} target="_blank" rel="noopener noreferrer"><bdi>{item.name}</bdi></a>{item.subtitle&&<small> · <bdi>{item.subtitle}</bdi></small>}</div>;
  }
  return <>{root.map(item=>display(item,0))}</>;
}
