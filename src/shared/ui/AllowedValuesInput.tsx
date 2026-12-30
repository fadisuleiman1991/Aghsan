"use client";
import { useId } from "react";
import { duplicateAllowedValue } from "../../domain/properties/property-types";
import { messages } from "../i18n/translations";
import RequiredMark from "./RequiredMark";

export default function AllowedValuesInput({value,onChange,t,disabled=false}: {
  value:string; onChange:(value:string)=>void; t:(message:string)=>string; disabled?:boolean;
}) {
  const errorId=useId();
  const invalid=duplicateAllowedValue(value)!==undefined;
  return <label>
    <span>{t(messages.allowedValuesOnePerLine)}<RequiredMark/></span>
    <textarea dir="auto" required rows={3} value={value} disabled={disabled}
      aria-invalid={invalid||undefined} aria-describedby={invalid?errorId:undefined}
      onChange={event=>onChange(event.target.value)}/>
    {invalid&&<small id={errorId} role="alert" className="form-error compact-field-error">{t(messages.allowedValuesMustBeUnique)}</small>}
  </label>;
}
