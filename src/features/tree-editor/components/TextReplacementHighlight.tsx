"use client";
import {Fragment} from "react";
import {useWorkspace} from "../../../workspace/context";
import type {ReplacementRange,ReplacementPlan,ReplacementEdit} from "../../../domain/filtering/text-replacement";

export function MarkReplacementRanges({text,ranges}:{text:string;ranges:readonly ReplacementRange[]}){
  let at=0;
  return <>{ranges.map((range,index)=>{
    const prefix=text.slice(at,range.start);at=range.end;
    return <Fragment key={index}>{prefix}<mark className="replacement-match">{text.slice(range.start,range.end)}</mark></Fragment>;
  })}{text.slice(at)}</>;
}
/** Highlight only stored values included in the exact preview, never matching
 * text in other fields, metadata, or unmodified translated alternatives. */
const planIndices=new WeakMap<ReplacementPlan,Map<string,ReplacementEdit[]>>();
function forField(plan:ReplacementPlan,nodeId:string,field:string){
  let index=planIndices.get(plan);
  if(!index){index=new Map();for(const edit of plan.edits){const key=JSON.stringify([edit.nodeId,edit.field]);const list=index.get(key)??[];list.push(edit);index.set(key,list);}planIndices.set(plan,index);}
  return index.get(JSON.stringify([nodeId,field]))??[];
}
export default function TextReplacementHighlight({nodeId,field,text,values,source,start=0}:{nodeId:string;field:string;text:string;values?:readonly string[];source?:string;start?:number}){
  const {textReplacement}=useWorkspace();
  if(!textReplacement)return <>{text}</>;
  const matches=forField(textReplacement,nodeId,field);
  const mark=(before:string,offset=0,display=before)=>{
    const edit=matches.find(e=>e.before===before);
    const ranges=edit?.ranges.flatMap(range=>{
      const a=Math.max(range.start,offset),b=Math.min(range.end,offset+display.length);
      return a<b?[{start:a-offset,end:b-offset}]:[];
    })??[];
    return ranges.length?<MarkReplacementRanges text={display} ranges={ranges}/>:display;
  };
  if(source!==undefined)return <>{mark(source,start,text)}</>;
  if(values?.length&&values.join(" · ")===text)return <>{values.map((value,i)=><Fragment key={i}>{i>0?" · ":""}{mark(value)}</Fragment>)}</>;
  return <>{mark(text)}</>;
}
