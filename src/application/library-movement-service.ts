import { messages } from "../shared/i18n/translations";
import { db } from "../infrastructure/cloudflare/server";
import { libraryNodes, validateLibraryMovement } from "../domain/library/library-movement";
import { branchMove, relocate } from "../domain/trees/node-movement";
export async function changeLibrary(owner: string, command: any) {
  await db()
    .prepare("INSERT OR IGNORE INTO library_state(owner,revision) VALUES (?,0)")
    .bind(owner)
    .run();
  const state = await db().batch<any>([
    db()
      .prepare("SELECT * FROM folders WHERE owner=? ORDER BY sort_order,id")
      .bind(owner),
    db()
      .prepare(
        "SELECT t.id,t.owner,t.version,t.name,CASE WHEN t.owner=? THEN t.folder ELSE p.folder END AS folder,t.visibility FROM trees t LEFT JOIN shared_tree_placements p ON p.tree_id=t.id AND p.owner=? WHERE t.owner=? OR t.visibility='public' ORDER BY t.updated DESC",
      )
      .bind(owner, owner, owner),
    db()
      .prepare("SELECT revision FROM library_state WHERE owner=?")
      .bind(owner),
    db()
      .prepare(
        "SELECT value FROM user_preferences WHERE owner=? AND key='account:libraryOrder'",
      )
      .bind(owner),
  ]);
  const revision = state[2].results[0].revision;
  if (command.libraryVersion !== revision) return { conflict: true };
  const folders = state[0].results,
    trees = state[1].results;
  const nodes = libraryNodes(
    folders,
    trees,
    JSON.parse(state[3].results[0]?.value || "{}"),
  );
  if (typeof command.id !== "string" || !nodes.some((n) => n.id === command.id))
    throw Error(messages.itemNotFound);
  const modes = [
    "indent",
    "indentOnly",
    "outdent",
    "outdentMerge",
    "outdentOnly",
  ];
  const next = command.mode
    ? modes.includes(command.mode)
      ? branchMove(nodes, command.id, command.mode)
      : (() => {
          throw Error(messages.invalidOperation);
        })()
    : relocate(nodes, command.id, command.parent ?? null, command.before);
  validateLibraryMovement(next);
  const changedTrees = next
    .filter(
      (n) =>
        n.kind === "item" &&
        nodes.find((x) => x.id === n.id)?.parentId !== n.parentId,
    )
    .map((n) => trees.find((t: any) => "tree:" + t.id === n.id))
    .filter((t: any) => t.owner === owner);
  if (changedTrees.some((t: any) => command.treeVersions?.[t.id] !== t.version))
    return { conflict: true };
  const token = crypto.randomUUID(),
    guard =
      "EXISTS (SELECT 1 FROM library_state WHERE owner=? AND operation=?)";
  const versionGuard =
    "NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN trees t ON t.id=json_extract(j.value,'$.id') WHERE t.id IS NULL OR t.owner<>? OR t.version<>json_extract(j.value,'$.version'))";
  const statements = [
    db()
      .prepare(
        "UPDATE library_state SET revision=revision+1,operation=? WHERE owner=? AND revision=?" +
          (versionGuard ? " AND " + versionGuard : ""),
      )
      .bind(
        token,
        owner,
        revision,
        JSON.stringify(
          changedTrees.map((t: any) => ({ id: t.id, version: t.version })),
        ),
        owner,
      ),
  ];
  const order: Record<string, number> = {};
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of next) {
    const old = byId.get(n.id)!,
      id = n.id.slice(n.id.indexOf(":") + 1),
      parent = n.parentId?.slice(7) || null;
    if (n.kind === "category") {
      if (old.parentId !== n.parentId || old.order !== n.order)
        statements.push(
          db()
            .prepare(
              "UPDATE folders SET parent=?,sort_order=? WHERE id=? AND owner=? AND " +
                guard,
            )
            .bind(parent, n.order, id, owner, owner, token),
        );
    } else {
      order[id] = n.order;
      if (old.parentId === n.parentId) continue;
      const t = trees.find((t: any) => t.id === id);
      if (t.owner === owner)
        statements.push(
          db()
            .prepare(
              "UPDATE trees SET folder=?,version=version+1,updated=? WHERE id=? AND owner=? AND " +
                guard,
            )
            .bind(parent, Date.now(), id, owner, owner, token),
        );
      else
        statements.push(
          db()
            .prepare(
              "INSERT INTO shared_tree_placements(owner,tree_id,folder) SELECT ?,?,? WHERE " +
                guard +
                " AND EXISTS (SELECT 1 FROM trees WHERE id=? AND visibility='public') ON CONFLICT(owner,tree_id) DO UPDATE SET folder=excluded.folder",
            )
            .bind(owner, id, parent, owner, token, id),
        );
    }
  }
  statements.push(
    db()
      .prepare(
        "INSERT INTO user_preferences(owner,key,value,updated) SELECT ?,'account:libraryOrder',?,? WHERE " +
          guard +
          " ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated",
      )
      .bind(owner, JSON.stringify(order), Date.now(), owner, token),
  );
  const results = await db().batch(statements);
  return results[0].meta.changes
    ? {
        revision: revision + 1,
        treeUpdates: changedTrees.map((t: any) => ({
          id: t.id,
          previousVersion: t.version,
          version: t.version + 1,
          folder:
            next.find((n) => n.id === "tree:" + t.id)?.parentId?.slice(7) ||
            null,
        })),
      }
    : { conflict: true };
}
