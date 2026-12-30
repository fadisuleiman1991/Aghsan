import RichTextValue from "../../../shared/ui/RichTextValue";
import {sliceRichText} from "../../../domain/trees/rich-template";
import type {RichText} from "../../../domain/trees/rich-text";
import TextReplacementHighlight from "./TextReplacementHighlight";
import {fieldTextListItems,type CardFieldTextFormat} from "../../../domain/trees/card-faces";

/** Text-only presentation; field labels, controls, media and default wrapping
 * stay as they were. Explicit lists use actual value/newline boundaries. */
export default function FieldValueText({text,format,values,dir,missing,nodeId,field,richText}:{
  text:string;format?:CardFieldTextFormat;values?:readonly string[];dir?:"ltr"|"rtl"|"auto";missing?:boolean;nodeId?:string;field?:string;richText?:RichText
}){
  const style=format?.lineSpacing===undefined?undefined:{lineHeight:format.lineSpacing};
  const items=format?.listStyle&&(text!=="—"||values!==undefined)?fieldTextListItems(text,values):[];
  const highlight=(value:string,source?:string,start?:number)=>nodeId&&field?<TextReplacementHighlight nodeId={nodeId} field={field} text={value} values={source===undefined?values:undefined} source={source} start={start}/>:value;
  const listSources=(values??[text]).flatMap(source=>{
    let at=0;return source.split(/(\r?\n)/).flatMap(part=>{const start=at;at+=part.length;return part.trim()?[{part,source,start}]:[];});
  });
  if(!items.length)return <bdi dir={dir} data-translation-missing={missing} data-field-line-spacing={style?true:undefined} style={style}>{!nodeId&&richText?<RichTextValue doc={richText} text={text}/>:highlight(text)}</bdi>;
  return <span className="formatted-field-list" role="list" data-list-style={format!.listStyle} style={style}
    data-translation-missing={missing}>
    {listSources.map(({part,source,start},index)=><span className="formatted-field-list-item" role="listitem" key={index}><bdi dir={dir}>{!nodeId&&richText&&!values?<RichTextValue doc={sliceRichText(richText,start,start+part.length)} text={part}/>:highlight(part,source,start)}</bdi></span>)}
  </span>;
}
