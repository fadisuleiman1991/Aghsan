"use client";
import {useEffect,useId,useRef,useState} from "react";
import {useWorkspace} from "../../../../workspace/context";
import {messages} from "../../../../shared/i18n/translations";
import {CompactField} from "../../../../shared/ui/CompactField";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import {canArchiveDuplicateLinks,scanDuplicateLinks,previewDuplicateArchive,confirmDuplicateArchive,type DuplicateArchiveScan,type DuplicateArchivePreview} from "../../../../domain/external-sources/duplicate-archive";

export default function DuplicateArchivePanel({cancel}:{cancel:()=>void}){
  const {tree,user,owned,canEdit,busy,modal,$tr:t,language,commit,setNotice,trees}=useWorkspace();
  const [scan,setScan]=useState<DuplicateArchiveScan|null>(null);
  const [preview,setPreview]=useState<DuplicateArchivePreview|null>(null);
  const [groupKey,setGroupKey]=useState("");
  const [keeper,setKeeper]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const [error,setError]=useState("");
  const [working,setWorking]=useState(false);
  const radioName=useId();
  const archived=trees?.some(row=>row.id===tree?.id&&row.archived===1);
  const enabled=owned&&canEdit&&!archived&&modal==="treeOps"&&canArchiveDuplicateLinks(tree,user?.id);
  const current=useRef({tree,user,enabled});
  current.current={tree,user,enabled};
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const valid=(snapshot:typeof tree,actor:string)=>mounted.current&&current.current.enabled&&current.current.tree===snapshot&&current.current.user?.id===actor;
  const fail=(e:unknown)=>{if(mounted.current)setError(e instanceof Error?e.message:messages.duplicateArchiveStale);};
  useEffect(()=>{
    let cancelled=false;
    setScan(null);setPreview(null);setGroupKey("");setKeeper("");setSelected([]);setError("");setWorking(false);
    if(!enabled||!tree||!user)return;
    const snapshot=tree,actor=user.id;
    setWorking(true);
    void scanDuplicateLinks(snapshot,actor).then(result=>{
      if(!cancelled&&valid(snapshot,actor)){setScan(result);setGroupKey(result.groups[0]?.key??"");}
    }).catch(e=>{if(!cancelled)fail(e);}).finally(()=>{if(!cancelled&&mounted.current)setWorking(false);});
    return()=>{cancelled=true;};
  },[tree,user?.id,enabled]);
  const group=scan?.groups.find(g=>g.key===groupKey);
  const disabled=busy||working||!enabled;
  function chooseGroup(key:string){
    setGroupKey(key);setKeeper("");setSelected([]);setPreview(null);setError("");
  }
  async function prepare(){
    if(!tree||!user||!scan||disabled||!keeper||!selected.length)return;
    const snapshot=tree,actor=user.id;setWorking(true);setError("");setPreview(null);
    try{
      const result=await previewDuplicateArchive(snapshot,actor,scan,groupKey,keeper,selected,language);
      if(!valid(snapshot,actor))throw Error(messages.duplicateArchiveStale);
      setPreview(result);
    }catch(e){fail(e);}finally{if(mounted.current)setWorking(false);}
  }
  async function apply(){
    if(!tree||!user||!preview||disabled)return;
    const snapshot=tree,actor=user.id;setWorking(true);setError("");
    try{
      const result=await confirmDuplicateArchive(snapshot,actor,preview);
      if(!valid(snapshot,actor))throw Error(messages.duplicateArchiveStale);
      if(commit(result)){setNotice(messages.duplicateArchiveApplied);cancel();}
    }catch(e){setPreview(null);fail(e);}finally{if(mounted.current)setWorking(false);}
  }
  if(!enabled)return null;
  return <div className="plan-preview" role="region" aria-label={t(messages.duplicateArchive)}>
    <p>{t(messages.duplicateArchiveHelp)}</p>
    {error&&<p role="alert" className="form-error">{t(error)}</p>}
    {scan&&!scan.groups.length&&<p role="status">{t(messages.duplicateArchiveEmpty)}</p>}
    {group&&<>
      <CompactField label={t(messages.duplicateArchive)}>
        <FieldMenu value={groupKey} onValueChange={chooseGroup} disabled={disabled||!!preview}>
          {scan!.groups.map(g=><option key={g.key} value={g.key}>{g.key} ({g.records.length})</option>)}
        </FieldMenu>
      </CompactField>
      {group.records.map(record=><div key={record.id} className="import-entry-fields" style={{gap:4}}>
        <bdi>{record.path}</bdi>
        {record.archived?<span className="muted">{t(messages.duplicateArchiveArchived)}</span>:<>
          <label className="check-label"><input type="radio" name={radioName} checked={keeper===record.id} disabled={disabled||!!preview||!record.keeper} onChange={()=>{setKeeper(record.id);setSelected(old=>old.filter(id=>id!==record.id));setError("");}}/>{t(messages.duplicateArchiveKeep)}</label>
          {record.eligible?<label className="check-label"><input type="checkbox" checked={selected.includes(record.id)} disabled={disabled||!!preview||!keeper||keeper===record.id||selected.length>=100&&!selected.includes(record.id)} onChange={event=>{setSelected(old=>event.target.checked?[...old,record.id]:old.filter(id=>id!==record.id));setError("");}}/>{t(messages.duplicateArchiveMove)}</label>:<span className="muted">{t(messages.duplicateArchiveIneligible)}</span>}
        </>}
      </div>)}
      {!preview&&<button className="button primary" disabled={disabled||!keeper||!selected.length} onClick={()=>void prepare()}>{t(messages.duplicateArchivePreview)}</button>}
    </>}
    {preview&&<>
      {preview.createArchive&&<p><strong>{t(messages.assistantAdd)}: {preview.archive.name}</strong></p>}
      <ol>{preview.moves.map(move=><li key={move.id}><bdi>{move.from}</bdi> → <bdi>{move.to}</bdi></li>)}</ol>
    </>}
    <div style={{display:"flex",gap:8}}>
      {preview&&<button className="button primary" disabled={disabled} onClick={()=>void apply()}>{t(messages.applyRequest)}</button>}
      {preview&&<button className="button" disabled={disabled} onClick={()=>setPreview(null)}>{t(messages.editSelected)}</button>}
      <button className="button" disabled={disabled} onClick={cancel}>{t(messages.cancel)}</button>
    </div>
  </div>;
}
