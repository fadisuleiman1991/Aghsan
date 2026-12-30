import {emptyPropertyLink,propertyLinkIdentity} from "./link-property-value";
import type { Node, Property } from "../trees/model";
import type { PropertyDefinition } from "./tree-properties";
import { messages } from "../../shared/i18n/translations";
export const maxPropertyValues = 100;
export const maxPropertyValuesLength = 100000;
/** Preserve the ordered values and legacy primary mirror. Draft placeholders are kept until normalization. */
export function propertyValues(p:Pick<Property,"value"|"values">|undefined):string[] {
  return p?.values !== undefined ? [...p.values] : p?.value ? [p.value] : [];
}
export function withPropertyValues<T extends Property>(p:T,values:string[]):T {
  const value=values[0]??"";
  return {...p,value,values:[...values],...(value!==p.value?{translations:undefined}:{})};
}
export function validatePropertyValueList(value:unknown,first:unknown):string[] {
  if(!Array.isArray(value)||value.length>maxPropertyValues||
     value.some(v=>typeof v!=="string"||v.length>10000)||
     value.reduce((sum,v)=>sum+v.length,0)>maxPropertyValuesLength||
     (value[0]??"")!==first)
    throw Error(messages.invalidMultiplePropertyValues);
  return [...value];
}
export function populatedPropertyValues(p:Pick<Property,"value"|"values">|undefined):string[] {
  return propertyValues(p).filter(v=>v.trim()!=="");
}

type ValueKind=Pick<PropertyDefinition,"type"|"options">;

/** Equality follows the canonical property data, never its translated caption.
 * Case remains significant. Date-only and explicitly timed midnight retain
 * distinct precision; attachments are equal only when their media ID is equal. */
export function propertyValueIdentity(value:string,definition:ValueKind):string|undefined {
  const trimmed=value.trim();
  if(!trimmed)return undefined;
  if(definition.type==="number"&&Number.isFinite(Number(trimmed)))return "number:"+String(Number(trimmed));
  if(definition.type==="link")return emptyPropertyLink(value)?undefined:"link:"+(propertyLinkIdentity(value)??trimmed);
  if(definition.type==="date"||definition.type==="file"||definition.type==="select")return definition.type+":"+trimmed;
  if(definition.type==="selectText"){
    if(definition.options.includes(trimmed))return "choice:"+trimmed;
    const equivalent=definition.options.filter(option=>option.normalize("NFC")===trimmed.normalize("NFC"));
    if(equivalent.length===1)return "choice:"+equivalent[0];
  }
  return "text:"+trimmed.normalize("NFC").replace(/\r\n?/g,"\n");
}
export function duplicatePropertyValueIndices(values:readonly string[],definition:ValueKind):number[] {
  const seen=new Set<string>(),duplicates:number[]=[];
  values.forEach((value,index)=>{
    const identity=propertyValueIdentity(value,definition);
    if(identity===undefined)return;
    if(seen.has(identity))duplicates.push(index);else seen.add(identity);
  });
  return duplicates;
}
/** For legacy data only: preserve the first spelling, order, and all distinct
 * contents. Never use to silently repair a newly submitted value list. */
export function distinctPropertyValues(values:readonly string[],definition:ValueKind):string[] {
  const duplicates=new Set(duplicatePropertyValueIndices(values,definition));
  return values.filter((_,index)=>!duplicates.has(index));
}
export function hasDuplicatePropertyValues(props:readonly Property[],definitions:readonly PropertyDefinition[]):boolean {
  return props.some(property=>{
    const d=definitions.find(def=>def.id===property.id||def.name===property.name);
    return !!d&&(!!d.multiple&&duplicatePropertyValueIndices(propertyValues(property),d).length>0||
      hasDuplicatePropertyValues(property.children,d.children));
  });
}
export function hasDuplicatePropertyEdits(values:ReadonlyMap<string,string|string[]>,definitions:readonly PropertyDefinition[]):boolean {
  return definitions.some(d=>{
    const v=values.get(d.id);
    return !!d.multiple&&Array.isArray(v)&&duplicatePropertyValueIndices(v,d).length>0||
      hasDuplicatePropertyEdits(values,d.children);
  });
}
/** Existing stored records or restored drafts predate the uniqueness rule.
 * Remove only true duplicate values, not empty draft slots or unrelated data. */
export function repairExistingMultipleValues(nodes:Node[],definitions:readonly PropertyDefinition[]):Node[] {
  const repair=(props:Property[],defs:readonly PropertyDefinition[]):Property[]=>props.map(p=>{
    const d=defs.find(def=>def.id===p.id)||defs.find(def=>def.name===p.name);
    if(!d)return p;
    const children=repair(p.children,d.children);
    if(d.multiple&&p.values!==undefined){
      validatePropertyValueList(p.values,p.value);
      const values=distinctPropertyValues(p.values,d);
      if(values.length!==p.values.length)return {...withPropertyValues(p,values),children};
    }
    return {...p,children};
  });
  return nodes.map(n=>({...n,props:repair(n.props,definitions)}));
}
/** The form's preview resolver strips empty values for storage. Keep the
 * actual raw multi-value draft rows while displaying calculated defaults. */
export function preserveMultipleDraftRows(normalized:Property[],draft:readonly Property[],definitions:readonly PropertyDefinition[]):Property[] {
  return normalized.map(p=>{
    const d=definitions.find(def=>def.id===p.id);
    const raw=draft.find(item=>item.id===p.id);
    if(!d||!raw)return p;
    return {...p,...(d.multiple&&raw.values!==undefined?{value:raw.value,values:raw.values,translations:raw.translations}:{}),
      children:preserveMultipleDraftRows(p.children,raw.children,d.children)};
  });
}
