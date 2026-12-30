import { draftLifecycleLimit } from "../domain/drafts/lifecycle";
import { archivedLibraryFolders, treeArchivedInLibrary } from "../domain/library/archive-state";
import { db } from "../infrastructure/cloudflare/server";
import { messages } from "../shared/i18n/translations";

/** Insert before the actual hard deletion, within the same atomic batch and
 * operation guard. A missing/foreign tree can never acquire a receipt. */
export function recordTreeDeletion(owner: string, treeId: string, guard?: { sql: string; binds: string[] }) {
  return db().prepare(
    "INSERT OR IGNORE INTO draft_tree_deletions(owner,tree_id) SELECT owner,id FROM trees WHERE owner=? AND id=?" +
      (guard ? " AND " + guard.sql : ""),
  ).bind(owner, treeId, ...(guard?.binds ?? []));
}

const validIds = (input: unknown): input is string[] => Array.isArray(input) &&
  input.length <= draftLifecycleLimit && input.every(id => typeof id === "string" && id.length > 0 && id.length <= 150);
const placeholders = (ids: string[]) => ids.length ? ids.map(() => "?").join(",") : "NULL";
/** Read just the requested IDs for the authenticated owner. No distinction is
 * exposed between a never-existing tree, a foreign tree, and legacy absence
 * without a receipt. No tree content or local draft payload crosses this API. */
export async function readDraftLifecycle(owner: string, input: { treeIds?: unknown; typeIds?: unknown }) {
  if (!validIds(input.treeIds) || !validIds(input.typeIds) || input.treeIds.length + input.typeIds.length > draftLifecycleLimit)
    throw Error(messages.invalidOperation);
  const treeIds = [...new Set(input.treeIds)], typeIds = [...new Set(input.typeIds)];
  const database = db();
  const [trees, folders, receipts, types] = await database.batch([
    database.prepare(`SELECT id,folder,archived FROM trees WHERE owner=? AND id IN (${placeholders(treeIds)})`).bind(owner, ...treeIds),
    database.prepare("SELECT id,parent,archived FROM folders WHERE owner=?").bind(owner),
    database.prepare(`SELECT tree_id FROM draft_tree_deletions WHERE owner=? AND tree_id IN (${placeholders(treeIds)})`).bind(owner, ...treeIds),
    database.prepare(`SELECT id FROM tree_types WHERE owner=? AND id IN (${placeholders(typeIds)})`).bind(owner, ...typeIds),
  ]);
  const hidden = archivedLibraryFolders(folders.results as { id: string; parent: string | null; archived?: number }[]);
  const current = new Map((trees.results as { id: string; folder: string | null; archived?: number }[]).map(tree => [tree.id, tree]));
  const deleted = new Set((receipts.results as { tree_id: string }[]).map(receipt => receipt.tree_id));
  const ownTypes = new Set((types.results as { id: string }[]).map(type => type.id));
  return {
    owner,
    trees: treeIds.map(id => {
      const tree = current.get(id);
      return { id, state: tree ? (treeArchivedInLibrary(tree, hidden) ? "archived" : "active") : deleted.has(id) ? "deleted" : "unavailable" };
    }),
    types: typeIds.map(id => ({ id, state: ownTypes.has(id) ? "active" : "unavailable" })),
  };
}
