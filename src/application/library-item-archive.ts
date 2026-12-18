import { messages } from "../shared/i18n/translations";
import { db } from "../infrastructure/cloudflare/server";

/** Archiving is a library operation, not a change to content or sharing. */
export async function archiveLibraryItem(
  owner: string,
  input: {
    kind?: unknown;
    id?: unknown;
    archived?: unknown;
    libraryVersion?: unknown;
  },
) {
  const { kind, id, archived, libraryVersion } = input;
  if (
    (kind !== "tree" && kind !== "folder") ||
    typeof id !== "string" ||
    !id ||
    id.length > 150 ||
    typeof archived !== "boolean" ||
    typeof libraryVersion !== "number" ||
    !Number.isSafeInteger(libraryVersion) ||
    libraryVersion < 0
  )
    throw Error(messages.invalidOperation);
  const database = db();
  const table = kind === "tree" ? "trees" : "folders";
  const token = crypto.randomUUID();
  const result = await database.batch([
    database
      .prepare("INSERT OR IGNORE INTO library_state(owner,revision) VALUES (?,0)")
      .bind(owner),
    database
      .prepare(
        "UPDATE library_state SET revision=revision+1,operation=? WHERE owner=? AND revision=? AND EXISTS (SELECT 1 FROM " +
          table +
          " WHERE id=? AND owner=?)",
      )
      .bind(token, owner, libraryVersion, id, owner),
    database
      .prepare(
        "UPDATE " +
          table +
          " SET archived=? WHERE id=? AND owner=? AND EXISTS (SELECT 1 FROM library_state WHERE owner=? AND operation=?)",
      )
      .bind(archived ? 1 : 0, id, owner, owner, token),
  ]);
  return { conflict: !result[1].meta.changes };
}
