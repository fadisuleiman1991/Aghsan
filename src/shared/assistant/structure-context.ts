import { descendants, validateNodes, type Node, type Tree } from "../../domain/trees/model";
import { defaultNodeLevels, levelIdFor, normalizeNodeLevels, nodeLevelRules, type NodeLevel } from "../../domain/trees/node-levels";
import { normalizeRelationTypes, validateNodeRelations, type RelationType } from "../../domain/trees/node-relations";
import { isRecord } from "../../domain/external-sources/semantic-classification";
import { messages } from "../i18n/translations";

type Assignment={id:string;levelId:string;relationTypeId:string|null;allowedParentRelationTypeIds:string[]|null;allowedChildRelationTypeIds:string[]|null};
type Shortcut=Pick<Node,"id"|"parentId"|"kind"|"name"|"color"|"shortcutTo"> & {assignment:Assignment};
export type StructureContext={levels:NodeLevel[];relations:RelationType[];assignments:Assignment[];shortcuts:Shortcut[]};
export function wantsStructure(message:string){
  if(/(?:خاصية.{0,20}رابط|رابط.{0,20}خاصية|(?:link|url) property|property.{0,20}(?:link|url)|link.eigenschaft)/iu.test(message)&&!/(?:level|relation|shortcut|مستوى|مستويات|علاق|اختصار|ebene|beziehung|verknüpfung)/iu.test(message))return false;
  return /(?:\b(?:level|levels|relation|relations|relationship|relationships|shortcut|shortcuts|stufe|stufen|ebene|ebenen|beziehung|beziehungen|verknüpfung|verknüpfungen)\b|مستوى|مستويات|علاقة|علاقات|رابط|روابط|اختصار|اختصارات)/iu.test(message);
}
function bad():never{throw Error(messages.assistantTrialInvalid)}
function assignment(n:Node,scope:string|null):Assignment{
  return {id:n.id,levelId:levelIdFor(n),relationTypeId:n.id===scope?null:n.relationTypeId??null,
    allowedParentRelationTypeIds:n.allowedParentRelationTypeIds??null,allowedChildRelationTypeIds:n.allowedChildRelationTypeIds??null};
}
/** First-party request metadata only. The provider adapter will replace IDs by
 * aliases and strip names. No out-of-scope shortcuts or target names included. */
export function assistantStructureContext(tree:Tree,scope:string|null):StructureContext{
  const ids=scope?descendants(tree.nodes,scope):new Set(tree.nodes.map(n=>n.id));
  const ordinary=tree.nodes.filter(n=>ids.has(n.id)&&!n.shortcutTo);
  const ordinaryIds=new Set(ordinary.map(n=>n.id));
  const shortcuts=tree.nodes.filter(n=>ids.has(n.id)&&n.shortcutTo&&ordinaryIds.has(n.shortcutTo)&&(!n.parentId||ordinaryIds.has(n.parentId)));
  if(ordinary.length+shortcuts.length>100)bad();
  return {levels:(tree.nodeLevels??defaultNodeLevels).map(({id,label})=>({id,...(label?{label}:{})})),
    relations:(tree.relationTypes??[]).map(({id,label})=>({id,label})),
    assignments:ordinary.map(n=>assignment(n,scope)),
    shortcuts:shortcuts.map(n=>({id:n.id,parentId:n.parentId,kind:n.kind,name:n.name,color:n.color,shortcutTo:n.shortcutTo,assignment:assignment(n,scope)}))};
}
function exact(v:unknown,keys:string[]):v is Record<string,unknown>{return isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));}
export function readStructureContext(value:unknown,ordinary:Pick<Node,"id"|"parentId"|"kind"|"name"|"color">[],scope:string|null=null):StructureContext{
  if(!exact(value,["levels","relations","assignments","shortcuts"])||!Array.isArray(value.levels)||!Array.isArray(value.relations)||
    !Array.isArray(value.assignments)||!Array.isArray(value.shortcuts)||ordinary.length+value.shortcuts.length>100||value.assignments.length!==ordinary.length)bad();
  if(value.levels.some(v=>!isRecord(v)||Object.keys(v).some(k=>!["id","label"].includes(k)))||
     value.relations.some(v=>!exact(v,["id","label"])))bad();
  const levels=normalizeNodeLevels(value.levels)??bad(),relations=normalizeRelationTypes(value.relations)??[];
  const validLevels=new Set(levels.map(l=>l.id)),validRelations=new Set(relations.map(r=>r.id));
  const ordinaryIds=new Set(ordinary.map(n=>n.id)),seen=new Set<string>();
  const checkAssignment=(v:unknown,id:string):Assignment=>{
    if(!exact(v,["id","levelId","relationTypeId","allowedParentRelationTypeIds","allowedChildRelationTypeIds"])||
      v.id!==id||typeof v.levelId!=="string"||!validLevels.has(v.levelId)||
      !(v.relationTypeId===null||typeof v.relationTypeId==="string"&&validRelations.has(v.relationTypeId)))bad();
    for(const a of [v.allowedParentRelationTypeIds,v.allowedChildRelationTypeIds])if(a!==null&&(!Array.isArray(a)||new Set(a).size!==a.length||a.some(id=>!validRelations.has(id))))bad();
    return v as unknown as Assignment;
  };
  const assignments=value.assignments.map(a=>{
    if(!isRecord(a)||typeof a.id!=="string"||!ordinaryIds.has(a.id)||seen.has(a.id))bad();seen.add(a.id);return checkAssignment(a,a.id);
  });
  const shortcuts=value.shortcuts.map(s=>{
    if(!exact(s,["id","parentId","kind","name","color","shortcutTo","assignment"])||typeof s.id!=="string"||seen.has(s.id)||
      typeof s.shortcutTo!=="string"||!ordinaryIds.has(s.shortcutTo)||!(s.parentId===null||typeof s.parentId==="string"&&ordinaryIds.has(s.parentId))||(scope!==null&&s.parentId===null))bad();
    seen.add(s.id);return {...s,assignment:checkAssignment(s.assignment,s.id)} as unknown as Shortcut;
  });
  const result={levels,relations,assignments,shortcuts};
  const nodes=structureNodes(ordinary,result);
  const rules=nodeLevelRules(levels);
  if(nodes.some(n=>rules.role(levelIdFor(n))!==n.kind))bad();
  validateNodeRelations(nodes,relations);
  return result;
}
export function structureNodes(ordinary:Pick<Node,"id"|"parentId"|"kind"|"name"|"color">[],context?:StructureContext):Node[]{
  const all=[...ordinary,...(context?.shortcuts??[])];
  const assignments=new Map((context?.assignments??[]).map(a=>[a.id,a]));
  return validateNodes(all.map((raw,order)=>{
    const a=assignments.get(raw.id)??context?.shortcuts.find(s=>s.id===raw.id)?.assignment;
    return {id:raw.id,parentId:raw.parentId,kind:raw.kind,name:raw.name,color:raw.color,order,description:"",image:"",props:[],
      ...("shortcutTo" in raw?{shortcutTo:raw.shortcutTo}:{}),
      ...(a?{levelId:a.levelId,relationTypeId:a.relationTypeId??undefined,
        allowedParentRelationTypeIds:a.allowedParentRelationTypeIds??undefined,allowedChildRelationTypeIds:a.allowedChildRelationTypeIds??undefined}:{})};
  }));
}
