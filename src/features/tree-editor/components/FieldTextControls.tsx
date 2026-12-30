"use client";
import {Bold,Italic,Underline,Strikethrough,Type,ChevronDown,Check,RotateCcw,List,ListOrdered,ListChevronsUpDown} from "lucide-react";
import {horizontalTextAlignmentIcons} from "../../../shared/ui/text-alignment-icons";
import {useState} from "react";
import {DropdownMenu} from "radix-ui";
import {getLocale} from "../../../shared/i18n/locales";
import {defaultFieldTextColor} from "../../../shared/theme/colors";
import {messages} from "../../../shared/i18n/translations";
import ColorField from "../../../shared/ui/ColorField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {cleanCardFieldFormat,type CardFieldTextFormat} from "../../../domain/trees/card-faces";
import {useWorkspace} from "../../../workspace/context";
import {usePreferences} from "../../preferences/preferences";

/** Shared per-field typography for card faces and table columns. */
const cardFontSizes=[8,9,10,11,12,13,14,16,18,20,24,28,32,36,40,48];
const horizontalAlignments=[["start",messages.cardFieldAlignStart,horizontalTextAlignmentIcons.start],["center",messages.cardFieldAlignCenter,horizontalTextAlignmentIcons.center],["end",messages.cardFieldAlignEnd,horizontalTextAlignmentIcons.end]] as const;
const listActions=[["bullet",messages.cardFieldBulletList,List],["number",messages.cardFieldNumberedList,ListOrdered]] as const;
const lineSpacings=["","1","1.15","1.5","2"] as const;
const typographyActions=[["bold",messages.cardFieldBold,Bold],["italic",messages.cardFieldItalic,Italic],["underline",messages.cardFieldUnderline,Underline],["strike",messages.cardFieldStrike,Strikethrough]] as const;

/** The narrow toolbar uses multi-select menu semantics; choosing one mark must
 * not close the menu or reset another mark. Escape/outside selection retain
 * the ordinary Radix keyboard and focus behavior used by the app's fields. */
export function CardTypographyMenu({name,format,disabled,update,reset,listDisabled=false,lineSpacingDisabled=false,showLayoutControls=true}:{
  name:string;format:CardFieldTextFormat;disabled:boolean;update:(patch:Partial<CardFieldTextFormat>)=>void;reset:()=>void;listDisabled?:boolean;lineSpacingDisabled?:boolean;showLayoutControls?:boolean
}){
  const {$tr}=useWorkspace();
  const {activeLanguage,languagePacks}=usePreferences();
  const direction=languagePacks.find(pack=>pack.code===activeLanguage)?.direction??getLocale(activeLanguage).direction;
  const [open,setOpen]=useState(false);
  const title=$tr(messages.cardFieldTypographyMenu);
  const active=typographyActions.some(([key])=>format[key]===true)||showLayoutControls&&(!!format.listStyle||format.lineSpacing!==undefined);
  if(disabled)return <button type="button" className="card-format-button card-compact-menu-trigger" disabled aria-label={title+": "+name}><Type size={15} aria-hidden="true"/><ChevronDown size={10} aria-hidden="true"/></button>;
  return <DropdownMenu.Root modal={false} dir={direction} open={open} onOpenChange={setOpen}>
    <DropdownMenu.Trigger type="button" className="card-format-button card-compact-menu-trigger"
      aria-label={title+": "+name} title={title} data-card-format-menu-active={active||undefined}>
      <Type size={15} aria-hidden="true"/><ChevronDown size={10} aria-hidden="true"/>
    </DropdownMenu.Trigger>
    <DropdownMenu.Content className="preference-menu field-menu-options card-typography-menu" align="start" sideOffset={4} collisionPadding={8} loop>
      {typographyActions.map(([key,message,Icon])=><DropdownMenu.CheckboxItem key={key} className="preference-menu-option"
        checked={format[key]===true} onCheckedChange={checked=>update({[key]:checked===true})}
        onSelect={event=>event.preventDefault()} data-card-menu-mark={key}>
        <span className="preference-menu-check"><DropdownMenu.ItemIndicator><Check size={14}/></DropdownMenu.ItemIndicator></span>
        <span className="card-style-menu-caption"><Icon size={16} aria-hidden="true"/><bdi>{$tr(message)}</bdi></span>
      </DropdownMenu.CheckboxItem>)}
      {showLayoutControls&&listActions.map(([key,message,Icon])=><DropdownMenu.CheckboxItem key={key} className="preference-menu-option"
        disabled={listDisabled} checked={format.listStyle===key} onCheckedChange={checked=>update({listStyle:checked===true?key:undefined})}
        onSelect={event=>event.preventDefault()} data-card-menu-list={key}>
        <span className="preference-menu-check"><DropdownMenu.ItemIndicator><Check size={14}/></DropdownMenu.ItemIndicator></span>
        <span className="card-style-menu-caption"><Icon size={16} aria-hidden="true"/><bdi>{$tr(message)}</bdi></span>
      </DropdownMenu.CheckboxItem>)}
      {showLayoutControls&&<DropdownMenu.Sub>
        <DropdownMenu.SubTrigger className="preference-menu-option" disabled={lineSpacingDisabled} data-card-menu-line-spacing="">
          <span className="preference-menu-check"/><span className="card-style-menu-caption"><ListChevronsUpDown size={16} aria-hidden="true"/><bdi>{$tr(messages.cardFieldLineSpacing)}</bdi></span><ChevronDown size={11}/>
        </DropdownMenu.SubTrigger>
        <DropdownMenu.SubContent className="preference-menu field-menu-options" sideOffset={4} collisionPadding={8}>
          <DropdownMenu.RadioGroup value={format.lineSpacing===undefined?"":String(format.lineSpacing)} onValueChange={value=>update({lineSpacing:value?Number(value):undefined})}>
            {lineSpacings.map(value=><DropdownMenu.RadioItem key={value} value={value} className="preference-menu-option" onSelect={event=>event.preventDefault()}>
              <span className="preference-menu-check"><DropdownMenu.ItemIndicator><Check size={14}/></DropdownMenu.ItemIndicator></span><bdi>{value||$tr(messages.cardFieldDefaultLineSpacing)}</bdi>
            </DropdownMenu.RadioItem>)}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.SubContent>
      </DropdownMenu.Sub>}
      {Object.keys(format).some(key=>showLayoutControls||key!=="listStyle"&&key!=="lineSpacing")&&<DropdownMenu.Item className="preference-menu-option" onSelect={reset}>
        <span className="preference-menu-check"/><span className="card-style-menu-caption"><RotateCcw size={15} aria-hidden="true"/><bdi>{$tr(messages.cardFieldResetStyle)}</bdi></span>
      </DropdownMenu.Item>}
    </DropdownMenu.Content>
  </DropdownMenu.Root>;
}
export function FieldListControls({name,value,disabled,change,listDisabled=false,lineSpacingDisabled=false,inline=false,iconOnly=false}:{name:string;value?:CardFieldTextFormat;disabled:boolean;listDisabled?:boolean;lineSpacingDisabled?:boolean;inline?:boolean;iconOnly?:boolean;change:(format:CardFieldTextFormat|undefined)=>void}){
  const {$tr}=useWorkspace();
  const format=cleanCardFieldFormat(value)??{};
  const update=(patch:Partial<CardFieldTextFormat>)=>change({...format,...patch});
  const label=(message:string)=>$tr(message)+": "+name;
  return <>
    {listActions.map(([key,title,Icon])=><button key={key} className={"card-format-button"+(inline?" card-inline-format-tool":"")} type="button" disabled={disabled||listDisabled}
      data-card-list-style={key} aria-label={label(title)} title={$tr(title)} aria-pressed={format.listStyle===key}
      onClick={()=>update({listStyle:format.listStyle===key?undefined:key})}><Icon size={15} aria-hidden="true"/></button>)}
    {disabled||lineSpacingDisabled?<button type="button" className={"card-format-button"+(inline?" card-inline-format-tool":"")} disabled aria-label={label(messages.cardFieldLineSpacing)}><ListChevronsUpDown size={15}/></button>:
      <FieldMenu className={"card-line-spacing card-icon-field-menu"+(iconOnly?" card-zone-spacing-icon"+(format.lineSpacing!==undefined?" card-zone-spacing-active":""):"")+(inline?" card-inline-format-tool":"")} aria-label={label(messages.cardFieldLineSpacing)}
        title={$tr(messages.cardFieldLineSpacing)+(iconOnly&&format.lineSpacing!==undefined?": "+format.lineSpacing:"")} value={format.lineSpacing===undefined?"":String(format.lineSpacing)}
        onValueChange={value=>update({lineSpacing:value?Number(value):undefined})}>
        {lineSpacings.map(value=><option key={value} value={value}><span className="card-style-menu-caption"><ListChevronsUpDown size={15} aria-hidden="true"/><span className="card-style-menu-name">{value||$tr(messages.cardFieldDefaultLineSpacing)}</span></span></option>)}
      </FieldMenu>}
  </>;
}

export default function FieldTextControls({name,value,disabled,change,listDisabled=false,lineSpacingDisabled=false,showLayoutControls=true,compact=false,defaultAlign="start"}:{name:string;value?:CardFieldTextFormat;defaultAlign?:NonNullable<CardFieldTextFormat["align"]>;disabled:boolean;listDisabled?:boolean;lineSpacingDisabled?:boolean;showLayoutControls?:boolean;compact?:boolean;change:(format:CardFieldTextFormat|undefined)=>void}){
  const {$tr}=useWorkspace();
  const format=cleanCardFieldFormat(value)??{};
  const update=(patch:Partial<CardFieldTextFormat>)=>change({...format,...patch});
  const label=(message:string)=>$tr(message)+": "+name;
  const reset=()=>change(showLayoutControls?undefined:{listStyle:format.listStyle,lineSpacing:format.lineSpacing});
  const AlignmentIcon=horizontalAlignments.find(([align])=>align===(format.align??defaultAlign))?.[2]??horizontalTextAlignmentIcons.start;
  return <div className={"card-text-tools"+(compact?" card-text-tools-compact":"")} role="group" aria-label={name}>
    {disabled?<button type="button" className="card-format-button" disabled aria-label={label(messages.textColor)}>
      <span className="card-format-color-swatch" style={{backgroundColor:format.color??defaultFieldTextColor}} aria-hidden="true"/>
    </button>:<ColorField value={format.color??defaultFieldTextColor} aria-label={label(messages.textColor)} onValueChange={color=>update({color})}/>}
    {disabled?<button type="button" className="card-format-button card-font-size" disabled aria-label={label(messages.cardFieldFontSize)}>{format.fontSize??"—"}</button>:
      <FieldMenu className="card-font-size" aria-label={label(messages.cardFieldFontSize)} title={$tr(messages.cardFieldFontSize)}
        value={format.fontSize===undefined?"":String(format.fontSize)}
        onValueChange={size=>update({fontSize:size?Number(size):undefined})}>
        <option value="">—</option>{cardFontSizes.map(size=><option key={size} value={String(size)}>{size}</option>)}
      </FieldMenu>}
    {!compact&&horizontalAlignments.map(([align,title,Icon])=>
      <button key={align} className="card-format-button card-align-button card-inline-format-tool" type="button" disabled={disabled}
        data-card-align={align} aria-label={label(title)} title={$tr(title)} aria-pressed={(format.align??defaultAlign)===align}
        onClick={()=>update({align})}><Icon size={15} aria-hidden="true"/></button>)}
    {!compact&&typographyActions.map(([key,title,Icon])=>
      <button key={key} className="card-format-button card-inline-format-tool" type="button" disabled={disabled} data-card-text-format={key}
        aria-label={label(title)} title={$tr(title)} aria-pressed={format[key]===true} onClick={()=>update({[key]:!format[key]})}><Icon size={15} aria-hidden="true"/></button>)}
    {!compact&&showLayoutControls&&<FieldListControls inline name={name} value={format} disabled={disabled} change={change}
      listDisabled={listDisabled} lineSpacingDisabled={lineSpacingDisabled}/>}
    {!compact&&Object.keys(format).some(key=>showLayoutControls||key!=="listStyle"&&key!=="lineSpacing")&&<button className="card-format-button card-inline-format-tool" type="button" disabled={disabled}
      aria-label={label(messages.cardFieldResetStyle)} title={$tr(messages.cardFieldResetStyle)} onClick={reset}><RotateCcw size={14} aria-hidden="true"/></button>}
    <div className="card-compact-format-tools">
      {disabled?<button type="button" className="card-format-button card-compact-menu-trigger" disabled aria-label={label(messages.cardFieldAlignMenu)}><AlignmentIcon data-card-horizontal-icon={format.align??defaultAlign} size={15} aria-hidden="true"/><ChevronDown size={10} aria-hidden="true"/></button>:
        <FieldMenu className="card-compact-align-menu card-icon-field-menu" aria-label={label(messages.cardFieldAlignMenu)}
          title={$tr(messages.cardFieldAlignMenu)} value={format.align??defaultAlign}
          onValueChange={align=>update({align:align as CardFieldTextFormat["align"]})}>
          {horizontalAlignments.map(([align,title,Icon])=><option key={align} value={align}><span className="card-style-menu-caption">
            <Icon data-card-horizontal-icon={align} size={15} aria-hidden="true"/><span className="card-style-menu-name">{$tr(title)}</span>
          </span></option>)}
        </FieldMenu>}
      <CardTypographyMenu name={name} format={format} disabled={disabled} listDisabled={listDisabled} lineSpacingDisabled={lineSpacingDisabled} showLayoutControls={showLayoutControls} update={update} reset={reset}/>
    </div>
  </div>;
}
