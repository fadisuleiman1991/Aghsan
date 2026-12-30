"use client";
import { Fragment, useEffect, useId, useRef, useState, type ComponentPropsWithRef } from "react";
import { ChevronDown, Check } from "lucide-react";
import { Popover } from "radix-ui";
import { usePreferences } from "../../features/preferences/preferences";
import {foldSearchText} from "../../domain/filtering/search-text";
import { messages } from "../i18n/translations";

type Props = Omit<ComponentPropsWithRef<"input">,"type" | "list" | "value"> & {
  value: string;
  options: readonly string[];
  optionLabels?: Record<string,string>;
  optionGroups?: Record<string,string>;
  /** Single-input editor in the direct-entry table; no extra tab stop. */
  inline?: boolean;
  allowFreeText?: boolean;
  onValueChange: (value: string) => void;
};

const normalize = (value:string)=>value.trim().toLocaleLowerCase();
export function matchingChoiceValues(options:readonly string[], labels:Record<string,string>|undefined, query:string) {
  const search = (value:string) => foldSearchText(value.trim());
  const needle=search(query);
  return [...new Set(options.filter(Boolean))].filter(option=>
    !needle || search(option).includes(needle) || search(labels?.[option]??option).includes(needle));
}
/** The query is separate from the canonical stored value in a closed choice
 * field. Free-text fields accept unmatched text as well as a chosen value. */
export default function ChoiceTextInput({
  options, optionLabels, optionGroups, inline, allowFreeText=true, onValueChange, value, disabled,
  onChange, onFocus, onBlur, onKeyDown, ref, ...props
}: Props) {
  const id=useId();
  const {t}=usePreferences();
  const anchor=useRef<HTMLSpanElement>(null);
  const inputRef=useRef<HTMLInputElement|null>(null);
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState<string|null>(null);
  const [highlight,setHighlight]=useState(-1);
  const choices=matchingChoiceValues(options,optionLabels,query??"");
  const shown=query===null||!query.trim()?["",...choices]:choices;
  const label=(choice:string)=>choice ? optionLabels?.[choice]??choice : t(messages.noValue);
  const display=options.includes(value)?label(value):value;
  const close=()=>{setOpen(false);setQuery(null);setHighlight(-1);};
  const select=(choice:string)=>{
    onValueChange(choice);
    inputRef.current?.focus({preventScroll:true});
    close();
  };
  const suggest=(text:string)=>{
    setQuery(text);setOpen(true);setHighlight(-1);
    // A strict field only changes on an explicit choice (including Enter),
    // not when a partially typed search happens to equal another value.
    if(!allowFreeText)return;
    const exact=options.filter(option=>normalize(option)===normalize(text)||normalize(optionLabels?.[option]??option)===normalize(text));
    if (!text) onValueChange("");
    else if (options.includes(text)) onValueChange(text);
    else if (exact.length===1) onValueChange(exact[0]);
    else onValueChange(text);
  };
  const visible=open&&!disabled;
  useEffect(()=>{
    if(visible&&highlight>=0&&typeof document!=="undefined")document.getElementById?.(id+"-"+highlight)?.scrollIntoView?.({block:"nearest"});
  },[visible,highlight,id]);
  return <Popover.Root open={visible} onOpenChange={next=>{if(next){setOpen(true);setQuery(null);}else close();}}>
    <Popover.Anchor asChild>
      <span className={"choice-text-field"+(inline?" choice-text-inline":"")} ref={anchor}>
        <input {...props} type="text" dir={props.dir??"auto"} role="combobox" aria-autocomplete="list"
          aria-haspopup="listbox" aria-expanded={visible} aria-controls={visible?id:undefined}
          aria-activedescendant={visible&&highlight>=0?id+"-"+highlight:undefined}
          autoComplete="off" disabled={disabled} maxLength={props.maxLength??10000}
          value={query??display}
          ref={element=>{
            inputRef.current=element;
            if(typeof ref==="function")ref(element);else if(ref)ref.current=element;
          }}
          onFocus={event=>{setOpen(true);setHighlight(-1);onFocus?.(event);}}
          onClick={event=>{props.onClick?.(event);if(!visible){setOpen(true);setHighlight(-1);}}}
          onChange={event=>{onChange?.(event);suggest(event.currentTarget.value);}}
          onBlur={event=>{
            if(anchor.current?.contains(event.relatedTarget as Node))return;
            close();onBlur?.(event);
          }}
          onKeyDown={event=>{
            if (!event.nativeEvent?.isComposing && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
              if (event.key==="ArrowDown" || event.key==="ArrowUp") {
                if(!visible){setOpen(true);setHighlight(event.key==="ArrowDown"?0:shown.length-1);}
                else if(shown.length)setHighlight(prior=>event.key==="ArrowDown"?(prior+1)%shown.length:(prior<=0?shown.length-1:prior-1));
                event.preventDefault();event.stopPropagation();return;
              }
              if(event.key==="Escape"&&visible){close();event.preventDefault();event.stopPropagation();return;}
              if(event.key==="Enter"&&visible) {
                const exact=query!==null?shown.filter(choice=>normalize(choice)===normalize(query)||normalize(label(choice))===normalize(query)):[];
                const picked=highlight>=0?shown[highlight]:!allowFreeText&&query!==null?(exact.length===1?exact[0]:shown.length===1?shown[0]:undefined):undefined;
                if(picked!==undefined){select(picked);event.preventDefault();event.stopPropagation();return;}
                // Enter on a typed value follows the existing direct-entry navigation.
                close();
                if(!inline){event.preventDefault();return;}
              }
            }
            if(event.key==="Tab")close();
            onKeyDown?.(event);
          }}/>
        {!inline&&<button type="button" className="field-menu-trigger choice-text-options"
          disabled={disabled} aria-label={t(messages.allowedValues)} title={t(messages.allowedValues)}
          aria-expanded={visible} aria-controls={visible?id:undefined}
          onPointerDown={event=>event.preventDefault()} onClick={()=>{if(visible)close();else{setQuery(null);setOpen(true);inputRef.current?.focus({preventScroll:true});}}}>
          <ChevronDown size={16} aria-hidden="true"/>
        </button>}
      </span>
    </Popover.Anchor>
    <Popover.Content className="preference-menu choice-text-suggestions" align="start" sideOffset={4}
      collisionPadding={8} onOpenAutoFocus={event=>event.preventDefault()} onCloseAutoFocus={event=>event.preventDefault()}
      onInteractOutside={event=>{if(anchor.current?.contains(event.target as Node))event.preventDefault();}}>
      <div role="listbox" id={id} aria-label={t(messages.allowedValues)}>
        {shown.map((choice,index)=><Fragment key={choice}>
          {optionGroups?.[choice]&&optionGroups[choice]!==optionGroups[shown[index-1]]&&<div className="property-menu-group-label" aria-hidden="true">{optionGroups[choice]}</div>}
          <button type="button" role="option" tabIndex={-1}
          id={id+"-"+index} key={choice} aria-selected={value===choice} data-highlighted={index===highlight||undefined}
          data-choice-value={choice} className="preference-menu-option"
          onPointerDown={event=>event.preventDefault()} onClick={()=>select(choice)}>
          <span className="preference-menu-check">{value===choice&&<Check size={14}/>}</span><bdi>{label(choice)}</bdi>
        </button></Fragment>)}
        {!shown.length&&<p className="muted choice-text-no-match">{t(messages.filterNoMatchingValues)}</p>}
      </div>
    </Popover.Content>
  </Popover.Root>;
}
