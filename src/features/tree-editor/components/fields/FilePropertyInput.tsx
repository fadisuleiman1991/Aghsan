"use client";
import {useEffect,useRef,useState} from "react";
import FileField from "../../../../shared/ui/FileField";
import ActionButton from "../../../../shared/ui/ActionButton";
import {messages} from "../../../../shared/i18n/translations";
import {uploadNodeAttachment} from "../../node-form/upload-node-attachment";
import {propertyFileMediaId} from "../../../../domain/properties/typed-property-values";
import MediaPreview from "../cards/MediaPreview";
export function FilePropertyValue({value,label,compact=false,iconOnly=false}:{value:string;label:string;compact?:boolean;iconOnly?:boolean}) {
 return propertyFileMediaId(value)?<MediaPreview src={value} label={label} compact={compact} iconOnly={iconOnly}/>:<span>—</span>;
}
export default function FilePropertyInput({value,onValueChange,label,disabled,t}:{value:string;onValueChange:(value:string)=>void;label:string;disabled?:boolean;t:(s:string)=>string}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[name,setName]=useState("");
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;}},[]);
 const latest=useRef(onValueChange);latest.current=onValueChange;
 return <span className="file-property-input" aria-busy={busy}>
  <FileField label={label} hasFile={!!value} disabled={busy||disabled} fileName={name} t={t} onSelect={async file=>{
   setBusy(true);setError("");try {const result=await uploadNodeAttachment(file);if(active.current){setName(file.name);latest.current(result);}}
   catch(e){if(active.current)setError(e instanceof Error?e.message:messages.nodeAttachmentUploadFailed);}
   finally{if(active.current)setBusy(false);}
  }}/>
  {!!value&&<><FilePropertyValue value={value} label={label} compact/><ActionButton type="button" disabled={busy||disabled} onClick={()=>{setName("");onValueChange("");}}>{t(messages.removeAttachment)}</ActionButton></>}
  {busy&&<span role="status">{t(messages.filePropertyUploading)}</span>}
  {error&&<span role="alert" className="compact-field-error">{t(error)}</span>}
 </span>;
}
