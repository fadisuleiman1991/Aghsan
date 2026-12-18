import type { LocalizedLibraryName } from "../../domain/library/localized-library-name";
import { validateNameVariants } from "../../domain/library/localized-library-name";
import { db } from "./server";

type NameKind = "tree" | "folder" | "type";
const key = (kind: NameKind, id: string) => "library-name:" + kind + ":" + id;

export function insertLibraryName(
  kind: NameKind,
  owner: string,
  id: string,
  value: LocalizedLibraryName,
  guard?: { sql: string; binds: string[] },
) {
  return db()
    .prepare(
      "INSERT INTO user_preferences(owner,key,value,updated) SELECT ?,?,?,?" +
        (guard ? " WHERE " + guard.sql : ""),
    )
    .bind(owner, key(kind, id), JSON.stringify(value), Date.now(), ...(guard?.binds ?? []));
}

export function updateLibraryName(
  kind: NameKind,
  owner: string,
  id: string,
  value: LocalizedLibraryName,
  guard: { sql: string; binds: (string | number)[] },
) {
  return db()
    .prepare(
      "INSERT INTO user_preferences(owner,key,value,updated) SELECT ?,?,?,? WHERE " +
        guard.sql +
        " ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated",
    )
    .bind(owner, key(kind, id), JSON.stringify(value), Date.now(), ...guard.binds);
}
export function deleteLibraryName(
  kind: NameKind,
  owner: string,
  id: string,
  guard?: { sql: string; binds: string[] },
) {
  return db()
    .prepare(
      "DELETE FROM user_preferences WHERE owner=? AND key=?" + (guard ? " AND " + guard.sql : ""),
    )
    .bind(owner, key(kind, id), ...(guard?.binds ?? []));
}

export function parseLibraryName(value: string): LocalizedLibraryName | undefined {
  try {
    const entry = JSON.parse(value);
    if (typeof entry?.source === "string" && entry.source.length <= 200)
      return { source: entry.source, variants: validateNameVariants(entry.variants) };
  } catch {
    /* An invalid legacy record must not block opening the library. */
  }
}

export async function readLibraryNames(owner: string) {
  const rows = await db()
    .prepare("SELECT key,value FROM user_preferences WHERE owner=? AND key GLOB 'library-name:*'")
    .bind(owner)
    .all<{ key: string; value: string }>();
  const names = new Map<string, LocalizedLibraryName>();
  for (const row of rows.results) {
    const name = parseLibraryName(row.value);
    if (name) names.set(row.key, name);
  }
  return (kind: NameKind, id: string) => names.get(key(kind, id));
}
