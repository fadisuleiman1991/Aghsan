import { detachBranch, transferBranch } from "../trees/branch-mutations";
import { messages } from "../../shared/i18n/translations";
import {
  validateDefinitions,
  inferDefinitions,
  normalizeProperties,
  resolveProperties,
} from "../../domain/properties/tree-properties";
import {
  db,
  reply,
  fail,
  user,
  safe,
  readTree,
  ownerTree,
  canWrite,
  treeJson,
  readNodes,
  storeNodes,
} from "../../infrastructure/cloudflare/server";
import {
  validateNodes,
  baseTypes,
  treeColor,
} from "../../domain/trees/model";
async function availableTreeType(type: unknown, owner: string) {
  if (typeof type !== "string" || !type) return false;
  return baseTypes.some((t) => t.id === type) || !!(await db()
    .prepare(
      "SELECT id FROM tree_types WHERE id=? AND (owner=? OR id IN (SELECT type FROM trees WHERE visibility='public'))",
    )
    .bind(type, owner)
    .first());
}
export async function GET(r: Request) {
  const id = new URL(r.url).searchParams.get("id");
  const t = await readTree(id || "", await user(r));
  return t
    ? reply(await treeJson(t))
    : fail(messages.treeUnavailable, 404);
}
export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u))
      return fail(messages.signInAndChangeTemporaryPassword, 401);
    const b: any = await r.json();
    if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 200)
      return fail(messages.treeNameRequired);
    if (
      b.folder &&
      !(await db()
        .prepare("SELECT id FROM folders WHERE id=? AND owner=?")
        .bind(b.folder, u!.id)
        .first())
    )
      return fail(messages.folderNotFound);
    if (!(await availableTreeType(b.type, u!.id)))
      return fail(messages.treeTypeNotFound);
    const color = treeColor(b.color);
    const rawNodes = validateNodes(b.nodes || []);
    const propertyDefinitions =
      b.propertyDefinitions === undefined
        ? inferDefinitions(rawNodes)
        : validateDefinitions(b.propertyDefinitions);
    const nodes = normalizeProperties(rawNodes, propertyDefinitions);
    const id = crypto.randomUUID();
    const stored = await storeNodes(id, nodes);
    await db()
      .prepare(
        "INSERT INTO trees(id,owner,folder,name,type,color,visibility,pending,data,media_refs,property_schema,version,updated) VALUES (?,?,?,?,?,?,'private',0,?,?,?,1,?)",
      )
      .bind(
        id,
        u!.id,
        b.folder || null,
        b.name.trim(),
        b.type,
        color,
        stored.data,
        stored.mediaRefs,
        JSON.stringify(propertyDefinitions),
        Date.now(),
      )
      .run();
    return reply({ id }, 201);
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.createFailed);
  }
}
export async function PUT(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
    const b: any = await r.json();
    if (["approve", "reject", "unpublish"].includes(b.action)) {
      if (u!.role !== "admin") return fail(messages.administratorsOnly, 403);
      const t = await db()
        .prepare("SELECT * FROM trees WHERE id=?")
        .bind(b.id)
        .first<any>();
      if (!t) return fail(messages.notFound, 404);
      await db()
        .prepare(
          "UPDATE trees SET visibility=?,pending=0,version=version+1,updated=? WHERE id=?",
        )
        .bind(b.action === "approve" ? "public" : "private", Date.now(), b.id)
        .run();
      return reply({ ok: true });
    }
    const t = await ownerTree(b.id, u);
    if (!t) return fail(messages.onlyTheOwnerCanEditThisTree, 403);
    if (b.action === "moveFolder") {
      if (b.folder !== null && typeof b.folder !== "string")
        return fail(messages.invalidFolder);
      if (t.version !== b.version)
        return fail(messages.treeChangedBeforeMove, 409);
      if (
        b.folder &&
        !(await db()
          .prepare("SELECT id FROM folders WHERE id=? AND owner=?")
          .bind(b.folder, u!.id)
          .first())
      )
        return fail(messages.invalidFolder);
      const result = await db()
        .prepare(
          "UPDATE trees SET folder=?,version=version+1,updated=? WHERE id=? AND owner=? AND version=? AND (? IS NULL OR EXISTS (SELECT 1 FROM folders WHERE id=? AND owner=?))",
        )
        .bind(
          b.folder || null,
          Date.now(),
          t.id,
          u!.id,
          b.version,
          b.folder || null,
          b.folder || null,
          u!.id,
        )
        .run();
      return result.meta.changes
        ? reply({ version: t.version + 1 })
        : fail(messages.saveConflict, 409);
    }
    if (b.action === "transfer") return await transferBranch(t, u!, b);
    if (b.action === "requestPublic") {
      await db()
        .prepare(
          "UPDATE trees SET pending=1,version=version+1,updated=? WHERE id=?",
        )
        .bind(Date.now(), b.id)
        .run();
      return reply({ ok: true });
    }
    if (b.action === "private") {
      await db()
        .prepare(
          "UPDATE trees SET visibility='private',pending=0,version=version+1,updated=? WHERE id=?",
        )
        .bind(Date.now(), b.id)
        .run();
      return reply({ ok: true });
    }
    if (b.action === "detach") return await detachBranch(t, b);
    if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 200)
      return fail(messages.invalidName);
    if (t.version !== b.version)
      return fail(messages.saveConflictReloadTree, 409);
    if (b.type !== undefined && b.type !== t.type && !(await availableTreeType(b.type, u!.id)))
      return fail(messages.treeTypeNotFound);
    const type = b.type ?? t.type;
    const propertyDefinitions =
      b.propertyDefinitions === undefined
        ? resolveProperties(t, validateNodes(await readNodes(t)))
            .propertyDefinitions
        : validateDefinitions(b.propertyDefinitions);
    const nodes = normalizeProperties(
      validateNodes(b.nodes),
      propertyDefinitions,
    );
    if (
      b.folder &&
      !(await db()
        .prepare("SELECT id FROM folders WHERE id=? AND owner=?")
        .bind(b.folder, u!.id)
        .first())
    )
      return fail(messages.invalidFolder);
    const color = b.color === undefined ? t.color : treeColor(b.color);
    const stored = await storeNodes(t.id, nodes);
    const result = await db()
      .prepare(
        "UPDATE trees SET name=?,folder=?,type=?,color=?,data=?,media_refs=?,property_schema=?,version=version+1,updated=? WHERE id=? AND owner=? AND version=?",
      )
      .bind(
        b.name.trim(),
        b.folder || null,
        type,
        color,
        stored.data,
        stored.mediaRefs,
        JSON.stringify(propertyDefinitions),
        Date.now(),
        t.id,
        u!.id,
        b.version,
      )
      .run();
    return result.meta.changes
      ? reply({ version: t.version + 1, typeChanged: type !== t.type })
      : fail(messages.treeEditedInAnotherWindow, 409);
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.editFailed);
  }
}
export async function DELETE(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    const b: any = await r.json();
    const t = await ownerTree(b.id, u);
    if (!t) return fail(messages.onlyOwnerCanDelete, 403);
    await db().batch([
      db()
        .prepare("DELETE FROM trees WHERE id=? AND owner=?")
        .bind(b.id, u!.id),
      db().prepare("DELETE FROM tree_chunks WHERE tree_id=?").bind(b.id),
    ]);
    return reply({ ok: true });
  } catch (e) {
    return fail(String(e));
  }
}
