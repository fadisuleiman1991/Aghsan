import {canProgressivelyClassify} from "./progressive-classification";
import {children,descendants,nodePath,type Node,type Tree} from "../trees/model";
import {externalLinkIndex,externalLinkKeys} from "./link-source";
import {relocate} from "../trees/node-movement";
import {canonicalListName} from "../trees/unique-list-name";
import {validateTreeCandidate} from "../trees/validate-tree-candidate";
import {catalog,messages,sourceArchiveAliases} from "../../shared/i18n/translations";
import {dataColors} from "../../shared/theme/colors";
import type {Language} from "../../shared/i18n/locales";

const archiveNames=new Set(sourceArchiveAliases.map(canonicalListName));
const names=(node:Node)=>[node.name,...(node.dataTranslations??[]).filter(t=>t.source===node.name).flatMap(t=>Object.values(t.values))].map(canonicalListName);
const isArchive=(node:Node)=>names(node).some(name=>archiveNames.has(name));
const path=(tree:Tree,id:string)=>nodePath(tree.nodes,id).map(node=>node.name).join(" › ");
export type DuplicateRecord={id:string;path:string;archived:boolean;keeper:boolean;eligible:boolean};
export type DuplicateGroup={key:string;records:DuplicateRecord[]};
export type DuplicateArchiveScan={treeId:string;baseline:string;groups:DuplicateGroup[]};
export type DuplicateArchivePreview={treeId:string;baseline:string;key:string;keeperId:string;archive:Node;createArchive:boolean;moves:{id:string;from:string;to:string}[]};

const issuedScans=new WeakMap<DuplicateArchiveScan,string>();
const issuedPreviews=new WeakMap<DuplicateArchivePreview,string>();
async function baseline(tree:Tree){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([
    tree.id,tree.owner,tree.visibility,tree.pending,tree.type,tree.folder,tree.version,tree.nodes,tree.propertyDefinitions,tree.nodeLevels,tree.relationTypes,tree.metaSnapshot,
  ])))),n=>n.toString(16).padStart(2,"0")).join("");
}
export const canArchiveDuplicateLinks=canProgressivelyClassify;
function assertTree(tree:Tree,actor:string){
  if(!canArchiveDuplicateLinks(tree,actor))throw Error(messages.duplicateArchiveStale);
}
function inArchive(tree:Tree){
  const archive=new Set<string>();
  for(const node of tree.nodes)if(node.metaArchived||isArchive(node)){
    // Only category roots are considered an existing destination, but any
    // archived subtree must be excluded from moving or selecting a keeper.
    for(const id of descendants(tree.nodes,node.id))archive.add(id);
  }
  return archive;
}
function primaryKey(node:Node,key:string){
  const fields=node.props.filter(p=>p.id==="external-source-url");
  if(fields.length!==1||fields[0].children.length||fields[0].values&&fields[0].values.length>1)return false;
  const keys=externalLinkKeys(node,"external-source-url");
  return keys.size===1&&keys.has(key);
}
function groupsFor(tree:Tree):DuplicateGroup[]{
  const archive=inArchive(tree);
  const groups:DuplicateGroup[]=[];
  for(const [key,nodes] of externalLinkIndex(tree.nodes)){
    if(nodes.length<2)continue;
    const records=nodes.map(node=>{
      const archived=archive.has(node.id);
      const keeper=!archived&&node.kind==="item"&&!node.shortcutTo&&primaryKey(node,key);
      return {id:node.id,path:path(tree,node.id),archived,keeper,
        eligible:keeper&&!children(tree.nodes,node.id).length&&externalLinkKeys(node).size===1};
    });
    groups.push({key,records});
  }
  return groups;
}
export async function scanDuplicateLinks(tree:Tree,actor:string):Promise<DuplicateArchiveScan>{
  assertTree(tree,actor);
  const scan={treeId:tree.id,baseline:await baseline(tree),groups:groupsFor(tree)};
  issuedScans.set(scan,JSON.stringify(scan));
  return scan;
}
function archiveTarget(tree:Tree,language:Language):{archive:Node;createArchive:boolean}{
  const roots=tree.nodes.filter(node=>node.parentId===null&&isArchive(node));
  if(roots.length!==0){
    if(roots.length!==1||roots[0].kind!=="category"||roots[0].shortcutTo||roots[0].metaArchived)throw Error(messages.duplicateArchiveTargetConflict);
    return {archive:roots[0],createArchive:false};
  }
  const label=catalog.duplicateArchiveName[language];
  return {archive:{id:crypto.randomUUID(),parentId:null,kind:"category",name:label,description:"",color:dataColors.node,image:"",props:[],
    order:children(tree.nodes,null).reduce((max,node)=>Math.max(max,node.order),-1)+1,dataTranslations:[{source:label,values:catalog.duplicateArchiveName}]},createArchive:true};
}
function apply(tree:Tree,preview:DuplicateArchivePreview):Node[]{
  let nodes=preview.createArchive?[...tree.nodes,preview.archive]:tree.nodes;
  for(const move of preview.moves){
    const node=nodes.find(node=>node.id===move.id);
    if(!node||node.kind!=="item"||node.shortcutTo||children(nodes,node.id).length)throw Error(messages.duplicateArchiveStale);
    // No collision with any sibling, even a shortcut. Never rename an item,
    // overwrite or merge it, or move an entire subtree.
    if(children(nodes,preview.archive.id).some(child=>child.id!==node.id&&canonicalListName(child.name)===canonicalListName(node.name)))throw Error(messages.duplicateArchiveNameConflict);
    nodes=relocate(nodes,node.id,preview.archive.id,undefined,false,rows=>rows);
  }
  validateTreeCandidate({nodes,definitions:tree.propertyDefinitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,
    baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
  return nodes;
}
export async function previewDuplicateArchive(tree:Tree,actor:string,scan:DuplicateArchiveScan,key:string,keeperId:string,selectedIds:string[],language:Language):Promise<DuplicateArchivePreview>{
  assertTree(tree,actor);
  if(scan.treeId!==tree.id||issuedScans.get(scan)!==JSON.stringify(scan)||scan.baseline!==await baseline(tree)||!["ar","en","de"].includes(language))throw Error(messages.duplicateArchiveStale);
  const group=scan.groups.find(group=>group.key===key);
  if(!group?.records.some(record=>record.id===keeperId&&record.keeper)||!selectedIds.length||selectedIds.length>100||new Set(selectedIds).size!==selectedIds.length||
    selectedIds.some(id=>id===keeperId||!group.records.some(record=>record.id===id&&record.eligible)))throw Error(messages.duplicateArchiveSelection);
  const {archive,createArchive}=archiveTarget(tree,language);
  const preview:DuplicateArchivePreview={treeId:tree.id,baseline:scan.baseline,key,keeperId,archive,createArchive,
    moves:selectedIds.map(id=>({id,from:path(tree,id),to:archive.name+" › "+tree.nodes.find(node=>node.id===id)!.name}))};
  apply(tree,preview);
  issuedPreviews.set(preview,JSON.stringify(preview));
  return preview;
}
export async function confirmDuplicateArchive(tree:Tree,actor:string,preview:DuplicateArchivePreview){
  assertTree(tree,actor);
  if(preview.treeId!==tree.id||issuedPreviews.get(preview)!==JSON.stringify(preview)||preview.baseline!==await baseline(tree))throw Error(messages.duplicateArchiveStale);
  const nodes=apply(tree,preview);
  issuedPreviews.delete(preview);
  return nodes;
}
