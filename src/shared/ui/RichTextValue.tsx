"use client";
import { type CSSProperties } from "react";
import { normalizeRichText, richTextRuns, type RichText } from "../../domain/trees/rich-text";
export default function RichTextValue({doc,text}:{doc?:RichText;text:string}) {
  const valid=normalizeRichText(doc,text);
  if(!valid)return <>{text}</>;
  const runs=richTextRuns(valid);
  let offset=0;
  const aligned=runs.some(r=>r.style.align);
  return <span className="rich-text-value" dir="auto">{text.split("\n").map((line,i)=>{
    const from=offset,to=offset+line.length;offset=to+1;
    const parts=runs.filter(r=>r.start<to&&r.end>from);
    const alignment=parts.find(r=>r.style.align)?.style.align;
    return <span className="rich-text-line" key={i} style={aligned?{display:"block",textAlign:alignment}:undefined}>
      {!aligned&&i>0&&<br/>}
      {parts.map(({start,end,style},j)=>{
        const value=text.slice(Math.max(from,start),Math.min(to,end));
        const css:CSSProperties={fontWeight:style.bold===undefined?undefined:style.bold?"bold":"normal",fontStyle:style.italic===undefined?undefined:style.italic?"italic":"normal",textDecoration:[style.underline?"underline":"",style.strike?"line-through":""].filter(Boolean).join(" ")||((style.underline===false||style.strike===false)?"none":undefined),color:style.color,backgroundColor:style.background,fontSize:style.size?style.size+"px":undefined,fontFamily:style.font};
        return style.href?<a key={j} href={style.href} target="_blank" rel="noopener noreferrer" style={css} onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}>{value}</a>:<span key={j} style={css}>{value}</span>;
      })}
      {!line&&aligned&&<br/>}
    </span>;
  })}</span>;
}
