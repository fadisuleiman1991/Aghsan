import { messages as m } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { normalizeLocalizedName, type LocalizedLibraryName } from "../library/localized-library-name";
import { definitionEntries, type PropertyDefinition } from "../properties/tree-properties";
import { children, descendants, type Node } from "./model";
import { projectNodeRemoval } from "./delete-selection";
import { categoryLevel, defaultNodeLevels, itemLevel, levelIdFor, nodeLevelRules, validNodeLevelId, type NodeLevel } from "./node-levels";
import type { RelationType } from "./node-relations";
import { validateTreeCandidate } from "./validate-tree-candidate";

/** Real IDs, not model aliases. The provider adapter resolves aliases in order
 * and issues new IDs before constructing these actions. No cross-tree references
 * are accepted: every referenced node must be present in this candidate. */
export type StructureAction =
  | { action:"levelAdd";id:string;label:string;kind:"category"|"item";beforeId?:string|null;localizedName?:LocalizedLibraryName }
  | { action:"levelRename";id:string;label:string;localizedName?:LocalizedLibraryName }
  | { action:"levelDelete";id:string }
  | { action:"levelAssign";nodeId:string;levelId:string }
  | { action:"relationAdd"|"relationRename";id:string;label:string;localizedName?:LocalizedLibraryName }
  | { action:"relationDelete";id:string }
  | { action:"parentRelationSet";nodeId:string;relationTypeId:string|null }
  | { action:"allowedParentRelationsSet"|"allowedChildRelationsSet";nodeId:string;relationTypeIds:string[]|null }
  | { action:"shortcutAdd";id:string;targetId:string;parentId:string|null;name?:string;levelId?:string;color?:string }
  | { action:"shortcutRetarget";nodeId:string;targetId:string }
  | { action:"shortcutDelete";nodeId:string };
export type StructureCandidate={id?:string;nodes:Node[];propertyDefinitions?:PropertyDefinition[];nodeLevels?:NodeLevel[];relationTypes?:RelationType[]};
export type StructureImpact={action:StructureAction["action"];id:string;label:string;affectedNodeIds:string[];affectedPropertyIds?:string[];before?:string|string[]|null;after?:string|string[]|null};
const shapes:Record<StructureAction["action"],{required:string[];optional?:string[]}>= {
  levelAdd:{required:["id","label","kind"],optional:["beforeId","localizedName"]},
  levelRename:{required:["id","label"],optional:["localizedName"]},
  levelDelete:{required:["id"]},levelAssign:{required:["nodeId","levelId"]},
  relationAdd:{required:["id","label"],optional:["localizedName"]},relationRename:{required:["id","label"],optional:["localizedName"]},
  relationDelete:{required:["id"]},parentRelationSet:{required:["nodeId","relationTypeId"]},
  allowedParentRelationsSet:{required:["nodeId","relationTypeIds"]},allowedChildRelationsSet:{required:["nodeId","relationTypeIds"]},
  shortcutAdd:{required:["id","targetId","parentId"],optional:["name","levelId","color"]},
  shortcutRetarget:{required:["nodeId","targetId"]},shortcutDelete:{required:["nodeId"]},
};
function bad(message=m.assistantTrialInvalid):never{throw Error(message);}
function verifyShape(row:StructureAction){
  if(!row||typeof row!=="object"||Array.isArray(row)||!Object.hasOwn(shapes,row.action))bad();
  const {required,optional=[]}=shapes[row.action];
  if(!required.every(k=>Object.hasOwn(row,k))||Object.keys(row).some(k=>k!=="action"&&!required.includes(k)&&!optional.includes(k)))bad();
}
function label(value:unknown,limit=100){
  if(typeof value!=="string"||!value.trim()||value.trim().length>limit||/[\p{Cc}\p{Cf}]/u.test(value))bad(m.invalidNodeData);
  return value.trim();
}
function id(value:unknown,existing=false){
  if(existing){if(typeof value!=="string"||!value||value.length>100)bad(m.nodeNotFound);return value;}
  return validNodeLevelId(value);
}
function localization(nextLabel:string,provided:LocalizedLibraryName|undefined,previous?:LocalizedLibraryName){
  if(provided!==undefined){
    if(!provided||typeof provided!=="object"||Array.isArray(provided)||provided.source!==nextLabel)bad(m.invalidNameTranslations);
    // Reject malformed supplied variants rather than silently dropping them.
    if(!provided.variants||typeof provided.variants!=="object"||Array.isArray(provided.variants))bad(m.invalidNameTranslations);
    return normalizeLocalizedName(provided,nextLabel,100);
  }
  // The translations are separate user data; a base-label-only rename must
  // not discard them without an explicit request to change translations.
  return previous?normalizeLocalizedName({...previous,source:nextLabel},nextLabel,100):undefined;
}
const builtin=(value:string)=>value===categoryLevel||value===itemLevel;

/** Pure, atomic preview of structural operations. A scoped plan may change
 * node assignments/shortcuts only inside the selected branch. Tree-wide
 * definitions require whole-tree scope. The optional baseline must be the
 * unchanged original tree when the caller supplied a prepared candidate from
 * other assistant actions. Nothing here writes a store, requests a provider,
 * or mutates the input. */
export function applyAssistantStructure<T extends StructureCandidate>(tree:T,actions:readonly StructureAction[],scope:string|null=null,baseline:StructureCandidate=tree){
  if(!Array.isArray(actions)||actions.length>100||tree.id?.startsWith("meta_"))bad();
  let nodes=tree.nodes.slice(),levels=[...(tree.nodeLevels??defaultNodeLevels)],relations=[...(tree.relationTypes??[])];
  const definitions=tree.propertyDefinitions;
  if(scope!==null&&!nodes.some(n=>n.id===scope))bad(m.nodeNotFound);
  const scoped=scope===null?null:descendants(nodes,scope);
  const reservedNodes=new Set([...baseline.nodes,...nodes].map(n=>n.id)),reservedLevels=new Set([...(baseline.nodeLevels??defaultNodeLevels),...levels].map(l=>l.id)),reservedRelations=new Set([...(baseline.relationTypes??[]),...relations].map(r=>r.id));
  const impacts:StructureImpact[]=[];
  let levelsEdited=false,relationsEdited=false;
  const requireGlobal=()=>{if(scoped)bad();};
  const row=(value:string)=>{
    const key=id(value,true),node=nodes.find(n=>n.id===key);
    if(!node||scoped&&!scoped.has(key))bad(m.nodeNotFound);
    return node;
  };
  const level=(value:string)=>{const entry=levels.find(l=>l.id===id(value));if(!entry)bad(m.invalidNodeLevel);return entry;};
  const relation=(value:string)=>{const entry=relations.find(r=>r.id===id(value));if(!entry)bad(m.invalidRelationType);return entry;};
  const affectedLevels=(key:string)=>nodes.filter(n=>levelIdFor(n)===key).map(n=>n.id);
  const affectedProperties=(key:string)=>definitionEntries(definitions??[]).filter(({definition:d})=>d.levelIds?.includes(key)).map(({definition:d})=>d.id);
  const affectedRelations=(key:string)=>nodes.filter(n=>n.relationTypeId===key||n.allowedChildRelationTypeIds?.includes(key)||n.allowedParentRelationTypeIds?.includes(key)).map(n=>n.id);
  const replace=(old:Node,next:Node)=>{nodes=nodes.map(n=>n.id===old.id?next:n);};
  function original(value:string){const target=row(value);if(target.shortcutTo)bad(m.invalidNodeShortcut);return target;}
  function impact(action:StructureAction["action"],id:string,label:string,affectedNodeIds:string[],before?:StructureImpact["before"],after?:StructureImpact["after"],affectedPropertyIds?:string[]){
    impacts.push({action,id,label,affectedNodeIds,...(before!==undefined?{before}:{}),...(after!==undefined?{after}:{}),...(affectedPropertyIds?.length?{affectedPropertyIds}:{})});
  }
  for(const operation of actions){
    verifyShape(operation);
    switch(operation.action){
      case "levelAdd": {
        requireGlobal();const key=id(operation.id),name=label(operation.label);
        if(reservedLevels.has(key)||operation.kind!==categoryLevel&&operation.kind!==itemLevel)bad(m.invalidLevelId);
        const localizedName=localization(name,operation.localizedName);
        const index=operation.beforeId==null?(operation.kind===categoryLevel?levels.findIndex(l=>l.id===itemLevel):levels.length):levels.findIndex(l=>l.id===id(operation.beforeId!));
        if(index<0)bad(m.invalidNodeLevel);
        const next={id:key,label:name,...(localizedName?{localizedName}:{})};levels=[...levels.slice(0,index),next,...levels.slice(index)];
        if(nodeLevelRules(levels).role(key)!==operation.kind)bad(m.invalidBaseOrder);
        reservedLevels.add(key);levelsEdited=true;impact(operation.action,key,name,[],null,name);break;
      }
      case "levelRename": {
        requireGlobal();const old=level(operation.id),name=label(operation.label);
        if(builtin(old.id))bad(m.invalidLevels);
        const localizedName=localization(name,operation.localizedName,old.localizedName);
        levels=levels.map(l=>l.id===old.id?{id:old.id,label:name,...(localizedName?{localizedName}:{})}:l);
        levelsEdited=true;impact(operation.action,old.id,name,affectedLevels(old.id),old.label??null,name,affectedProperties(old.id));break;
      }
      case "levelDelete": {
        requireGlobal();const old=level(operation.id);
        if(builtin(old.id)||affectedLevels(old.id).length)bad(m.invalidLevels);
        if(affectedProperties(old.id).length)bad(m.invalidPropertyLevels);
        levels=levels.filter(l=>l.id!==old.id);levelsEdited=true;impact(operation.action,old.id,old.label??old.id,[],old.label??old.id,null);break;
      }
      case "levelAssign": {
        const node=row(operation.nodeId),next=level(operation.levelId),prior=levelIdFor(node);
        // A category/item conversion could discard saved quiz/task data. An
        // explicit same-role assignment is safe; conversions need a separate
        // operation with its own impact/validation.
        if(nodeLevelRules(levels).role(next.id)!==node.kind)bad(m.invalidNodeLevel);
        const {levelId:_prior,...rest}=node;replace(node,{...rest,...(next.id!==node.kind?{levelId:next.id}:{})});
        impact(operation.action,node.id,node.name,[node.id],prior,next.id);break;
      }
      case "relationAdd":case "relationRename":{
        requireGlobal();const key=id(operation.id),name=label(operation.label),old=operation.action==="relationRename"?relation(key):undefined;
        if(!old&&reservedRelations.has(key))bad(m.duplicateRelationType);
        const localizedName=localization(name,operation.localizedName,old?.localizedName),next={id:key,label:name,...(localizedName?{localizedName}:{})};
        relations=old?relations.map(r=>r.id===key?next:r):[...relations,next];reservedRelations.add(key);relationsEdited=true;
        impact(operation.action,key,name,affectedRelations(key),old?.label??null,name);break;
      }
      case "relationDelete":{
        requireGlobal();const old=relation(operation.id);if(affectedRelations(old.id).length)bad(m.invalidRelationType);
        relations=relations.filter(r=>r.id!==old.id);relationsEdited=true;impact(operation.action,old.id,old.label,[],old.label,null);break;
      }
      case "parentRelationSet":{
        const node=row(operation.nodeId),next=operation.relationTypeId===null?null:relation(operation.relationTypeId).id;
        if(next&&!node.parentId)bad(m.rootRelationNotAllowed);
        const {relationTypeId:prior,...rest}=node;replace(node,{...rest,...(next?{relationTypeId:next}:{})});
        impact(operation.action,node.id,node.name,[node.id],prior??null,next);break;
      }
      case "allowedParentRelationsSet":case "allowedChildRelationsSet":{
        const node=row(operation.nodeId),field=operation.action==="allowedParentRelationsSet"?"allowedParentRelationTypeIds":"allowedChildRelationTypeIds",value=operation.relationTypeIds;
        if(node.shortcutTo&&field==="allowedChildRelationTypeIds"&&value!==null)bad(m.nodeShortcutNoChildren);
        if(value!==null&&(!Array.isArray(value)||value.length>50||new Set(value).size!==value.length))bad(m.invalidRelationType);
        const next=value===null?null:value.map((v:string)=>relation(v).id);
        const {[field]:prior,...rest}=node;replace(node,{...rest,...(next!==null?{[field]:next}:{})});
        impact(operation.action,node.id,node.name,[node.id],prior??null,next);break;
      }
      case "shortcutAdd":{
        const key=id(operation.id),target=original(operation.targetId);
        if(reservedNodes.has(key))bad(m.invalidNodeShortcut);
        if(operation.parentId===null&&scoped)bad(m.nodeNotFound);
        const parent=operation.parentId===null?null:row(operation.parentId);
        if(parent?.shortcutTo)bad(m.nodeShortcutNoChildren);
        const rules=nodeLevelRules(levels),parentLevel=parent?levelIdFor(parent):null;
        const rank=operation.levelId!==undefined?level(operation.levelId).id:rules.permits(parentLevel,itemLevel)?itemLevel:levels.find(l=>rules.role(l.id)===itemLevel&&rules.permits(parentLevel,l.id))?.id;
        if(!rank||!rules.permits(parentLevel,rank))bad(m.invalidParentLevel);
        const kind=rules.role(rank);if(!kind)bad(m.invalidNodeLevel);
        const color=operation.color??dataColors.node;if(typeof color!=="string"||!/^#[0-9a-f]{6}$/i.test(color))bad(m.invalidTreeColor);
        const name=operation.name===undefined?target.name:label(operation.name,200);
        const order=children(nodes,parent?.id??null).reduce((max,n)=>Math.max(max,n.order),-1)+1;
        const added:Node={id:key,name,parentId:parent?.id??null,kind,...(rank!==kind?{levelId:rank}:{}),shortcutTo:target.id,description:"",image:"",color,order,props:[],done:false};
        nodes=[...nodes,added];reservedNodes.add(key);scoped?.add(key);impact(operation.action,key,name,[key],null,target.id);break;
      }
      case "shortcutRetarget":{
        const node=row(operation.nodeId),target=original(operation.targetId);
        if(!node.shortcutTo||node.id===target.id||nodes.some(n=>n.parentId===node.id))bad(m.invalidNodeShortcut);
        replace(node,{...node,shortcutTo:target.id});impact(operation.action,node.id,node.name,[node.id],node.shortcutTo,target.id);break;
      }
      case "shortcutDelete":{
        const node=row(operation.nodeId);
        if(!node.shortcutTo||node.id===scope||nodes.some(n=>n.parentId===node.id||n.shortcutTo===node.id))bad(m.invalidNodeShortcut);
        const before=new Map(nodes.map(n=>[n.id,n.order]));nodes=projectNodeRemoval(nodes,node.id);
        const changed=nodes.filter(n=>n.order!==before.get(n.id)).map(n=>n.id);
        impact(operation.action,node.id,node.name,[node.id,...changed],node.shortcutTo,null);scoped?.delete(node.id);break;
      }
      default: bad();
    }
  }
  const validated=validateTreeCandidate({nodes,definitions,nodeLevels:levelsEdited?levels:tree.nodeLevels,relationTypes:relationsEdited?relations:tree.relationTypes,
    baseline:baseline.nodes,priorDefinitions:baseline.propertyDefinitions,priorNodeLevels:baseline.nodeLevels,priorRelationTypes:baseline.relationTypes});
  return {candidate:{...tree,...validated},impacts};
}
