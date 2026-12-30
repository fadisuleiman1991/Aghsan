"use client";
import {useContext,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {Maximize2,Bold,Italic,Underline,Strikethrough,Link2,Unlink,Undo2,Redo2,RemoveFormatting,List,ListOrdered} from "lucide-react";
import InfoDialogButton from "./InfoDialogButton";
import Dialog,{DialogChildLayer} from "./Dialog";
import {horizontalTextAlignmentIcons} from "./text-alignment-icons";
import FieldMenu from "./FieldMenu";
import RichTextValue from "./RichTextValue";
import {applyTextMark,clearTextMarks,editRichText,normalizeRichText,safeTextLink,richTextRuns,type RichText,type TextMark} from "../../domain/trees/rich-text";
import {usePreferences} from "../../features/preferences/preferences";
import {messages} from "../i18n/translations";

export type RichEditorControls={insert:(text:string,joiner?:string,separator?:string)=>void;preservePointerFocus:()=>boolean};
import {insertSeparatedTemplateToken,insertTemplateText} from "../../domain/properties/template-fields";
type Props={label:string;value:string;doc?:RichText;onChange:(text:string,doc?:RichText)=>void;maxLength:number;rows?:number;disabled?:boolean;required?:boolean;editorOnly?:boolean;renderTools?:(controls:RichEditorControls)=>ReactNode};
const copy={
  title:messages.richTextTitle,
  preview:messages.richTextPreview,
  source:messages.richTextSource,
  bold:messages.richTextBold,
  italic:messages.richTextItalic,
  underline:messages.richTextUnderline,
  strike:messages.richTextStrike,
  color:messages.textColor,
  background:messages.richTextBackground,
  size:messages.richTextSize,
  font:messages.font,
  start:messages.richTextStart,
  center:messages.richTextCenter,
  end:messages.richTextEnd,
  justify:messages.richTextJustify,
  list:messages.richTextList,
  number:messages.cardFieldNumberedList,
  clear:messages.richTextClear,
  link:messages.richTextLink,
  unlink:messages.richTextUnlink,
  url:messages.richTextUrl,
  selection:messages.richTextSelection,
  invalid:messages.richTextInvalid,
  undo:messages.undo,
  redo:messages.richTextRedo,
  limit:messages.richTextLimit,
} as const;
export default function RichTextField({label,value,doc,onChange,maxLength,rows=3,disabled,required,editorOnly,renderTools}:Props) {
  const {t}=usePreferences();
  const tr=(key:keyof typeof copy)=>t(copy[key]);
  const [open,setOpen]=useState(false);
  const [draft,setDraft]=useState<RichText>({text:"",marks:[]});
  const [undo,setUndo]=useState<RichText[]>([]),[redo,setRedo]=useState<RichText[]>([]);
  const [url,setUrl]=useState(""),[linkOpen,setLinkOpen]=useState(false),[error,setError]=useState("");
  const input=useRef<HTMLTextAreaElement>(null),selection=useRef({start:0,end:0});
  const layer=useContext(DialogChildLayer),setChildActive=layer?.setActive;
  useLayoutEffect(()=>{if(open&&setChildActive){setChildActive(true);return ()=>setChildActive(false);}},[open,setChildActive]);
  const begin=()=>{setDraft(normalizeRichText(doc,value)??{text:value,marks:[]});setUndo([]);setRedo([]);setError("");setLinkOpen(false);selection.current=renderTools?{start:value.length,end:value.length}:{start:0,end:0};setOpen(true);};
  const remember=()=>{if(input.current)selection.current={start:input.current.selectionStart,end:input.current.selectionEnd};};
  const restore=()=>requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(selection.current.start,selection.current.end);});
  const update=(next:RichText)=>{if(next.marks.length>500||next.text.length>maxLength){setError(tr("limit"));return;}setUndo(old=>[...old.slice(-49),draft]);setRedo([]);setDraft(next);setError("");};
  const controls:RichEditorControls={
    insert:(text,joiner,separator)=>{
      const {start,end}=selection.current;
      const prefix=joiner&&start===end&&start>0&&!/\s/.test(draft.text[start-1])?joiner:"";
      const result=separator?insertSeparatedTemplateToken(draft.text,text,separator,start,end):insertTemplateText(draft.text,prefix+text,start,end);
      if(result.value.length>maxLength)return;
      update(editRichText(draft,result.value));selection.current={start:result.caret,end:result.caret};restore();
    },
    preservePointerFocus:()=>{if(input.current?.ownerDocument.activeElement!==input.current)return false;remember();return true;},
  };
  const apply=(style:Omit<TextMark,"start"|"end">,paragraph=false)=>{
    let {start,end}=selection.current;
    if(paragraph){start=(start===0?0:draft.text.lastIndexOf("\n",start-1)+1);const next=draft.text.indexOf("\n",end);end=next===-1?draft.text.length:next;}
    if(start===end){setError(tr("selection"));return;}
    update(applyTextMark(draft,start,end,style));restore();
  };
  const toggle=(key:"bold"|"italic"|"underline"|"strike")=>{
    const {start,end}=selection.current;
    const runs=richTextRuns(draft).filter(r=>r.start<end&&r.end>start);
    apply({[key]:!runs.length||!runs.every(r=>r.style[key])});
  };
  const list=(number:boolean)=>{
    const {start,end}=selection.current;
    const from=(start===0?0:draft.text.lastIndexOf("\n",start-1)+1);
    const next=draft.text.indexOf("\n",end),to=next===-1?draft.text.length:next;
    const lines=draft.text.slice(from,to).split("\n");
    const replacement=lines.map((l,i)=>(number?(i+1)+". ":"• ")+l.replace(/^(?:• |\d+\. )/,"")).join("\n");
    update(editRichText(draft,draft.text.slice(0,from)+replacement+ draft.text.slice(to)));selection.current={start:from,end:from+replacement.length};restore();
  };
  const tool=(name:keyof typeof copy,Icon:React.ComponentType<{size?:number}>,action:()=>void,off=false)=><button type="button" className={"icon-button"+(name==="start"||name==="center"||name==="end"?" card-align-button":"")} data-card-align={name==="start"||name==="center"||name==="end"?name:undefined} disabled={off} aria-label={tr(name)} title={tr(name)} onMouseDown={e=>e.preventDefault()} onClick={action}><Icon size={18}/></button>;
  const child=open&&<Dialog open={!layer||layer.active} title={tr("title")+" · "+label} className="modal rich-text-dialog" onCloseRequest={()=>setOpen(false)} dismissOnBackdrop={false}
    headingActions={<InfoDialogButton title={t(messages.dialogContextHelpTitle,tr("title")+" · "+label)}><p>{t(messages.dialogHelpRichTextSteps)}</p><p>{t(messages.dialogHelpRichTextNote)}</p></InfoDialogButton>}
    footer={<><button type="button" className="button" onClick={()=>setOpen(false)}>{t(messages.cancel)}</button><button type="button" className="primary button" onClick={()=>{onChange(draft.text,normalizeRichText(draft,draft.text));setOpen(false);}}>{t(messages.save)}</button></>}>
    <div className="rich-text-toolbar" role="toolbar" aria-label={tr("title")}>
      {tool("undo",Undo2,()=>{const previous=undo.at(-1);if(previous){setRedo([draft,...redo]);setUndo(undo.slice(0,-1));setDraft(previous);}},!undo.length)}
      {tool("redo",Redo2,()=>{if(redo.length){setUndo([...undo,draft]);setDraft(redo[0]);setRedo(redo.slice(1));}},!redo.length)}
      {tool("bold",Bold,()=>toggle("bold"))}{tool("italic",Italic,()=>toggle("italic"))}{tool("underline",Underline,()=>toggle("underline"))}{tool("strike",Strikethrough,()=>toggle("strike"))}
      <label className="rich-color" title={tr("color")}><span>A</span><input type="color" aria-label={tr("color")} onChange={e=>apply({color:e.target.value})}/></label>
      <label className="rich-color" title={tr("background")}><span>▧</span><input type="color" defaultValue="#ffff00" aria-label={tr("background")} onChange={e=>apply({background:e.target.value})}/></label>
      <FieldMenu className="rich-text-select" aria-label={tr("size")} title={tr("size")} value="" onValueChange={value=>{if(value)apply({size:Number(value)});}}><option value="" disabled>{tr("size")}</option>{[8,10,12,14,16,18,20,24,28,32,36,48,72].map(n=><option key={n}>{n}</option>)}</FieldMenu>
      <FieldMenu className="rich-text-select" aria-label={tr("font")} title={tr("font")} value="" onValueChange={value=>{if(value)apply({font:value as TextMark["font"]});}}><option value="" disabled>{tr("font")}</option>{["sans-serif","serif","monospace"].map(f=><option key={f}>{f}</option>)}</FieldMenu>
      {tool("start",horizontalTextAlignmentIcons.start,()=>apply({align:"start"},true))}{tool("center",horizontalTextAlignmentIcons.center,()=>apply({align:"center"},true))}{tool("end",horizontalTextAlignmentIcons.end,()=>apply({align:"end"},true))}{tool("justify",horizontalTextAlignmentIcons.justify,()=>apply({align:"justify"},true))}
      {tool("list",List,()=>list(false))}{tool("number",ListOrdered,()=>list(true))}
      {tool("link",Link2,()=>{if(selection.current.start===selection.current.end){setError(tr("selection"));return;}setUrl("");setLinkOpen(true);})}
      {tool("unlink",Unlink,()=>apply({href:null}))}
      {tool("clear",RemoveFormatting,()=>{const {start,end}=selection.current;if(start===end){update({text:draft.text,marks:[]});}else update(clearTextMarks(draft,start,end));restore();})}
    </div>
    {linkOpen&&<div className="rich-link-row dialog-action-group"><input dir="ltr" type="url" aria-label={tr("url")} placeholder="https://…" value={url} onChange={e=>setUrl(e.target.value)}/><button type="button" className="button" onClick={()=>{const href=safeTextLink(url.trim());if(!href){setError(tr("invalid"));return;}apply({href});setLinkOpen(false);}}>{t(messages.save)}</button><button type="button" className="button" onClick={()=>setLinkOpen(false)}>{t(messages.cancel)}</button></div>}
    {error&&<small role="alert" className="form-error">{error}</small>}
    <div className="rich-text-panes">
      <label><span>{tr("source")}</span><textarea ref={input} dir="auto" aria-label={label} value={draft.text} maxLength={maxLength} onSelect={remember} onClick={remember} onKeyUp={remember} onChange={e=>{update(editRichText(draft,e.target.value));selection.current={start:e.target.selectionStart,end:e.target.selectionEnd};}}/></label>
      <section><span>{tr("preview")}</span><div className="rich-text-preview" dir="auto"><RichTextValue doc={draft} text={draft.text}/></div></section>
    </div>
    {renderTools&&<div className="rich-text-reference-palette">{renderTools(controls)}</div>}
    <small className="muted" dir="ltr">{draft.text.length} / {maxLength}</small>
  </Dialog>;
  const contents=<><textarea dir="auto" aria-label={label} aria-required={required||undefined} rows={rows} maxLength={maxLength} disabled={disabled} value={value}
      onChange={e=>onChange(e.target.value,doc?normalizeRichText(editRichText(doc,e.target.value),e.target.value):undefined)}/>
    </>;
  const editor=<><button type="button" className="icon-button rich-text-expand" aria-label={tr("title")} title={tr("title")} disabled={disabled} onClick={e=>{e.preventDefault();begin();}}><Maximize2 size={16}/></button>
    {child&&layer?.host?createPortal(child,layer.host):child&&typeof document!=="undefined"?createPortal(child,document.body):null}
  </>;
  return editorOnly?editor:<div className="rich-text-field">{contents}{editor}</div>;
}
