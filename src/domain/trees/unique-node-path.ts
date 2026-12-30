import type {Node} from "./model";
import {canonicalListName,newDuplicateListName} from "./unique-list-name";
import {messages} from "../../shared/i18n/translations";

/** Existing collisions may remain unchanged; only new collisions are rejected.
 * Shortcuts are references, not independent path-matchable nodes. */
export function validateSiblingNames(current:readonly Node[],baseline:readonly Node[]=[]){
  const groups=(nodes:readonly Node[])=>{
    const result=new Map<string|null,Node[]>();
    for(const n of nodes)if(!n.shortcutTo){
      const group=result.get(n.parentId)??[];
      group.push(n);result.set(n.parentId,group);
    }
    return result;
  };
  const old=groups(baseline);
  for(const [parent,nodes] of groups(current))
    if(newDuplicateListName(nodes,old.get(parent)))throw Error(messages.duplicateSiblingName);
}

/** Match a path, never a leaf name alone or an internal identifier. */
export function canonicalNodePath(path:string){
  return path.split("›").map(canonicalListName).join(" › ");
}
