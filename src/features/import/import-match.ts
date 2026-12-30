import {normalizeRichText,normalizeRichValues} from "../../domain/trees/rich-text";
import {flatten,nodePath, type Node, type Property, type Tree} from "../../domain/trees/model";
import {canonicalListName} from "../../domain/trees/unique-list-name";
import {inferDefinitions,mergePropertySchemas,type PropertyDefinition} from "../../domain/properties/tree-properties";
import {distinctPropertyValues,populatedPropertyValues,withPropertyValues} from "../../domain/properties/multiple-property-values";
import {validateTreeCandidate} from "../../domain/trees/validate-tree-candidate";
import {messages} from "../../shared/i18n/translations";
import type {ImportInsertion} from "./prepare-import";
import {orderedQuizChoices,quizChoicePreview,translatedVariants,translationPreview,type Value} from "../tree-editor/node-form/bulk-property-updates";
import {hasQuizOptions,normalizeQuiz} from "../../domain/trees/quiz";
export type ImportMode="add"|"replace"|"merge";
export type ImportPresence=Record<string,{fields:string[];properties:string[][];strictExisting?:boolean;pathEdits?:Partial<Record<"name"|"quizPrompt"|"quizOptions"|"dataTranslations",Value>>}>;
export type ImportPlanRow={path:string;action:"add"|"update"|"keep";changes:{field:string;before:string;after:string}[]};
export function rawPropertyPaths(properties:readonly Property[],prefix:string[]=[]):string[][]{
 return properties.flatMap(p=>[[...prefix,p.name],...rawPropertyPaths(p.children,[...prefix,p.name])]);
}
const valueText=(v:unknown)=>typeof v==="string"?v:v==null?"":JSON.stringify(v);
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
// A new row and an updated row must use the same fields, order and preview labels.
const scalarFields = ["description","color","image","status","taskStageId","done","quiz","quizPassMinimum"] as const;
type ScalarField = typeof scalarFields[number];
const scalarLabel = (field: ScalarField) =>
  field === "image" ? messages.image : field === "description" ? messages.description : field === "color" ? messages.color : field;
/** Match sibling segments in the actual outline; never an ID, leaf alone,
 * translated caption, or a delimiter-concatenated path that can collide. */
export function planMatchedImport(tree:Tree,incoming:Node[],definitions:PropertyDefinition[]|undefined,parentId:string|null,presence:ImportPresence,mode:"merge"|"replace",providedImages:ReadonlySet<string>=new Set()):ImportInsertion & {plan:ImportPlanRow[]} {
 if(incoming.length>2000)throw Error(messages.bulkUpdateInvalidData);
 const parent=parentId?tree.nodes.find(n=>n.id===parentId&&!n.shortcutTo):null;
 if(parentId&&!parent)throw Error(messages.parentNotFound);
 const sourceDef=definitions??inferDefinitions(incoming), destinationDef=tree.propertyDefinitions??inferDefinitions(tree.nodes);
 const merged=mergePropertySchemas(destinationDef,sourceDef,incoming);
 const mapped=new Map(merged.nodes.map(n=>[n.id,n]));
 const idMap=new Map<string,string>(), candidate=new Map(tree.nodes.map(n=>[n.id,structuredClone(n)]));
 const byParent=new Map<string|null,Node[]>();
 for(const n of candidate.values()){const list=byParent.get(n.parentId)??[];list.push(n);byParent.set(n.parentId,list);}
 const sourceById=new Map(incoming.map(n=>[n.id,n]));
 const originalIds=new Set(tree.nodes.map(n=>n.id));
 const seen=new Set<string>(),plan:ImportPlanRow[]=[],roots:string[]=[];
 const pathById=new Map<string,string[]>();
 const prefix=nodePath(tree.nodes,parentId).map(n=>n.name);
 function mergeProperties(old:Property[],next:Property[],defs:PropertyDefinition[],supplied:string[][],path:string[]=[],changes:ImportPlanRow["changes"]=[]) {
   const result=structuredClone(old);
   for(const p of next){
     const d=defs.find(x=>x.id===p.id);if(!d)throw Error(messages.invalidPropertyDefinitions);
     const current=result.find(x=>x.id===d.id);
     const here=[...path,d.name];
     const suppliedHere=supplied.some(value=>value.length===here.length&&value.every((segment,i)=>segment===here[i]||(i===here.length-1&&segment===d.id)));
     const child=mergeProperties(current?.children??[],p.children,d.children,supplied,here,changes);
     if(!suppliedHere&&!child.length)continue;
     let value=current??{id:d.id,name:d.name,value:"",children:[]};
     if(suppliedHere&&!d.readOnly&&d.defaultMode!=="childrenSum"&&d.type!=="heading"){
       const before=populatedPropertyValues(current);
       const after=mode==="merge"&&d.multiple&&populatedPropertyValues(p).length?distinctPropertyValues([...before,...populatedPropertyValues(p)],d):mode==="merge"&&!populatedPropertyValues(p).length?before:populatedPropertyValues(p);
       if(!equal(before,after)){
         changes.push({field:here.join(" › "),before:before.join(" | "),after:after.join(" | ")});
         value=d.multiple?withPropertyValues(value,after):{...value,value:after[0]??"",translations:undefined};
       }
       const richText=normalizeRichValues([...(mode==="merge"?current?.richText??[]:[]),...(p.richText??[])],after);
       if(!equal(current?.richText,richText)){
         changes.push({field:here.join(" › "),before:current?.richText?"✎":"",after:richText?"✎":""});
         value={...value,richText};
       }
       if(p.translations) value={...value,translations:{...value.translations,...p.translations}};
     }
     value={...value,children:child};
     const index=result.findIndex(x=>x.id===d.id);if(index>=0)result[index]=value;else result.push(value);
   }
   return result;
 }
 for(const {node:source} of flatten(incoming)){
   const targetParent=source.parentId?idMap.get(source.parentId):parentId;
   if(targetParent===undefined)throw Error(messages.parentNotFound);
   const full=[...(source.parentId?pathById.get(source.parentId)??prefix:prefix),source.name];
   const identity=JSON.stringify(full.map(canonicalListName));
   if(seen.has(identity))throw Error(messages.duplicateSiblingName);
   seen.add(identity);pathById.set(source.id,full);
   const siblings=byParent.get(targetParent)??[],matches=siblings.filter(n=>!n.shortcutTo&&canonicalListName(n.name)===canonicalListName(source.name));
   if(matches.length>1)throw Error(messages.bulkImageUnmatched+" / "+full.join(" › "));
   const remapped=mapped.get(source.id)!;
   if(source.shortcutTo&&matches.length)throw Error(messages.duplicateSiblingName);
   const prior=matches[0];
   const id=prior?.id??crypto.randomUUID();idMap.set(source.id,id);
   if(!source.parentId)roots.push(id);
   const changes:ImportPlanRow["changes"]=[];
   if(!prior){
     if(presence[source.id]?.strictExisting||Object.keys(presence[source.id]?.pathEdits??{}).length)throw Error(messages.bulkImageUnmatched+" / "+full.join(" › "));
     const created={...remapped,id,parentId:targetParent,order:siblings.length,...(remapped.shortcutTo?{shortcutTo:remapped.shortcutTo}:{})};
     candidate.set(id,created);siblings.push(created);byParent.set(targetParent,siblings);
     const explicit=presence[source.id]??{fields:[],properties:[]};
     for(const field of scalarFields){
       if(explicit.fields.includes(field)||field==="image"&&providedImages.has(source.id))
         changes.push({field:scalarLabel(field),before:"",after:field==="image"&&providedImages.has(source.id)?messages.importArchiveMedia:valueText(remapped[field])});
     }
     function newProps(props:Property[],prefix:string[]=[]){
       for(const property of props){const path=[...prefix,property.name];
         if(property.value||property.values?.length)changes.push({field:path.join(" › "),before:"",after:populatedPropertyValues(property).join(" | ")});
         newProps(property.children,path);
       }
     }
     newProps(created.props);
     plan.push({path:full.join(" › "),action:"add",changes});continue;
   }
   const explicit=presence[source.id]??{fields:[],properties:[]};
   const next={...prior};
   if(explicit.fields.includes("kind")&&source.kind!==prior.kind)throw Error(messages.importModeKindConflict+" / "+full.join(" › "));
   const assign=<K extends ScalarField>(field:K)=>{
     const supplied=explicit.fields.includes(field)||(field==="image"&&providedImages.has(source.id));
     if(!supplied)return;
     const v=remapped[field];
     // In merge, empty cells do not erase an existing scalar value.
     if((field==="quiz"||field==="quizPassMinimum")&&v==null)return;
     if(mode==="merge"&&!v&&!(field==="done"&&v===false)&&!(field==="image"&&providedImages.has(source.id)))return;
     if(!equal(prior[field],v)){
       changes.push({field:scalarLabel(field),before:valueText(prior[field]),after:providedImages.has(source.id)&&field==="image"?messages.importArchiveMedia:valueText(v)});
       next[field]=v as typeof next[K];
     }
   };
   for(const field of scalarFields)assign(field);
   if(explicit.fields.includes("description")&&(mode==="replace"||remapped.descriptionRichText)){
     const rich=normalizeRichText(remapped.descriptionRichText,next.description);
     if(!equal(prior.descriptionRichText,rich)){next.descriptionRichText=rich;changes.push({field:messages.description,before:prior.descriptionRichText?"✎":"",after:rich?"✎":""});}
   }
   // Embedded bytes replace the image even if the parsed node has no reference.
   if(providedImages.has(source.id)&&equal(prior.image,remapped.image)&&!changes.some(c=>c.field===messages.image))changes.push({field:messages.image,before:prior.image,after:messages.importArchiveMedia});
   next.props=mergeProperties(prior.props,remapped.props,merged.propertyDefinitions,explicit.properties,[],changes);
   // These flat path fields edit the existing quiz text/translation only;
   // never replace its grading, choices count, or invent an unmatched question.
   const pathEdits=explicit.pathEdits;
   if(pathEdits){
     if(pathEdits.name===null||pathEdits.quizPrompt===null||pathEdits.quizOptions===null)throw Error(messages.bulkUpdateInvalidProperty);
     if(pathEdits.name!==undefined&&pathEdits.name!==null&&pathEdits.name!==""){
       if(typeof pathEdits.name!=="string"||!pathEdits.name.trim())throw Error(messages.bulkUpdateInvalidProperty);
       const renamed=pathEdits.name.trim();
       if(renamed!==next.name){changes.push({field:messages.name,before:next.name,after:renamed});next.name=renamed;delete next.temporaryLevel;}
     }
     if(pathEdits.quizPrompt!==undefined&&pathEdits.quizPrompt!==null&&pathEdits.quizPrompt!==""){
       if(!next.quiz||next.kind!=="item"||typeof pathEdits.quizPrompt!=="string"||!pathEdits.quizPrompt.trim())throw Error(messages.bulkUpdateInvalidProperty);
       const prompt=pathEdits.quizPrompt.trim();
       normalizeQuiz({...next.quiz,prompt});
       if(prompt!==next.quiz.prompt){changes.push({field:messages.quizPrompt,before:next.quiz.prompt,after:prompt});next.quiz={...next.quiz,prompt};}
     }
     if(pathEdits.quizOptions!==undefined&&pathEdits.quizOptions!==null&&pathEdits.quizOptions!==""){
       if(!next.quiz||next.kind!=="item"||!hasQuizOptions(next.quiz.kind))throw Error(messages.bulkUpdateInvalidProperty);
       const choices=orderedQuizChoices(pathEdits.quizOptions,next.quiz.choices);
       normalizeQuiz({...next.quiz,choices});
       if(!equal(choices,next.quiz.choices)){changes.push({field:messages.quizOptions,before:quizChoicePreview(next.quiz.choices),after:quizChoicePreview(choices)});next.quiz={...next.quiz,choices};}
     }
     if(pathEdits.dataTranslations!==undefined&&pathEdits.dataTranslations!==null&&pathEdits.dataTranslations!==""){
       const variants=translatedVariants(next,merged.propertyDefinitions,pathEdits.dataTranslations,mode);
       if(!equal(variants,next.dataTranslations??[])){changes.push({field:messages.bulkUpdateTranslations,before:translationPreview(next.dataTranslations),after:translationPreview(variants)});next.dataTranslations=variants;}
     }
   }
   if(remapped.dataTranslations?.length&&!pathEdits?.dataTranslations){
     // Use source text + language as the identity; retain unrelated translations.
     const rows=new Map((prior.dataTranslations??[]).map(row=>[row.source,{...row,values:{...row.values}}]));
     for(const row of remapped.dataTranslations){const old=rows.get(row.source);rows.set(row.source,{source:row.source,values:{...old?.values,...row.values}});}
     const translations=[...rows.values()];
     if(!equal(translations,prior.dataTranslations??[])){next.dataTranslations=translations;changes.push({field:messages.bulkUpdateTranslations,before:valueText(prior.dataTranslations),after:valueText(translations)});}
   }
   candidate.set(id,next);
   plan.push({path:full.join(" › "),action:changes.length?"update":"keep",changes});
 }
 for(const source of sourceById.values())if(source.shortcutTo){
   const target=idMap.get(source.shortcutTo),node=candidate.get(idMap.get(source.id)!)!;
   if(!target)throw Error(messages.invalidNodeShortcut);node.shortcutTo=target;
 }
 // Only append newly introduced siblings, preserve existing order and valid
 // category-first constraints; baseline order is not rewritten just for matching.
 for(const group of byParent.values())if(group.some(n=>!originalIds.has(n.id))){
   const ordered=[...group].sort((a,b)=>a.order-b.order);
   if(!ordered.some(n=>n.preserveSiblingOrder))ordered.sort((a,b)=>Number(a.kind==="item")-Number(b.kind==="item"));
   ordered.forEach((n,i)=>candidate.set(n.id,{...candidate.get(n.id)!,order:i}));
 }
 const validated=validateTreeCandidate({nodes:[...candidate.values()],definitions:merged.propertyDefinitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
 return {nodes:validated.nodes,propertyDefinitions:validated.propertyDefinitions,idMap,propertyMap:merged.propertyMap,roots,plan};
}
