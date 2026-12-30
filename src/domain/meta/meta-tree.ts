import { messages } from "../../shared/i18n/translations";
import { validatePropertyLevels, validateRequiredPropertyChanges } from "../properties/property-applicability";
import { normalizeProperties, validateDefinitions, type PropertyDefinition } from "../properties/tree-properties";
import { validateNodes, type Node, type Tree } from "../trees/model";

export const metaTreeId = (owner: string) => "meta_" + owner;
export const isMetaTree = (tree: Pick<Tree, "id"> | null | undefined) =>
  !!tree?.id?.startsWith("meta_");

// A real tree is a leaf in the library, even though its own content has children.
export function validateMetaNodes(input: unknown): Node[] {
  const nodes = validateNodes(input);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    if (n.parentId && byId.get(n.parentId)?.kind !== "category")
      throw Error(messages.foldersAndTreesCanOnlyBePlaced);
    const resource = n.metaSource || n.id;
    if (
      (resource.startsWith("folder:") && n.kind !== "category") ||
      (resource.startsWith("tree:") && n.kind !== "item")
    )
      throw Error(messages.theKindOfAnExistingFolderOr);
  }
  return nodes;
}
/** Ordinary library properties are personal row annotations, not the underlying
 * tree's data or schema. Inbound collaboration rows never receive defaults
 * or values, and cannot participate in required-property validation. */
export function validateMetaProperties(
  nodes: Node[], definitions: unknown, baseline: Node[] = [], priorDefinitions?: PropertyDefinition[],
) {
  const propertyDefinitions = validateDefinitions(definitions, priorDefinitions);
  validatePropertyLevels(propertyDefinitions);
  const own = nodes.filter(node => !node.id.startsWith("shared:"));
  if (own.some(node => node.shortcutTo || (node.levelId && node.levelId !== node.kind)))
    throw Error(messages.invalidOperation);
  const clean = normalizeProperties(own, propertyDefinitions);
  validateRequiredPropertyChanges(clean, baseline.filter(node => !node.id.startsWith("shared:")), propertyDefinitions);
  const byId = new Map(clean.map(node => [node.id,node]));
  return { propertyDefinitions, nodes: nodes.map(node => byId.get(node.id) ?? node) };
}
/** Count each represented tree once, including its categories and shortcuts.
 * A folder's own library row is not a content node. Unknown leaf counts
 * propagate as unknown; zero is reserved for genuinely empty trees/folders.
 * Iterative accumulation is safe for deep or malformed draft hierarchies. */
export function libraryContentCounts(nodes:readonly Node[]):ReadonlyMap<string,number|undefined>{
  const byId=new Map(nodes.map(node=>[node.id,node]));
  const counts=new Map<string,number|undefined>(),pending=new Map<string,number>(),leaves:string[]=[];
  for(const n of byId.values()){
    const valid=Number.isSafeInteger(n.metaNodeCount)&&n.metaNodeCount!>=0;
    counts.set(n.id,n.kind==="category"?0:valid?n.metaNodeCount:!n.id.startsWith("tree:")&&!n.id.startsWith("shared:")&&!n.metaSource?0:undefined);
    pending.set(n.id,0);
  }
  for(const n of byId.values())if(n.parentId&&n.parentId!==n.id&&byId.has(n.parentId))pending.set(n.parentId,pending.get(n.parentId)!+1);
  for(const [id,count] of pending)if(count===0)leaves.push(id);
  const completed=new Set<string>();
  while(leaves.length){
    const id=leaves.pop()!,parent=byId.get(id)!.parentId;
    completed.add(id);
    if(!parent||parent===id||!counts.has(parent))continue;
    const a=counts.get(parent),b=counts.get(id);
    counts.set(parent,a===undefined||b===undefined?undefined:a+b);
    const remaining=pending.get(parent)!-1;pending.set(parent,remaining);
    if(remaining===0)leaves.push(parent);
  }
  for(const id of byId.keys())if(!completed.has(id))counts.set(id,undefined);
  return counts;
}
