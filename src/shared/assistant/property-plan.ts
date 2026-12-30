import { applyAssistantStructure,type StructureImpact } from "../../domain/trees/assistant-structure";
import { messages } from "../i18n/translations";
import type { Node, Tree } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { definitionEntries, inferDefinitions, validateDefinitions,projectProperties,normalizeProperties } from "../../domain/properties/tree-properties";
import { propertyMeta } from "../../domain/properties/property-tree";
import { findNodeProperty } from "../../domain/properties/localized-tree-properties";
import { entryField } from "../../features/tree-editor/direct-entry";
import { updateNodeTranslation, updateTranslation } from "../../domain/trees/manual-data-translations";
import { validateTreeCandidate } from "../../domain/trees/validate-tree-candidate";
import { hasPropertyOptions,isFreeTextPropertyValue } from "../../domain/properties/property-types";
import { propertyApplies } from "../../domain/properties/property-applicability";
import { applyPlan, type Plan } from "./assistant-model";

export const assistantPropertyTypes=["text","multiline","number","date","select","selectText","link"] as const;
export type AssistantPropertyType=typeof assistantPropertyTypes[number];
export type Variants=Partial<Record<"ar"|"en"|"de",string>>;
export type NewField={id:string;name:string;type:AssistantPropertyType;options:string[];multiple:boolean;translatable:boolean;variants:Variants};
export type FieldEdit={id:string;name?:string;type?:AssistantPropertyType;options?:string[];variants:Variants};
export type FieldWrite={nodeId:string;propertyId:string;values:string[];variants:Variants};
export type NodeVariant={nodeId:string;field:"name"|"description";variants:Variants};
export type PropertyPlan={fields?:NewField[];fieldEdits?:FieldEdit[];fieldWrites?:FieldWrite[];nodeVariants?:NodeVariant[]};
export type ContextField={id:string;name:string;label:string;type:AssistantPropertyType|"heading"|"file"|"link";options:string[];multiple:boolean;translatable:boolean;editable:boolean;schemaEditable?:boolean;restricted:boolean};
const fail=():never=>{throw Error(messages.assistantTrialInvalid)};
const schemaEditable=(d:PropertyDefinition)=>!d.readOnly&&!["expression","childrenSum"].includes(d.defaultMode??"")&&!Object.values(propertyMeta).includes(d.id as never)&&! /^(?:@properties:|property-meta|property-view|system-|external-source-)/u.test(d.id);
const canonical=(s:string)=>s.normalize("NFKC").trim().toLocaleLowerCase();
export function assistantFields(definitions:PropertyDefinition[]):ContextField[]{
  const entries=definitionEntries(definitions);
  if(entries.length>40)fail();
  return entries.map(({definition:d,label})=>({
    id:d.id,name:d.name,label,type:d.type,options:d.options,multiple:!!d.multiple,translatable:!!d.translatable,
    editable:assistantPropertyTypes.includes(d.type as AssistantPropertyType)&&schemaEditable(d),schemaEditable:schemaEditable(d),
    restricted:!!d.levelIds?.length,
  }));
}
function rows(source:string,variants:Variants){
  let translations:PropertyDefinition["dataTranslations"]=[];
  for(const [language,text] of Object.entries(variants))translations=updateTranslation(translations,source,language,text);
  return translations;
}
export function assistantDefinitions(existing:PropertyDefinition[],fields:NewField[]){
  const used=new Set(definitionEntries(existing).map(x=>x.definition.id));
  const names=new Set(existing.map(d=>canonical(d.name)));
  const added=fields.map(f=>{
    if(used.has(f.id)||names.has(canonical(f.name))||!assistantPropertyTypes.includes(f.type)||
       (!hasPropertyOptions(f.type)&&f.options.length)||
       (f.translatable&&!["text","multiline","selectText"].includes(f.type)))fail();
    used.add(f.id);names.add(canonical(f.name));
    return {id:f.id,name:f.name,type:f.type,options:f.options,children:[],
      ...(f.multiple?{multiple:true}:{}),...(f.translatable?{translatable:true}:{}),
      ...(Object.keys(f.variants).length?{dataTranslations:rows(f.name,f.variants)}:{})} as PropertyDefinition;
  });
  return validateDefinitions([...existing,...added],existing);
}
/** Schema editing keeps stable IDs and untouched translation entries. No
 * automatic option/type conversion, default changes, or protected fields. */
export function editAssistantDefinitions(existing:PropertyDefinition[],edits:FieldEdit[]){
  if(!edits.length)return existing;
  const byId=new Map(edits.map(e=>[e.id,e]));
  if(byId.size!==edits.length)fail();
  const used=new Set<string>();
  const level=(defs:PropertyDefinition[]):PropertyDefinition[]=>{
    const names=new Map<string,string>();
    return defs.map(d=>{
      const e=byId.get(d.id);let result=d;
      if(e){
        if(!schemaEditable(d)||e.type!==undefined&&!assistantPropertyTypes.includes(e.type))fail();
        used.add(d.id);
        const name=e.name??d.name,type=e.type??d.type;
        // Never implicitly drop allowed choices or enable an incompatible
        // translation/default mode because a type changed.
        if(!hasPropertyOptions(type)&&e.options?.length)fail();
        const options=e.options??d.options;
        if(!hasPropertyOptions(type)&&options.length)fail();
        let dataTranslations=d.dataTranslations;
        if(name!==d.name){
          const old=dataTranslations?.find(t=>t.source===d.name)?.values;
          if(old){
            if(!d.options.includes(d.name)&&d.defaultValue!==d.name)dataTranslations=dataTranslations?.filter(t=>t.source!==d.name);
            for(const [lang,text] of Object.entries(old))dataTranslations=updateTranslation(dataTranslations,name,lang,text);
          }
        }
        for(const [lang,text] of Object.entries(e.variants))dataTranslations=updateTranslation(dataTranslations,name,lang,text);
        result={...d,name,type,options,...(dataTranslations?{dataTranslations}:{})};
      }
      const key=canonical(result.name);
      if(names.has(key)&&(e||byId.has(names.get(key)!)))fail();names.set(key,d.id);
      return {...result,children:level(d.children)};
    });
  };
  const draft=level(existing);
  if(used.size!==edits.length)fail();
  return validateDefinitions(draft,existing);
}
function valueContent(p:import("../../domain/trees/model").Property|undefined){
  if(!p)return null;
  return JSON.stringify([p.value,p.values??null,p.richText??null,p.translations??null,p.manualValue??null]);
}
/** Canonical definition validation, direct-entry property writer and manual
 * localization helper are shared with normal editor. Existing formatting and
 * unrelated definitions/nodes are never replaced with an AI serialization. */
export function applyAssistantPlan(tree:Pick<Tree,"nodes"|"propertyDefinitions"|"nodeLevels"|"relationTypes">,plan:Plan,scope:string|null=null){
  const existing=tree.propertyDefinitions??inferDefinitions(tree.nodes);
  if(plan.fieldEdits?.length&&scope!==null)fail();
  const edited=editAssistantDefinitions(existing,plan.fieldEdits??[]);
  const definitions=assistantDefinitions(edited,plan.fields??[]);
  let nodes=applyPlan(tree.nodes,plan.operations);
  if(plan.fieldEdits?.length){
    const projected=projectProperties(nodes,definitions);
    // Test existing values against all requested schema changes BEFORE any
    // field writes. If the normal evaluator would drop formatting, variants,
    // a scalar, an ordered value, or a manual override, reject the edit.
    const normalized=normalizeProperties(projected,definitions);
    for(const n of nodes){
      const after=normalized.find(row=>row.id===n.id)!;
      for(const edit of plan.fieldEdits){
        const prior=findNodeProperty(n.props,edit.id);
        const nextDefinition=definitionEntries(definitions).find(x=>x.definition.id===edit.id)?.definition;
        if(prior&&edit.type&&nextDefinition&&!isFreeTextPropertyValue(nextDefinition,prior.value)&&n.dataTranslations?.some(t=>t.source===prior.value.trim()&&Object.values(t.values).some(Boolean)))fail();
        if(prior&&valueContent(prior)!==valueContent(findNodeProperty(after.props,edit.id)))fail();
      }
    }
    nodes=projected;
  }
  const byId=new Map(definitionEntries(definitions).map(x=>[x.definition.id,x.definition]));
  for(const write of plan.fieldWrites??[]){
    const d=byId.get(write.propertyId);
    const node=nodes.find(n=>n.id===write.nodeId);
    if(!node||!d||!assistantPropertyTypes.includes(d.type as AssistantPropertyType)||!propertyApplies(d,node)||
       d.id.startsWith("external-source-")||d.readOnly||["expression","childrenSum"].includes(d.defaultMode??""))throw Error(messages.assistantTrialInvalid);
    const entry=entryField(node,"p:"+d.id,definitions);
    if(!entry||(!d.multiple&&write.values.length!==1)||!write.values.length)throw Error(messages.assistantTrialInvalid);
    let next=d.multiple?entry.writeValues!(write.values):entry.write(write.values[0]);
    if(Object.keys(write.variants).length){
      if(!d.translatable||d.multiple||!isFreeTextPropertyValue(d,write.values[0]))fail();
      for(const [lang,text] of Object.entries(write.variants))next=updateNodeTranslation(next,write.values[0],lang,text,d.id);
    }
    nodes=nodes.map(n=>n.id===node.id?next:n);
  }
  for(const translation of plan.nodeVariants??[]){
    const node=nodes.find(n=>n.id===translation.nodeId);
    if(!node||!node[translation.field]?.trim())throw Error(messages.assistantTrialInvalid);
    let next=node;
    for(const [lang,text] of Object.entries(translation.variants))next=updateNodeTranslation(next,node[translation.field],lang,text);
    nodes=nodes.map(n=>n.id===node.id?next:n);
  }
  if(plan.structureActions?.length){
    const structure=applyAssistantStructure({nodes,propertyDefinitions:definitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes},plan.structureActions,scope,tree);
    return {...structure.candidate,structureImpacts:structure.impacts};
  }
  const candidate=validateTreeCandidate({nodes,definitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,baseline:tree.nodes,
    priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
  return {...candidate,structureImpacts:[] as StructureImpact[]};
}
