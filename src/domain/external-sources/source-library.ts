import { identifyExternalLink,boundedText,type ExternalLink } from "./link-source";
import { validSemanticPath } from "./semantic-classification";
import { canonicalListName } from "../trees/unique-list-name";
import { catalog,messages } from "../../shared/i18n/translations";
import { flatten,type Node,type Tree } from "../trees/model";
import { inferDefinitions,mergePropertySchemas,type PropertyDefinition } from "../properties/tree-properties";
import type { LocalizedLibraryName } from "../library/localized-library-name";

export const externalFolderNames=catalog.sourceLibraryRootName;
export const externalFolderPreference="internal:external-source-folder";
export const maxSourcesPerImport=8;
export function isExternalFolder(folder:{name:string;parent?:string|null;archived?:boolean|number;localizedName?:LocalizedLibraryName}) {
  if(folder.parent||folder.archived)return false;
  const exact=Object.values(externalFolderNames).map(canonicalListName);
  return [folder.name,...(folder.localizedName?.source===folder.name?Object.values(folder.localizedName.variants):[])].some(n=>exact.includes(canonicalListName(n)));
}
export function sourceGroups(values:unknown) {
  if(!Array.isArray(values)||!values.length||values.length>100)throw Error(messages.externalLinksInvalid);
  const groups=new Map<string,ExternalLink[]>();
  for(const entry of values){
    const link=entry&&typeof entry.url==="string"?identifyExternalLink(entry.url):undefined;
    if(!link)throw Error(messages.externalLinksInvalid);
    const source=link.source.replace(/^www\./i,"");
    if(source.length>200)throw Error(messages.externalLinksInvalid);
    const list=groups.get(source)??[];
    list.push({...link,title:boundedText(entry.title),description:boundedText(entry.description),author:boundedText(entry.author),folderPath:link.source==="Google Drive"?boundedText(entry.folderPath):undefined,semanticPath:validSemanticPath(entry.semanticPath)?entry.semanticPath:undefined});
    groups.set(source,list);
  }
  if(groups.size>maxSourcesPerImport)throw Error(messages.sourceLibraryLimit);
  return groups;
}


/** Source imports are append-only. Reuse an unambiguous, non-shortcut category
 * by its full path; never merge item values or replace an existing category.
 * The same schema merger, sibling identity and tree validation used by regular
 * imports apply here, independently of any UI feature module. */
export function appendSourcePackage(tree:Tree,incoming:Node[],definitions:PropertyDefinition[]){
  const merged=mergePropertySchemas(tree.propertyDefinitions??inferDefinitions(tree.nodes),definitions,incoming);
  const nodes=[...tree.nodes],byParent=new Map<string|null,Node[]>();
  const idMap=new Map<string,string>(),changedParents=new Set<string|null>();
  for(const node of nodes){
    const group=byParent.get(node.parentId)??[];
    group.push(node);byParent.set(node.parentId,group);
  }
  for(const {node} of flatten(merged.nodes)){
    const parent=node.parentId?idMap.get(node.parentId):null;
    if(parent===undefined)throw Error(messages.parentNotFound);
    const siblings=byParent.get(parent)??[];
    const matches=siblings.filter(sibling=>canonicalListName(sibling.name)===canonicalListName(node.name));
    if(matches.length){
      if(matches.length!==1||node.kind!=="category"||matches[0].kind!=="category"||matches[0].shortcutTo)throw Error(messages.duplicateSiblingName);
      idMap.set(node.id,matches[0].id);
      continue;
    }
    const created={...node,id:crypto.randomUUID(),parentId:parent,order:siblings.length};
    nodes.push(created);siblings.push(created);byParent.set(parent,siblings);
    changedParents.add(parent);idMap.set(node.id,created.id);
  }
  const order=new Map<string,number>();
  for(const parent of changedParents){
    const siblings=[...byParent.get(parent)!].sort((a,b)=>a.order-b.order);
    if(!siblings.some(node=>node.preserveSiblingOrder))siblings.sort((a,b)=>Number(a.kind==="item")-Number(b.kind==="item"));
    siblings.forEach((node,index)=>order.set(node.id,index));
  }
  return {nodes:nodes.map(node=>order.has(node.id)?{...node,order:order.get(node.id)!}:node),propertyDefinitions:merged.propertyDefinitions};
}
