import { semanticText,isRecord } from "../../domain/external-sources/semantic-classification";
import { applyAssistantStructure,type StructureAction } from "../../domain/trees/assistant-structure";
import { nodeLevelRules } from "../../domain/trees/node-levels";
import type { Node } from "../../domain/trees/model";
import type { AssistantInput } from "../../shared/assistant/trial-context";
import { explicitNodeDeletion } from "../../shared/assistant/management-plan";
import { messages } from "../../shared/i18n/translations";

const kinds=["levelAdd","levelRename","levelDelete","levelAssign","relationAdd","relationRename","relationDelete","parentRelationSet","allowedParentRelationsSet","allowedChildRelationsSet","shortcutAdd","shortcutRetarget","shortcutDelete"] as const;
const levelPool=Array.from({length:10},(_,i)=>"newLevel"+(i+1));
const relationPool=Array.from({length:10},(_,i)=>"newRelation"+(i+1));
const keys=["action","id","nodeId","targetId","parentId","label","name","kind","beforeId","levelId","relationTypeId","relationTypeIds","color","variants"];
function bad():never{throw Error(messages.aiPlanMissing)}
function nullable(values:string[]){return {type:["string","null"],enum:[...values,null]};}
const text={type:["string","null"]};
const variantFields={type:"object",properties:{ar:text,en:text,de:text},required:["ar","en","de"],additionalProperties:false};
function maps(input:AssistantInput){
  const c=input.structure??bad();
  return {c,levels:new Map(c.levels.map((l,i)=>[l.id,"l"+i])),relations:new Map(c.relations.map((r,i)=>[r.id,"r"+i])),shortcuts:new Map(c.shortcuts.map((s,i)=>[s.id,"s"+i]))};
}
export function structureProviderContext(input:AssistantInput,nodeAliases:Map<string,string>,newAliases:string[]){
  const {c,levels,relations,shortcuts}=maps(input);
  const allNodes=new Map([...nodeAliases,...shortcuts]),nodeIds=[...allNodes.values(),...newAliases];
  const levelIds=[...levels.values(),...levelPool],relationIds=[...relations.values(),...relationPool];
  const encode=(a:typeof c.assignments[number])=>({id:allNodes.get(a.id),levelId:levels.get(a.levelId),
    relationTypeId:a.relationTypeId?relations.get(a.relationTypeId):null,
    allowedParentRelationTypeIds:a.allowedParentRelationTypeIds?.map(id=>relations.get(id))??null,
    allowedChildRelationTypeIds:a.allowedChildRelationTypeIds?.map(id=>relations.get(id))??null});
  return {
    metadata:{levels:c.levels.map(l=>({id:levels.get(l.id),label:semanticText(l.label??l.id),kind:nodeLevelRules(c.levels).role(l.id),protected:l.id==="category"||l.id==="item"})),
      relationTypes:c.relations.map(r=>({id:relations.get(r.id),label:semanticText(r.label)})),
      assignments:c.assignments.map(encode),
      shortcuts:c.shortcuts.map(s=>({name:semanticText(s.name),parentId:s.parentId?allNodes.get(s.parentId):null,targetId:allNodes.get(s.shortcutTo!),...encode(s.assignment)})),
      newLevelAliases:levelPool,newRelationAliases:relationPool},
    schema:{type:"array",items:{type:"object",properties:{
      action:{type:"string",enum:kinds},id:nullable([...nodeIds,...levelIds,...relationIds]),nodeId:nullable(nodeIds),targetId:nullable(nodeIds),
      parentId:nullable(nodeIds),label:text,name:text,kind:nullable(["category","item"]),beforeId:nullable(levelIds),levelId:nullable(levelIds),
      relationTypeId:nullable(relationIds),relationTypeIds:{type:["array","null"],items:{type:"string",enum:relationIds}},color:text,variants:variantFields,
    },required:keys,additionalProperties:false}},
  };
}
export const structureInstructions="For levels, relation definitions, parent relation assignments and shortcuts use structureActions, NEVER put labels into node names. "+
  "Use l aliases for existing levels and r aliases for existing relations; newLevelAliases/newRelationAliases for new definitions, newAliases for shortcutAdd. s aliases identify existing shortcuts. Definitions (levelAdd, levelRename, levelDelete, relationAdd, relationRename, relationDelete) require scope=null. "+
  "levelAdd uses id,label,kind,beforeId optional; levelRename uses id,label; levelDelete uses id; levelAssign uses nodeId,levelId. relationAdd/relationRename use id,label; relationDelete uses id. parentRelationSet uses nodeId and relationTypeId (null clears); allowedParentRelationsSet/allowedChildRelationsSet use nodeId and relationTypeIds (null resets). shortcutAdd uses id,targetId,parentId (null means global root), optional name,levelId,color; shortcutRetarget uses nodeId,targetId; shortcutDelete uses nodeId. "+
  "For localized level/relation labels set variants ar/en/de only; use null for unused fields or languages. All other fields null. Never delete or clear a relation or shortcut unless explicitly requested; do not delete protected base levels or in-use definitions. No shortcuts outside supplied scope. Return structureActions=[] if no structural request. "+
  "A relation is a tree edge/type, not a URL; never invent URL values or use relations as URL properties.";
const fields:Record<typeof kinds[number],{required:string[];optional:string[]}>={
  levelAdd:{required:["id","label","kind"],optional:["beforeId"]},levelRename:{required:["id","label"],optional:[]},levelDelete:{required:["id"],optional:[]},
  levelAssign:{required:["nodeId","levelId"],optional:[]},relationAdd:{required:["id","label"],optional:[]},relationRename:{required:["id","label"],optional:[]},relationDelete:{required:["id"],optional:[]},
  parentRelationSet:{required:["nodeId"],optional:["relationTypeId"]},allowedParentRelationsSet:{required:["nodeId"],optional:["relationTypeIds"]},allowedChildRelationsSet:{required:["nodeId"],optional:["relationTypeIds"]},
  shortcutAdd:{required:["id","targetId"],optional:["parentId","name","levelId","color"]},shortcutRetarget:{required:["nodeId","targetId"],optional:[]},shortcutDelete:{required:["nodeId"],optional:[]},
};
function safeLabel(value:unknown,max:number):string{
  if(typeof value!=="string"||!value.trim()||value.length>max||semanticText(value,max)!==value.trim().replace(/\s+/gu," "))bad();
  return value.trim();
}
function resolve(map:Map<string,string>,value:unknown):string{
  if(typeof value!=="string")bad();const id=map.get(value);if(!id)bad();return id;
}
function create(map:Map<string,string>,pool:string[],alias:unknown):string{
  if(typeof alias!=="string"||!pool.includes(alias)||map.has(alias))bad();
  const id=crypto.randomUUID();if([...map.values()].includes(id))bad();map.set(alias,id);return id;
}
function localized(value:unknown,label?:string){
  if(!isRecord(value)||Object.keys(value).length!==3||!["ar","en","de"].every(k=>Object.hasOwn(value,k)))bad();
  const variants:Record<string,string>={};
  for(const lang of ["ar","en","de"]){if(value[lang]!==null)variants[lang]=safeLabel(value[lang],100);}
  if(!label&&Object.keys(variants).length)bad();
  return Object.keys(variants).length?{source:label!,variants}:undefined;
}
export function resolveStructureActions(value:unknown,input:AssistantInput,byAlias:Map<string,string>,newAliases:string[],candidate:Node[]){
  if(!Array.isArray(value)||value.length>15)bad();
  const {c,levels,relations,shortcuts}=maps(input);
  const levelByAlias=new Map([...levels].map(([id,a])=>[a,id])),relationByAlias=new Map([...relations].map(([id,a])=>[a,id]));
  const nodeByAlias=new Map([...byAlias,...[...shortcuts].map(([id,a])=>[a,id] as [string,string])]);
  const actions:StructureAction[]=value.map(row=>{
    if(!isRecord(row)||Object.keys(row).length!==keys.length||!keys.every(k=>Object.hasOwn(row,k))||!kinds.includes(row.action as typeof kinds[number]))bad();
    const action=row.action as typeof kinds[number],shape=fields[action];
    if(shape.required.some(k=>row[k]===null)||keys.some(k=>!["action","variants",...shape.required,...shape.optional].includes(k)&&row[k]!==null))bad();
    if((action.endsWith("Delete")||action==="parentRelationSet"&&row.relationTypeId===null||["allowedParentRelationsSet","allowedChildRelationsSet"].includes(action)&&row.relationTypeIds===null)&&!explicitNodeDeletion(input.message))bad();
    const name=typeof row.label==="string"?safeLabel(row.label,100):undefined;
    const local=localized(row.variants,name);
    const localizedName=local?{localizedName:local}:{};
    switch(action){
      case "levelAdd":if(row.kind!=="category"&&row.kind!=="item")bad();return {action,id:create(levelByAlias,levelPool,row.id),label:name!,kind:row.kind,...(row.beforeId!==null?{beforeId:resolve(levelByAlias,row.beforeId)}:{}),...localizedName};
      case "levelRename":return {action,id:resolve(levelByAlias,row.id),label:name!,...localizedName};
      case "levelDelete":return {action,id:resolve(levelByAlias,row.id)};
      case "levelAssign":return {action,nodeId:resolve(nodeByAlias,row.nodeId),levelId:resolve(levelByAlias,row.levelId)};
      case "relationAdd":return {action,id:create(relationByAlias,relationPool,row.id),label:name!,...localizedName};
      case "relationRename":return {action,id:resolve(relationByAlias,row.id),label:name!,...localizedName};
      case "relationDelete":return {action,id:resolve(relationByAlias,row.id)};
      case "parentRelationSet":{const nodeId=resolve(nodeByAlias,row.nodeId);if(nodeId===input.scope)bad();return {action,nodeId,relationTypeId:row.relationTypeId===null?null:resolve(relationByAlias,row.relationTypeId)};}
      case "allowedParentRelationsSet":case "allowedChildRelationsSet":{
        if(row.relationTypeIds!==null&&!Array.isArray(row.relationTypeIds))bad();
        return {action,nodeId:resolve(nodeByAlias,row.nodeId),relationTypeIds:row.relationTypeIds===null?null:row.relationTypeIds.map(id=>resolve(relationByAlias,id))};
      }
      case "shortcutAdd":{
        const targetId=resolve(nodeByAlias,row.targetId),parentId=row.parentId===null?null:resolve(nodeByAlias,row.parentId);
        return {action,id:create(nodeByAlias,newAliases,row.id),targetId,parentId,...(row.name!==null?{name:safeLabel(row.name,200)}:{}),
          ...(row.levelId!==null?{levelId:resolve(levelByAlias,row.levelId)}:{}),...(row.color!==null?{color:safeLabel(row.color,7)}:{})};
      }
      case "shortcutRetarget":return {action,nodeId:resolve(nodeByAlias,row.nodeId),targetId:resolve(nodeByAlias,row.targetId)};
      case "shortcutDelete":return {action,nodeId:resolve(nodeByAlias,row.nodeId)};
      default:bad();
    }
  });
  // Reuse the same domain adapter as client. A minimal metadata-only tree
  // checks aliases/structure; the full selected draft is revalidated by UI.
  applyAssistantStructure({nodes:candidate,nodeLevels:c.levels,relationTypes:c.relations},actions,input.scope);
  return actions;
}
