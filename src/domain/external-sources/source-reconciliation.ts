import { boundedText, externalLinkIndex, externalLinkKeys, identifyExternalLink, type ExternalLink } from "./link-source";
import { children, descendants, type Node, type Tree } from "../trees/model";
import { relocate } from "../trees/node-movement";
import { canonicalListName } from "../trees/unique-list-name";
import { validateTreeCandidate } from "../trees/validate-tree-candidate";

/** Internal connector input, not a general import-file format. Inactive records
 * may only come from authoritative provider evidence, never from an unsuccessful
 * HTTP request, an expired permission, a search-result omission or an unliked item. */
export type SourceRecord = {
  url: string; title?: string; description?: string; author?: string;
} & ({ state: "active" } | {state: "inactive"; proof: "provider-deleted" | "provider-disabled" | "provider-closed"});
export type SourceSnapshot = {
  /** Stable connection/account/collection identity. Never just a provider label. */
  scope: string;
  observedAt: number;
  status: "complete" | "partial" | "failed";
  records: readonly SourceRecord[];
};
/** The connector records this binding only after explicit user-approved import.
 * Existing manual links participate in duplicate prevention but are not managed. */
export type SourceBinding = {
  treeId: string; scope: string; nodeId: string; key: string; linkPropertyId: string;
  observedAt: number;
};
export type ArchiveReceipt = SourceBinding & {
  archiveId: string; previousParentId: string | null; previousBeforeId?: string;
  previousIndex: number;
};
type Move = { nodeId: string; name: string; parentId: string | null; beforeId?: string; receipt: ArchiveReceipt };
export type ReconciliationIssue = { key: string; reason: "invalidRecord" | "conflictingRecord" | "unmanaged" | "staleObservation" | "ambiguousBinding" | "changedLink" | "archiveUnavailable" | "notLeaf" | "nameCollision" | "invalidMove" | "restoreUnavailable" };
export type ArchivePreview = {
  treeId: string; baseline: string; mode: "archive" | "restore";
  moves: Move[]; additions: ExternalLink[]; duplicates: string[]; alreadyArchived: string[];
  /** Newer positive observations of exact already-bound nodes, for the source-state ledger. */
  observedBindings: SourceBinding[];
  issues: ReconciliationIssue[];
};
const proofValues = new Set(["provider-deleted", "provider-disabled", "provider-closed"]);
// This is an in-memory owned-tree preview, not a server authorization token.
const issuedPreviews=new WeakMap<ArchivePreview,string>();
function issued(preview:ArchivePreview){
  issuedPreviews.set(preview,JSON.stringify(preview));
  return preview;
}
const validTime = (time:number)=>Number.isSafeInteger(time)&&time>=0;

async function baseline(tree:Tree) {
  // Detect unsaved local edits as well as a server revision change. The preview
  // retains only the SHA-256 digest, not a redundant copy of private tree data.
  const bytes=new TextEncoder().encode(JSON.stringify([tree.id,tree.owner,tree.version,tree.type,tree.visibility,tree.pending,tree.name,tree.nodes,tree.propertyDefinitions,tree.nodeLevels,tree.relationTypes]));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
}
function validateCandidate(tree:Tree,nodes:Node[]) {
  // Reuse the editor's complete structure, rank, relationship, property and
  // sibling uniqueness validation. Never rewrite content as a side effect.
  validateTreeCandidate({nodes,baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
  return nodes;
}
function moveCandidate(tree:Tree,nodes:Node[],move:Move) {
  // All fields but parent and sibling order are retained by normal relocation.
  return validateCandidate(tree,relocate(nodes,move.nodeId,move.parentId,move.beforeId,false,rows=>rows));
}
function collision(nodes:Node[],node:Node,parentId:string|null) {
  return children(nodes,parentId).some(n=>n.id!==node.id&&!n.shortcutTo&&canonicalListName(n.name)===canonicalListName(node.name));
}
function bindingLink(node:Node,binding:SourceBinding) {
  const keys=externalLinkKeys(node,binding.linkPropertyId);
  return !!binding.linkPropertyId&&keys.size===1&&keys.has(binding.key);
}
async function emptyPreview(tree:Tree,mode:ArchivePreview["mode"]):Promise<ArchivePreview> {
  return {treeId:tree.id,baseline:await baseline(tree),mode,moves:[],additions:[],duplicates:[],alreadyArchived:[],observedBindings:[],issues:[]};
}

/** Make a read-only reconciliation proposal for an already authorized snapshot.
 * Positive records may be previewed even on a partial scan; archiving must wait
 * for a complete successful scan AND explicit, recent provider status evidence.
 * Omitting a URL or returning zero rows is never evidence of deletion. */
export async function previewExternalSync(tree:Tree,snapshot:SourceSnapshot,bindings:readonly SourceBinding[],archiveId:string|null):Promise<ArchivePreview> {
  const preview=await emptyPreview(tree,"archive");
  if(snapshot.status==="failed")return issued(preview);
  if(!snapshot.scope||!validTime(snapshot.observedAt)||!(snapshot.status==="complete"||snapshot.status==="partial"))throw Error("invalid_source_snapshot");
  const archive=tree.nodes.find(n=>n.id===archiveId&&n.kind==="category"&&!n.shortcutTo);
  const archived=archive?descendants(tree.nodes,archive.id):new Set<string>();
  const index=externalLinkIndex(tree.nodes);
  const observed=new Map<string,{record:SourceRecord;link:ExternalLink}>();
  const conflicts=new Set<string>();
  for(const record of snapshot.records){
    const link=typeof record.url==="string"?identifyExternalLink(record.url):undefined;
    if(!link||!(record.state==="active"||record.state==="inactive"&&proofValues.has(record.proof))){
      const key=link?.key??"";preview.issues.push({key,reason:"invalidRecord"});if(key)conflicts.add(key);continue;
    }
    const previous=observed.get(link.key);
    if(previous&&previous.record.state!==record.state){conflicts.add(link.key);preview.issues.push({key:link.key,reason:"conflictingRecord"});}
    else if(!previous)observed.set(link.key,{record,link});
  }
  // An inconsistent snapshot is not complete enough for any archive operation.
  const archiveAllowed=snapshot.status==="complete"&&!preview.issues.length;
  const bindingIndex=new Map<string,SourceBinding[]>();
  for(const b of bindings)if(b.treeId===tree.id&&b.scope===snapshot.scope){
    const group=bindingIndex.get(b.key)??[];group.push(b);bindingIndex.set(b.key,group);
  }
  let working=tree.nodes;
  for(const [key,{record,link}] of observed){
    if(conflicts.has(key))continue;
    const matches=index.get(key)??[];
    if(record.state==="active"){
      if(matches.length){
        preview.duplicates.push(key);
        if(matches.some(n=>archived.has(n.id)))preview.alreadyArchived.push(key);
        const bound=bindingIndex.get(key)??[];
        if(matches.length===1&&bound.length===1&&bound[0].nodeId===matches[0].id&&bindingLink(matches[0],bound[0])&&
          validTime(bound[0].observedAt)&&snapshot.observedAt>bound[0].observedAt)
          preview.observedBindings.push({...bound[0],observedAt:snapshot.observedAt});
        continue;
      }
      // Do not ingest a separate imported node if a known managed binding was
      // locally changed or removed; the user decides how to redress it.
      if(bindingIndex.has(key)){preview.issues.push({key,reason:"changedLink"});continue;}
      preview.additions.push({...link,title:boundedText(record.title),description:boundedText(record.description),author:boundedText(record.author)});
      continue;
    }
    if(!archiveAllowed)continue;
    const candidates=bindingIndex.get(key)??[];
    if(!candidates.length){if(matches.length)preview.issues.push({key,reason:"unmanaged"});continue;}
    if(candidates.length!==1||matches.length>1){preview.issues.push({key,reason:"ambiguousBinding"});continue;}
    const binding=candidates[0],node=working.find(n=>n.id===binding.nodeId);
    if(!validTime(binding.observedAt)||snapshot.observedAt<=binding.observedAt){preview.issues.push({key,reason:"staleObservation"});continue;}
    if(!node||!bindingLink(node,binding)||matches[0]?.id!==node.id){preview.issues.push({key,reason:"changedLink"});continue;}
    // Never move a subtree, shortcut, or classification node because a source
    // item has gone away. Keep all manual additions intact.
    if(node.kind!=="item"||node.shortcutTo||children(working,node.id).length){preview.issues.push({key,reason:"notLeaf"});continue;}
    if(!archive){preview.issues.push({key,reason:"archiveUnavailable"});continue;}
    if(archived.has(node.id)){preview.alreadyArchived.push(key);continue;}
    if(collision(working,node,archive.id)){preview.issues.push({key,reason:"nameCollision"});continue;}
    const siblings=children(tree.nodes,node.parentId),previousIndex=siblings.findIndex(n=>n.id===node.id);
    const receipt:ArchiveReceipt={...binding,observedAt:snapshot.observedAt,archiveId:archive.id,previousParentId:node.parentId,previousBeforeId:siblings[previousIndex+1]?.id,previousIndex};
    const move:Move={nodeId:node.id,name:node.name,parentId:archive.id,receipt};
    try{working=moveCandidate(tree,working,move);preview.moves.push(move);}
    catch{preview.issues.push({key,reason:"invalidMove"});}
  }
  return issued(preview);
}

/** Reversal is proposed separately against the present tree. If the previous
 * parent vanished or is no longer suitable, do not silently restore elsewhere. */
export async function previewExternalRestore(tree:Tree,receipts:readonly ArchiveReceipt[]):Promise<ArchivePreview>{
  const preview=await emptyPreview(tree,"restore");
  let working=tree.nodes;
  const counts=new Map<string,number>();
  for(const receipt of receipts)counts.set(receipt.nodeId,(counts.get(receipt.nodeId)??0)+1);
  for(const receipt of [...receipts].sort((a,b)=>a.previousIndex-b.previousIndex)){
    const {key,nodeId,archiveId,previousParentId,previousBeforeId,previousIndex}=receipt;
    const node=working.find(n=>n.id===nodeId);
    if(counts.get(nodeId)!==1||receipt.treeId!==tree.id||!validTime(previousIndex)||!node||node.parentId!==archiveId||!bindingLink(node,receipt)||
       node.kind!=="item"||node.shortcutTo||children(working,nodeId).length||previousParentId===archiveId||
       (previousParentId!==null&&!working.some(n=>n.id===previousParentId&&!n.shortcutTo))){preview.issues.push({key,reason:"restoreUnavailable"});continue;}
    if(collision(working,node,previousParentId)){preview.issues.push({key,reason:"nameCollision"});continue;}
    const siblings=children(working,previousParentId);
    const beforeId=siblings.find(n=>n.id===previousBeforeId)?.id??siblings[Math.max(0,previousIndex)]?.id;
    const move:Move={nodeId,name:node.name,parentId:previousParentId,beforeId,receipt};
    try{working=moveCandidate(tree,working,move);preview.moves.push(move);}
    catch{preview.issues.push({key,reason:"invalidMove"});}
  }
  return issued(preview);
}

/** Only approved actions from this locally generated, unchanged preview are
 * returned. Caller uses the normal owned-tree commit (and its revision check),
 * and stores archive receipts alongside its source bindings. No IO here. */
export async function applyExternalSyncMoves(tree:Tree,preview:ArchivePreview,approvedNodeIds:readonly string[]) {
  if(issuedPreviews.get(preview)!==JSON.stringify(preview))throw Error("invalid_source_preview");
  if(tree.id!==preview.treeId||await baseline(tree)!==preview.baseline)throw Error("stale_source_preview");
  const approved=new Set(approvedNodeIds);
  if(approved.size!==approvedNodeIds.length||[...approved].some(id=>!preview.moves.some(m=>m.nodeId===id)))throw Error("invalid_source_approval");
  let nodes=tree.nodes;
  const receipts:ArchiveReceipt[]=[];
  for(const move of preview.moves){
    if(!approved.has(move.nodeId))continue;
    // A restore preview can include other proposed moves which the user did not
    // select. If its before-sibling was one of those, use the saved ordinal in
    // the same parent rather than silently switching destination.
    const beforeId=preview.mode==="restore"&&move.beforeId&&!children(nodes,move.parentId).some(n=>n.id===move.beforeId)
      ?children(nodes,move.parentId)[move.receipt.previousIndex]?.id:move.beforeId;
    nodes=moveCandidate(tree,nodes,{...move,beforeId});receipts.push(move.receipt);
  }
  return {nodes,receipts};
}
