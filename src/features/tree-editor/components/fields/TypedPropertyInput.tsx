"use client";
import {useEffect,useRef,useState} from "react";
import { Plus,X } from "lucide-react";
import LinkPropertyInput from "./LinkPropertyInput";
import RichTextField from "../../../../shared/ui/RichTextField";
import type { RichText } from "../../../../domain/trees/rich-text";
import DatePropertyInput from "../../../../shared/ui/DatePropertyInput";
import FilePropertyInput from "./FilePropertyInput";
import ChoiceTextInput from "../../../../shared/ui/ChoiceTextInput";
import { findTranslation } from "../../../../domain/trees/manual-data-translations";
import {maxPropertyValues,duplicatePropertyValueIndices,propertyValueIdentity} from "../../../../domain/properties/multiple-property-values";
import type { PropertyDefinition } from "../../../../domain/properties/tree-properties";
import { messages } from "../../../../shared/i18n/translations";
import { usePreferences } from "../../../preferences/preferences";

type Props={definition:Pick<PropertyDefinition,"type"|"options"|"dataTranslations">;label:string;value:string;onChange:(value:string)=>void;disabled?:boolean;required?:boolean;compact?:boolean;doc?:RichText;onRichChange?:(value:string,doc?:RichText)=>void};
export function TypedPropertyInput({definition:d,label,value,onChange,disabled,required,compact,doc,onRichChange}:Props){
 const {t,activeLanguage}=usePreferences();
 if(d.type==="heading")return null;
 if(d.type==="date")return <DatePropertyInput label={label} value={value} disabled={disabled} required={required} t={t} compact={compact} onValueChange={onChange}/>;
 if(d.type==="link")return <LinkPropertyInput label={label} value={value} onChange={onChange} disabled={disabled} required={required}/>;
 if(d.type==="file")return <FilePropertyInput label={label} value={value} disabled={disabled} t={t} onValueChange={onChange}/>;
 if(d.type==="select"||d.type==="selectText")return <ChoiceTextInput aria-label={label} aria-required={!!required} disabled={disabled} value={value} options={d.options} allowFreeText={d.type==="selectText"} optionLabels={Object.fromEntries(d.options.map(v=>[v,findTranslation(d.dataTranslations,v,activeLanguage)||v]))} onValueChange={onChange}/>;
 if(d.type==="multiline"&&onRichChange)return <RichTextField label={label} value={value} doc={doc} onChange={onRichChange} disabled={disabled} required={required} maxLength={10000} rows={compact?2:4}/>;
 if(d.type==="multiline")return <textarea dir="auto" aria-label={label} aria-required={!!required} disabled={disabled} rows={compact?2:4} maxLength={10000} value={value} onChange={e=>onChange(e.target.value)}/>;
 return <input dir={d.type==="number"?"ltr":"auto"} aria-label={label} aria-required={!!required} disabled={disabled} type={d.type==="number"?"number":"text"} step={d.type==="number"?"any":undefined} maxLength={d.type==="number"?undefined:10000} value={value} onChange={e=>onChange(e.target.value)}/>;
}

type Row={id:number;value:string;doc?:RichText};
export function MultiplePropertyInput({definition,label,values,onChange,disabled,required,compact,richDocs,onRichValuesChange}:Omit<Props,"value"|"onChange">&{values:readonly string[];onChange:(values:string[])=>void;richDocs?:RichText[];onRichValuesChange?:(values:string[],docs:RichText[])=>void}){
 const {t}=usePreferences();
 const nextId=useRef(0);
 const [rows,setRows]=useState<Row[]>(()=>values.map(value=>({id:nextId.current++,value,doc:richDocs?.find(d=>d.text===value)})));
 const current=useRef(rows);current.current=rows;
 const emitted=useRef(JSON.stringify(values));
 // Undo/reload or a different controlled value replaces the draft. Local blank
 // rows retain their IDs for asynchronous file upload completion.
 useEffect(()=>{
  const signature=JSON.stringify(values);
  if(signature!==emitted.current){emitted.current=signature;const next=values.map(value=>({id:nextId.current++,value,doc:richDocs?.find(d=>d.text===value)}));current.current=next;setRows(next);}
 },[values]);
 const update=(next:Row[])=>{
  current.current=next;setRows(next);
  const values=next.map(row=>row.value);emitted.current=JSON.stringify(values);if(onRichValuesChange)onRichValuesChange(values,next.flatMap(row=>row.doc?[row.doc]:[]));else onChange(values);
 };
 const duplicateRows=new Set(duplicatePropertyValueIndices(rows.map(row=>row.value),definition));
 return <div className="multiple-property-values" role="group" aria-label={label} aria-invalid={duplicateRows.size?true:undefined}>
  {rows.map((row,index)=><div className="multiple-property-row" key={row.id} aria-invalid={duplicateRows.has(index)||undefined}>
   <TypedPropertyInput definition={definition.type==="select"?{...definition,options:definition.options.filter(option=>option===row.value||!rows.some(other=>other.id!==row.id&&propertyValueIdentity(other.value,definition)===propertyValueIdentity(option,definition)))}:definition} label={label+" "+(index+1)} value={row.value} disabled={disabled} required={required&&rows.length===1} compact={compact} doc={row.doc} onRichChange={onRichValuesChange?(value,doc)=>update(current.current.map(r=>r.id===row.id?{...r,value,doc}:r)):undefined} onChange={value=>update(current.current.map(r=>r.id===row.id?{...r,value,doc:undefined}:r))}/>
   <button type="button" className="icon-button" disabled={disabled} title={t(messages.propertyRemoveValue)} aria-label={t(messages.propertyRemoveValue)+" "+(index+1)} onClick={()=>update(current.current.filter(r=>r.id!==row.id))}><X size={15}/></button>
  </div>)}
  {duplicateRows.size>0&&<small role="alert" className="form-error compact-field-error">{t(messages.duplicatePropertyValues)}</small>}
  <button type="button" className="button multiple-property-add" disabled={disabled||rows.length>=maxPropertyValues} onClick={()=>update([...current.current,{id:nextId.current++,value:""}])}><Plus size={15}/>{t(messages.propertyAddValue)}</button>
 </div>;
}
