"use client";
import {useState,type CSSProperties,type MouseEvent} from "react";
import {Box,Folder,ChevronRight,ChevronDown} from "lucide-react";
import {children,type Node} from "../../../../domain/trees/model";
import {translatedTreeText} from "../../../../domain/trees/translated-tree-text";
import {usePreferences} from "../../../preferences/preferences";
import {messages} from "../../../../shared/i18n/translations";
import type {Translate} from "../../../../workspace/contracts";

/** A separate disclosure outline inside a card, initially one level deep.
 * Never changes the workspace selection, scope, tree, or card face. */
export default function CardChildrenOutline({nodes,parent,t,textStyle}:{nodes:Node[];parent:string;t:Translate;textStyle?:CSSProperties}){
  const [expanded,setExpanded]=useState<ReadonlySet<string>>(()=>new Set());
  const {activeLanguage,dataDictionary}=usePreferences();
  const rows:{node:Node;depth:number}[]=[];
  const stack=children(nodes,parent).slice().reverse().map(node=>({node,depth:0}));
  const seen=new Set([parent]);
  while(stack.length){
    const row=stack.pop()!;
    if(seen.has(row.node.id))continue;
    seen.add(row.node.id); rows.push(row);
    if(expanded.has(row.node.id)&&!row.node.shortcutTo){
      const nested=children(nodes,row.node.id);
      for(let i=nested.length-1;i>=0;i--)stack.push({node:nested[i],depth:row.depth+1});
    }
  }
  if(!rows.length)return null;
  const toggle=(event:MouseEvent,id:string)=>{
    event.stopPropagation();
    setExpanded(old=>{const next=new Set(old);if(next.has(id))next.delete(id);else next.add(id);return next;});
  };
  return <ul className="card-child-outline" aria-label={t(messages.cardShowChildren)}
    onClick={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()}
    onPointerDown={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}
    onDragStart={event=>{event.preventDefault();event.stopPropagation();}}>
    {rows.map(({node,depth})=>{
      const name=translatedTreeText(node,node.name,activeLanguage,dataDictionary);
      const expandable=!node.shortcutTo&&children(nodes,node.id).length>0;
      const open=expanded.has(node.id);
      const body=<>
        <span className="card-child-disclosure" aria-hidden="true">{expandable?(open?<ChevronDown size={14}/>:<ChevronRight size={14} className="card-child-closed"/>):null}</span>
        {node.kind==="category"?<Folder size={14} aria-hidden="true"/>:<Box size={14} aria-hidden="true"/>}
        <bdi>{name}</bdi>
      </>;
      return <li key={node.id} data-card-child-id={node.id} data-card-child-depth={depth}
        style={{"--card-child-depth":Math.min(depth,30)} as CSSProperties}>
        {expandable?<button type="button" className="card-child-row" style={textStyle} aria-expanded={open}
          aria-label={t(messages.expandOrCollapse)+name} onClick={e=>toggle(e,node.id)}>{body}</button>
          :<div className="card-child-row" style={textStyle}>{body}</div>}
      </li>;
    })}
  </ul>;
}
