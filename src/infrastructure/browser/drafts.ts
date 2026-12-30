import { isMetaTree } from "../../domain/meta/meta-tree";
import type { Node, Tree } from "../../domain/trees/model";
export type Draft = {
  key: string;
  owner: string;
  treeId: string;
  updated: number;
  baseVersion: number;
  tree: Tree;
};
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("aghsan-drafts", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("drafts", { keyPath: "key" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function transact<T>(
  mode: IDBTransactionMode,
  operation: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", mode),
        r = operation(tx.objectStore("drafts"));
      tx.oncomplete = () => resolve(r.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
/** Collaboration rows and grants are server-derived, not draftable edits.
 * Avoid persisting inbound titles/owners/counts in device recovery drafts. */
function recoveryTree(tree: Tree): Tree {
  if (!isMetaTree(tree)) return tree;
  return { ...tree, nodes: tree.nodes.filter(node=>!node.id.startsWith("shared:"))
    .map(node=>{const {metaPermissionGiven,metaPermissionReceived,...own}=node;return own;}) };
}

/** A local library draft contains owned staged rows only. A changed inbound
 * grant is not part of the own-library fingerprint, so the current authorized
 * server projection must replace all historical inbound/permission metadata. */
export function restoreLibraryDraftRows(fresh: Tree, staged: readonly Node[]): Node[] {
  const originals=new Map(fresh.nodes.filter(node=>!node.id.startsWith("shared:")).map(node=>[node.id,node]));
  const owned=staged.filter(node=>!node.id.startsWith("shared:")).map(node=>{
    const current=originals.get(node.id);
    const source=current??(node.metaSource?originals.get(node.metaSource):undefined);
    let metaSummary=source?.metaSummary;
    if(!current&&metaSummary){
      const {metaTreeId,metaUpdated,metaVersion,metaOwnerName,...summary}=metaSummary;
      metaSummary=summary;
    }
    return {...node,metaPermissionGiven:current?.metaPermissionGiven,metaPermissionReceived:undefined,
      metaNodeCount:node.kind==="item"?(source?source.metaNodeCount:0):undefined,
      metaSummary:node.kind==="item"?metaSummary:undefined};
  });
  return [...owned,...fresh.nodes.filter(node=>node.id.startsWith("shared:"))];
}
export const draftKey = (owner: string, treeId: string) => owner + ":" + treeId;
export const saveDraft = (owner: string, tree: Tree) =>
  transact("readwrite", (s) =>
    s.put({
      key: draftKey(owner, tree.id),
      owner,
      treeId: tree.id,
      updated: Date.now(),
      baseVersion: tree.version,
      tree: recoveryTree(tree),
    } satisfies Draft),
  );
export const removeDraft = (owner: string, treeId: string) =>
  transact("readwrite", (s) => s.delete(draftKey(owner, treeId)));
export async function listDrafts(owner: string) {
  return (await transact<Draft[]>("readonly", (s) => s.getAll()))
    .filter((d) => d.owner === owner)
    .map(d=>isMetaTree(d.tree)?{...d,tree:recoveryTree(d.tree)}:d)
    .sort((a, b) => b.updated - a.updated);
}

export const canRestoreDraft = (draft: Draft, fresh: Tree, owner: string) =>
  draft.owner === owner &&
  fresh.owner === owner &&
  fresh.id === draft.treeId &&
  fresh.version === draft.baseVersion &&
  fresh.metaSnapshot === draft.tree.metaSnapshot;
