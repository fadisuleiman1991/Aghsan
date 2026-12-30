"use client";
import {Repeat2} from "lucide-react";
import {Popover} from "radix-ui";
import KeyboardPopover from "../../../shared/ui/KeyboardPopover";
import {messages} from "../../../shared/i18n/translations";
import type {MultiSortOccurrence} from "../multi-sort-occurrences";
import {LinkPropertyValue} from "./fields/LinkPropertyInput";
import {FilePropertyValue} from "./fields/FilePropertyInput";
export function MultiSortRepeat({occurrence,label,t,file=false,link=false,showValue=false,iconOnly=false}:{occurrence:MultiSortOccurrence;label:string;t:(s:string)=>string;file?:boolean;link?:boolean;showValue?:boolean;iconOnly?:boolean}) {
 return <span className="multi-sort-repeat">
  {showValue&&(link?<LinkPropertyValue value={occurrence.value}/>:file?<FilePropertyValue value={occurrence.value} label={label} compact iconOnly={iconOnly}/>:<bdi className="multi-sort-value">{occurrence.display}</bdi>)}
  <Popover.Root><Popover.Trigger type="button" className="icon-button multi-sort-repeat-trigger" title={t(messages.multiSortOtherValues)+": "+label} aria-label={t(messages.multiSortOtherValues)+": "+label} onClick={e=>e.stopPropagation()}><Repeat2 size={13} aria-hidden="true"/></Popover.Trigger>
    <KeyboardPopover className="preference-menu multi-sort-other-values" align="start" sideOffset={4} collisionPadding={8}>
       <strong>{label}</strong>
       <ul>{(link?occurrence.otherRawValues??occurrence.otherValues:occurrence.otherValues).map((value,i)=><li key={i}>{link?<LinkPropertyValue value={value}/>:file?<FilePropertyValue value={value} label={label} compact iconOnly={iconOnly}/>:<bdi>{value||"—"}</bdi>}</li>)}</ul>
    </KeyboardPopover>
  </Popover.Root>
 </span>;
}
