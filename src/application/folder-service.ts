import { validateNameVariants } from "../domain/library/localized-library-name";
import { insertLibraryName, updateLibraryName, deleteLibraryName } from "../infrastructure/cloudflare/library-name-storage";
import { db } from "../infrastructure/cloudflare/server";
import { planFolderChange } from "../domain/library/library-folders";
import type { LibraryFolder } from "../domain/library/library-folders";
export async function changeFolders(owner: string, command: any) {
  await db()
    .prepare("INSERT OR IGNORE INTO library_state(owner,revision) VALUES (?,0)")
    .bind(owner)
    .run();
  const snapshot = await db().batch<any>([
    db()
      .prepare("SELECT * FROM folders WHERE owner=? ORDER BY sort_order,id")
      .bind(owner),
    db()
      .prepare("SELECT revision FROM library_state WHERE owner=?")
      .bind(owner),
  ]);
  const current = snapshot[0].results as LibraryFolder[],
    revision = snapshot[1].results[0].revision as number;
  if (
    command.libraryVersion !== undefined &&
    command.libraryVersion !== revision
  )
    return { conflict: true };
  const changesName = ["folder", "updateFolder", "renameFolder"].includes(command.action) && command.nameVariants !== undefined;
  const variants = changesName ? validateNameVariants(command.nameVariants) : {};
  const plan = planFolderChange(current, command),
    token = crypto.randomUUID();
  const guard =
    "EXISTS (SELECT 1 FROM library_state WHERE owner=? AND operation=?)";
  const statements = [
    db()
      .prepare(
        "UPDATE library_state SET revision=revision+1,operation=? WHERE owner=? AND revision=?",
      )
      .bind(token, owner, revision),
  ];
  const before = new Map(current.map((f) => [f.id, f]));
  for (const f of plan.folders) {
    const old = before.get(f.id);
    if (!old)
      statements.push(
        db()
          .prepare(
            "INSERT INTO folders(id,owner,parent,name,color,sort_order) SELECT ?,?,?,?,?,? WHERE " +
              guard,
          )
          .bind(
            f.id,
            owner,
            f.parent,
            f.name,
            f.color,
            f.sort_order,
            owner,
            token,
          ),
      );
    else if (
      old.parent !== f.parent ||
      old.name !== f.name ||
      old.color !== f.color ||
      old.sort_order !== f.sort_order
    )
      statements.push(
        db()
          .prepare(
            "UPDATE folders SET parent=?,name=?,color=?,sort_order=? WHERE id=? AND owner=? AND " +
              guard,
          )
          .bind(
            f.parent,
            f.name,
            f.color,
            f.sort_order,
            f.id,
            owner,
            owner,
            token,
          ),
      );
  }
  if (changesName && (command.action !== "folder" || Object.keys(variants).length)) {
    const created = plan.folders.find((folder) => folder.id === plan.id)!;
    const write = command.action === "folder" ? insertLibraryName : updateLibraryName;
    statements.push(write("folder", owner, created.id, { source: created.name, variants },
      { sql: guard, binds: [owner, token] }));
  }
  if (plan.deleted) {
    statements.push(deleteLibraryName("folder", owner, plan.deleted.id, { sql: guard, binds: [owner, token] }));
    statements.push(
      db()
        .prepare(
          "UPDATE shared_tree_placements SET folder=? WHERE folder=? AND owner=? AND " +
            guard,
        )
        .bind(plan.deleted.parent, plan.deleted.id, owner, owner, token),
    );
    statements.push(
      db()
        .prepare(
          "UPDATE trees SET folder=?,version=version+1,updated=? WHERE folder=? AND owner=? AND " +
            guard,
        )
        .bind(
          plan.deleted.parent,
          Date.now(),
          plan.deleted.id,
          owner,
          owner,
          token,
        ),
    );
    statements.push(
      db()
        .prepare("DELETE FROM folders WHERE id=? AND owner=? AND " + guard)
        .bind(plan.deleted.id, owner, owner, token),
    );
  }
  const results = await db().batch(statements);
  return results[0].meta.changes
    ? { id: plan.id, revision: revision + 1 }
    : { conflict: true };
}
