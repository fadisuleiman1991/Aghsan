import {associatedRichExpressions,mergeRichExpressionFallback,normalizeStoredRichExpressions,readGeneralRichExpressions,readPrivateRichExpressions,readRichExpressions,privateRichExpressionsKey,generalRichExpressionsKey,validRichExpressionIds,validRichExpressionUsage,type RichExpressionDefinition} from "../../domain/trees/rich-expressions";
import {normalizeRichText} from "../../domain/trees/rich-text";
import {applyCardLayoutWithSharedLibrary,snapshotCardFacesForSavedView,normalizeSharedCardExpressions,cardCustomExpressionKey,type CardFacesSettings} from "../../domain/trees/card-faces";
import {newDuplicateLocalizedListName} from "../../domain/trees/unique-list-name";
import { assertLogicalListChange,assertNamedPreferenceChange,mergeNamedRows,mergeCardNamedLists } from "./named-preference-lists";
import { messages } from "../i18n/translations";
import { validatePreferenceValue } from "./preference-keys";
import { cleanExamSettings, emptyExamHistory, validExamSettings, validExamHistory } from "./quiz-exam-history";
import type { FilterRule } from "../../domain/filtering/filtering";
import type { GlobalFilterOptions } from "../../domain/filtering/advanced-filter";
import type { TreeSort } from "../../features/tree-editor/fixed-value-order";

export type TransferMode = "replace" | "merge";
export type PortableFilterSession = { search: string; searchOptions: GlobalFilterOptions; sort: TreeSort | null; filters: Record<string, FilterRule> };
export type PortableSettings = {
  format: "aghsan-settings-v1";
  scope: "application" | "tree";
  values: Record<string, unknown>;
  device?: Record<string, unknown>;
  session?: PortableFilterSession;
};
const accountKeys = new Set(["locale","library","showArchivedLibrary","export","import","ocrForce","ocrLanguage","motion","appManagement","interfaceProfiles","richExpressions"]);
const treeKeys = new Set(["view","columns","operationsColumns","export","exportColumns","views","propertyPanel","cardFaces","logicExpressions","richExpressions","quizExam","taskEffects","outlineFormat","slideFormat","taskBoardLayout","gridColumns","gridFlipOnClick","slideFlipOnClick","gridCardActionsDialogOnly","slideCardActionsDialogOnly","hideNodeShortcuts","value-sort-orders"]);
const richFallbackKey="richExpressionFallbacks";
const deviceKeys = new Set(["desktopInspectorCollapsed","gridColumns","inspectorSize","libraryWidth","libraryCollapsed"]);
const invalid = (): never => { throw Error(messages.unableToSavePreferences); };
const object = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, limit=10000): v is string => typeof v === "string" && v.length <= limit;
const strings = (v: unknown): boolean => Array.isArray(v) && v.every(x=>text(x));
const bool = (v: unknown) => typeof v === "boolean";
const number = (v: unknown, min:number, max:number) => typeof v === "number" && Number.isFinite(v) && v>=min && v<=max;
const oneOf = (v:unknown, values: readonly unknown[]) => values.includes(v);
const optional = (v:unknown, check:(v:any)=>boolean) => v===undefined || check(v);
function checkGraph(value: unknown, depth=0, budget={count:0}) {
  if (++budget.count>250000 || depth>35) invalid();
  if (value===null || typeof value==="boolean" || typeof value==="string" || (typeof value==="number"&&Number.isFinite(value))) return;
  if (Array.isArray(value)) { value.forEach(v=>checkGraph(v,depth+1,budget));return; }
  if (!object(value)) invalid();
  for (const [k,v] of Object.entries(value as Record<string,unknown>)) {
    if (k==="__proto__"||k==="constructor"||k==="prototype"||k.length>500) invalid();
    checkGraph(v,depth+1,budget);
  }
}
function filterRule(v: unknown): boolean {
  return object(v) && text(v.value) && oneOf(v.operator,["contains","equals","startsWith","endsWith","wholeWord","regex","range","gt","gte","lt","lte","empty","notEmpty"])
    && bool(v.exclude)&&bool(v.caseSensitive)&&optional(v.upperValue,text)&&optional(v.values,strings)&&optional(v.otherValues,bool)&&optional(v.join,x=>oneOf(x,["and","or"]));
}
function expression(v: unknown): boolean { return object(v)&&text(v.name,100)&&text(v.expression,4000); }
function globalRule(v:unknown) { return object(v)&&filterRule(v)&&text(v.field,500)&&optional(v.smart,bool)&&optional(v.logic,x=>object(x)&&text(x.result)&&Array.isArray(x.expressions)&&x.expressions.every(expression)); }
function sortColumn(v:unknown):boolean {return object(v)&&text(v.key,500)&&oneOf(v.dir,[-1,1])&&optional(v.valueOrder,strings);}
function sort(v:unknown):boolean {return v===null||(object(v)&&sortColumn(v)&&optional(v.pinned,x=>Array.isArray(x)&&x.every(sortColumn)));}
function filters(v:unknown):boolean {return object(v)&&Object.values(v).every(filterRule);}
function verifySession(v:unknown):v is PortableFilterSession {
  return object(v)&&text(v.search)&&globalRule(v.searchOptions)&&sort(v.sort)&&filters(v.filters);
}
function columns(v:unknown):boolean {
  return v===null || (object(v)&&optional(v.pinned,x=>x===null||strings(x))&&optional(v.hidden,strings)&&optional(v.pinnedOrder,strings)&&optional(v.freeOrder,strings)&&optional(v.widths,x=>object(x)&&Object.values(x).every(w=>number(w,0,10000)))&&optional(v.formats,x=>object(x)&&Object.values(x).every(cardTextFormat))&&["simpleHeader","fitContent","operationsTable"].every(k=>optional(v[k],bool)));
}
function cardTextFormat(v:unknown):boolean{
  return object(v)&&optional(v.color,x=>typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x))&&optional(v.fontSize,x=>number(x,8,48))&&
    optional(v.align,x=>oneOf(x,["start","center","end"]))&&optional(v.listStyle,x=>oneOf(x,["bullet","number"]))&&optional(v.lineSpacing,x=>oneOf(x,[1,1.15,1.5,2]))&&["bold","italic","underline","strike"].every(k=>optional(v[k],bool));
}
function cardField(v:unknown):boolean {return object(v)&&text(v.key,500)&&bool(v.showName)&&text(v.expression,4000)&&optional(v.hidden,bool)&&optional(v.zone,x=>oneOf(x,["top","middle","bottom"]))&&optional(v.format,cardTextFormat)&&optional(v.expressionLevelIds,ids=>typeof v.key==="string"&&v.key.startsWith("card-expr:")&&(ids===null||validLevelIds(ids)));}
function cardFields(v:unknown):boolean {return Array.isArray(v)&&v.every(cardField);}
const levelId=(v:unknown)=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,60}$/.test(v)&&!["__proto__","constructor","prototype"].includes(v);
const validLevelIds=(ids:unknown)=>Array.isArray(ids)&&ids.length<=50&&ids.every(levelId)&&new Set(ids).size===ids.length;
const richDoc=(v:unknown,source:unknown)=>typeof source==="string"&&object(v)&&!!normalizeRichText(v,source);
function cardExpression(v:unknown):boolean {return object(v)&&expression(v)&&text(v.id,100)&&optional(v.legacyRestore,cardFields)&&optional(v.richText,d=>richDoc(d,v.expression))&&optional(v.levelIds,validLevelIds)&&optional(v.usage,validRichExpressionUsage);}
function cardZoneFormats(v:unknown):boolean{
  return object(v)&&Object.entries(v).every(([side,zones])=>oneOf(side,["front","back"])&&object(zones)&&
    Object.entries(zones).every(([zone,format])=>oneOf(zone,["top","middle","bottom"])&&object(format)&&
      Object.keys(format).every(key=>oneOf(key,["listStyle","lineSpacing"]))&&optional(format.listStyle,x=>oneOf(x,["bullet","number"]))&&optional(format.lineSpacing,x=>oneOf(x,[1,1.15,1.5,2]))));
}
function cardFace(v:unknown):boolean {
  return object(v)&&cardFields(v.front)&&cardFields(v.back)&&optional(v.zoneFormats,cardZoneFormats)&&optional(v.expressionLibrary,x=>Array.isArray(x)&&x.every(cardExpression))&&
    optional(v.customExpressions,x=>object(x)&&Object.values(x).every(a=>Array.isArray(a)&&a.every(cardExpression)))&&
    optional(v.expressionRestore,x=>object(x)&&Object.values(x).every(a=>object(a)&&Object.values(a).every(cardFields)))&&
    optional(v.templates,x=>object(x)&&Object.values(x).every(y=>text(y,4000)))&&
    optional(v.templateEnabled,x=>object(x)&&Object.values(x).every(bool))&&
    optional(v.showFrontTitle,bool)&&optional(v.showBackTitle,bool)&&optional(v.showFrontChildren,bool)&&optional(v.showBackChildren,bool)&&
    optional(v.studio,x=>object(x)&&Object.values(x).every(y=>object(y)&&bool(y.enabled)&&optional(y.showTitle,bool)&&object(y.actions)&&oneOf(y.actions.tap,["flip","open"])&&oneOf(y.actions.double,["flip","open"])));
}
const cardFaces = (v:unknown) => object(v)&&cardFace(v)&&optional(v.slides,cardFace)&&optional(v.linkedTo,x=>oneOf(x,["grid","slides"]));
const isView=(v:unknown)=>oneOf(v,["tree","table","grid","slides"]);
function savedView(v:unknown):boolean {
  return object(v)&&text(v.id,100)&&text(v.name,200)&&isView(v.view)&&text(v.search)&&globalRule(v.searchOptions)&&filters(v.filters)&&sort(v.sort)&&optional(v.columns,columns)&&optional(v.operationsColumns,columns)&&optional(v.formats,x=>object(x)&&cardFaces(x.cardFaces)&&object(x.outline)&&optional(x.outline.sortWithinTree,bool)&&object(x.slides)&&number(x.gridColumns,0,8)&&oneOf(x.taskBoardLayout,["auto","rows","columns"])&&bool(x.gridFlipOnClick)&&bool(x.slideFlipOnClick));
}
function exportSettings(v:unknown):boolean {
  return object(v)&&optional(v.fields,strings)&&optional(v.expressionIds,validRichExpressionIds)&&optional(v.excelColumns,columns)&&optional(v.template,text)&&optional(v.templateRichText,d=>richDoc(d,v.template))&&optional(v.levelTemplates,x=>object(x)&&Object.keys(x).length<=50&&Object.entries(x).every(([id,y])=>levelId(id)&&object(y)&&text(y.template)&&optional(y.richText,d=>richDoc(d,y.template))))&&optional(v.font,text)&&optional(v.color,text)&&optional(v.headingColor,text)&&optional(v.size,x=>number(x,1,200))&&optional(v.pageColumns,x=>number(x,1,10))&&optional(v.imageMode,x=>oneOf(x,["link","icon"]))&&["compact","rtl","sum","pageNumbers","balanceDocumentColumns","wordItemsBeforeCategories","allowDocumentItemMerging","toc","excelStyled","orderedRows","includeShortcuts"].every(k=>optional(v[k],bool));
}
function importSettings(v:unknown):boolean {
  return object(v)&&["useMetadata","rtl"].every(k=>optional(v[k],bool))&&optional(v.template,text)&&["indent","headerRow","documentColumns","headingSize"].every(k=>optional(v[k],x=>number(x,0,10000)))&&optional(v.mapping,x=>x===null||(object(x)&&Object.entries(x).every(([k,y])=>k==="properties"?strings(y):text(y))));
}
function validValue(scope: PortableSettings["scope"], key: string, value: any): unknown {
  if(key==="richExpressions")return JSON.parse(validatePreferenceValue(value,scope==="application"?generalRichExpressionsKey:privateRichExpressionsKey("portable")));
  if(scope==="tree"&&key===richFallbackKey){
    // A tree can carry only associated general definitions as transport
    // fallbacks; this is never an account preference write.
    const normalized=normalizeStoredRichExpressions(value,"general");
    if(new TextEncoder().encode(JSON.stringify(normalized)).byteLength>1000000)invalid();
    return normalized;
  }
  if (scope==="application") {
    const ok = key==="locale" ? object(value)&&optional(value.language,x=>oneOf(x,["ar","en","de"]))&&optional(value.theme,x=>oneOf(x,["dark","light","forest"]))&&optional(value.extraLanguage,text)
      : key==="library"?oneOf(value,["folders","type","visibility"])
      : key==="showArchivedLibrary"||key==="ocrForce"?bool(value)
      : key==="ocrLanguage"?text(value,100)
      : key==="motion"?oneOf(value,["auto","off"])
      : key==="appManagement"?value===null||object(value)
      : key==="interfaceProfiles"?object(value)
      : key==="import"?importSettings(value)
      : key==="export"?exportSettings(value):false;
    if(!ok) invalid();
  } else {
    const ok = key==="view"?object(value)&&optional(value.view,isView)&&optional(value.expanded,strings)&&optional(value.selected,x=>x===null||text(x,100))&&optional(value.scope,x=>x===null||text(x,100))&&optional(value.slide,x=>number(x,0,100000))&&optional(value.inspectorCollapsed,bool)&&optional(value.cardFace,x=>oneOf(x,["image","description"]))
      : key==="columns"||key==="operationsColumns"?columns(value)
      : key==="cardFaces"?cardFaces(value)
      : key==="views"?Array.isArray(value)&&value.every(savedView)
      : key==="export"?exportSettings(value)
      : key==="exportColumns"?strings(value)
      : key==="propertyPanel"?bool(value)
      : key==="hideNodeShortcuts"?bool(value)||oneOf(value,["all","without","only","linked"])
      : key==="value-sort-orders"?object(value)&&Object.values(value).every(strings)
      : key==="quizExam"?validExamSettings(value,Number.MAX_SAFE_INTEGER)
      : true; // remaining keys have dedicated validation in validatePreferenceValue.
    if(!ok) invalid();
    if(key==="quizExam") return cleanExamSettings(value);
  }
  return JSON.parse(validatePreferenceValue(value,scope==="application"?"account:"+key:"tree:portable:"+key));
}
function validateDevice(v:unknown):Record<string,unknown> {
  if(!object(v)) invalid();
  for(const [k,value] of Object.entries(v as Record<string,unknown>)) {
    if(!deviceKeys.has(k)) invalid();
    if(k==="libraryCollapsed"||k==="desktopInspectorCollapsed") {if(!bool(value))invalid();}
    else if(k==="gridColumns") {if(!number(value,0,8)||!Number.isInteger(value))invalid();}
    else if(k==="libraryWidth") {if(value!==null&&!number(value,25,4000))invalid();}
    else if(!number(value,0,100)) invalid();
  }
  return structuredClone(v as Record<string,unknown>);
}
export function readPortableDeviceSettings(): Record<string, unknown> {
  try {
    const saved=JSON.parse(localStorage.getItem("aghsan-device")||"{}");
    return validateDevice(Object.fromEntries(Object.entries(saved).filter(([key])=>deviceKeys.has(key))));
  } catch {return {};}
}
export function parsePortableSettings(raw: unknown, expectedScope?: PortableSettings["scope"]):PortableSettings {
  checkGraph(raw);
  if (!object(raw)||raw.format!=="aghsan-settings-v1"||!oneOf(raw.scope,["application","tree"])||!object(raw.values)||expectedScope&&raw.scope!==expectedScope||new TextEncoder().encode(JSON.stringify(raw)).length>8_000_000) invalid();
  const r=raw as PortableSettings;
  if(Object.keys(r).some(k=>!["format","scope","values","device","session"].includes(k)))invalid();
  const keys=r.scope==="application"?accountKeys:treeKeys;
  const values=Object.fromEntries(Object.entries(r.values).map(([k,v])=>{
    if(!keys.has(k)&&!(r.scope==="tree"&&k===richFallbackKey))invalid();
    return [k,validValue(r.scope,k,v)];
  }));
  if(r.device!==undefined&&r.scope!=="application")invalid();
  if(r.session!==undefined&&(r.scope!=="tree"||!verifySession(r.session)))invalid();
  return {format:r.format,scope:r.scope,values,...(r.device===undefined?{}:{device:validateDevice(r.device)}),...(r.session===undefined?{}:{session:structuredClone(r.session)})};
}
function cardReferenceIds(layout:unknown):string[]{
  if(!cardFaces(layout))return [];
  const normalized=normalizeSharedCardExpressions(layout as CardFacesSettings);
  return [normalized.front,normalized.back,normalized.slides?.front??[],normalized.slides?.back??[]].flatMap(fields=>
    fields.flatMap(field=>field.key.startsWith("card-expr:")?[field.key.slice(10)]:[]));
}
function importedLegacyDefinitions(bundle:PortableSettings):RichExpressionDefinition[]{
  const rows:RichExpressionDefinition[]=[];
  const collect=(layout:unknown)=>{
    if(!cardFaces(layout))return;
    rows.push(...(normalizeSharedCardExpressions(layout as CardFacesSettings).expressionLibrary??[]));
  };
  collect(bundle.values.cardFaces);
  if(Array.isArray(bundle.values.views))for(const item of bundle.values.views)collect(item?.formats?.cardFaces);
  return rows;
}
function referencedGeneralFallbacks(values:Record<string,unknown>,treeId:string,privateLibrary:readonly RichExpressionDefinition[],treeTypeId?:string){
  const compatible=readRichExpressions(values,treeId,treeTypeId);
  const prefix="tree:"+treeId+":",settings=values[prefix+"export"] as {expressionIds?:unknown}|undefined;
  const ids=[...privateLibrary.map(item=>item.id),...cardReferenceIds(values[prefix+"cardFaces"]),
    ...(validRichExpressionIds(settings?.expressionIds)?settings!.expressionIds as string[]:[])];
  const views=values[prefix+"views"];
  if(Array.isArray(views))for(const view of views)ids.push(...cardReferenceIds(view?.formats?.cardFaces));
  return associatedRichExpressions(ids,compatible).filter(item=>item.scope==="general");
}
export function extractPortableSettings(values:Record<string,unknown>,treeId?:string,device?:Record<string,unknown>,treeTypeId?:string):PortableSettings {
  const scope=treeId===undefined?"application":"tree",prefix=treeId===undefined?"account:":"tree:"+treeId+":",keys=treeId===undefined?accountKeys:treeKeys;
  const portable:Record<string,unknown>={};
  for(const [k,v] of Object.entries(values)){
    const key=k.slice(prefix.length);
    if(!k.startsWith(prefix)||!keys.has(key)||v===undefined)continue;
    if(key==="quizExam"){if(validExamHistory(v)&&v.settings)portable[key]=cleanExamSettings(v.settings);continue;}
    let candidate=v;
    if(treeId!==undefined&&key==="cardFaces"&&cardFaces(v)&&values[privateRichExpressionsKey(treeId)]!==undefined){
      const available=readRichExpressions(values,treeId,treeTypeId);
      const layout=normalizeSharedCardExpressions(v as CardFacesSettings);
      const associated=associatedRichExpressions(cardReferenceIds(layout),available);
      const {expressionLibrary:_old,...rest}=layout;
      candidate={...rest,expressionLibrary:associated};
    }else if(treeId!==undefined&&key==="views"&&Array.isArray(v)&&values[privateRichExpressionsKey(treeId)]!==undefined){
      const available=readRichExpressions(values,treeId,treeTypeId);
      candidate=v.map(view=>{
        const layout=view?.formats?.cardFaces;if(!cardFaces(layout))return view;
        const ids=cardReferenceIds(layout);
        if(!ids.length&&!layout.expressionLibrary?.length)return view;
        const associated=associatedRichExpressions(ids,available);
        const {expressionLibrary:_old,...rest}=layout;
        return {...view,formats:{...view.formats,cardFaces:{...rest,expressionLibrary:associated}}};
      });
    }else if(scope==="tree"&&key==="views"&&Array.isArray(v)){
      // Legacy personal views stored only layout IDs. Carry associated shared
      // definitions when exporting even if the user has not reopened/resaved
      // those views, without changing preferences in the source account.
      const current=values[prefix+"cardFaces"];
      if(cardFaces(current))candidate=v.map(view=>{
        const layout=view?.formats?.cardFaces;
        if(!cardFaces(layout))return view;
        const hasExpressions=[layout.front,layout.back,layout.slides?.front??[],layout.slides?.back??[]].flat()
          .some(field=>typeof field?.key==="string"&&field.key.startsWith("card-expr:"));
        if(!hasExpressions&&!layout.customExpressions&&!layout.slides?.customExpressions)return view;
        try{
          const merged=applyCardLayoutWithSharedLibrary(current as CardFacesSettings,layout as CardFacesSettings);
          const snapshot=snapshotCardFacesForSavedView(merged);
          if(!cardFaces(snapshot)||newDuplicateLocalizedListName(snapshot.expressionLibrary??[],layout.expressionLibrary??[]))return view;
          return {...view,formats:{...view.formats,cardFaces:snapshot}};
        }catch{return view;}
      });
    }
    try {portable[key]=validValue(scope,key,JSON.parse(JSON.stringify(candidate)));} catch {
      // Hydration may reach the existing preference-size limit. Preserve the
      // original valid saved views instead of dropping the entire list.
      if(candidate!==v&&!(key==="cardFaces"&&treeId!==undefined&&values[privateRichExpressionsKey(treeId)]!==undefined))try{portable[key]=validValue(scope,key,JSON.parse(JSON.stringify(v)));}catch{/* Ignore invalid legacy values, not other preferences. */}
    }
  }
  if(treeId!==undefined){
    const privateLibrary=readPrivateRichExpressions(values,treeId);
    const fallbacks=referencedGeneralFallbacks(values,treeId,privateLibrary,treeTypeId);
    if(fallbacks.length)try{portable[richFallbackKey]=validValue("tree",richFallbackKey,fallbacks);}catch{
      // Retain original expression IDs/settings if a malformed or oversized
      // optional fallback cannot safely be transported.
    }
  }
  return parsePortableSettings({format:"aghsan-settings-v1",scope,values:portable,...(device===undefined?{}:{device})});
}
function mergePreference(scope:PortableSettings["scope"],key:string,previous:unknown,incoming:unknown):unknown {
  if(previous===undefined)return incoming;
  if(key==="richExpressions"){
    const old=validValue(scope,key,previous) as RichExpressionDefinition[];
    const ids=new Set(old.map(item=>item.id));
    const merged=[...old,...(incoming as RichExpressionDefinition[]).filter(item=>!ids.has(item.id))];
    // Merge is non-destructive for stable expression identities. The user may
    // choose replace explicitly when they want the imported definition.
    return validValue(scope,key,merged);
  }
  // Ordered arrays (column/face order, etc.) are atomic, not concatenated.
  // Named saved views and expressions are independent entries: retain non-conflicting ones.
  if((key==="views"||key==="logicExpressions")&&Array.isArray(previous)&&Array.isArray(incoming)){
    // Invalid prior data must be explicitly replaced, not discarded on merge.
    const old=validValue(scope,key,previous) as any[];
    return validValue(scope,key,mergeNamedRows(old,incoming,key==="views"?"id":"name"));
  }
  if(key==="cardFaces"&&cardFaces(previous)&&cardFaces(incoming)){
    return validValue(scope,key,mergeCardNamedLists(previous as Record<string,any>,incoming as Record<string,any>));
  }
  // These records expose individual settings rather than independent snapshots.
  if(["locale","view","export","import","columns","operationsColumns","value-sort-orders"].includes(key)&&object(previous)&&object(incoming)){
    const merged={...previous,...incoming};
    if(key==="columns"||key==="operationsColumns"){
      if(object(previous.widths)&&object(incoming.widths))merged.widths={...previous.widths,...incoming.widths};
      if(object(previous.formats)&&object(incoming.formats)){
        const formats={...previous.formats};
        for(const [field,format] of Object.entries(incoming.formats))
          formats[field]=object(formats[field])&&object(format)&&Object.keys(format).length?{...formats[field],...format}:format;
        merged.formats=formats;
      }
    }
    return validValue(scope,key,merged);
  }
  return incoming;
}
/** Conflict resolution: supplied options win; omitted settings and distinct saved entries survive on merge.
 * Replace defaults omitted keys only within this scope. Exam attempts are never transported. */
export function portablePreferenceChanges(current:Record<string,unknown>,bundle:PortableSettings,mode:TransferMode,treeId?:string):Record<string,unknown|undefined>{
  if(mode!=="merge"&&mode!=="replace")invalid();
  const clean=parsePortableSettings(bundle,treeId===undefined?"application":"tree");
  if(treeId!==undefined&&!/^[a-zA-Z0-9_-]{1,140}$/.test(treeId))invalid();
  // Active session expressions are not persisted on the server. An imported
  // session cannot introduce duplicate compound aliases.
  if(clean.session)assertLogicalListChange(undefined,clean.session.searchOptions.logic?.expressions);
  const prefix=treeId===undefined?"account:":"tree:"+treeId+":",keys=treeId===undefined?accountKeys:treeKeys;
  const changes:Record<string,unknown|undefined>={};
  for(const key of keys){
    const full=prefix+key,has=Object.hasOwn(clean.values,key);
    if(!has&&mode==="merge")continue;
    if(key==="quizExam"){
      const old=current[full];
      if(!has&&old===undefined)continue;
      const history=validExamHistory(old)?structuredClone(old):{...emptyExamHistory};
      if(has)history.settings=cleanExamSettings(clean.values[key] as any);
      else delete history.settings;
      changes[full]=history;
    }else if(has) {
      const previous=key==="richExpressions"&&treeId!==undefined&&current[full]===undefined
        ?readPrivateRichExpressions(current,treeId):current[full];
      const next=mode==="merge"?mergePreference(clean.scope,key,previous,clean.values[key]):clean.values[key];
      assertNamedPreferenceChange(key,current[full],next);
      changes[full]=next;
    }
    else if(Object.hasOwn(current,full)) changes[full]=undefined;
  }
  if(treeId!==undefined){
    const key=privateRichExpressionsKey(treeId),explicit=Object.hasOwn(clean.values,"richExpressions");
    const fallback=(clean.values[richFallbackKey]??[]) as RichExpressionDefinition[];
    const previousAuthoritative=current[key]!==undefined;
    // Keep an ordinary legacy import as a legacy layout unless it actually
    // needs a new shared definition fallback or merges into a new library.
    const legacy=!explicit?importedLegacyDefinitions(clean):[];
    if(fallback.length||!explicit&&previousAuthoritative&&mode==="merge"&&legacy.length){
      const effective={...current,...changes};
      const privateLibrary=readPrivateRichExpressions(effective,treeId);
      const merged=mergeRichExpressionFallback(privateLibrary,readGeneralRichExpressions(current),[...legacy,...fallback]);
      changes[key]=validValue("tree","richExpressions",merged);
    }
  }
  return changes;
}
