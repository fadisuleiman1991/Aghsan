import {foldSearchText} from "./search-text";
import {compileFilter,type FilterRule} from "./filtering";
import type {Node,Property,Tree} from "../trees/model";
import {inferDefinitions,type PropertyDefinition} from "../properties/tree-properties";
import {propertyApplies} from "../properties/property-applicability";
import {propertyValues} from "../properties/multiple-property-values";
import {isTextPropertyType} from "../properties/property-types";
import {validateTreeCandidate} from "../trees/validate-tree-candidate";
import {configuredQuiz,quizChoiceIndices} from "../trees/quiz";
import {messages} from "../../shared/i18n/translations";

export type ReplacementRange={start:number;end:number};
export type ReplacementEdit={nodeId:string;nodeName:string;field:string;before:string;after:string;ranges:ReplacementRange[];language?:string};
export type ReplacementPlan={treeId:string;baseline:Node[];definitions:Tree["propertyDefinitions"];nodes:Node[];query:string;replacement:string;edits:ReplacementEdit[];count:number};
const literalOperators=new Set(["contains","equals","startsWith","endsWith","wholeWord"]);
export function canReplaceRule(rule:FilterRule){return !!foldSearchText(rule.value,rule.caseSensitive)&&literalOperators.has(rule.operator)&&!rule.exclude&&rule.value.length<=500;}
/** Match the exact literal search semantics, retaining original Unicode offsets.
 * Reject partial code-point matches (e.g. inside a case-fold expansion). */
export function replacementRanges(text:string,rule:FilterRule):ReplacementRange[]{
  if(!canReplaceRule(rule)||!compileFilter(rule).test(text))return [];
  const query=foldSearchText(rule.value,rule.caseSensitive);
  const hay=foldSearchText(text,rule.caseSensitive);
  if(!query)return [];
  const offsets=new Map<number,number>();let rawAt=0,foldAt=0;
  offsets.set(0,0);
  // A removed mark advances only the raw boundary, attaching it to the
  // preceding matched character rather than leaving orphaned diacritics or
  // variation selectors. Surrogates and canonical decomposition expansions
  // remain indivisible because only original code-point boundaries map.
  for(const char of text){rawAt+=char.length;foldAt+=foldSearchText(char,rule.caseSensitive).length;if(foldAt>0)offsets.set(foldAt,rawAt);}
  if(foldAt!==hay.length)return [];
  const word=(v:string)=>/[\p{L}\p{M}\p{N}_]/u.test(v);
  const hits:ReplacementRange[]=[];
  for(let at=hay.indexOf(query);at>=0;){
    const end=at+query.length;
    const valid=rule.operator==="equals"?at===0&&end===hay.length:
      rule.operator==="startsWith"?at===0:
      rule.operator==="endsWith"?end===hay.length:
      rule.operator==="wholeWord"?!word(Array.from(hay.slice(0,at)).at(-1)||"")&&!word(Array.from(hay.slice(end))[0]||""):true;
    const a=offsets.get(at),b=offsets.get(end);
    if(valid&&a!==undefined&&b!==undefined)hits.push({start:a,end:b});
    at=hay.indexOf(query,valid&&a!==undefined&&b!==undefined?end:at+1);
  }
  return hits;
}
export function replaceRanges(text:string,ranges:readonly ReplacementRange[],replacement:string){
  let at=0,value="";
  for(const range of ranges){value+=text.slice(at,range.start)+replacement;at=range.end;}
  return value+text.slice(at);
}
type Field={key:string;source:string;set:(value:string)=>void;eligible:boolean;legacy?:Property;legacyIndex?:number};
const quizFields=[["prompt","quizPrompt"],["correctExplanation","quizCorrectExplanation"],["wrongExplanation","quizWrongExplanation"]] as const;
/** Compute exact writable field edits against immutable original nodes.
 * Never edit schema captions, read-only/default-calculated/typed choices or
 * the answer key. Shared localized source rows are changed only if every
 * occurrence belongs to the selected writable scope. */
export function planTextReplacement(tree:Tree,eligibleIds:ReadonlySet<string>,field:string,rule:FilterRule,replacement:string,language:string,dataDictionary?:Readonly<Record<string,string>>):ReplacementPlan{
  if(!canReplaceRule(rule)||replacement.length>10000)throw Error(messages.textReplaceUnsupported);
  const edits:ReplacementEdit[]=[];let count=0;
  const definitions=tree.propertyDefinitions??inferDefinitions(tree.nodes);
  const nodes=tree.nodes.map(old=>{
    if(!eligibleIds.has(old.id)||old.shortcutTo||old.temporaryLevel)return old;
    const node=structuredClone(old),fields:Field[]=[];const previousEditCount=edits.length;
    const append=(key:string,source:string,set:Field["set"],eligible=true,legacy?:Property,legacyIndex?:number)=>fields.push({key,source,set,eligible,legacy,legacyIndex});
    append("name",old.name,value=>node.name=value.trim());
    append("description",old.description,value=>node.description=value);
    if(old.quiz&&node.quiz){
      for(const [key,column] of quizFields)append(column,old.quiz[key],value=>{node.quiz![key]=key==="prompt"?value.trim():value;});
      old.quiz.choices.forEach((value,i)=>append("quizOptions",value,next=>{node.quiz!.choices[i]=next.trim();},old.quiz!.kind!=="value"));
      append("quizCorrect",old.quiz.correct,()=>{},false);
    }
    function visit(props:Property[],defs:PropertyDefinition[],parentEligible=true){
      for(const p of props){
        const d=defs.find(x=>x.id===p.id||x.name===p.name);
        const applicable=!!d&&parentEligible&&propertyApplies(d,node);
        const writable=applicable&&!d?.readOnly&&d?.defaultMode!=="expression"&&d?.defaultMode!=="childrenSum";
        const values=p.values===undefined?[p.value]:propertyValues(p);
        values.forEach((source,index)=>append("p:"+p.id,source,value=>{
          if(p.values!==undefined){p.values[index]=value;p.value=p.values[0]??"";}
          else p.value=value;
        },writable&&(isTextPropertyType(d?.type)||d?.type==="selectText"&&!d.options.includes(source)),p,index));
        visit(p.children,d?.children??[],applicable);
      }
    }
    visit(node.props,definitions);
    const relevant=(f:Field)=>f.eligible&&(field==="all"||f.key===field);
    const translations=new Map((node.dataTranslations??[]).map(row=>[row.source,{...row,values:{...row.values}}]));
    const editedTranslation=new Set<string>(),remaps=new Map<string,Set<string>>();
    function edit(f:Field,before:string,set:(next:string)=>void,locale?:string){
      const ranges=replacementRanges(before,rule);if(!ranges.length)return;
      const after=replaceRanges(before,ranges,replacement);if(after===before)return;
      if((count+=ranges.length)>20000||edits.length>=10000)throw Error(messages.textReplaceTooMany);
      edits.push({nodeId:old.id,nodeName:old.name,field:f.key,before,after,ranges,language:locale});
      set(after);
    }
    for(const f of fields){
      if(!relevant(f))continue;
      const key=f.source.trim(),row=translations.get(key);
      // A language pack's global glossary cannot be modified by a tree edit.
      const legacy=dataDictionary===undefined&&f.legacyIndex===0?f.legacy?.translations?.[language]:undefined;
      const manual=legacy||row?.values[language];
      const dictionary=!manual&&dataDictionary&&Object.hasOwn(dataDictionary,key)?dataDictionary[key]:undefined;
      if(field==="all"||!manual&&!dictionary){
        edit(f,f.source,next=>{
          f.set(next);
          if(row&&key!==next.trim()&&next.trim()){
            const values=remaps.get(key)??new Set<string>();values.add(next.trim());remaps.set(key,values);
          }
        });
      }
      if(legacy&&f.legacy){
        edit(f,legacy,next=>{
          if(!next.trim())throw Error(messages.textReplaceTranslationEmpty);
          f.legacy!.translations={...f.legacy!.translations,[language]:next.trim()};
        },language);
      }else if(row?.values[language]&&!editedTranslation.has(key)){
        // Shared source rows could otherwise change a field outside the requested scope.
        if(replacementRanges(row.values[language],rule).length&&fields.some(other=>other.source.trim()===key&&!relevant(other)))
          throw Error(messages.textReplaceSharedTranslation);
        editedTranslation.add(key);
        edit(f,row.values[language],next=>{
          if(!next.trim())throw Error(messages.textReplaceTranslationEmpty);
          row.values[language]=next.trim();
        },language);
      }
    }
    if(edits.length===previousEditCount)return old;
    for(const [source,targets] of remaps){
      const row=translations.get(source)!;
      for(const target of targets){
        const prior=translations.get(target);
        if(prior&&JSON.stringify(prior.values)!==JSON.stringify(row.values))throw Error(messages.textReplaceSharedTranslation);
        translations.set(target,{source:target,values:{...row.values}});
      }
    }
    if(node.dataTranslations!==undefined)node.dataTranslations=[...translations.values()];
    // Never make a configured quiz ungradable or erase a selected option.
    if(old.quiz&&node.quiz&&old.quiz.kind!=="value"){
      const identity=(values:string[])=>new Set(values.map(value=>value.trim().toLocaleLowerCase()).filter(Boolean)).size;
      if(identity(node.quiz.choices)<identity(old.quiz.choices)&&node.quiz.choices.filter(value=>value.trim()).length===old.quiz.choices.filter(value=>value.trim()).length)
        throw Error(messages.invalidQuiz);
    }
    if(old.quiz&&node.quiz&&configuredQuiz(old)&&(!configuredQuiz(node)||quizChoiceIndices(old.quiz,old.quiz.correct).join()!==quizChoiceIndices(node.quiz,node.quiz.correct).join()))
      throw Error(messages.invalidQuiz);
    return node;
  });
  if(!count)throw Error(messages.textReplaceNoMatches);
  const clean=validateTreeCandidate({nodes,definitions:tree.propertyDefinitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
  return {treeId:tree.id,baseline:tree.nodes,definitions:tree.propertyDefinitions,nodes:clean.nodes,query:rule.value,replacement,edits,count};
}
