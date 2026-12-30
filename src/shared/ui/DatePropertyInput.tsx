"use client";
import { CalendarDays } from "lucide-react";
import { Popover } from "radix-ui";
import { messages } from "../i18n/translations";
import { usePreferences } from "../../features/preferences/preferences";
import { propertyDateValue } from "../../domain/properties/typed-property-values";
import KeyboardPopover from "./KeyboardPopover";

type Props={value:string;onValueChange:(value:string)=>void;label:string;disabled?:boolean;required?:boolean;t:(s:string)=>string;compact?:boolean};

/** Use a single compact trigger in a table/search filter. Opening it exposes
 * both native date and optional time widgets without expanding the row. */
export default function DatePropertyInput({value,onValueChange,label,disabled,required,t,compact=false}:Props) {
 const {activeLanguage}=usePreferences();
 const [date="",time=""]=value.split("T");
 const fields=<span className="date-property-input" role="group" aria-label={label}>
   <input type="date" aria-label={label} value={date} disabled={disabled} required={required}
     min="0001-01-01" max="9999-12-31" onChange={event=>onValueChange(event.target.value?(event.target.value+(time?"T"+time:"")):"")}/>
   <input type="time" aria-label={label+" · "+t(messages.datePropertyTime)} step={60} value={time} disabled={disabled||!date}
     onChange={event=>onValueChange(date+(event.target.value?"T"+event.target.value:""))}/>
 </span>;
 if(!compact)return fields;
 const display=propertyDateValue(value,activeLanguage)||"—";
 return <Popover.Root>
   <Popover.Trigger type="button" className="date-property-trigger field-menu-trigger" title={display} aria-label={label+": "+display} disabled={disabled}>
     <CalendarDays size={14} aria-hidden="true"/><bdi>{display}</bdi>
   </Popover.Trigger>
   <KeyboardPopover className="preference-menu date-property-popover" align="start" sideOffset={4} collisionPadding={8}>
     {fields}
   </KeyboardPopover>
 </Popover.Root>;
}
