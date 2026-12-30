"use client";
import {useMemo,useState} from "react";
import {Plus,Move,Trash2} from "lucide-react";
import {useWorkspace} from "../../../workspace/context";
import {messages as m} from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import FieldMenu from "../../../shared/ui/FieldMenu";
import type {StructuralPatch} from "../../../domain/permissions/structural-patch";

type Mode="none"|"propose"|"direct";
export type StructuralOperations=Record<"read"|"add"|"edit"|"delete",Mode>;
type VisibleNode={id:string;parentId:string|null;kind:string;order:number;name?:unknown};
type ControlMode="add"|"edit"|"delete";
export function visibleStructureBranch(nodes:readonly VisibleNode[],id:string):VisibleNode[]{
 const byId=new Map(nodes.map(n=>[n.id,n]));
 const children=new Map<string,VisibleNode[]>();
 for(const n of nodes)if(n.parentId!==null){const list=children.get(n.parentId)??[];list.push(n);children.set(n.parentId,list);}
 const seen=new Set<string>(),rows:VisibleNode[]=[],stack=[byId.get(id)];
 while(stack.length){const n=stack.pop();if(!n||seen.has(n.id))continue;seen.add(n.id);rows.push(n);
   stack.push(...(children.get(n.id)??[]).slice().sort((a,b)=>b.order-a.order));}
 return rows;
}
export function visibleStructureParents(nodes:readonly VisibleNode[],kind:string,moving?:string):VisibleNode[]{
 const excluded=new Set(moving?visibleStructureBranch(nodes,moving).map(n=>n.id):[]);
 return nodes.filter(n=>!excluded.has(n.id)&&(kind==="item"||n.kind==="category"));
}
export function visibleStructureDeletion(nodes:readonly VisibleNode[],id:string,selected:ReadonlySet<string>):StructuralPatch[]|null{
 const branch=visibleStructureBranch(nodes,id);
 if(!branch.length||branch.length>1000||branch.length!==selected.size||branch.some(n=>!selected.has(n.id)))return null;
 return branch.map(n=>({op:"delete",id:n.id}));
}
type Props={
 nodes:readonly VisibleNode[];selected:string|null;operations?:StructuralOperations;disabled:boolean;
 onSubmit:(patches:StructuralPatch[],intent:"edit"|"propose")=>Promise<void>;
};
function pathFor(node:VisibleNode,nodes:ReadonlyMap<string,VisibleNode>,unknown:string){
 const labels:string[]=[],seen=new Set<string>();
 let row:VisibleNode|undefined=node;
 while(row&&!seen.has(row.id)){seen.add(row.id);labels.push(typeof row.name==="string"&&row.name?row.name:unknown);row=row.parentId===null?undefined:nodes.get(row.parentId);}
 return labels.reverse().join(" / ");
}
/** The scoped reader never becomes a writable tree. Every action generates one
 * explicit structural change request and uses the exact server-reported mode.
 * Delete requires a separate checkbox for every visible descendant. */
export default function ScopedStructureControls({nodes,selected,operations,disabled,onSubmit}:Props){
 const {$tr:t}=useWorkspace();
 const [mode,setMode]=useState<ControlMode|null>(null),[name,setName]=useState(""),[kind,setKind]=useState<"category"|"item">("item");
 const [parent,setParent]=useState<string|null>(null),[before,setBefore]=useState<string|undefined>();
 const [checked,setChecked]=useState<Set<string>>(new Set());
 const index=useMemo(()=>new Map(nodes.map(n=>[n.id,n])),[nodes]);
 const selectedNode=selected===null?undefined:index.get(selected);
 const nodeKind=mode==="edit"?selectedNode?.kind??"item":kind;
 const parents=useMemo(()=>visibleStructureParents(nodes,nodeKind,mode==="edit"?selectedNode?.id:undefined),[nodes,nodeKind,mode,selectedNode?.id]);
 const branch=useMemo(()=>selectedNode?visibleStructureBranch(nodes,selectedNode.id):[],[nodes,selectedNode?.id]);
 if(operations?.read!=="direct"||!["add","edit","delete"].some(k=>operations[k as ControlMode]!=="none"))return null;
 const path=(n:VisibleNode)=>pathFor(n,index,t(m.permissionGroupNoName));
 const changeParent=(p:string|null)=>{setParent(p);setBefore(undefined);};
 const open=(op:ControlMode)=>{
   setMode(op);setName("");setKind("item");setChecked(new Set());setBefore(undefined);
   setParent(op==="add"?selectedNode?.id??null:op==="edit"?selectedNode?.parentId??null:null);
 };
 const eligibleParent=parent===null||parents.some(n=>n.id===parent);
 const beforeOptions=nodes.filter(n=>n.parentId===parent&&n.kind===nodeKind&&!(mode==="edit"&&n.id===selectedNode?.id)).sort((a,b)=>a.order-b.order);
 const validBefore=before===undefined||beforeOptions.some(n=>n.id===before);
 const deletion=mode==="delete"&&selectedNode?visibleStructureDeletion(nodes,selectedNode.id,checked):null;
 const canSubmit=!!mode&&operations[mode]!=="none"&&(mode==="delete"?!!deletion:
   eligibleParent&&validBefore&&(mode==="add"?!!name.trim():!!selectedNode));
 const submit=async()=>{
   if(!canSubmit||disabled||!mode)return;
   const placement={parentId:parent,...(before===undefined?{}:{beforeId:before})};
   const patches:StructuralPatch[]=mode==="add"?[{op:"add",id:crypto.randomUUID(),kind,name:name.trim(),...placement}]:
      mode==="edit"&&selectedNode?[{op:"move",id:selectedNode.id,...placement}]:deletion??[];
   if(!patches.length)return;
   const intent=operations[mode]==="direct"?"edit":"propose";
   await onSubmit(patches,intent);setMode(null);
 };
 return <section className="permission-editor" aria-label={t(m.nodes)}>
   <div className="permission-line">
     {operations.add!=="none"&&<ActionButton disabled={disabled} aria-pressed={mode==="add"} onClick={()=>open("add")}><Plus size={16}/>{t(m.addNode)}</ActionButton>}
     {operations.edit!=="none"&&selectedNode&&<ActionButton disabled={disabled} aria-pressed={mode==="edit"} onClick={()=>open("edit")}><Move size={16}/>{t(m.moveNode)}</ActionButton>}
     {operations.delete!=="none"&&selectedNode&&<ActionButton disabled={disabled} aria-pressed={mode==="delete"} onClick={()=>open("delete")}><Trash2 size={16}/>{t(m.confirmDeleteSelected)}</ActionButton>}
   </div>
   {mode&&operations[mode]!=="none"&&<>
    {mode==="delete"&&selectedNode?<div className="permission-value-list">
      <strong>{path(selectedNode)} ({branch.length})</strong>
      <p>{t(m.deleteWithAllDescendants)}: {checked.size} / {branch.length}</p>
      <div className="permission-scroll">{branch.map(n=><label key={n.id} className="permission-line">
        <input type="checkbox" checked={checked.has(n.id)} disabled={disabled} onChange={e=>setChecked(prev=>{const next=new Set(prev);if(e.target.checked)next.add(n.id);else next.delete(n.id);return next;})}/>
        <bdi>{path(n)}</bdi>
      </label>)}</div>
    </div>:<>
      {mode==="edit"&&selectedNode&&<strong>{path(selectedNode)}</strong>}
      {mode==="add"&&<>
        <input type="text" aria-label={t(m.name)} placeholder={t(m.name)} maxLength={200} disabled={disabled} value={name} onChange={e=>setName(e.target.value)}/>
        <FieldMenu aria-label={t(m.newNode)} value={kind} disabled={disabled} onValueChange={v=>{
          if(v!=="item"&&v!=="category")return;setKind(v);setBefore(undefined);
          if(parent!==null&&!visibleStructureParents(nodes,v).some(n=>n.id===parent))setParent(null);
        }}><option value="item">{t(m.item)}</option><option value="category">{t(m.category)}</option></FieldMenu>
      </>}
      <FieldMenu aria-label={t(m.parent)} value={parent===null?"":"node:"+parent} disabled={disabled} onValueChange={v=>changeParent(v===""?null:v.slice(5))}>
        <option value="">{t(m.treeRoot)}</option>{parents.map(n=><option key={n.id} value={"node:"+n.id}>{path(n)}</option>)}
      </FieldMenu>
      <FieldMenu aria-label={t(m.systemPosition)} value={before===undefined?"":"node:"+before} disabled={disabled} onValueChange={v=>setBefore(v===""?undefined:v.slice(5))}>
        <option value="">{t(m.atTheEnd)}</option>{beforeOptions.map(n=><option key={n.id} value={"node:"+n.id}>{t(m.before)}{path(n)}</option>)}
      </FieldMenu>
    </>}
    <div className="permission-line">
      <ActionButton disabled={disabled||!canSubmit} onClick={()=>void submit()}>{t(operations[mode]==="direct"?m.save:m.collaborationSubmit)}</ActionButton>
      <ActionButton disabled={disabled} onClick={()=>setMode(null)}>{t(m.cancel)}</ActionButton>
    </div>
   </>}
 </section>;
}
