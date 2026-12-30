import {canonicalListName} from "../trees/unique-list-name";
import {nodePath,type Node} from "../trees/model";
import type {Language} from "../../shared/i18n/locales";

import {sourceTopics as topics,sourceSubtopics as subtopics,sourceClassificationStopWords as stop,sourceGenericNoteWords as genericNoteWords,sourceUnclassified as unknown,type SourceTopic as Topic} from "../../shared/i18n/translations";
function normalize(text:string){return text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/[أإآ]/g,String.fromCodePoint(0x627)).replace(/ى/g,String.fromCodePoint(0x64A)).replace(/[^\p{L}\p{N}+]+/gu," ").trim().replace(/\s+/gu," ");}
function words(text:string){return normalize(text).split(" ").filter(t=>t.length>=2&&!stop.has(t));}
/** Repeated, substantive words from user-entered notes. Ignore links,
 * numbers, short tokens and generic note vocabulary. No external service. */

export function sourceEvidenceTerms(text:string){
  return new Set(words(text.slice(0,200).replace(/(?:https?:\/\/|www\.)[^\s]+/giu," ")).filter(w=>w.length>=3&&!genericNoteWords.has(w)&&/^\p{L}+$/u.test(w)));
}
function contains(haystack:string,needle:string){const term=normalize(needle);if(!term)return false;return (" "+haystack+" ").includes(" "+term+" ");}
function topicScores(text:string,choices:Topic[]=topics){
 const norm=normalize(text);
 return choices.map(t=>({topic:t,score:[...new Set(t.words.map(normalize))].reduce((sum,w)=>sum+(contains(norm,w)?w.includes(" ")?4:2:0),0)})).filter(t=>t.score>0).sort((a,b)=>b.score-a.score);
}
function pickTopic(text:string,choices:Topic[]=topics){const [first,second]=topicScores(text,choices);return first&&first.score>=2&&(!second||first.score>second.score)?first.topic:null;}

export type SourceClassification={path:string[];matched:boolean;ambiguous?:boolean};
/** Conservative, local content-label classifier. It uses title/description and
 * the user's category names/translations, never the URL or the provider's
 * identity as a substitute for subject matter. Ambiguity stays unclassified. */
export function classifySource(text:string,language:Language,tree?:readonly Node[],scope:string|null=null):SourceClassification {
 const norm=normalize(text);
 const topic=pickTopic(text);
 const subtopic=topic?pickTopic(text,subtopics[topic.id]??[]):null;
 if(!tree){
  return {path:topic?[topic.names[language],...(subtopic?[subtopic.names[language]]:[])]:[unknown[language]],matched:!!topic};
 }
 const fallback={path:[unknown[language]],matched:false};
 const outline=[...tree];
 const allowed=new Map(tree.filter(n=>!n.shortcutTo&&n.kind==="category").map(n=>[n.id,n]));
 const scopePath=scope?nodePath(outline,scope):[];
 if(scope&&scopePath.at(-1)?.kind!=="category")return {path:[],matched:false};
 const candidates: {path:string[];score:number;leafScore:number}[]=[];
 for(const category of allowed.values()){
  const full=nodePath(outline,category.id);
  if(scope&&!full.some(n=>n.id===scope))continue;
  const relative=full.slice(scopePath.length);
  if(!relative.length||relative.some(n=>n.kind!=="category"||n.shortcutTo))continue;
  const labels=[category.name,...(category.dataTranslations??[]).filter(t=>canonicalListName(t.source)===canonicalListName(category.name)).flatMap(t=>Object.values(t.values))];
  const own=Math.max(0,...labels.map(label=>{
    const tokens=words(label);if(!tokens.length)return 0;
    const matched=tokens.filter(token=>contains(norm,token));
    if(contains(norm,label)&&tokens.length>1)return 7+tokens.length;
    return matched.length===tokens.length?3+tokens.length:matched.length>=2?matched.length:0;
  }));
  const mapped=topic?Math.max(0,...labels.map(label=>{
    const normalized=normalize(label);
    // A broad root match is not evidence for every subcategory. Otherwise
    // Java could be incorrectly placed in Python just because both are code.
    const knownChild=Object.values(subtopics).flat().find(child=>Object.values(child.names).some(name=>normalize(name)===normalized));
    if(knownChild)return knownChild.id===subtopic?.id?3:0;
    return Object.values(topic.names).some(name=>normalize(name)===normalized)||pickTopic(label)?.id===topic.id?3:0;
  })):0;
  const leafScore=own+mapped;
  if(leafScore<3)continue;
  // Ancestor evidence helps select between similarly named leaves; do not
  // select a descendant with zero evidence merely because its parent matched.
  const ancestors=relative.slice(0,-1).reduce((sum,n)=>sum+(words(n.name).some(w=>contains(norm,w))?1:0),0);
  candidates.push({path:relative.map(n=>n.name),score:leafScore+ancestors,leafScore});
 }
 candidates.sort((a,b)=>b.score-a.score||b.leafScore-a.leafScore||b.path.length-a.path.length);
 const first=candidates[0],second=candidates[1];
 if(first&&(!second||first.score>second.score||first.path.slice(0,second.path.length).every((p,i)=>p===second.path[i])&&first.path.length>second.path.length))return {path:first.path,matched:true};
 // Reuse a pre-existing unclassified group, if safely identifiable.
 const other=tree.find(n=>n.kind==="category"&&!n.shortcutTo&&n.parentId===scope&&Object.values(unknown).some(name=>normalize(name)===normalize(n.name)));
 return {...(other?{path:[other.name],matched:false}:fallback),...(first?{ambiguous:true}:{})};
}
