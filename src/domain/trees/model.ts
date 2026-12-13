import { libraryName, type LibraryNameItem } from "../library/localized-library-name";
import { isValidNodeMediaReference } from "./example-media";
import { messages } from "../../shared/i18n/translations";
import {dataColors} from '../../shared/theme/colors';
import type {PropertyDefinition} from '../properties/tree-properties';
import { normalizeQuiz, normalizeQuizPassMinimum, type Quiz } from './quiz';
import { validateTreeTextTranslations, type TreeTextTranslation } from './translated-tree-text';
import { isTaskStatus, type TaskStatus } from './tasks';
import { isExtraTaskStageId, type TaskStages } from './task-stages';
import { normalizeNodeRelationFields, type RelationType } from "./node-relations";
import { validNodeLevelId, type NodeLevel } from "./node-levels";
export type Property={id:string;name:string;value:string;manualValue?:string;translations?:Record<string,string>;children:Property[]};
export type Node={id:string;parentId:string|null;kind:'category'|'item';levelId?:string;relationTypeId?:string;allowedChildRelationTypeIds?:string[];allowedParentRelationTypeIds?:string[];shortcutTo?:string;name:string;color:string;image:string;description:string;props:Property[];order:number;metaSource?:string;metaVisibility?:string;metaType?:string;metaPending?:boolean;metaArchived?:boolean;done?:boolean;status?:TaskStatus;taskStageId?:string;quiz?:Quiz;quizPassMinimum?:number;dataTranslations?:TreeTextTranslation[]};
export type Tree={draftNodeAudit?:import("./node-audit").NodeAuditIndex;nodeAudit?:import("./node-audit").NodeAuditIndex;imageAttachments?:Record<string,true>;localizedName?:import("../library/localized-library-name").LocalizedLibraryName;color?:string|null;id:string;owner:string;folder:string|null;name:string;type:string;visibility:string;pending:number;nodes:Node[];version:number;updated:number;propertyDefinitions?:PropertyDefinition[];taskStages?:TaskStages;nodeLevels?:NodeLevel[];relationTypes?:RelationType[];metaSnapshot?:string};
export const baseTypes=[
 {id:'content',name:messages.content,icon:'▤',color:dataColors.node,semantics:'content'},
 {id:'tasks',name:messages.tasks,icon:'✓',color:dataColors.tasks,semantics:'tasks'},
 {id:'quiz',name:messages.quizType,icon:'?',color:dataColors.properties,semantics:'quiz'},
 {id:'knowledge',name:messages.knowledge,icon:'✦',color:dataColors.knowledge,semantics:'knowledge'},
 // Keep the legacy type available so existing property trees retain their identity.
 {id:'properties',name:messages.properties,icon:'◇',color:dataColors.properties,semantics:'properties'},
];
export function displayTreeTypeName(type: LibraryNameItem & { id: string }, language: string, translate: (text: string) => string) {
 return baseTypes.some(base => base.id === type.id) ? translate(type.name) : libraryName(type, language);
}
/** Preserve the legacy type in storage and display, but do not offer it as a new choice. */
export function selectableTreeTypes<T extends { id: string }>(types: readonly T[], currentType?: string): T[] {
 return types.filter((type) => type.id !== 'properties' || type.id === currentType);
}
type Index={byId:Map<string,Node>;byParent:Map<string|null,Node[]>};
const indexes=new WeakMap<Node[],Index>();
export function nodeIndex(nodes:Node[]):Index{let index=indexes.get(nodes);if(index)return index;const byId=new Map<string,Node>(),byParent=new Map<string|null,Node[]>();for(const n of nodes){byId.set(n.id,n);const siblings=byParent.get(n.parentId)||[];siblings.push(n);byParent.set(n.parentId,siblings)}for(const siblings of byParent.values())siblings.sort((a,b)=>(a.kind==='category'?0:1)-(b.kind==='category'?0:1)||a.order-b.order||a.name.localeCompare(b.name));index={byId,byParent};indexes.set(nodes,index);return index;}
export function children(nodes:Node[],parentId:string|null){return nodeIndex(nodes).byParent.get(parentId)||[];}
export function descendants(nodes:Node[],id:string){const result=new Set<string>(),stack=[id];const index=nodeIndex(nodes);while(stack.length){const current=stack.pop()!;if(result.has(current))continue;result.add(current);for(const n of index.byParent.get(current)||[])stack.push(n.id)}return result;}
export function flatten(nodes:Node[],parent:string|null=null,depth=0):{node:Node;depth:number}[]{const index=nodeIndex(nodes),result:{node:Node;depth:number}[]=[],stack=(index.byParent.get(parent)||[]).slice().reverse().map(node=>({node,depth}));const seen=new Set<string>();while(stack.length){const row=stack.pop()!;if(seen.has(row.node.id))continue;seen.add(row.node.id);result.push(row);const list=index.byParent.get(row.node.id)||[];for(let i=list.length-1;i>=0;i--)stack.push({node:list[i],depth:row.depth+1})}return result;}
export function visibleOutline(nodes:Node[],scope:string|null,expanded:Set<string>,query=''){
 const index=nodeIndex(nodes);let keep:Set<string>|null=null;
 if(query){keep=new Set();for(const n of nodes)if((n.name+' '+n.description+' '+JSON.stringify(n.props)).toLowerCase().includes(query.toLowerCase())){let id:string|null=n.id;while(id&&!keep.has(id)){keep.add(id);id=index.byId.get(id)?.parentId||null}}}
 const result:{node:Node;depth:number}[]=[],stack=children(nodes,scope).slice().reverse().map(node=>({node,depth:0}));while(stack.length){const row=stack.pop()!;if(keep&&!keep.has(row.node.id))continue;result.push(row);if(query||expanded.has(row.node.id)){const list=children(nodes,row.node.id);for(let i=list.length-1;i>=0;i--)stack.push({node:list[i],depth:row.depth+1})}}return result;
}
export function validateNodes(input:unknown):Node[]{
 if(!Array.isArray(input))throw Error(messages.invalidTreeData);
 const ids=new Set<string>();
 const prop=(p:any,depth=0):Property=>{if(depth>12||!p||typeof p.name!=='string'||p.name.length>200||typeof p.value!=='string'||p.value.length>10000||!Array.isArray(p.children)||p.children.length>100)throw Error(messages.invalidProperty);return {id:String(p.id).slice(0,100),name:p.name,value:p.value,...(typeof p.manualValue==="string"&&p.manualValue.length<=10000?{manualValue:p.manualValue}:{}),...(p.translations?{translations:validateTranslations(p.translations)}:{}),children:p.children.map((c:any)=>prop(c,depth+1))}};
 const nodes:Node[]=input.map((v:any,i)=>{if(!v||typeof v.id!=='string'||!v.id||v.id.length>100||ids.has(v.id)||!['category','item'].includes(v.kind)||typeof v.name!=='string'||!v.name.trim()||v.name.length>200||typeof v.description!=='string'||v.description.length>20000||!Array.isArray(v.props)||v.props.length>100)throw Error(messages.invalidNodeData);ids.add(v.id);if(v.shortcutTo!=null&&(typeof v.shortcutTo!=='string'||!v.shortcutTo||v.shortcutTo.length>100||v.shortcutTo===v.id))throw Error(messages.invalidNodeShortcut);const image=String(v.image||'');if(image&&!isValidNodeMediaReference(image))throw Error(messages.uploadImageFromApp);return {id:v.id,parentId:v.parentId===null?null:String(v.parentId),kind:v.kind,...normalizeNodeRelationFields(v),...(v.levelId == null ? {} : {levelId:validNodeLevelId(v.levelId)}),...(typeof v.shortcutTo==="string"?{shortcutTo:v.shortcutTo}:{}),name:v.name.trim(),description:v.description,color:/^#[0-9a-f]{6}$/i.test(v.color)?v.color:dataColors.node,image,props:v.props.map((p:any)=>prop(p)),order:Number.isFinite(v.order)?v.order:i,...(typeof v.metaSource==='string'&&v.metaSource.length<=100?{metaSource:v.metaSource}:{}),...(typeof v.metaVisibility==='string'?{metaVisibility:v.metaVisibility}:{}),...(typeof v.metaType==='string'?{metaType:v.metaType}:{}),...(typeof v.metaArchived==='boolean'?{metaArchived:v.metaArchived}:{}),...(typeof v.metaPending==='boolean'?{metaPending:v.metaPending}:{}),...(isTaskStatus(v.status)?{status:v.status}:{}),...(v.kind==='item'&&v.status==='inProgress'&&isExtraTaskStageId(v.taskStageId)?{taskStageId:v.taskStageId}:{}),done:isTaskStatus(v.status)?v.status==='done':!!v.done,...(v.kind==='item'&&v.quiz!=null?{quiz:normalizeQuiz(v.quiz)}:{}),...(v.kind==='category'&&v.quizPassMinimum!=null?{quizPassMinimum:normalizeQuizPassMinimum(v.quizPassMinimum)}:{}),...(v.dataTranslations!=null?{dataTranslations:validateTreeTextTranslations(v.dataTranslations)}:{})}});
 const byId=new Map(nodes.map(n=>[n.id,n]));const done=new Set<string>();
 for(const n of nodes){if(n.parentId){const p=byId.get(n.parentId);if(!p)throw Error(messages.parentNotFound);if(p.shortcutTo)throw Error(messages.nodeShortcutNoChildren);if(n.kind==='category'&&p.kind==='item')throw Error(messages.aCategoryCannotBePlacedUnderAn);}}
 for(const start of nodes){if(done.has(start.id))continue;const path:string[]=[],seen=new Set<string>();let current:Node|undefined=start;while(current&&!done.has(current.id)){if(seen.has(current.id))throw Error(messages.aTreeCannotContainACycle);seen.add(current.id);path.push(current.id);current=current.parentId?byId.get(current.parentId):undefined;}for(const id of path)done.add(id);}
 return nodes.map(n=>n.shortcutTo ? {...n, description:"", image:"", props:[], status:undefined, done:false, taskStageId:undefined, quiz:undefined, quizPassMinimum:undefined} : n);
}

export function treeColor(value:unknown):string|null {
 if(value===undefined||value===null||value==='')return null;
 if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error(messages.invalidTreeColor);
 return value.toLowerCase();
}

export function nodePath(nodes:Node[],id:string|null):Node[]{
 const index=nodeIndex(nodes),path:Node[]=[],seen=new Set<string>();
 let node=id?index.byId.get(id):undefined;
 while(node&&!seen.has(node.id)){path.push(node);seen.add(node.id);node=node.parentId?index.byId.get(node.parentId):undefined;}
 return path.reverse();
}

export function validateTranslations(value:unknown):Record<string,string>{
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length>20)throw Error(messages.invalidTranslations);
 const result:Record<string,string>={};
 for(const [key,text] of Object.entries(value)){if(!/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(key)||typeof text!=="string"||text.length>10000)throw Error(messages.invalidTranslations);result[key]=text;}
 return result;
}
