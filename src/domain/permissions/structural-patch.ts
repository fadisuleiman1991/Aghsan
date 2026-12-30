import type {Node} from "../trees/model";
import type {NodeLevel} from "../trees/node-levels";
import type {RelationType} from "../trees/node-relations";
import type {PropertyDefinition} from "../properties/tree-properties";
import type {GroupRule} from "./policy";
import {validateTreeCandidate} from "../trees/validate-tree-candidate";
import {dataColors} from "../../shared/theme/colors";

type Mode="none"|"propose"|"direct";
type Operation="read"|"add"|"edit"|"delete";
type Matrix=Record<Operation,Mode>;
type StructuralRule=GroupRule&{matrix?:{tree:Matrix;fields:Readonly<Record<string,Matrix>>};readApproved?:boolean};
export type StructuralPatch=
 |{op:"add";id:string;parentId:string|null;kind:"item"|"category";name:string;beforeId?:string;levelId?:string;relationTypeId?:string}
 |{op:"move";id:string;parentId:string|null;beforeId?:string}
 |{op:"delete";id:string};
const invalid=()=>Error("Invalid or unauthorized structural change");
const validId=(x:unknown):x is string=>typeof x==="string"&&x.length>0&&x.length<=100;
const rank:Record<Mode,number>={none:0,propose:1,direct:2};
function wholeMatrix(g:StructuralRule):Matrix|undefined{
 if(g.scopeMode!=="whole"||Object.keys(g.fields).length||g.matrix&&Object.keys(g.matrix.fields).length)return;
 const m=g.matrix?.tree??{
   read:g.wholeRole==="none"?"none":"direct",
   add:g.wholeRole==="edit"?"direct":g.wholeRole==="propose"?"propose":"none",
   edit:g.wholeRole==="edit"?"direct":g.wholeRole==="propose"?"propose":"none",
   delete:g.wholeRole==="edit"?"direct":g.wholeRole==="propose"?"propose":"none",
 };
 if(m.read==="direct"||m.read==="propose"&&g.readApproved===true)return m;
}
export function effectiveStructuralOperation(groups:readonly StructuralRule[],op:Operation):Mode{
 let mode:Mode="none";
 for(const g of groups){
   const m=wholeMatrix(g);
   if(m&&rank[m[op]]>rank[mode])mode=m[op];
 }
 return mode;
}
export function canReadWholeStructure(groups:readonly StructuralRule[]):boolean{
 return groups.some(g=>wholeMatrix(g)!==undefined);
}
export function parseStructuralPatches(raw:unknown):StructuralPatch[]{
 if(!Array.isArray(raw)||!raw.length||raw.length>1000)throw invalid();
 const seen=new Set<string>();
 return raw.map(p=>{
   if(!p||typeof p!=="object"||Array.isArray(p)||!Object.hasOwn(p,"op")||!Object.hasOwn(p,"id")||
     !validId(p.id)||seen.has(p.id))throw invalid();
   seen.add(p.id);
   const fields=p.op==="delete"?["op","id"]:p.op==="move"?["op","id","parentId","beforeId"]:
     p.op==="add"?["op","id","parentId","kind","name","beforeId","levelId","relationTypeId"]:null;
   if(!fields||Object.keys(p).some(k=>!fields.includes(k)))throw invalid();
   if(p.op==="delete")return {op:"delete",id:p.id};
   if(!Object.hasOwn(p,"parentId")||p.parentId!==null&&!validId(p.parentId)||p.parentId===p.id||
      Object.hasOwn(p,"beforeId")&&(!validId(p.beforeId)||p.beforeId===p.id))throw invalid();
   const position={id:p.id,parentId:p.parentId,...(p.beforeId===undefined?{}:{beforeId:p.beforeId})};
   if(p.op==="move")return {op:"move",...position};
   if(!Object.hasOwn(p,"kind")||!Object.hasOwn(p,"name")||!["category","item"].includes(p.kind)||
     typeof p.name!=="string"||!p.name.trim()||p.name.length>200||
     Object.hasOwn(p,"levelId")&&!validId(p.levelId)||Object.hasOwn(p,"relationTypeId")&&!validId(p.relationTypeId))throw invalid();
   return {op:"add",...position,kind:p.kind,name:p.name.trim(),
     ...(p.levelId===undefined?{}:{levelId:p.levelId}),...(p.relationTypeId===undefined?{}:{relationTypeId:p.relationTypeId})};
 });
}
type Input={
 baseline:readonly Node[];definitions:PropertyDefinition[];levels?:readonly NodeLevel[];relations?:readonly RelationType[];
 groups:readonly StructuralRule[];patches:unknown;intent:"edit"|"propose";
};
/** Plan against the authoritative canonical baseline, not a received tree.
 * Use only within the version/session/policy-guarded scoped revision transaction.
 * Explicit positions are evaluated in supplied order after deletion; a child may
 * be added beneath a newly added parent if that parent appears earlier.
 * No arbitrary metadata, definitions, media, or existing field values are writable. */
export function planStructuralPatches({baseline,definitions,levels,relations,groups,patches:raw,intent}:Input){
 if(!canReadWholeStructure(groups)||!["edit","propose"].includes(intent))throw invalid();
 const patches=parseStructuralPatches(raw);
 const authorized=(op:Operation)=>{const mode=effectiveStructuralOperation(groups,op);return mode==="direct"||intent==="propose"&&mode==="propose";};
 const original=new Map(baseline.map(n=>[n.id,n]));
 if(original.size!==baseline.length)throw invalid();
 const nodes=new Map(structuredClone(baseline).map(n=>[n.id,n]));
 const deleted=new Set(patches.filter(p=>p.op==="delete").map(p=>p.id));
 const affected=new Set<string|null>();
 // Preserve relative stored ordering of surviving nodes, even when the
 // renderer groups categories before items independently of numeric order.
 const buckets=new Map<string|null,Node[]>();
 for(const n of baseline){const rows=buckets.get(n.parentId)??[];rows.push(n);buckets.set(n.parentId,rows);}
 const siblings=new Map([...buckets].map(([p,ns])=>[p,ns.sort((a,b)=>a.order-b.order).map(n=>n.id)]));
 for(const p of patches){
   if(!authorized(p.op==="move"?"edit":p.op))throw invalid();
   const old=original.get(p.id);
   if(p.op==="add"?!!old:!old)throw invalid();
   if(p.op==="delete"){
     nodes.delete(p.id);affected.add(old!.parentId);
     siblings.set(old!.parentId,(siblings.get(old!.parentId)??[]).filter(id=>id!==p.id));
   }
 }
 for(const p of patches){
   if(p.op==="delete")continue;
   if(p.parentId!==null&&!nodes.has(p.parentId))throw invalid();
   if(p.op==="move"){
     const n=nodes.get(p.id)!;affected.add(n.parentId);
     siblings.set(n.parentId,(siblings.get(n.parentId)??[]).filter(id=>id!==p.id));
     n.parentId=p.parentId;
   }else{
     nodes.set(p.id,{id:p.id,parentId:p.parentId,kind:p.kind,name:p.name,color:dataColors.node,
       image:"",description:"",props:[],order:0,done:false,
       ...(p.levelId?{levelId:p.levelId}:{}),...(p.relationTypeId?{relationTypeId:p.relationTypeId}:{})});
   }
   const list=siblings.get(p.parentId)??[];
   // A before target must be an extant sibling of the same kind (unless the
   // branch already preserves mixed ordering). This matches rendered order.
   const before=p.beforeId===undefined?undefined:nodes.get(p.beforeId);
   if(p.beforeId!==undefined&&(!before||before.parentId!==p.parentId||!list.includes(p.beforeId)||
      before.kind!==nodes.get(p.id)!.kind&&!list.some(id=>nodes.get(id)?.preserveSiblingOrder)))throw invalid();
   list.splice(p.beforeId===undefined?list.length:list.indexOf(p.beforeId),0,p.id);
   siblings.set(p.parentId,list);affected.add(p.parentId);
 }
 // Never implicitly remove descendants or aliases or copy content from them.
 // The caller must delete every removed identity; promoting children is a
 // separate move permission, and deleting a referenced target requires removal
 // of surviving shortcuts to be explicit too.
 for(const n of nodes.values()){
   if(n.parentId!==null&&!nodes.has(n.parentId)||n.shortcutTo&&deleted.has(n.shortcutTo))throw invalid();
 }
 for(const p of affected){
   const list=siblings.get(p)??[];
   list.forEach((id,order)=>{const n=nodes.get(id);if(n)n.order=order;});
 }
 const result=validateTreeCandidate({nodes:[...nodes.values()],priorDefinitions:definitions,
   priorNodeLevels:levels,priorRelationTypes:relations,baseline:[...baseline]});
 // Canonicalization may calculate new-node defaults; it must never silently
 // change existing non-structural data. Fail closed for operations that would
 // alter calculated values; a later specialized planner may authorize them.
 function content(n:Node){const {parentId:_p,order:_o,...value}=n;return value;}
 function stable(v:unknown):string{
   if(Array.isArray(v))return "["+v.map(stable).join(",")+"]";
   if(v&&typeof v==="object")return "{"+Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b))
       .map(([k,x])=>JSON.stringify(k)+":"+stable(x)).join(",")+"}";
   return JSON.stringify(v)??"null";
 }
 for(const n of result.nodes){
   const old=original.get(n.id);
   if(old&&stable(content(old))!==stable(content(n)))throw invalid();
 }
 return {...result,patches,mediaIds:[] as string[]};
}
