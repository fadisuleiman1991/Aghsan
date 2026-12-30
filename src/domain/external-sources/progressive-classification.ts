import { canonicalListName } from "../trees/unique-list-name";
import { children, descendants, nodePath, type Node, type Tree } from "../trees/model";
import { relocate } from "../trees/node-movement";
import { validateTreeCandidate } from "../trees/validate-tree-candidate";
import { externalLinkIndex, externalLinkKeys, identifyExternalLink, boundedText } from "./link-source";
import { readPropertyLink } from "../properties/link-property-value";
import { classifySource, sourceEvidenceTerms } from "./source-classifier";
import { sourceUnclassified, sourceArchiveAliases, sourceTopics, sourceSubtopics, messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { Language } from "../../shared/i18n/locales";

const limit=100, learningLimit=500;
const unclassifiedNames=new Set(Object.values(sourceUnclassified).map(canonicalListName));
const archiveNames=new Set(sourceArchiveAliases.map(canonicalListName));
const names=(node:Node)=>[node.name,...(node.dataTranslations??[]).filter(t=>t.source===node.name).flatMap(t=>Object.values(t.values))].map(canonicalListName);
const isUnclassified=(node:Node)=>node.kind==="category"&&!node.shortcutTo&&names(node).some(n=>unclassifiedNames.has(n));
const excluded=(node:Node)=>node.metaArchived||node.shortcutTo||names(node).some(n=>archiveNames.has(n))||isUnclassified(node);
export function canProgressivelyClassify(tree:Tree|null|undefined,actorId:string|undefined){
  return !!tree&&!!actorId&&tree.owner===actorId&&tree.visibility==="private"&&!tree.pending&&tree.type==="content"&&
    /^external-source-[a-f0-9]{64}$/.test(tree.id)&&!tree.metaSnapshot;
}
type Move={nodeId:string;name:string;from:string;to:string;parentId:string};
type Group={category?:Node;moves:Move[]};
type Bucket={parentId?:string;topic?:string;topicNames?:Record<Language,string>;newParent?:string|null;items:Node[]};
export type ProgressivePreview={treeId:string;baseline:string;considered:number;remaining:number;groups:Group[]};
const issued=new WeakMap<ProgressivePreview,string>();
async function baseline(tree:Tree){
  const payload=JSON.stringify([tree.id,tree.owner,tree.visibility,tree.pending,tree.type,tree.folder,tree.version,tree.nodes,tree.propertyDefinitions,tree.nodeLevels,tree.relationTypes]);
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(payload))),x=>x.toString(16).padStart(2,"0")).join("");
}
function assertCandidate(tree:Tree,nodes:Node[]){
  validateTreeCandidate({nodes,definitions:tree.propertyDefinitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,
    baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
}
/** Only direct imported leaf records in an explicitly named Unclassified root
 * group. Historical imports have no separate binding ledger: require all of
 * the canonical source fields, exact source URL identity and unique link. */
function importedLeaf(node:Node,tree:Tree,index:ReturnType<typeof externalLinkIndex>){
  if(node.kind!=="item"||node.shortcutTo||node.metaArchived||children(tree.nodes,node.id).length)return false;
  const property=(id:string)=>node.props.filter(p=>p.id===id);
  const fields=["external-source-url","external-source-name","external-source-id","external-source-author"].map(property);
  if(fields.some(p=>p.length!==1||p[0].children.length||p[0].values&&p[0].values.length>1))return false;
  const url=fields[0][0].value,link=identifyExternalLink(readPropertyLink(url).url);
  if(!link||fields[1][0].value!==link.source||fields[2][0].value!==(link.sourceId??link.key.slice(0,2048)))return false;
  const all=externalLinkKeys(node);
  return all.size===1&&all.has(link.key)&&index.get(link.key)?.length===1;
}
function findPath(nodes:Node[],path:string[]){
  let parent:string|null=null;
  for(const segment of path){
    const same=nodes.filter(n=>n.parentId===parent&&canonicalListName(n.name)===canonicalListName(segment));
    if(same.length!==1||same[0].kind!=="category"||excluded(same[0]))return null;
    parent=same[0].id;
  }
  return parent;
}
/** Learn only from local notes already assigned to real, non-archived
 * categories. Two distinct canonical links must share the same two terms
 * with the new note; conflicting categories never win by arbitrary ranking.
 * Provider identities/URLs and fetched metadata are not training evidence. */
function noteExamples(tree:Tree,eligible:Node[],index:ReturnType<typeof externalLinkIndex>){
  const byId=new Map(eligible.map(n=>[n.id,n]));
  const rows=eligible.filter(n=>n.parentId&&byId.get(n.parentId)?.kind==="category"&&!!n.description);
  if(rows.length>learningLimit)return [];
  return rows.filter(n=>importedLeaf(n,tree,index)&&
    n.props.find(p=>p.id==="external-source-name")?.value!=="Google Drive"&&
    findPath(tree.nodes,nodePath(tree.nodes,n.parentId).map(p=>p.name))===n.parentId)
    .map(n=>({parentId:n.parentId!,terms:sourceEvidenceTerms(n.description)}));
}
function learnedParent(note:string,examples:ReturnType<typeof noteExamples>){
  const words=[...sourceEvidenceTerms(note)], matches=new Set<string>();
  if(words.length<2)return {parentId:null,ambiguous:false};
  for(let i=0;i<words.length;i++)for(let j=i+1;j<words.length;j++){
    const counts=new Map<string,number>();
    for(const example of examples)if(example.terms.has(words[i])&&example.terms.has(words[j])){
      const count=(counts.get(example.parentId)??0)+1;
      counts.set(example.parentId,count);if(count>=2)matches.add(example.parentId);
    }
    if(matches.size>1)return {parentId:null,ambiguous:true};
  }
  return {parentId:matches.size===1?[...matches][0]:null,ambiguous:false};
}
function path(nodes:Node[],id:string){return nodePath(nodes,id).map(n=>n.name).join(" › ");}
function applyGroup(tree:Tree,nodes:Node[],group:Group){
  let working=group.category?[...nodes,group.category]:nodes;
  for(const move of group.moves){
    if(!working.some(n=>n.id===move.nodeId)||!working.some(n=>n.id===move.parentId&&n.kind==="category"))throw Error(messages.progressiveClassificationStale);
    working=relocate(working,move.nodeId,move.parentId,undefined,false,rows=>rows);
  }
  assertCandidate(tree,working);
  return working;
}
/** Local, conservative and explicitly opt-in. Prefer an unambiguous existing
 * category; otherwise propose a taxonomy topic only for >=2 still-unclassified
 * links that can move together. No new categories for singletons. */
export async function previewProgressiveClassification(tree:Tree,actorId:string,language:Language):Promise<ProgressivePreview>{
  if(!canProgressivelyClassify(tree,actorId)||!["ar","en","de"].includes(language))throw Error(messages.progressiveClassificationStale);
  const preview:ProgressivePreview={treeId:tree.id,baseline:await baseline(tree),considered:0,remaining:0,groups:[]};
  const other=tree.nodes.filter(n=>n.parentId===null&&isUnclassified(n)&&!n.metaArchived);
  if(other.length!==1){issued.set(preview,JSON.stringify(preview));return preview;}
  const index=externalLinkIndex(tree.nodes),unclassified=other[0];
  const candidates=children(tree.nodes,unclassified.id).filter(n=>importedLeaf(n,tree,index));
  preview.considered=candidates.length;
  const blocked=new Set<string>();
  for(const n of tree.nodes)if(excluded(n))for(const id of descendants(tree.nodes,n.id))blocked.add(id);
  const eligible=tree.nodes.filter(n=>!blocked.has(n.id));
  const examples=noteExamples(tree,eligible,index),buckets=new Map<string,Bucket>(),subgroups=new Map<string,Bucket>();
  function addBucket(key:string,group:Omit<Bucket,"items">,node:Node){
    const bucket=buckets.get(key)??{...group,items:[]};bucket.items.push(node);buckets.set(key,bucket);
  }
  for(const node of candidates.slice(0,limit)){
    // Default titles contain source IDs/URLs, not subject evidence. A
    // user-entered note can still classify a link without a useful title.
    const fallbackTitle=/^https?:\/\//i.test(node.name)||/^YouTube\s+[\w-]{11}$/i.test(node.name)||/^TikTok\s+\d+$/i.test(node.name);
    const evidence=[fallbackTitle?undefined:boundedText(node.name),boundedText(node.description)].filter(Boolean).join(" ");
    if(!evidence)continue;
    const existing=classifySource(evidence,language,eligible,null);
    if(existing.ambiguous)continue;
    const parentId=existing.matched?findPath(tree.nodes,existing.path):null;
    if(existing.matched&&!parentId)continue;
    if(parentId){
      // A repeated, more specific taxonomy topic may deepen an existing
      // broad root. Singletons still go to the clear existing category.
      const suggested=classifySource(evidence,language);
      const root=sourceTopics.find(t=>t.names[language]===suggested.path[0]);
      const parent=tree.nodes.find(n=>n.id===parentId);
      const child=root&&suggested.path.length===2?sourceSubtopics[root.id]?.find(t=>t.names[language]===suggested.path[1]):undefined;
      if(parent?.parentId===null&&root&&child&&names(parent).some(n=>Object.values(root.names).map(canonicalListName).includes(n))&&
        !tree.nodes.some(n=>n.parentId===parentId&&names(n).some(s=>Object.values(child.names).map(canonicalListName).includes(s)))){
        const key=JSON.stringify([parentId,child.id]);
        const group=subgroups.get(key)??{parentId,newParent:parentId,topic:child.names[language],topicNames:child.names,items:[]};
        group.items.push(node);subgroups.set(key,group);continue;
      }
      addBucket("existing:"+parentId,{parentId},node);continue;
    }
    const learned=node.props.find(p=>p.id==="external-source-name")?.value==="Google Drive"?{parentId:null,ambiguous:false}:learnedParent(node.description,examples);
    if(learned.ambiguous)continue;
    if(learned.parentId){addBucket("existing:"+learned.parentId,{parentId:learned.parentId},node);continue;}
    // Do not override ambiguous existing results by inventing duplicate
    // topics. Only create a known taxonomy root with no sibling collision.
    const suggested=classifySource(evidence,language);
    if(!suggested.matched||!suggested.path.length)continue;
    const topic=suggested.path[0],topicNames=sourceTopics.find(t=>t.names[language]===topic)?.names;
    const aliases=Object.values(topicNames??{[language]:topic}).map(canonicalListName);
    if(tree.nodes.some(n=>n.parentId===null&&names(n).some(s=>aliases.includes(s))))continue;
    addBucket("new:"+canonicalListName(topic),{topic,topicNames,newParent:null},node);
  }
  for(const [key,group] of subgroups){
    if(group.items.length>=2)buckets.set("sub:"+key,{...group,parentId:undefined});
    else for(const node of group.items)addBucket("existing:"+group.parentId,{parentId:group.parentId},node);
  }
  let working=tree.nodes;
  for(const group of buckets.values()){
    const category=group.parentId?undefined:(group.items.length>=2?{
      id:crypto.randomUUID(),parentId:group.newParent??null,kind:"category" as const,name:group.topic!,description:"",color:dataColors.node,image:"",props:[],
      order:working.reduce((max,n)=>n.parentId===(group.newParent??null)?Math.max(max,n.order):max,-1)+1,
      dataTranslations:group.topicNames?[{source:group.topic!,values:group.topicNames}]:undefined,
    }:undefined);
    if(!group.parentId&&!category)continue;
    const parentId=group.parentId??category!.id;
    const base=category?[...working,category]:working;
    const namesTaken=new Set(base.filter(n=>n.parentId===parentId).map(n=>canonicalListName(n.name)));
    const moves:Move[]=[];
    for(const node of group.items){
      const canonical=canonicalListName(node.name);if(namesTaken.has(canonical))continue;
      namesTaken.add(canonical);
      moves.push({nodeId:node.id,name:node.name,from:path(tree.nodes,node.id),to:path(base,parentId)+" › "+node.name,parentId});
    }
    if(!moves.length||category&&moves.length<2)continue;
    const candidate:Group={category,moves};
    try{working=applyGroup(tree,working,candidate);preview.groups.push(candidate);}catch{/* invalid level, relation, or property: keep entire group in place */}
  }
  preview.remaining=preview.considered-preview.groups.reduce((sum,g)=>sum+g.moves.length,0);
  issued.set(preview,JSON.stringify(preview));return preview;
}
export async function confirmProgressiveClassification(tree:Tree,actorId:string,preview:ProgressivePreview){
  if(!canProgressivelyClassify(tree,actorId)||issued.get(preview)!==JSON.stringify(preview)||preview.treeId!==tree.id||
    preview.baseline!==await baseline(tree))throw Error(messages.progressiveClassificationStale);
  let nodes=tree.nodes;
  for(const group of preview.groups)nodes=applyGroup(tree,nodes,group);
  issued.delete(preview);
  return nodes;
}
