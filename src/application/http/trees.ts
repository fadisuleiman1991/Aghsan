import { validateNameVariants } from "../../domain/library/localized-library-name";
import { insertLibraryName, updateLibraryName, deleteLibraryName, readLibraryNames } from "../../infrastructure/cloudflare/library-name-storage";
import { messages } from "../../shared/i18n/translations";
import {
  validateDefinitions,
  inferDefinitions,
  normalizeProperties,
  resolveProperties,
  mergePropertySchemas,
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
  descendants,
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
  const u = await user(r);
  const t = await readTree(id || "", u);
  if (!t) return fail(messages.treeUnavailable, 404);
  const localized = t.owner === u?.id ? await readLibraryNames(t.owner) : undefined;
  return reply({ ...await treeJson(t), localizedName: localized?.("tree", t.id) });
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
    const variants = validateNameVariants(b.nameVariants);
    const color = treeColor(b.color);
    const rawNodes = validateNodes(b.nodes || []);
    const propertyDefinitions =
      b.propertyDefinitions === undefined
        ? inferDefinitions(rawNodes)
        : validateDefinitions(b.propertyDefinitions);
    const nodes = normalizeProperties(rawNodes, propertyDefinitions);
    const id = crypto.randomUUID();
    const stored = await storeNodes(id, nodes);
    const insert = db()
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
      );
    if (Object.keys(variants).length) {
      await db().batch([insert, insertLibraryName("tree", u!.id, id, { source: b.name.trim(), variants })]);
    } else await insert.run();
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
    if (b.action === "transfer") {
      const source = await ownerTree(b.sourceId, u);
      if (!source || source.id === t.id) return fail(messages.invalidSource, 403);
      if (t.version !== b.version || source.version !== b.sourceVersion)
        return fail(messages.saveAndReloadBothTrees, 409);
      const sourceState = resolveProperties(
          source,
          validateNodes(await readNodes(source)),
        ),
        destState = resolveProperties(t, validateNodes(await readNodes(t)));
      const sourceNodes = sourceState.nodes,
        destNodes = destState.nodes;
      const root = sourceNodes.find((n) => n.id === b.nodeId);
      if (!root) return fail(messages.branchNotFound);
      const branchIds = descendants(sourceNodes, root.id);
      const ids = new Map(
        sourceNodes
          .filter((n) => branchIds.has(n.id))
          .map((n) => [n.id, crypto.randomUUID()]),
      );
      const branch = sourceNodes
        .filter((n) => branchIds.has(n.id))
        .map((n) => ({
          ...n,
          id: ids.get(n.id)!,
          parentId:
            n.id === root.id ? b.parentId || null : ids.get(n.parentId!)!,
          order: n.id === root.id ? destNodes.length : n.order,
        }));
      const merged = mergePropertySchemas(
        destState.propertyDefinitions,
        sourceState.propertyDefinitions,
        branch,
      );
      const next = validateNodes([...destNodes, ...merged.nodes]);
      const destStored = await storeNodes(t.id, next);
      const sourceStored = await storeNodes(
        source.id,
        sourceNodes.filter((n) => !branchIds.has(n.id)),
      );
      const marker = crypto.randomUUID();
      const now = Date.now();
      const result = await db().batch([
        db()
          .prepare(
            "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,last_op=?,updated=? WHERE id=? AND version=? AND EXISTS (SELECT id FROM trees WHERE id=? AND version=? AND owner=?)",
          )
          .bind(
            destStored.data,
            destStored.mediaRefs,
            JSON.stringify(merged.propertyDefinitions),
            marker,
            now,
            t.id,
            b.version,
            source.id,
            b.sourceVersion,
            u!.id,
          ),
        db()
          .prepare(
            "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,updated=? WHERE id=? AND version=? AND EXISTS (SELECT id FROM trees WHERE id=? AND last_op=?)",
          )
          .bind(
            sourceStored.data,
            sourceStored.mediaRefs,
            JSON.stringify(sourceState.propertyDefinitions),
            now,
            source.id,
            b.sourceVersion,
            t.id,
            marker,
          ),
      ]);
      if (!result[0].meta.changes) return fail(messages.saveConflict, 409);
      return reply({ id: ids.get(root.id) });
    }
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
    if (b.action === "detach") {
      if (t.version !== b.version)
        return fail(messages.treeChangedBeforeMove, 409);
      const resolved = resolveProperties(t, validateNodes(await readNodes(t)));
      const nodes = resolved.nodes;
      const root = nodes.find((n) => n.id === b.nodeId);
      if (!root) return fail(messages.nodeNotFound);
      const set = descendants(nodes, root.id);
      const branch = nodes
        .filter((n) => set.has(n.id))
        .map((n) => (n.id === root.id ? { ...n, parentId: null } : n));
      const id = crypto.randomUUID();
      const now = Date.now();
      const destStored = await storeNodes(id, branch);
      const sourceStored = await storeNodes(
        t.id,
        nodes.filter((n) => !set.has(n.id)),
      );
      // The INSERT is conditional on the same revision as the source update, within one atomic batch.
      const result = await db().batch([
        db()
          .prepare(
            "INSERT INTO trees(id,owner,folder,name,type,color,visibility,pending,data,media_refs,property_schema,version,updated) SELECT ?,owner,folder,?,type,color,'private',0,?,?,?,1,? FROM trees WHERE id=? AND version=?",
          )
          .bind(
            id,
            root.name,
            destStored.data,
            destStored.mediaRefs,
            JSON.stringify(resolved.propertyDefinitions),
            now,
            t.id,
            b.version,
          ),
        db()
          .prepare(
            "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,updated=? WHERE id=? AND version=?",
          )
          .bind(
            sourceStored.data,
            sourceStored.mediaRefs,
            JSON.stringify(resolved.propertyDefinitions),
            now,
            t.id,
            b.version,
          ),
      ]);
      if (!result[0].meta.changes) return fail(messages.saveConflict, 409);
      return reply({ id });
    }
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
    const variants = b.nameVariants === undefined ? undefined : validateNameVariants(b.nameVariants);
    const stored = await storeNodes(t.id, nodes);
    const marker = crypto.randomUUID();
    const update = db()
      .prepare(
        "UPDATE trees SET name=?,folder=?,type=?,color=?,data=?,media_refs=?,property_schema=?,version=version+1,updated=?,last_op=? WHERE id=? AND owner=? AND version=?",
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
        marker,
        t.id,
        u!.id,
        b.version,
      );
    const [result] = variants === undefined ? [await update.run()] : await db().batch([
      update,
      updateLibraryName("tree", u!.id, t.id, { source: b.name.trim(), variants }, {
        sql: "EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=? AND last_op=?)", binds: [t.id, u!.id, marker],
      }),
    ]);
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
      deleteLibraryName("tree", u!.id, b.id),
    ]);
    return reply({ ok: true });
  } catch (e) {
    return fail(String(e));
  }
}
