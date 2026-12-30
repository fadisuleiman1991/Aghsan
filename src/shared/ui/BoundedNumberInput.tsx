"use client";
import { useState, type ComponentPropsWithoutRef } from "react";

/** A bounded native number field must allow a temporarily empty or partial
 * draft. Keep its saved number usable even if an action runs before blur. */
export default function BoundedNumberInput({ value, min, max, onValueChange, ...props }:
  Omit<ComponentPropsWithoutRef<"input">,"type"|"value"|"defaultValue"|"min"|"max"|"onChange"|"onBlur"|"onKeyDown"> & {
    value:number; min:number; max:number; onValueChange:(value:number)=>void;
  }) {
  const [draft,setDraft]=useState<string|null>(null);
  return <input {...props} type="number" min={min} max={max} value={draft??String(value)}
    onChange={event=>{
      const text=event.currentTarget.value;
      setDraft(text);
      if(!text.trim())return;
      const number=Number(text);
      if(!Number.isFinite(number))return;
      const bounded=Math.min(max,Math.max(min,number));
      if(bounded!==value)onValueChange(bounded);
    }}
    onBlur={()=>setDraft(null)}
    onKeyDown={event=>{
      if(event.key==="Enter"&&!event.nativeEvent.isComposing){
        event.preventDefault();
        event.currentTarget.blur();
      }
    }}
  />;
}
