import { messages } from "../../shared/i18n/translations";
import { db } from "../../infrastructure/cloudflare/server";
/** Personal organization only. Never writes the shared tree or its owner's folder. */
export async function placeSharedTree(
  owner: string,
  command: { id: string; folder: string | null; libraryVersion?: number },
) {
  if (
    typeof command.id !== "string" ||
    (command.folder !== null && typeof command.folder !== "string")
  )
    throw Error(messages.invalidFolder);
  const tree = await db()
    .prepare(
      "SELECT id FROM trees WHERE id=? AND owner<>? AND visibility='public'",
    )
    .bind(command.id, owner)
    .first();
  if (!tree) throw Error(messages.theSharedTreeIsUnavailable);
  if (
    command.folder &&
    !(await db()
      .prepare("SELECT id FROM folders WHERE id=? AND owner=?")
      .bind(command.folder, owner)
      .first())
  )
    throw Error(messages.invalidFolder);
  await db()
    .prepare("INSERT OR IGNORE INTO library_state(owner,revision) VALUES (?,0)")
    .bind(owner)
    .run();
  const state = await db()
    .prepare("SELECT revision FROM library_state WHERE owner=?")
    .bind(owner)
    .first<{ revision: number }>();
  const revision = state!.revision;
  if (
    command.libraryVersion !== undefined &&
    command.libraryVersion !== revision
  )
    return { conflict: true };
  const token = crypto.randomUUID();
  const result = await db().batch([
    db()
      .prepare(
        "UPDATE library_state SET revision=revision+1,operation=? WHERE owner=? AND revision=?",
      )
      .bind(token, owner, revision),
    db()
      .prepare(
        "INSERT INTO shared_tree_placements(owner,tree_id,folder) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM library_state WHERE owner=? AND operation=?) AND EXISTS (SELECT 1 FROM trees WHERE id=? AND owner<>? AND visibility='public') AND (? IS NULL OR EXISTS (SELECT 1 FROM folders WHERE id=? AND owner=?)) ON CONFLICT(owner,tree_id) DO UPDATE SET folder=excluded.folder",
      )
      .bind(
        owner,
        command.id,
        command.folder,
        owner,
        token,
        command.id,
        owner,
        command.folder,
        command.folder,
        owner,
      ),
  ]);
  return result[0].meta.changes && result[1].meta.changes
    ? { id: command.id, revision: revision + 1 }
    : { conflict: true };
}
