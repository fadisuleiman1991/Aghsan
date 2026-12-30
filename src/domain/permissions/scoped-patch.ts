import type {Node,Property} from "../trees/model";
import type {PropertyDefinition} from "../properties/tree-properties";
import {normalizeProperties} from "../properties/tree-properties";
import {propertyApplies,validateRequiredPropertyChanges} from "../properties/property-applicability";
import {duplicatePropertyValueIndices,validatePropertyValueList} from "../properties/multiple-property-values";
import {validPropertyDate,validPropertyFile,propertyFileMediaId} from "../properties/typed-property-values";
import {emptyPropertyLink,validPropertyLink} from "../properties/link-property-value";
import {effectiveField,effectiveOperation,type FieldKey,type GroupRule} from "./policy";
import {validateSiblingNames} from "../trees/unique-node-path";
import {isValidNodeMediaReference} from "../trees/example-media";
import {normalizeQuiz,normalizeQuizPassMinimum} from "../trees/quiz";
import {isTaskStatus} from "../trees/tasks";
import {isExtraTaskStageId,orderedTaskStages,type TaskStages} from "../trees/task-stages";
import {valueOperations} from "./operations";
import {normalizeRichText} from "../trees/rich-text";

export type ScopedValuePatch={nodeId:string;field:FieldKey;value:unknown};
const invalid=()=>Error("Invalid or unauthorized field change");
function authorized(groups:readonly GroupRule[],field:FieldKey,intent:"edit"|"propose"){
 const role=effectiveField("none",groups,field);
 return role==="edit"||(intent==="propose"&&role==="propose");
}
function authorizeChange(groups:readonly GroupRule[],field:FieldKey,intent:"edit"|"propose",oldValue:unknown,newValue:unknown){
  if(!authorized(groups,field,intent))throw invalid();
  for(const op of valueOperations(oldValue,newValue)){
    const mode=effectiveOperation(groups,field,op);
    if(mode!=="direct"&&!(intent==="propose"&&mode==="propose"))throw invalid();
  }
}
const validId=(x:unknown):x is string=>typeof x==="string"&&x.length>0&&x.length<=100;
export function parseScopedValuePatches(raw:unknown):ScopedValuePatch[]{
 if(!Array.isArray(raw)||!raw.length||raw.length>1000)throw invalid();
 const seen=new Set<string>();
 return raw.map(p=>{
   if(!p||typeof p!=="object"||Array.isArray(p)||Object.keys(p).length!==3||
     !Object.hasOwn(p,"nodeId")||!Object.hasOwn(p,"field")||!Object.hasOwn(p,"value")||
     !validId(p.nodeId)||typeof p.field!=="string"||p.field.length>108||
     !/^(?:custom|builtin):.{1,100}$/u.test(p.field))throw invalid();
   const key=JSON.stringify([p.nodeId,p.field]);
   if(seen.has(key))throw invalid();
   seen.add(key);
   return {nodeId:p.nodeId,field:p.field,value:p.value};
 });
}
/** Pure preparation of a bounded typed custom-property patch, never a full
 * redacted Tree payload. The caller must enforce media and atomic SQL guards
 * before writing. Built-ins require their own coupled-field validation. */
export function planScopedCustomValues(baseline:readonly Node[],definitions:PropertyDefinition[],
 groups:readonly GroupRule[],raw:unknown,intent:"edit"|"propose"){
 const patches=parseScopedValuePatches(raw);
 const candidate=structuredClone(baseline) as Node[];
 const nodes=new Map(candidate.map(n=>[n.id,n]));
 const paths=new Map<string,PropertyDefinition[]>();
 function visit(defs:PropertyDefinition[],parents:PropertyDefinition[]=[]){
   for(const d of defs){const path=[...parents,d];if(paths.has(d.id))throw invalid();paths.set(d.id,path);visit(d.children,path);}
 }
 visit(definitions);
 const media=new Set<string>();
 for(const patch of patches){
   if(!patch.field.startsWith("custom:"))throw invalid();
   if(!authorized(groups,patch.field,intent))throw invalid();
   const node=nodes.get(patch.nodeId),path=paths.get(patch.field.slice(7)),d=path?.at(-1);
   if(!node||node.shortcutTo||node.temporaryLevel||!path||!d||d.type==="heading"||
     d.readOnly||d.defaultMode==="expression"||d.defaultMode==="childrenSum"||
     !path.every(p=>propertyApplies(p,node)))throw invalid();
   let values:string[];
   if(d.multiple){
     if(!Array.isArray(patch.value))throw invalid();
     values=validatePropertyValueList(patch.value,patch.value[0]??"");
     values=values.filter(v=>v.trim()!==""&&(d.type!=="link"||!emptyPropertyLink(v)));
     if(duplicatePropertyValueIndices(values,d).length)throw invalid();
   }else{
     if(typeof patch.value!=="string"||patch.value.length>10000)throw invalid();
     values=patch.value===""||d.type==="link"&&emptyPropertyLink(patch.value)?[]:[patch.value];
   }
   for(const v of values){
     if(d.type==="number"&&v.trim()!==""&&!Number.isFinite(Number(v))||
        d.type==="date"&&!validPropertyDate(v)||d.type==="file"&&!validPropertyFile(v)||
        d.type==="link"&&!validPropertyLink(v)||d.type==="select"&&!d.options.includes(v))throw invalid();
     if(d.type==="file"){const id=propertyFileMediaId(v);if(id)media.add(id);}
   }
   if(d.required&&!values.some(v=>v.trim()))throw invalid();
   let props=node.props;
   for(const def of path){
     let p=props.find(p=>p.id===def.id);
     if(!p){
       // A missing value-bearing ancestor cannot be created implicitly.
       if(def!==d&&def.type!=="heading")throw invalid();
       p={id:def.id,name:def.name,value:"",children:[]};
       props.push(p);
     }
     if(def===d){
       const value=values[0]??"";
       authorizeChange(groups,patch.field,intent,d.multiple?(p.values??(p.value?[p.value]:[])):p.value,d.multiple?values:value);
       if(p.value!==value||JSON.stringify(p.values??[])!==JSON.stringify(d.multiple?values:[])){
         p.value=value;
         if(d.multiple)p.values=values;else delete p.values;
         delete p.richText;delete p.translations;delete p.manualValue;
       }
     }
     props=p.children;
   }
 }
 // Validate actual typed domain model, required-value transitions and
 // calculated dependencies on the complete unredacted server baseline.
 const normalized=normalizeProperties(candidate,definitions);
 validateRequiredPropertyChanges(normalized,[...baseline],definitions);
 return {nodes:normalized,mediaIds:[...media]};
}

/** Apply explicitly authorized builtin values to the complete baseline, then
 * validate custom values and recalculate domain defaults. No structure edits,
 * full redacted payloads, or arbitrary unknown fields are accepted. */
export function planScopedValues(baseline:readonly Node[],definitions:PropertyDefinition[],
 groups:readonly GroupRule[],raw:unknown,intent:"edit"|"propose",taskStages?:TaskStages){
 const patches=parseScopedValuePatches(raw);
 const candidate=structuredClone(baseline) as Node[];
 const nodes=new Map(candidate.map(n=>[n.id,n]));
 const before=new Map(baseline.map(n=>[n.id,n]));
 const custom=patches.filter(p=>p.field.startsWith("custom:"));
 const media=new Set<string>(),touchedTask=new Set<string>();
 const stages=new Set(orderedTaskStages(taskStages).filter(s=>isExtraTaskStageId(s.id)).map(s=>s.id));
 for(const p of patches.filter(p=>!p.field.startsWith("custom:"))){
   if(!authorized(groups,p.field,intent))throw invalid();
   const n=nodes.get(p.nodeId),v=p.value;
   if(!n||n.shortcutTo||n.temporaryLevel)throw invalid();
   switch(p.field){
     case "builtin:name":
       if(typeof v!=="string"||!v.trim()||v.length>200)throw invalid(); n.name=v.trim();break;
     case "builtin:description":
       if(typeof v==="string"){
         if(v.length>20000)throw invalid();
         if(n.description!==v){n.description=v;delete n.descriptionRichText;}
       }else{
         if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).length!==2||
           !Object.hasOwn(v,"text")||!Object.hasOwn(v,"richText"))throw invalid();
         const r=v as {text:unknown;richText:unknown};
         if(typeof r.text!=="string"||r.text.length>20000)throw invalid();
         const rich=normalizeRichText(r.richText,r.text);
         if(!rich)throw invalid();
         n.description=r.text;n.descriptionRichText=rich;
       }break;
     case "builtin:color":
       if(typeof v!=="string"||!/^#[a-f0-9]{6}$/i.test(v))throw invalid();n.color=v;break;
     case "builtin:image":
       if(typeof v!=="string"||v!==""&&!isValidNodeMediaReference(v))throw invalid();n.image=v;
       {const id=propertyFileMediaId(v);if(id)media.add(id);}break;
     case "builtin:done":
       if(typeof v!=="boolean")throw invalid();
       n.done=v;touchedTask.add(n.id);break;
     case "builtin:status":
       if(!isTaskStatus(v))throw invalid();n.status=v;touchedTask.add(n.id);break;
     case "builtin:taskStageId":
       if(n.kind!=="item"||v!==null&&(!isExtraTaskStageId(v)||!stages.has(v)))throw invalid();
       if(v===null)delete n.taskStageId;else n.taskStageId=v as string;
       touchedTask.add(n.id);break;
     case "builtin:quiz":
       if(n.kind!=="item")throw invalid();
       if(v===null)delete n.quiz;else n.quiz=normalizeQuiz(v);break;
     case "builtin:quizPassMinimum":
       if(n.kind!=="category")throw invalid();
       if(v===null)delete n.quizPassMinimum;else n.quizPassMinimum=normalizeQuizPassMinimum(v);break;
     default:throw invalid();
   }
 }
 // The canonical task fields are linked. An explicit action cannot silently
 // change another field if the actor lacks permission on that field. Resolve
 // simultaneous edits independently of patch order, then enforce the invariant.
 for(const id of touchedTask){
   const n=nodes.get(id)!,old=before.get(id)!;
   const edited=new Set(patches.filter(p=>p.nodeId===id).map(p=>p.field));
   const done=edited.has("builtin:done"),status=edited.has("builtin:status"),stage=edited.has("builtin:taskStageId");
   if(status){
     if(done&&n.done!==(n.status==="done"))throw invalid();
     n.done=n.status==="done";
   }else if(done&&n.status!==undefined){
     n.status=n.done?"done":n.status==="done"?"todo":n.status;
   }
   if(n.taskStageId!==undefined&&(n.kind!=="item"||n.status!=="inProgress")){
     if(stage)throw invalid();delete n.taskStageId;
   }
   for(const k of ["done","status","taskStageId"] as const)
     if(n[k]!==old[k])authorizeChange(groups,`builtin:${k}`,intent,old[k],n[k]);
 }
 for(const p of patches.filter(p=>p.field.startsWith("builtin:"))){
   const old=before.get(p.nodeId)!,next=nodes.get(p.nodeId)!,key=p.field.slice(8) as keyof Node;
   // For rich text, changing formatting without changing plain text is still edit.
   if(key==="description"&&old.description===next.description&&JSON.stringify(old.descriptionRichText)!==JSON.stringify(next.descriptionRichText)){
      const mode=effectiveOperation(groups,p.field,"edit");
      if(mode!=="direct"&&!(intent==="propose"&&mode==="propose"))throw invalid();
   }else authorizeChange(groups,p.field,intent,old[key],next[key]);
 }
 validateSiblingNames(candidate,baseline);
 const changed=custom.length?planScopedCustomValues(candidate,definitions,groups,custom,intent):
  {nodes:normalizeProperties(candidate,definitions),mediaIds:[]};
 validateRequiredPropertyChanges(changed.nodes,[...baseline],definitions);
 for(const id of changed.mediaIds)media.add(id);
 return {nodes:changed.nodes,mediaIds:[...media]};
}
