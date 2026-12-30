import type {Node,Property} from "../trees/model";
import type {PropertyDefinition} from "../properties/tree-properties";
import {definitionColumns} from "../properties/tree-properties";
import {parsePropertyExpression} from "../properties/property-expressions";
import {propertyFileMediaId} from "../properties/typed-property-values";
import {normalizeRichText,normalizeRichValues} from "../trees/rich-text";
import {propertyApplies} from "../properties/property-applicability";
import {normalizeQuiz} from "../trees/quiz";
import {builtinKeys,effectiveField,effectiveOperations,unrestrictedRole,type FieldKey,type GroupRule} from "./policy";

import {canReadWholeStructure,effectiveStructuralOperation} from "./structural-patch";
const flatten=(props:readonly Property[]):Property[]=>props.flatMap(p=>[p,...flatten(p.children??[])]);
/** A separate DTO, deliberately not a Tree. Never send the result to ordinary
 * tree-save, import, search or export routes. This module does not grant media
 * access; the exact allowed references are server-only proofs for a later gate. */
export function projectPermissionTree(nodes:readonly Node[],definitions:PropertyDefinition[],groups:readonly GroupRule[]){
 const role=(key:FieldKey)=>effectiveField("none",groups,key);
 const wholeTreeRole=unrestrictedRole("none",groups);
 const structuralOperations={read:canReadWholeStructure(groups)?"direct":"none",add:effectiveStructuralOperation(groups,"add"),edit:effectiveStructuralOperation(groups,"edit"),delete:effectiveStructuralOperation(groups,"delete")};
 const cols=definitionColumns(definitions,"",undefined,undefined,true);
 const byId=new Map(cols.map(c=>[c.definition.id,c.definition]));
 const byName=new Map<string,Set<string>>();
 for(const {definition:d,label} of cols)for(const name of new Set([d.name,label])){
   const names=byName.get(name)??new Set<string>();names.add(d.id);byName.set(name,names);
 }
 const general=new Set(["name","description","color","image","kind"]);
 const allowedCache=new Map<string,boolean>(),checking=new Set<string>();
 const allowed=(key:FieldKey):boolean=>role(key)!=="none";
 // A formula referencing a hidden field cannot reveal its computed result
 // through another field. The user's positive grant is retained, but its
 // derived value is withheld until every transitive dependency is visible.
 function readableDefinition(d:PropertyDefinition):boolean {
   if(allowedCache.has(d.id))return allowedCache.get(d.id)!;
   if(checking.has(d.id)||!allowed(`custom:${d.id}`))return false;
   checking.add(d.id);
   let yes=true;
   if(d.defaultMode==="expression"){
     try{
       yes=parsePropertyExpression(d.defaultValue??"").references.every(ref=>{
         if(general.has(ref))return ref==="kind"||allowed(`builtin:${ref}`);
         const matches=ref.startsWith("p:")?new Set([ref.slice(2)]):byName.get(ref);
         if(!matches||matches.size!==1)return false;
         const target=byId.get([...matches][0]);return !!target&&readableDefinition(target);
       });
     }catch{yes=false;}
   }
   checking.delete(d.id);allowedCache.set(d.id,yes);return yes;
 }
 const propertyDefinitions=cols.filter(({definition:d})=>allowed(`custom:${d.id}`)).map(({definition:d})=>({
   id:d.id,name:d.name,type:d.type,options:d.options.slice(),multiple:!!d.multiple,
   role:role(`custom:${d.id}`),operations:effectiveOperations(groups,`custom:${d.id}`),readOnly:!!d.readOnly||d.defaultMode==="expression"||d.defaultMode==="childrenSum"||d.type==="heading",
   ...(readableDefinition(d)?{}:{valueRestricted:true}),
 }));
 const mediaRefs=new Set<string>();
 const addMedia=(value:unknown)=>{if(typeof value==="string"){const key=propertyFileMediaId(value);if(key)mediaRefs.add(key);}};
 const projected=nodes.map(n=>{
   // Explicit structural shell. Do not copy raw metadata, level/relation IDs,
   // shortcuts, audit, hidden property ancestors or global translation maps.
   const item:Record<string,unknown>={id:n.id,parentId:n.parentId,kind:n.kind,order:n.order};
   // Return only positive, applicable editable fields, not private level IDs
   // or property schema. The separate write API enforces the same checks.
   const editable=(key:FieldKey)=>role(key)==="edit"||role(key)==="propose";
   item.editableFields=n.shortcutTo||n.temporaryLevel?[]:[
     ...builtinKeys.filter(k=>editable(`builtin:${k}`)&&(k!=="quiz"&&k!=="taskStageId"||n.kind==="item")&&(k!=="quizPassMinimum"||n.kind==="category")).map(k=>"builtin:"+k),
     ...cols.filter(({definition:d})=>editable(`custom:${d.id}`)&&d.type!=="heading"&&!d.readOnly&&d.defaultMode!=="expression"&&d.defaultMode!=="childrenSum"&&propertyApplies(d,n)).map(({definition:d})=>"custom:"+d.id),
   ];
   for(const k of builtinKeys)if(allowed(`builtin:${k}`)&&Object.hasOwn(n,k)){
     if(k==="quiz"){if(n.quiz)item.quiz=normalizeQuiz(n.quiz);}
     else if(k==="description"){
       item.description=n.description;
       const rich=normalizeRichText(n.descriptionRichText,n.description);if(rich)item.descriptionRichText=rich;
     }else{
       item[k]=n[k];
       if(k==="image")addMedia(n.image);
     }
   }
   item.props=flatten(n.props).flatMap(p=>{
     const d=byId.get(p.id);
     if(!d||d.type==="heading"||!propertyApplies(d,n)||!readableDefinition(d))return [];
     const values=(p.values??[]).slice(),rich=normalizeRichValues(p.richText,values.length?values:[p.value]);
     if(d.type==="file"){addMedia(p.value);for(const v of values)addMedia(v);}
     // translations are restricted to this one visible property, and only
     // well-formed language keys. No shared node-level translation map.
     const translations=Object.fromEntries(Object.entries(p.translations??{}).filter(([k,v])=>/^[a-z]{2,8}(?:-[a-zA-Z0-9]{1,8}){0,6}$/.test(k)&&typeof v==="string"));
     return [{id:p.id,name:d.name,value:p.value,...(p.values!==undefined?{values}:{}),...(rich?{richText:rich}:{}),...(Object.keys(translations).length?{translations}:{}),children:[]}];
   });
   return item;
 });
 const fields=builtinKeys.flatMap(k=>{const key="builtin:"+k as FieldKey,r=role(key);return r==="none"?[]:[{fieldKey:key,role:r,operations:effectiveOperations(groups,key)}];});
 return {dto:{scoped:true as const,wholeTreeRole,structuralOperations,fields,propertyDefinitions,nodes:projected},mediaRefs};
}
