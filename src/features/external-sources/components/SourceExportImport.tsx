"use client";
import {useEffect,useRef,useState} from "react";
import {Upload,Link2,X} from "lucide-react";
import {useWorkspace} from "../../../workspace/context";
import {messages} from "../../../shared/i18n/translations";
import {readExternalExport,type ExternalExport} from "../../../domain/external-sources/source-export";
import {isExternalFolder} from "../../../domain/external-sources/source-library";
import {CompactField} from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import ActionButton from "../../../shared/ui/ActionButton";

export default function SourceExportImport(){
  const {$tr:t,folders,user,busy,importFlow}=useWorkspace();
  const [data,setData]=useState<ExternalExport|null>(null);
  const [error,setError]=useState("");
  const [reading,setReading]=useState(false);
  const [folder,setFolder]=useState("");
  const file=useRef<HTMLInputElement>(null),generation=useRef(0);
  useEffect(()=>()=>{generation.current++;},[]);
  const candidates=(folders??[]).filter(f=>(!f.owner||f.owner===user?.id)&&isExternalFolder(f));
  const folderId=candidates.some(f=>f.id===folder)?folder:undefined;
  const clear=()=>{generation.current++;setData(null);setError("");setReading(false);};
  async function select(selected?:File){
    if(!selected)return;
    const token=++generation.current;
    setReading(true);setError("");setData(null);
    try{
      const parsed=await readExternalExport(selected);
      if(generation.current===token)setData(parsed);
    }catch(e){if(generation.current===token)setError(e instanceof Error&&(e.message===messages.externalExportInvalid||e.message===messages.externalExportLimit)?e.message:messages.externalExportInvalid);}
    finally{if(generation.current===token)setReading(false);}
  }
  return <div className="import-entry-fields">
    <p className="muted">{t(messages.externalExportInfo)}</p>
    <input ref={file} type="file" accept=".csv,.json" hidden aria-label={t(messages.externalExportChoose)} onChange={event=>{const selected=event.target.files?.[0];event.target.value="";void select(selected);}}/>
    <ActionButton className="button full" disabled={busy||reading} onClick={()=>file.current?.click()}><Upload size={17}/>{t(messages.externalExportChoose)}</ActionButton>
    {error&&<p role="alert" className="form-error">{t(error)}</p>}
    {data&&<>
      <p role="status">{data.source} · {t(messages.externalExportReady).replace("{0}",String(data.links.length)).replace("{1}",String(data.duplicates))}</p>
      {candidates.length>1&&<CompactField label={t(messages.sourceLibraryFolder)}><FieldMenu value={folderId??""} onValueChange={setFolder}><option value="">—</option>{candidates.map(f=><option key={f.id} value={f.id}>{f.name} · {f.id.slice(-8)}</option>)}</FieldMenu></CompactField>}
      <div className="row" style={{display:"flex",gap:8}}>
        <ActionButton className="button primary" disabled={busy||reading||candidates.length>1&&!folderId} onClick={()=>{const token=generation.current;void importFlow.previewPreparedSourceLinks(data.links,folderId,()=>generation.current===token);}}><Link2 size={17}/>{t(messages.externalLinksPreview)}</ActionButton>
        <ActionButton className="button" disabled={busy} onClick={clear}><X size={17}/>{t(messages.cancel)}</ActionButton>
      </div>
    </>}
  </div>;
}
