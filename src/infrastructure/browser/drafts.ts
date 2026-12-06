import type { Tree } from "../../domain/trees/model";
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
    r.onupgradeneeded = () =>
      r.result.createObjectStore("drafts", { keyPath: "key" });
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
export const draftKey = (owner: string, treeId: string) => owner + ":" + treeId;
export const saveDraft = (owner: string, tree: Tree) =>
  transact("readwrite", (s) =>
    s.put({
      key: draftKey(owner, tree.id),
      owner,
      treeId: tree.id,
      updated: Date.now(),
      baseVersion: tree.version,
      tree,
    } satisfies Draft),
  );
export const removeDraft = (owner: string, treeId: string) =>
  transact("readwrite", (s) => s.delete(draftKey(owner, treeId)));
export async function listDrafts(owner: string) {
  return (await transact<Draft[]>("readonly", (s) => s.getAll()))
    .filter((d) => d.owner === owner)
    .sort((a, b) => b.updated - a.updated);
}

export const canRestoreDraft = (draft: Draft, fresh: Tree, owner: string) =>
  draft.owner === owner &&
  fresh.owner === owner &&
  fresh.id === draft.treeId &&
  fresh.version === draft.baseVersion &&
  fresh.metaSnapshot === draft.tree.metaSnapshot;
