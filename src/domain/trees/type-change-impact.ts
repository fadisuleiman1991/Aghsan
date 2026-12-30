import type { Tree } from "./model";
import type { PropertyDefinition } from "../properties/tree-properties";
import type { SavedExpression } from "../filtering/advanced-filter";
import { canonicalLogicName } from "../filtering/advanced-filter";
import { dependentExpressions, expressionReferenceNames, referencedTemplates } from "../filtering/saved-expressions";
import { quizColumnLabels } from "./quiz-columns";
import { taskAssigneeColumn } from "./tasks";
import { readGeneralRichExpressions,readPrivateRichExpressions,readRichExpressions } from "./rich-expressions";

/** A type change updates the discriminator, not the existing tree schema or
 * node payload. Report feature availability separately from data deletion. */
export type TypeChangeType = {id:string;semantics?:string;propertyDefinitions?:PropertyDefinition[];schemaVersion?:number};
export type TypeChangeLabel = {id:string;name:string};
type RichDefinition = TypeChangeLabel & {expression?:string;treeTypeId?:string;sourceTreeTypeId?:string};
type FilterSnapshot = {
  filters?:Record<string,unknown>;
  sort?:{key?:string;pinned?:readonly {key?:string}[]}|null;
  searchOptions?:{field?:string;logic?:{result?:string;expressions?:readonly SavedExpression[]}};
};
type TaskSnapshot = {entries?:readonly {nodeId:string;assigneeId?:string|null;typeId?:string|null;hasUnavailableAssignee?:boolean}[];types?:readonly unknown[]};
export type TypeChangeContext = {
  values?:Readonly<Record<string,unknown>>;
  filter?:FilterSnapshot;
  task?:TaskSnapshot|null;
};
export type TypeChangeImpact = {
  fromType:string;
  targetType:string;
  lostBehavior:"tasks"|"quiz"|undefined;
  unavailableFields:string[];
  taskCount:number;
  taskStageCount:number;
  collaborationAssignments:number|null;
  collaborationTypeCount:number|null;
  quizQuestions:number;
  quizMinimums:number;
  quizSavedAnswers:number;
  quizHistoryCount:number;
  quizExamPlan:boolean;
  retainedTypeProperties:{name:string;populatedNodes:number}[];
  missingTargetDefaults:string[];
  sourceTemplateUnknown:boolean;
  targetTemplateUnknown:boolean;
  unavailableExpressions:{kind:"general"|"private"|"logic"|"card"|"export"|"view"|"activeFilter";name:string}[];
  clearedSessionRules:("filter"|"sort"|"search")[];
};
const records=(value:unknown):Record<string,unknown>=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
const array=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
function definitions(items:readonly PropertyDefinition[]|undefined,prefix=""): {definition:PropertyDefinition;path:string}[]{
  return (items??[]).flatMap(d=>{const path=prefix?prefix+" / "+(d.name??d.id):d.name??d.id;
    return [{definition:d,path},...definitions(d.children,path)];});
}
function richDefinitions(value:unknown):RichDefinition[]{
  return array(value).flatMap(item=>{
    const row=records(item);
    return typeof row.id==="string"&&typeof row.name==="string"&&typeof row.expression==="string"
      ?[row as unknown as RichDefinition]:[];
  });
}
function logicDefinitions(value:unknown):SavedExpression[]{
  return array(value).flatMap(item=>{const row=records(item);return typeof row.name==="string"&&typeof row.expression==="string"?[row as unknown as SavedExpression]:[];});
}
function templateReferences(source:unknown):string[]{
  return typeof source==="string"?[...source.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)].map(match=>match[1].trim()):[];
}
function richRefs(source:unknown):string[]{
  if(typeof source!=="string")return [];
  return templateReferences(source).filter(key=>key.startsWith("rich:")).map(key=>key.slice(5));
}
function containsFields(source:unknown,keys:ReadonlySet<string>){
  return templateReferences(source).some(key=>keys.has(key));
}

/** Read-only impact analysis. Only known tree/account preference namespaces
 * are considered and no unrelated users' data enters the preview. */
export function previewTypeChange(tree:Tree,types:readonly TypeChangeType[],targetType:string,context:TypeChangeContext={}):TypeChangeImpact{
  const source=types.find(type=>type.id===tree.type),target=types.find(type=>type.id===targetType);
  const oldSemantics=source?.semantics??source?.id??tree.type;
  const newSemantics=target?.semantics??target?.id??targetType;
  const lostBehavior=oldSemantics!==newSemantics&&(oldSemantics==="tasks"||oldSemantics==="quiz")?oldSemantics:undefined;
  const unavailableFields=lostBehavior==="tasks"?["status",taskAssigneeColumn]:lostBehavior==="quiz"?Object.keys(quizColumnLabels):[];
  const lostFields=new Set(unavailableFields);
  const prefix="tree:"+tree.id+":";
  const values=context.values??{};
  const scopeValues=(key:string)=>values[prefix+key];
  const treeProperties=definitions(tree.propertyDefinitions);
  const sourceIds=new Set(definitions(source?.propertyDefinitions).map(entry=>entry.definition.id));
  const retained=treeProperties.filter(({definition})=>sourceIds.has(definition.id));
  const retainedIds=new Set(retained.map(({definition})=>definition.id));
  const populated=new Map<string,number>();
  for(const node of tree.nodes){
    const counted=new Set<string>();
    const stack=[...(node.props??[])];
    while(stack.length){const prop=stack.pop()!;
      if(retainedIds.has(prop.id)&&([prop.value,...(prop.values??[])].some(value=>typeof value==="string"&&value.trim())))counted.add(prop.id);
      if(prop.children)stack.push(...prop.children);
    }
    for(const id of counted)populated.set(id,(populated.get(id)??0)+1);
  }
  const currentIds=new Set(treeProperties.map(({definition})=>definition.id));
  const missingTargetDefaults=definitions(target?.propertyDefinitions).filter(entry=>!currentIds.has(entry.definition.id)).map(entry=>entry.path);

  const logic=logicDefinitions(scopeValues("logicExpressions"));
  const lostLogic=dependentExpressions(logic,unavailableFields);
  const general=readGeneralRichExpressions(values);
  const privateRich=readPrivateRichExpressions(values,tree.id);
  const cards=records(scopeValues("cardFaces"));
  const applicableBefore=readRichExpressions(values,tree.id,tree.type);
  const afterIds=new Set(readRichExpressions(values,tree.id,targetType).map(item=>item.id));
  const lostRich=new Set(applicableBefore.filter(item=>!afterIds.has(item.id)).map(item=>item.id));
  let changed=true;
  const incompatible=(body:unknown,logicNames=lostLogic)=>typeof body==="string"&&(
    containsFields(body,lostFields)||referencedTemplates(body,logicNames)||richRefs(body).some(id=>lostRich.has(id)));
  while(changed){
    changed=false;
    for(const item of applicableBefore)if(!lostRich.has(item.id)&&incompatible(item.expression)){lostRich.add(item.id);changed=true;}
  }
  const unavailableExpressions:TypeChangeImpact["unavailableExpressions"]=[];
  const seen=new Set<string>();
  const add=(kind:TypeChangeImpact["unavailableExpressions"][number]["kind"],name:string)=>{
    const key=kind+"\0"+name;if(!seen.has(key)){seen.add(key);unavailableExpressions.push({kind,name});}
  };
  const affectedBefore=applicableBefore.filter(item=>lostRich.has(item.id));
  general.filter(item=>affectedBefore.some(old=>old.id===item.id&&old.scope==="general")).forEach(item=>add("general",item.name));
  privateRich.filter(item=>affectedBefore.some(old=>old.id===item.id&&old.scope!=="general")).forEach(item=>add("private",item.name));
  logic.filter(item=>lostLogic.has(canonicalLogicName(item.name))).forEach(item=>add("logic",item.name));
  const referencesOldKeys=(source:unknown,names:ReadonlySet<string>)=>{
    if(typeof source!=="string")return false;
    return [...expressionReferenceNames(source)].some(ref=>names.has(ref));
  };
  const filterUnavailable=(filter:unknown)=>{
    const data=records(filter);
    if(!Object.keys(data).length)return false;
    const saved=logicDefinitions(data.expressions);
    const names=dependentExpressions([...logic,...saved],unavailableFields);
    return referencesOldKeys(data.result,names);
  };
  function cardIncompatible(value:unknown):boolean{
    const data=records(value);
    const used=richDefinitions(data.expressionLibrary).filter(item=>incompatible(item.expression)||lostRich.has(item.id));
    const libraryAffected=used.length>0;
    for(const side of ["front","back"]){
      if(incompatible(records(data.templates)[side]))return true;
      if(array(data[side]).some(item=>{
        const row=records(item),key=row.key;
        if(row.hidden===true)return false;
        return (typeof key==="string"&&lostFields.has(key))||incompatible(row.expression)||
          (typeof key==="string"&&(key.startsWith("card-expr:")&&lostRich.has(key.slice(10))||key.startsWith("rich:")&&lostRich.has(key.slice(5))));
      }))return true;
      if(richDefinitions(records(data.customExpressions)[side]).some(item=>incompatible(item.expression)||lostRich.has(item.id)))return true;
    }
    return libraryAffected||Object.keys(records(data.slides)).length>0&&cardIncompatible(data.slides);
  }
  if(cardIncompatible(cards))add("card","");
  const exported=records(scopeValues("export"));
  if(incompatible(exported.template)||Object.values(records(exported.levelTemplates)).some(level=>incompatible(records(level).template))
    ||array(exported.expressionIds).some(id=>typeof id==="string"&&lostRich.has(id)))add("export","");
  for(const entry of array(scopeValues("views"))){
    const view=records(entry);
    if(typeof view.name!=="string")continue;
    const search=records(view.searchOptions);
    if(filterUnavailable(search.logic)||cardIncompatible(records(view.formats).cardFaces)||
      (typeof search.field==="string"&&lostFields.has(search.field))||
      Object.keys(records(view.filters)).some(key=>lostFields.has(key))||
      (typeof records(view.sort).key==="string"&&lostFields.has(records(view.sort).key as string))||
      array(records(view.sort).pinned).some(sort=>typeof records(sort).key==="string"&&lostFields.has(records(sort).key as string)))add("view",view.name);
  }
  if(filterUnavailable(context.filter?.searchOptions?.logic))add("activeFilter","");
  const clearedSessionRules:TypeChangeImpact["clearedSessionRules"]=[];
  // The actual save path removes only status filters/sort/search when the
  // target does not offer task semantics. Other rules remain dormant.
  if(newSemantics!=="tasks"){
    if(Object.hasOwn(context.filter?.filters??{},"status"))clearedSessionRules.push("filter");
    if(context.filter?.sort?.key==="status"||context.filter?.sort?.pinned?.some(column=>column.key==="status"))clearedSessionRules.push("sort");
    if(context.filter?.searchOptions?.field==="status")clearedSessionRules.push("search");
  }
  const exam=records(scopeValues("quizExam"));
  return {
    fromType:tree.type,targetType,lostBehavior,unavailableFields,
    taskCount:tree.nodes.filter(node=>node.kind==="item"&&!node.shortcutTo).length,
    taskStageCount:(tree.taskStages?.before?.length??0)+(tree.taskStages?.after?.length??0)+Object.keys(tree.taskStages?.labels??{}).length,
    collaborationAssignments:context.task?context.task.entries?.filter(row=>!!row.assigneeId||!!row.typeId||!!row.hasUnavailableAssignee).length??0:null,
    collaborationTypeCount:context.task?context.task.types?.length??0:null,
    quizQuestions:tree.nodes.filter(node=>!!node.quiz).length,
    quizMinimums:tree.nodes.filter(node=>node.quizPassMinimum!==undefined).length,
    quizSavedAnswers:Object.keys(records(scopeValues("quizAnswers"))).length,
    quizHistoryCount:array(exam.records).length,
    quizExamPlan:!!tree.examPlan,
    retainedTypeProperties:retained.map(entry=>({name:entry.path,populatedNodes:populated.get(entry.definition.id)??0})),
    missingTargetDefaults,
    sourceTemplateUnknown:!source||(!["content","tasks","quiz","knowledge","properties","stem"].includes(tree.type)&&source.propertyDefinitions===undefined),
    targetTemplateUnknown:!target||(!["content","tasks","quiz","knowledge","properties","stem"].includes(targetType)&&target.propertyDefinitions===undefined),
    unavailableExpressions,clearedSessionRules,
  };
}
