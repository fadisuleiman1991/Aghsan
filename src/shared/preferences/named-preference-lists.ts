import { newDuplicateLocalizedListName, type LocalizedNamedListRow } from "../../domain/trees/unique-list-name";
import { normalizeLocalizedName } from "../../domain/library/localized-library-name";
import { messages } from "../i18n/translations";

type Named = {id?: string; name: string; localizedName?: unknown; expression?: string};
const object=(value:unknown):value is Record<string,any>=>!!value&&typeof value==="object"&&!Array.isArray(value);
const rows=(value:unknown):Named[]=>Array.isArray(value)?value.filter((v):v is Named=>object(v)&&typeof v.name==="string"):[];
const duplicate=()=>{throw Error(messages.duplicateNamedEntry);};

/** Expression names (not their array position) are their persisted identity.
 * An occurrence number retains malformed legacy copies instead of letting Map
 * silently collapse them. View/card rows use their existing stable ID. */
export function namedRowEntries<T extends Named>(items:readonly T[], identity:"name"|"id") {
  const counts=new Map<string,number>();
  return items.map(item=>{
    const raw=identity==="name"?item.name:item.id??"";
    const occurrence=counts.get(raw)??0;
    counts.set(raw,occurrence+1);
    return {key:JSON.stringify([raw,occurrence]),item};
  });
}
function comparable(items:readonly Named[],identity:"name"|"id"):LocalizedNamedListRow[] {
  return namedRowEntries(items,identity).map(({key,item})=>({
    id:key,name:item.name,localizedName:normalizeLocalizedName(item.localizedName,item.name),
  }));
}
function assertNoNewDuplicates(before:Named[],after:Named[],identity:"name"|"id") {
  if(identity==="id"){
    const counts=(items:Named[])=>{
      const result=new Map<string,number>();
      for(const row of items)if(typeof row.id==="string")result.set(row.id,(result.get(row.id)??0)+1);
      return result;
    };
    const prior=counts(before);
    for(const [id,count] of counts(after))if(count>1&&count>(prior.get(id)??0))duplicate();
  }
  if(newDuplicateLocalizedListName(comparable(after,identity),comparable(before,identity)))duplicate();
}
export function assertLogicalListChange(before:unknown,after:unknown) {
  assertNoNewDuplicates(rows(before),rows(after),"name");
}
function logicOf(value:unknown){
  return object(value)&&object(value.logic)?value.logic.expressions:undefined;
}
/** Legacy custom expressions were stored by face. Their copies with the same
 * ID and content are a single shared expression, while unrelated identities
 * with the same name must not make it into the shared library. Validate both
 * the actual scoped arrays and the effective union without changing either. */
function cardLists(value:unknown):Map<string,Named[]> {
  const result=new Map<string,Named[]>();
  if(!object(value))return result;
  const visit=(v:Record<string,any>,scope:string)=>{
    result.set(scope+":library",rows(v.expressionLibrary));
    if(object(v.customExpressions))
      for(const [side,list] of Object.entries(v.customExpressions))
        result.set(scope+":custom:"+side,rows(list));
  };
  visit(value,"grid");
  if(object(value.slides))visit(value.slides,"slides");
  return result;
}
function sharedCardRows(lists:Map<string,Named[]>) {
  const entries:Named[]=[];
  const identical=new Set<string>();
  for(const [scope,list] of lists)for(const {key,item} of namedRowEntries(list,"id")){
    // Copies of one ID/content across scoped layouts should not count twice.
    const fingerprint=JSON.stringify([item.id,item.name,item.expression,item.localizedName??null]);
    if(identical.has(fingerprint))continue;
    identical.add(fingerprint);
    // Keep an existing expression ID stable when it moves between layouts.
    // If two distinct records share an ID, retain both for comparison.
    const sameId=entries.some(row=>row.id===item.id);
    entries.push({...item,id:sameId?JSON.stringify([item.id,scope,key]):item.id});
  }
  return entries;
}
function assertCardLists(before:unknown,after:unknown) {
  const old=cardLists(before),next=cardLists(after);
  for(const [scope,list] of next)assertNoNewDuplicates(old.get(scope)??[],list,"id");
  assertNoNewDuplicates(sharedCardRows(old),sharedCardRows(next),"id");
}
function viewEntries(value:unknown) {
  return namedRowEntries(rows(value),"id");
}
export function isNamedPreferenceKey(key:string){
  return ["logicExpressions","cardFaces","views"].includes(key.split(":").at(-1)??"");
}
/** Validate proposed persisted values against actual prior data. Existing
 * duplicates can remain or be removed, but a new colliding identity may not
 * join any list. Saved view labels are intentionally not constrained. */
export function assertNamedPreferenceChange(key:string,before:unknown,after:unknown){
  const suffix=key.split(":").at(-1);
  if(suffix==="logicExpressions")assertLogicalListChange(before,after);
  if(suffix==="cardFaces")assertCardLists(before,after);
  if(suffix==="views"){
    const previous=new Map(viewEntries(before).map(({key,item})=>[key,item]));
    for(const {key,item} of viewEntries(after)){
      const old=previous.get(key);
      const oldView=old as Record<string,any>|undefined,newView=item as Record<string,any>;
      assertLogicalListChange(logicOf(oldView?.searchOptions),logicOf(newView.searchOptions));
      assertCardLists(oldView?.formats?.cardFaces,newView.formats?.cardFaces);
    }
  }
}
/** Use exact persistent IDs/raw expression names, not canonical display names,
 * as merge identity. Canonical collisions between independently named records
 * are rejected later rather than silently overwritten. */
export function mergeNamedRows<T extends Named>(previous:readonly T[],incoming:readonly T[],identity:"id"|"name"):T[]{
  const merged=new Map(namedRowEntries(previous,identity).map(({key,item})=>[key,item]));
  for(const {key,item} of namedRowEntries(incoming,identity))merged.set(key,item);
  return [...merged.values()];
}
export function mergeCardNamedLists(previous:Record<string,any>,incoming:Record<string,any>){
  function face(old:Record<string,any>,next:Record<string,any>){
    const merged={...next};
    if(old.expressionLibrary!==undefined||next.expressionLibrary!==undefined)merged.expressionLibrary=mergeNamedRows(rows(old.expressionLibrary),rows(next.expressionLibrary),"id");
    if(object(old.customExpressions)||object(next.customExpressions)){
      const oldSides=object(old.customExpressions)?old.customExpressions:{},nextSides=object(next.customExpressions)?next.customExpressions:{};
      merged.customExpressions=Object.fromEntries([...new Set([...Object.keys(oldSides),...Object.keys(nextSides)])].map(side=>[side,mergeNamedRows(rows(oldSides[side]),rows(nextSides[side]),"id")]));
    }
    return merged;
  }
  return {...face(previous,incoming),...(object(previous.slides)&&!object(incoming.slides)?{slides:previous.slides}:object(incoming.slides)?{slides:face(object(previous.slides)?previous.slides:{},incoming.slides)}:{})};
}
