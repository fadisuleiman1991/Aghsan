import { children, descendants, nodePath, type Node, type Property, type Tree } from "../../domain/trees/model";
import { planSelectedDeletion } from "../../domain/trees/delete-selection";
import { definitionEntries, inferDefinitions, projectProperties, validateDefinitions, type PropertyDefinition } from "../../domain/properties/tree-properties";
import { isLockedPropertySource, isTypePropertySource, propertyMeta } from "../../domain/properties/property-tree";
import { nodeTranslationFields } from "../../domain/trees/manual-data-translations";
import { populatedPropertyValues } from "../../domain/properties/multiple-property-values";
import { validateTreeCandidate } from "../../domain/trees/validate-tree-candidate";
import { canonicalListName } from "../../domain/trees/unique-list-name";
import { messages,assistantArabicDeleteVerb } from "../i18n/translations";

export type ManagementIntent =
  | {kind:"clearTree"|"clearBranch";scope:string|null}
  | {kind:"deleteDefinitions"|"clearValues";scope:string|null;selector:string|null};
export type ManagementAction =
  | {kind:"clearTree"|"clearBranch";scope:string|null}
  | {kind:"deleteDefinitions"|"clearValues";scope:string|null;definitionIds:string[]};
export type ManagementPreview={kind:ManagementAction["kind"];nodeCount:number;definitionCount:number;valueCount:number;paths:string[];more:number};
const failure=():never=>{throw Error(messages.assistantManagementUnsupported)};
const unquote=(s:string)=>s.trim().replace(/^[«"“„‘']|[»"”’“']$/gu,"").trim();
/** Exact standalone destructive commands only. Do not send these requests to
 * a model, and do not infer deletion from a vague comparison or negation. */
export function parseManagementRequest(message:string,scope:string|null):ManagementIntent|null{
  const m=message.trim().normalize("NFC").replace(/[.!؟?؛]+$/u,"").trim()
    .replace(/^(?:لو سمحت|من فضلك|بدي منك|بدي ياك|بدي|أريد منك|اريد منك|please|bitte)\s+/iu,"")
    .replace(/^(?:احذفلي|احذف لي|تحذفلي|تحذف لي|شيل|شيللي|شيل لي)\s+/iu,assistantArabicDeleteVerb);
  const whole=/^(?:احذف|أحذف|امسح|افرغ|أفرغ)\s+(?:جميع|كل)\s*(?:محتويات الشجرة|محتوى الشجرة|عقد الشجرة|العقد|العناصر|المحتويات|البيانات)$|^(?:أفرغ|افرغ)\s+الشجرة$|^(?:delete|remove|clear|empty)\s+(?:all\s+(?:of\s+the\s+|the\s+)?(?:tree\s+)?(?:nodes|items|contents|content|data)(?:\s+in\s+(?:the|my)\s+tree)?|(?:the\s+)?(?:entire\s+)?tree\s+contents)$|^(?:lösche|entferne)\s+alle\s+(?:knoten|elemente|inhalte)(?:\s+des baums)?$|^leere\s+den\s+baum$/iu;
  const generic=/^(?:احذف|أحذف|امسح)\s+(?:كل\s*(?:شيء|شي|شئ)|الكل|كلشي|كل شي)$|^(?:delete|remove|clear)\s+everything$|^(?:lösche|entferne)\s+alles$/iu;
  const branch=/^(?:احذف|أحذف|امسح|أفرغ|افرغ)\s+(?:(?:كل|جميع)\s+)?(?:محتوى|محتويات|أبناء|ابناء|عقد)\s+(?:الفرع|العقدة)(?:\s+(?:المحدد|الحالي|المحددة|الحالية))?$|^(?:clear|empty|delete)\s+(?:all\s+)?(?:contents|children|descendants)\s+(?:of\s+)?(?:the\s+)?(?:selected|current)\s+branch$|^leere\s+den\s+(?:aktuellen|ausgewählten)\s+zweig$/iu;
  if(whole.test(m)||generic.test(m))return {kind:"clearTree",scope};
  if(branch.test(m))return {kind:"clearBranch",scope};
  const all=/^(?:احذف|أحذف|امسح)\s+(?:كل|جميع)\s+(?:تعريفات\s+)?الخصائص(?:\s+المخصصة)?$|^(?:delete|remove)\s+all\s+(?:custom\s+)?propert(?:ies|y definitions)$|^(?:lösche|entferne)\s+alle\s+(?:benutzerdefinierten\s+)?eigenschaften$/iu;
  if(all.test(m))return {kind:"deleteDefinitions",scope,selector:null};
  const value=m.match(/^(?:احذف|أحذف|امسح|أفرغ|افرغ|صفّر)\s+(?:(?:كل|جميع)\s+)?قيم\s+(?:الخاصية\s+)?(.+)$/iu)
    ??m.match(/^(?:clear|empty|remove|delete)\s+(?:all\s+)?values\s+(?:of\s+)?(?:property\s+)?(.+)$/iu)
    ??m.match(/^(?:lösche|leere|entferne)\s+(?:alle\s+)?werte\s+(?:der eigenschaft\s+)?(.+)$/iu);
  if(value)return {kind:"clearValues",scope,selector:unquote(value[1])};
  const def=m.match(/^(?:احذف|أحذف|امسح|ازل|أزل)\s+(?:تعريف\s+)?(?:الخاصية|خاصية)\s+(.+)$/iu)
    ??m.match(/^(?:delete|remove)\s+(?:the\s+)?property(?:\s+definition)?\s+(.+)$/iu)
    ??m.match(/^(?:lösche|entferne)\s+(?:die\s+)?eigenschaft\s+(.+)$/iu);
  return def?{kind:"deleteDefinitions",scope,selector:unquote(def[1])}:null;
}
/** For model-proposed ordinary branch deletes only. Require an imperative
 * deletion request, not an instruction hidden in tree names or descriptions. */
export function explicitNodeDeletion(message:string){
  return /^(?:احذف|أحذف|امسح|حذف|أزل|ازل|delete|remove|lösche|entferne)\s+\S/iu.test(message.trim().replace(/^(?:لو سمحت|من فضلك|please|bitte)\s+/iu,"")) &&
    !/(?:لا تحذف|لا تمسح|don't delete|do not delete|nicht löschen)/iu.test(message);
}
export function manageableTree(tree:Pick<Tree,"id"|"owner"|"type">|null,actorId?:string){
  return !!tree&&!!actorId&&tree.owner===actorId&&tree.type!=="properties"&&!tree.id.startsWith("system-")&&
    !isLockedPropertySource(tree)&&!isTypePropertySource(tree);
}
const reserved=new Set<string>(Object.values(propertyMeta));
function protectedDefinition(d:PropertyDefinition){
  return d.readOnly||d.defaultMode==="expression"||d.defaultMode==="childrenSum"||reserved.has(d.id)||
    /^(?:@properties:|property-meta|property-view|system-|external-source-)/u.test(d.id);
}
const canonical=(s:string)=>canonicalListName(s.normalize("NFC"));
function definitionMatches(definitions:PropertyDefinition[],selector:string){
  const needle=canonical(selector);
  return definitionEntries(definitions).filter(({definition:d,label})=>
    [d.name,label,...(d.dataTranslations??[]).filter(t=>t.source===d.name).flatMap(t=>Object.values(t.values))].some(name=>canonical(name)===needle));
}
function selectedDefinitions(tree:Tree,intent:Extract<ManagementIntent,{kind:"deleteDefinitions"|"clearValues"}>){
  const definitions=tree.propertyDefinitions??inferDefinitions(tree.nodes);
  if(intent.kind==="deleteDefinitions"&&intent.scope)failure(); // schema is tree-wide: require root
  if(intent.kind==="clearValues"&&!intent.selector)failure();
  const selected=intent.selector===null?definitions:definitionMatches(definitions,intent.selector).map(e=>e.definition);
  if(intent.selector!==null&&selected.length!==1)failure();
  return selected.map(d=>d.id);
}
export function resolveManagementAction(tree:Tree,intent:ManagementIntent):ManagementAction{
  if(intent.kind==="clearTree"){
    if(intent.scope!==null)throw Error(messages.assistantManagementChooseRoot);
    return intent;
  }
  if(intent.kind==="clearBranch"){
    if(!intent.scope||!tree.nodes.some(n=>n.id===intent.scope&&!n.shortcutTo))failure();
    return intent;
  }
  if(!("selector" in intent))return failure();
  if(intent.scope&&!tree.nodes.some(n=>n.id===intent.scope&&!n.shortcutTo))failure();
  return {kind:intent.kind,scope:intent.scope,definitionIds:selectedDefinitions(tree,intent)};
}
const valueCount=(p:Property)=>populatedPropertyValues(p).length+Object.values(p.translations??{}).filter(Boolean).length;
function propertyIndex(props:Property[],map=new Map<string,Property>()){
  for(const p of props){map.set(p.id,p);propertyIndex(p.children,map);}
  return map;
}
function clearProperty(props:Property[],ids:ReadonlySet<string>):Property[]{
  return props.map(p=>{
    const child=clearProperty(p.children,ids);
    if(!ids.has(p.id))return {...p,children:child};
    const {richText:_rich,translations:_translations,manualValue:_manual,...keep}=p;
    return {...keep,value:"",...(p.values!==undefined?{values:[]}:{}),children:child};
  });
}
function pruneOrphanTranslations(before:Node,after:Node,defs:PropertyDefinition[],removedIds:ReadonlySet<string>){
  if(!before.dataTranslations?.length)return after;
  const removedSources=new Set<string>();
  for(const [id,p] of propertyIndex(before.props))if(removedIds.has(id))for(const value of populatedPropertyValues(p))removedSources.add(value.trim());
  if(!removedSources.size)return after;
  const stillUsed=new Set(nodeTranslationFields(after,defs).map(f=>f.source.trim()));
  // Preserve all non-target or still-shared source translations, including
  // descriptions/quiz/title which can coincide with a deleted property value.
  return {...after,dataTranslations:before.dataTranslations.filter(t=>!removedSources.has(t.source)||stillUsed.has(t.source))};
}
type Candidate={nodes:Node[];definitions:PropertyDefinition[];preview:ManagementPreview};
function bounded(paths:string[]){return {paths:paths.slice(0,30),more:Math.max(0,paths.length-30)};}
function nodeLabel(tree:Tree,id:string){return nodePath(tree.nodes,id).map(n=>n.name).join(" › ");}
function clearContents(tree:Tree,action:Extract<ManagementAction,{kind:"clearTree"|"clearBranch"}>):Candidate{
  if(action.kind==="clearTree"&&action.scope!==null)failure();
  if(action.kind==="clearBranch"&&(!action.scope||!tree.nodes.some(n=>n.id===action.scope&&!n.shortcutTo)))failure();
  const targets=action.kind==="clearTree"?children(tree.nodes,null):children(tree.nodes,action.scope);
  const removed=planSelectedDeletion(tree.nodes,new Set(targets.map(n=>n.id))).removed;
  // Do not create dangling shortcuts outside the selected branch. A separate
  // explicit shortcut operation is needed before this complex deletion.
  if(tree.nodes.some(n=>!removed.has(n.id)&&n.shortcutTo&&removed.has(n.shortcutTo)))throw Error(messages.assistantManagementDependency);
  return {nodes:tree.nodes.filter(n=>!removed.has(n.id)),definitions:tree.propertyDefinitions??inferDefinitions(tree.nodes),
    preview:{kind:action.kind,nodeCount:removed.size,definitionCount:0,valueCount:tree.nodes.filter(n=>removed.has(n.id)).reduce((count,n)=>count+[...propertyIndex(n.props).values()].reduce((sum,p)=>sum+valueCount(p),0),0),...bounded(targets.map(n=>nodeLabel(tree,n.id)))}};
}
function propertyManagement(tree:Tree,action:Extract<ManagementAction,{kind:"deleteDefinitions"|"clearValues"}>):Candidate{
  const previous=tree.propertyDefinitions??inferDefinitions(tree.nodes);
  const entries=definitionEntries(previous);
  const byId=new Map(entries.map(e=>[e.definition.id,e]));
  if(new Set(action.definitionIds).size!==action.definitionIds.length||action.definitionIds.some(id=>!byId.has(id)))failure();
  if(action.kind==="deleteDefinitions"&&action.scope!==null||action.scope&&!tree.nodes.some(n=>n.id===action.scope&&!n.shortcutTo))failure();
  const ids=new Set<string>();
  function visit(d:PropertyDefinition){if(protectedDefinition(d))failure();ids.add(d.id);if(action.kind==="deleteDefinitions")d.children.forEach(visit);}
  for(const id of action.definitionIds)visit(byId.get(id)!.definition);
  if(action.kind==="clearValues"&&[...ids].some(id=>{
    const d=byId.get(id)!.definition;
    return d.type==="heading"||d.required||!!d.defaultMode;
  }))failure();
  const prune=(defs:PropertyDefinition[]):PropertyDefinition[]=>defs.filter(d=>!ids.has(d.id)).map(d=>({...d,children:prune(d.children)}));
  // Existing shared schema validator rejects missing/ambiguous expression
  // references. Never edit dependent formulas implicitly.
  let definitions=previous;
  if(action.kind==="deleteDefinitions"){
    try{definitions=validateDefinitions(prune(previous),previous);}catch{throw Error(messages.assistantManagementDependency);}
  }
  const inScope=action.scope?descendants(tree.nodes,action.scope):null;
  let valueTotal=0,affected=0;
  const paths:string[]=[];
  const base=action.kind==="deleteDefinitions"?projectProperties(tree.nodes,definitions):tree.nodes;
  const nodes=base.map((node,i)=>{
    const original=tree.nodes[i];
    if(inScope&&!inScope.has(node.id)||node.shortcutTo)return node;
    const existing=propertyIndex(original.props);let count=0;
    for(const id of ids){const p=existing.get(id);if(p)count+=valueCount(p);}
    if(count){valueTotal+=count;affected++;paths.push(nodeLabel(tree,node.id));}
    const next=action.kind==="clearValues"?{...node,props:clearProperty(node.props,ids)}:node;
    return pruneOrphanTranslations(original,next,definitions,ids);
  });
  const propertyPaths=[...ids].map(id=>byId.get(id)!.label);
  return {nodes,definitions,preview:{kind:action.kind,nodeCount:affected,definitionCount:action.kind==="deleteDefinitions"?ids.size:0,
    valueCount:valueTotal,...bounded([...propertyPaths,...paths])}};
}
export function previewManagementAction(tree:Tree,action:ManagementAction){
  // Extensible operation registry: each adapter creates an immutable,
  // editor-validated draft and a local user-visible impact summary.
  const adapters:Record<ManagementAction["kind"],(tree:Tree,action:ManagementAction)=>Candidate>={
    clearTree:(tree,action)=>clearContents(tree,action as Extract<ManagementAction,{kind:"clearTree"|"clearBranch"}>),
    clearBranch:(tree,action)=>clearContents(tree,action as Extract<ManagementAction,{kind:"clearTree"|"clearBranch"}>),
    deleteDefinitions:(tree,action)=>propertyManagement(tree,action as Extract<ManagementAction,{kind:"deleteDefinitions"|"clearValues"}>),
    clearValues:(tree,action)=>propertyManagement(tree,action as Extract<ManagementAction,{kind:"deleteDefinitions"|"clearValues"}>),
  };
  if(!Object.hasOwn(adapters,action.kind))failure();
  const draft=adapters[action.kind](tree,action);
  const valid=validateTreeCandidate({nodes:draft.nodes,definitions:draft.definitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,
    baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
  return {...valid,preview:draft.preview};
}
