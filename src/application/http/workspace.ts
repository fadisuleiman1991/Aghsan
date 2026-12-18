import { validateNameVariants } from "../../domain/library/localized-library-name";
import {
  insertLibraryName,
  readLibraryNames,
} from "../../infrastructure/cloudflare/library-name-storage";
import { messages } from "../../shared/i18n/translations";
import { archiveLibraryItem } from "../library-item-archive";
import { changeLibrary } from "../library-movement-service";
import { placeSharedTree } from "../shared-tree-placements-service";
import { dataColors } from "../../shared/theme/colors";
import { changeFolders } from "../folder-service";
import { db, reply, fail, user, safe, canWrite } from "../../infrastructure/cloudflare/server";
import { effectiveRoleSql, activeAccountSql } from "../../infrastructure/cloudflare/tree-access";
import { baseTypes } from "../../domain/trees/model";
export async function GET(r: Request) {
  const u = await user(r);
  const list = await db()
    .prepare(
      `WITH viewer AS (SELECT ? AS id)
    SELECT t.id,t.owner,CASE WHEN t.owner=viewer.id THEN t.folder ELSE p.folder END AS folder,
      t.name,t.type,t.color,t.visibility,t.pending,t.version,t.updated,t.archived,
      CASE WHEN ${activeAccountSql("viewer.id")} THEN ${effectiveRoleSql("t.id", "viewer.id")} END AS collaborationRole
    FROM trees t CROSS JOIN viewer LEFT JOIN shared_tree_placements p ON p.tree_id=t.id AND p.owner=viewer.id
    WHERE t.owner=viewer.id OR t.visibility='public' OR (?=1 AND t.pending=1)
      OR (${activeAccountSql("viewer.id")} AND ${effectiveRoleSql("t.id", "viewer.id")} IS NOT NULL)
    ORDER BY t.updated DESC`,
    )
    .bind(u?.id || "", u?.role === "admin" ? 1 : 0)
    .all();
  const library = u
    ? await db().batch<any>([
        db().prepare("SELECT * FROM folders WHERE owner=? ORDER BY sort_order,id").bind(u.id),
        db().prepare("SELECT revision FROM library_state WHERE owner=?").bind(u.id),
      ])
    : [{ results: [] }, { results: [] }];
  const folders = library[0];
  const order = u
    ? await db()
        .prepare("SELECT value FROM user_preferences WHERE owner=? AND key='account:libraryOrder'")
        .bind(u.id)
        .first<{ value: string }>()
    : null;
  const custom = u
    ? await db()
        .prepare(
          `WITH actor AS (SELECT ? AS id) SELECT tree_types.* FROM tree_types CROSS JOIN actor WHERE owner=actor.id OR tree_types.id IN (
            SELECT t.type FROM trees t WHERE t.visibility='public' OR (${activeAccountSql("actor.id")} AND ${effectiveRoleSql("t.id", "actor.id")} IS NOT NULL))`,
        )
        .bind(u.id)
        .all()
    : { results: [] };
  const localized = u ? await readLibraryNames(u.id) : undefined;
  return reply({
    libraryOrder: JSON.parse(order?.value || "{}"),
    folderRevision: library[1].results[0]?.revision || 0,
    user: u,
    trees: list.results.map((t: any) => ({
      ...t,
      archived: t.owner === u?.id ? t.archived : undefined,
      localizedName: t.owner === u?.id ? localized?.("tree", t.id) : undefined,
    })),
    folders: folders.results.map((f: any) => ({
      ...f,
      localizedName: localized?.("folder", f.id),
    })),
    types: [
      ...baseTypes,
      ...custom.results.map((type: any) => ({
        ...type,
        localizedName: type.owner === u?.id ? localized?.("type", type.id) : undefined,
      })),
    ],
  });
}
export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.logInAndChangeAnyTemporaryPassword, 401);
    const b: any = await r.json();
    if (b.action === "archiveLibraryItem") {
      const result = await archiveLibraryItem(u!.id, b);
      return result.conflict
        ? fail(messages.theLibraryChangedPleaseTryAgain, 409)
        : reply({ ok: true });
    }
    if (b.action === "moveLibrary") {
      const result = await changeLibrary(u!.id, b);
      return result.conflict ? fail(messages.theLibraryChangedPleaseTryAgain, 409) : reply(result);
    }
    if (b.action === "placeSharedTree") {
      const result = await placeSharedTree(u!.id, b);
      return result.conflict
        ? fail(messages.foldersChangedInAnotherWindowRetryAfter, 409)
        : reply(result);
    }
    if (
      ["folder", "updateFolder", "renameFolder", "reorderFolder", "deleteFolder"].includes(b.action)
    ) {
      const result = await changeFolders(u!.id, b);
      return result.conflict
        ? fail(messages.foldersChangedInAnotherWindowRetryAfter, 409)
        : reply(result);
    }
    if (b.action === "type") {
      if (
        typeof b.name !== "string" ||
        !b.name.trim() ||
        b.name.length > 100 ||
        !baseTypes.some((t) => t.semantics === b.semantics)
      )
        return fail(messages.invalidType);
      const variants = validateNameVariants(b.nameVariants);
      const id = crypto.randomUUID();
      const name = b.name.trim();
      const insert = db()
        .prepare("INSERT INTO tree_types(id,owner,name,icon,color,semantics) VALUES (?,?,?,?,?,?)")
        .bind(
          id,
          u!.id,
          name,
          String(b.icon || "◇").slice(0, 6),
          /^#[a-f0-9]{6}$/i.test(b.color) ? b.color : dataColors.node,
          b.semantics,
        );
      if (Object.keys(variants).length) {
        await db().batch([
          insert,
          insertLibraryName("type", u!.id, id, { source: name, variants }),
        ]);
      } else {
        await insert.run();
      }
      return reply({ id });
    }
    return fail(messages.invalidOperation);
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.invalidOperation);
  }
}
