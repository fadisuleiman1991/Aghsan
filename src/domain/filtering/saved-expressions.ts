import {privateRichExpressionsKey,readPrivateRichExpressions,richExpressionDependents} from "../trees/rich-expressions";
import {editRichText,normalizeRichText,type RichText} from "../trees/rich-text";
import { canonicalLogicName, compileLogicFilter, logicTokens, maxLogicExpressionLength, type SavedExpression, type LogicFilter } from './advanced-filter';
import { parsePropertyExpression } from '../properties/property-expressions';
import { removeCardCustomExpression, removeSharedCardExpression, sharedCardExpressionUses, type CardFaces, type CardFacesSettings, type CardCustomExpression } from '../trees/card-faces';
export const savedExpressionKey=(treeId?:string)=>'tree:'+(treeId||'none')+':logicExpressions';
export const savedExpressionToken=(name:string)=>'expr:'+name;
const nameOfToken=(token:string)=>token.startsWith('{{')?token.slice(2,-2).trim():/^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u.test(token)?token:null;
export function expressionReferenceNames(source:string):Set<string>{
  try {return new Set(logicTokens(source).flatMap(token=>{const name=nameOfToken(token);return name?[canonicalLogicName(name)]:[];}));}
  catch {
    // An unfinished draft can still contain references. Ignore quoted strings
    // rather than treating words inside them as dependencies.
    return new Set([...source.matchAll(/"(?:[^"\\]|\\.)*"|\{\{[^{}]+\}\}|[\p{L}_][\p{L}\p{M}\p{N}_]*/gu)].flatMap(match=>{const name=nameOfToken(match[0]);return name?[canonicalLogicName(name)]:[];}));
  }
}
export function dependentExpressions(expressions:readonly SavedExpression[],names:Iterable<string>):Set<string>{
  const removed=new Set([...names].map(canonicalLogicName));let changed=true;
  while(changed){changed=false;for(const item of expressions){const name=canonicalLogicName(item.name);if(!removed.has(name)&&[...expressionReferenceNames(item.expression)].some(ref=>removed.has(ref))){removed.add(name);changed=true;}}}
  return removed;
}
export function referencedTemplates(source:string|undefined,removed:ReadonlySet<string>){
  return [...(source??'').matchAll(/\{\{\s*expr:([^{}]+?)\s*\}\}/g)].map(match=>canonicalLogicName(match[1])).some(name=>removed.has(name));
}
/** New shared presentation definitions are user-authored reusable records.
 * Do not silently delete them when a numeric/logical alias is removed; ask
 * the user to repair their references first. Legacy layouts retain their
 * established confirmed cleanup semantics. */
export function richExpressionsUsingSavedLogic(values:Record<string,unknown>,treeId:string|undefined,removed:ReadonlySet<string>){
  if(!treeId||values[privateRichExpressionsKey(treeId)]===undefined)return [];
  const library=readPrivateRichExpressions(values,treeId);
  const direct=library.filter(item=>referencedTemplates(item.expression,removed));
  const ids=new Set(direct.flatMap(item=>[item.id,...richExpressionDependents(item.id,library).map(dependent=>dependent.id)]));
  return library.filter(item=>ids.has(item.id));
}
export function removeTemplateReferences(source:string,removed:ReadonlySet<string>){
  return source.replace(/\{\{\s*expr:([^{}]+?)\s*\}\}/g,(token,name:string)=>removed.has(canonicalLogicName(name))?'':token);
}
/** Compute only a selected expression and its ancestors. Unrelated obsolete
 * expressions must not suppress a valid card or export. */
export function expressionAncestors(expressions:readonly SavedExpression[],name:string){
  const byName=new Map(expressions.map(e=>[canonicalLogicName(e.name),e]));const wanted=new Set<string>();const active=new Set<string>();
  function visit(key:string){if(wanted.has(key))return;if(active.has(key))throw Error('cycle');const item=byName.get(key);if(!item)return;active.add(key);for(const ref of expressionReferenceNames(item.expression))visit(ref);active.delete(key);wanted.add(key);}
  try{visit(canonicalLogicName(name));}catch{return [];}
  return expressions.filter(e=>wanted.has(canonicalLogicName(e.name)));
}
/** A filter uses only the selected expression closure; saved expressions not
 * used by this result remain in the library, not in the applied snapshot. */
export function activeLogicDraft(rule:LogicFilter):LogicFilter{
  const required=new Set<string>();for(const name of expressionReferenceNames(rule.result))for(const item of expressionAncestors(rule.expressions,name))required.add(canonicalLogicName(item.name));
  return {...rule,expressions:rule.expressions.filter(item=>required.has(canonicalLogicName(item.name)))};
}
const compiledCache=new WeakMap<readonly SavedExpression[],Map<string,ReturnType<typeof compileLogicFilter>>>();
function compileBinding(expressions:readonly SavedExpression[],name:string,keys:readonly string[]){
  let cache=compiledCache.get(expressions);if(!cache){cache=new Map();compiledCache.set(expressions,cache);}
  const key=canonicalLogicName(name)+'\0'+JSON.stringify(keys);let compiled=cache.get(key);
  if(!compiled){compiled=compileLogicFilter({expressions:expressionAncestors(expressions,name),result:'TRUE'},keys);if(cache.size>500)cache.clear();cache.set(key,compiled);}
  return compiled;
}
export function savedExpressionAvailable(expressions:readonly SavedExpression[],name:string,keys:readonly string[]){return !!compileBinding(expressions,name,keys).bindingKind?.(name);}
export function savedExpressionValue(expressions:readonly SavedExpression[],name:string,keys:readonly string[],field:(key:string)=>string){
  const value=compileBinding(expressions,name,keys).readBinding?.(name,field);return value===undefined?'':String(value);
}
/** Snapshot an arithmetic alias into the server-validated default formula.
 * References retain their original property IDs; no private preferences enter
 * shared tree data. Only strict numeric references are eligible. */
export function propertyExpressionSnapshot(expressions:readonly SavedExpression[],name:string,numericKeys:readonly string[]){
  const compiled=compileBinding(expressions,name,numericKeys);if(compiled.bindingKind?.(name)!=='number')return undefined;
  const byName=new Map(expressions.map(e=>[canonicalLogicName(e.name),e.expression]));const active=new Set<string>();const fields=new Map(numericKeys.map(key=>[canonicalLogicName(key),key]));
  function expand(key:string):string{if(active.has(key))throw Error('cycle');const source=byName.get(key);if(source===undefined)throw Error('missing');active.add(key);
    const result=logicTokens(source).map(token=>{const ref=nameOfToken(token);if(!ref)return token.replace('−','-').replace('×','*').replace('÷','/');const normalized=canonicalLogicName(ref);if(byName.has(normalized))return '('+expand(normalized)+')';if(fields.has(normalized))return '{{'+fields.get(normalized)+'}}';return token;}).join(' ');
    active.delete(key);if(result.length>maxLogicExpressionLength)throw Error('limit');return result;}
  try{const source=expand(canonicalLogicName(name));parsePropertyExpression(source).assertNumeric(key=>numericKeys.includes(key));return '('+source+')';}catch{return undefined;}
}
export function removeLogicReferences(logic:LogicFilter|undefined,removed:ReadonlySet<string>):{logic?:LogicFilter;affected:boolean;reset:boolean}{
  if(!logic)return {logic,affected:false,reset:false};const all=dependentExpressions(logic.expressions,removed);
  if([...expressionReferenceNames(logic.result)].some(ref=>all.has(ref)))return {affected:true,reset:true};
  const next=logic.expressions.filter(item=>!all.has(canonicalLogicName(item.name)));return next.length===logic.expressions.length?{logic,affected:false,reset:false}:{logic:{...logic,expressions:next},affected:true,reset:false};
}
export function removeCardReferences(settings:CardFacesSettings,removed:ReadonlySet<string>,authoritativeLibrary=false):{settings:CardFacesSettings;affected:string[];names:CardCustomExpression[]}{
  const affected:string[]=[],names:CardCustomExpression[]=[];
  function face(value:CardFaces,view:string):CardFaces{let next=value;for(const side of ['front','back'] as const){
    const template=value.templates?.[side];const fields=Array.isArray(value[side])?value[side]:[];const hasTemplate=!authoritativeLibrary&&referencedTemplates(template,removed);const hasFields=fields.some(f=>referencedTemplates(f.expression,removed));
    const dependent=(authoritativeLibrary?[]:value.customExpressions?.[side]??[]).filter(item=>referencedTemplates(item.expression,removed));
    if(!hasTemplate&&!hasFields&&!dependent.length)continue;affected.push(view+':'+side);if(view==='grid'&&!settings.slides)affected.push('slides:'+side);next={...next};
    if(hasTemplate){const text=removeTemplateReferences(template!,removed);next.templates={...next.templates,[side]:text};if(!text.trim())next.templateEnabled={...next.templateEnabled,[side]:false};}
    if(hasFields)next[side]=fields.map(field=>referencedTemplates(field.expression,removed)?{...field,expression:removeTemplateReferences(field.expression,removed)}:field);
    for(const item of dependent.sort((a,b)=>Number(!!a.legacyRestore)-Number(!!b.legacyRestore))){names.push(item);next=removeCardCustomExpression(next,side,item.id);}
  }return next;}
  const grid=face(settings,'grid');const slides=settings.slides?face(settings.slides,'slides'):undefined;let result={...grid,...(slides?{slides}:{})};
  for(const item of authoritativeLibrary?[]:settings.expressionLibrary??[]){if(!referencedTemplates(item.expression,removed))continue;names.push(item);affected.push(...sharedCardExpressionUses(result,item.id,true));result=removeSharedCardExpression(result,item.id);}
  if(names.length&&!affected.length)affected.push('library');
  return {settings:result,affected:[...new Set(affected)],names};
}
export type SavedExpressionUse={kind:'card'|'export'|'view-card'|'view-filter';name?:string;faces?:string[];names?:CardCustomExpression[];reset?:boolean};
/** Only scoped, known settings are traversed. Never edit tree data or other
 * trees' saved views, or silently clear unrelated view options. */
export function savedExpressionPreferenceCleanup(values:Record<string,unknown>,treeId:string|undefined,removed:ReadonlySet<string>){
  const prefix='tree:'+(treeId||'none')+':';const patches:Record<string,unknown>={};const usages:SavedExpressionUse[]=[];
  const cards=values[prefix+'cardFaces'] as CardFacesSettings|undefined;
  const authoritativeLibrary=values[privateRichExpressionsKey(treeId)]!==undefined;
  const removedSharedIds=(authoritativeLibrary?[]:cards?.expressionLibrary??[]).filter(item=>referencedTemplates(item.expression,removed)).map(item=>item.id);
  if(cards&&typeof cards==='object'){const clean=removeCardReferences(cards,removed,authoritativeLibrary);if(clean.affected.length){patches[prefix+'cardFaces']=clean.settings;usages.push({kind:'card',faces:clean.affected,names:clean.names});}}
  const exported=values[prefix+'export'] as {template?:string;templateRichText?:RichText;levelTemplates?:Record<string,{template:string;richText?:RichText}>}|undefined;
  if(exported){
    let changed=false;const next={...exported};
    function clean(template:string,doc?:RichText){changed=true;const rest=removeTemplateReferences(template,removed),text=rest.trim()?rest:'{{name}}';const valid=normalizeRichText(doc,template);return {template:text,richText:valid?normalizeRichText(editRichText(valid,text),text):undefined};}
    if(exported.template&&referencedTemplates(exported.template,removed)){const result=clean(exported.template,exported.templateRichText);next.template=result.template;next.templateRichText=result.richText;}
    if(exported.levelTemplates)next.levelTemplates=Object.fromEntries(Object.entries(exported.levelTemplates).map(([id,v])=>[id,referencedTemplates(v.template,removed)?clean(v.template,v.richText):v]));
    if(changed){patches[prefix+'export']=next;usages.push({kind:'export'});}
  }
  type View={name?:string;searchOptions?:{logic?:LogicFilter};formats?:{cardFaces?:CardFacesSettings}};
  const views=values[prefix+'views'] as View[]|undefined;
  if(Array.isArray(views)){let changed=false;const next=views.map(view=>{let result=view;
    if(view.formats?.cardFaces){const clean=removeCardReferences(view.formats.cardFaces,removed,authoritativeLibrary);let cardFaces=clean.settings;const extra=removedSharedIds.flatMap(id=>sharedCardExpressionUses(cardFaces,id,true));for(const id of removedSharedIds)cardFaces=removeSharedCardExpression(cardFaces,id);if(clean.affected.length||extra.length){result={...result,formats:{...result.formats,cardFaces}};changed=true;usages.push({kind:'view-card',name:view.name,faces:[...new Set([...clean.affected,...extra])],names:clean.names});}}
    const filter=removeLogicReferences(view.searchOptions?.logic,removed);if(filter.affected){result={...result,searchOptions:{...result.searchOptions,logic:filter.logic}};changed=true;usages.push({kind:'view-filter',name:view.name,reset:filter.reset});}
    return result;});if(changed)patches[prefix+'views']=next;}
  return {patches,usages};
}
