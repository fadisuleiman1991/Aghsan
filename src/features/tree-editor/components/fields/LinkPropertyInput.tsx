"use client";
import {useState,useRef,useEffect} from "react";
import {Link2} from "lucide-react";
import {Popover} from "radix-ui";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
import {CompactFieldGroup,CompactField} from "../../../../shared/ui/CompactField";
import {messages} from "../../../../shared/i18n/translations";
import {usePreferences} from "../../../preferences/preferences";
import {readPropertyLink,encodePropertyLink,validPropertyLink,validatedPropertyLink,propertyLinkDisplay,emptyPropertyLink} from "../../../../domain/properties/link-property-value";

export function LinkPropertyValue({value}:{value:string}) {
  const link=validatedPropertyLink(value);
  return link?<a className="property-link-value" href={link.href} target="_blank" rel="noopener noreferrer" title={link.href}
    onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}><bdi>{link.label}</bdi></a>:<span>{emptyPropertyLink(value)?"":"—"}</span>;
}
export function LinkPropertyValues({values}:{values:readonly string[]}) {
  return <>{values.map((value,index)=><span key={index}>{index>0?" · ":""}<LinkPropertyValue value={value}/></span>)}</>;
}
export default function LinkPropertyInput({label,value,onChange,disabled=false,required=false}:{label:string;value:string;onChange:(value:string)=>void;disabled?:boolean;required?:boolean}) {
 const {t}=usePreferences();const {url,label:caption}=readPropertyLink(value);const [addressTouched,setAddressTouched]=useState(false);
 return <CompactFieldGroup className="link-property-input">
   <CompactField label={t(messages.richTextUrl)}>
      <input type="text" inputMode="url" autoCapitalize="none" spellCheck={false} dir="ltr" aria-label={label+" · "+t(messages.richTextUrl)} aria-required={required||undefined} disabled={disabled}
        value={url} placeholder="https://example.com" maxLength={2048} onFocus={()=>setAddressTouched(false)} onBlur={()=>setAddressTouched(true)} onChange={e=>onChange(encodePropertyLink(e.target.value,caption))}/>
   </CompactField>
   <CompactField label={t(messages.linkPropertyCaption)}>
      <input type="text" dir="auto" aria-label={label+" · "+t(messages.linkPropertyCaption)} disabled={disabled}
        value={caption} maxLength={2000} onChange={e=>onChange(encodePropertyLink(url,e.target.value))}/>
   </CompactField>
   {addressTouched&&value&&!validPropertyLink(value)&&<small role="alert" className="form-error compact-field-error">{t(messages.linkPropertyInvalid)}</small>}
 </CompactFieldGroup>;
}
/** Direct table entry stages URL and caption together before committing. */
export function LinkPropertyPopover({label,value,disabled,editFocused,nodeId,column,onSave}:{label:string;value:string;disabled?:boolean;editFocused?:boolean;nodeId:string;column:string;onSave:(value:string)=>boolean}) {
 const {t}=usePreferences();const [open,setOpen]=useState(false),[draft,setDraft]=useState(value);
 const trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(editFocused)trigger.current?.focus({preventScroll:true});},[editFocused]);
 return <Popover.Root open={open} onOpenChange={next=>{if(next)setDraft(value);setOpen(next);}}>
   <Popover.Trigger ref={trigger} type="button" className="direct-entry-cell multiple-property-trigger" disabled={disabled} data-entry-node={nodeId} data-entry-column={column} aria-label={label+" · "+t(messages.linkPropertyEdit)}>
      <span className="multiple-property-summary">{propertyLinkDisplay(value)||"—"}</span><Link2 size={15}/>
   </Popover.Trigger>
   <KeyboardPopover className="preference-menu multiple-property-popover" align="start" sideOffset={4} collisionPadding={8}>
      <LinkPropertyInput label={label} value={draft} onChange={setDraft} disabled={disabled}/>
      <div className="dialog-action-group"><button type="button" className="button" onClick={()=>setOpen(false)}>{t(messages.cancel)}</button>
        <button type="button" className="button primary" disabled={disabled||!validPropertyLink(draft)} onClick={()=>{if(onSave(draft))setOpen(false);}}>{t(messages.apply)}</button></div>
   </KeyboardPopover>
 </Popover.Root>;
}
