"use client";
import {useState,useRef,useEffect} from "react";
import {Popover} from "radix-ui";
import {ListPlus} from "lucide-react";
import KeyboardPopover from "../../../../shared/ui/KeyboardPopover";
import {messages} from "../../../../shared/i18n/translations";
import {validPropertyLink} from "../../../../domain/properties/link-property-value";
import {duplicatePropertyValueIndices} from "../../../../domain/properties/multiple-property-values";
import type {PropertyDefinition} from "../../../../domain/properties/tree-properties";
import {usePreferences} from "../../../preferences/preferences";
import {MultiplePropertyInput} from "./TypedPropertyInput";

export default function MultiplePropertyPopover({definition,label,values,display,disabled,editFocused,nodeId,column,onSave}:{definition:PropertyDefinition;label:string;values:string[];display?:React.ReactNode;disabled?:boolean;editFocused?:boolean;nodeId:string;column:string;onSave:(values:string[])=>boolean}){
 const {t}=usePreferences();const [open,setOpen]=useState(false),[draft,setDraft]=useState(values);
 const ref=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(editFocused)ref.current?.focus({preventScroll:true});},[editFocused]);
 return <Popover.Root open={open} onOpenChange={next=>{if(next)setDraft([...values]);setOpen(next);}}>
   <Popover.Trigger ref={ref} type="button" className="direct-entry-cell multiple-property-trigger" disabled={disabled} data-entry-node={nodeId} data-entry-column={column} aria-label={label+": "+values.join(" · ")}>
     <span className="multiple-property-summary">{display||values.join(" · ")||"—"}</span><ListPlus size={15}/>
   </Popover.Trigger>
   <KeyboardPopover className="preference-menu multiple-property-popover" align="start" sideOffset={4} collisionPadding={8}>
     <MultiplePropertyInput definition={definition} label={label} values={draft} onChange={setDraft} disabled={disabled} compact required={definition.required}/>
     <button type="button" className="button primary full" disabled={disabled||duplicatePropertyValueIndices(draft,definition).length>0||(definition.type==="link"&&draft.some(value=>!validPropertyLink(value)))} onClick={()=>{if(onSave(draft))setOpen(false);}}>{t(messages.apply)}</button>
   </KeyboardPopover>
 </Popover.Root>;
}
