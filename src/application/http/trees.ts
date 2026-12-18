import { saveCollaborativeEdit } from "../tree-collaboration-service";
import {
  validatePropertyLevels,
  validateRequiredPropertyChanges,
} from "../../domain/properties/property-applicability";
import {
  mergeRelationTypes,
  normalizeRelationTypes,
  validateNodeRelations,
} from "../../domain/trees/node-relations";
import { normalizeNodeLevels, validateRankedTree } from "../../domain/trees/node-levels";
import { validateTaskStages } from "../../domain/trees/task-stages";
import { attachNodeAudit, separateNodeAudit, stampNodeAudit } from "../../domain/trees/node-audit";
import { readAuditActor } from "../../infrastructure/cloudflare/audit-actor";
import { validateNameVariants } from "../../domain/library/localized-library-name";
import {
  insertLibraryName,
  updateLibraryName,
  deleteLibraryName,
} from "../../infrastructure/cloudflare/library-name-storage";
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
  ownerTree,
  canWrite,
  readAuditedNodes,
  storeNodes,
  readNodeLevels,
  readRelationTypes,
} from "../../infrastructure/cloudflare/server";
import { validateNodes, baseTypes, descendants, treeColor } from "../../domain/trees/model";
async function availableTreeType(type: unknown, owner: string) {
  if (typeof type !== "string" || !type) return false;
  return (
    baseTypes.some((t) => t.id === type) ||
    !!(await db()
      .prepare(
        "SELECT id FROM tree_types WHERE id=? AND (owner=? OR id IN (SELECT type FROM trees WHERE visibility='public'))",
      )
      .bind(type, owner)
      .first())
  );
}
export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.signInAndChangeTemporaryPassword, 401);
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
    if (!(await availableTreeType(b.type, u!.id))) return fail(messages.treeTypeNotFound);
    const variants = validateNameVariants(b.nameVariants);
    const taskStages = validateTaskStages(b.taskStages);
    const color = treeColor(b.color);
    const rawNodes = validateNodes(b.nodes || []);
    const nodeLevels = normalizeNodeLevels(b.nodeLevels);
    validateRankedTree(rawNodes, nodeLevels);
    const relationTypes = normalizeRelationTypes(b.relationTypes);
    validateNodeRelations(rawNodes, relationTypes);
    const propertyDefinitions =
      b.propertyDefinitions === undefined
        ? inferDefinitions(rawNodes)
        : validateDefinitions(b.propertyDefinitions);
    validatePropertyLevels(propertyDefinitions, nodeLevels);
    const nodes = normalizeProperties(rawNodes, propertyDefinitions);
    const id = crypto.randomUUID();
    const now = Date.now();
    const actor = nodes.length ? await readAuditActor(u!.id, u!.email) : undefined;
    const stored = await storeNodes(
      id,
      stampNodeAudit(nodes, [], {}, now, actor),
      nodeLevels,
      relationTypes,
    );
    const insert = db()
      .prepare(
        "INSERT INTO trees(id,owner,folder,name,type,color,visibility,pending,data,media_refs,property_schema,task_stages,version,updated) VALUES (?,?,?,?,?,?,'private',0,?,?,?,?,1,?)",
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
        taskStages ? JSON.stringify(taskStages) : null,
        now,
      );
    if (Object.keys(variants).length) {
      await db().batch([
        insert,
        insertLibraryName("tree", u!.id, id, { source: b.name.trim(), variants }),
      ]);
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
      const t = await db().prepare("SELECT * FROM trees WHERE id=?").bind(b.id).first<any>();
      if (!t) return fail(messages.notFound, 404);
      await db()
        .prepare("UPDATE trees SET visibility=?,pending=0,version=version+1,updated=? WHERE id=?")
        .bind(b.action === "approve" ? "public" : "private", Date.now(), b.id)
        .run();
      return reply({ ok: true });
    }
    const t = await ownerTree(b.id, u);
    if (!t) {
      if (b.action !== undefined) return fail(messages.onlyTheOwnerCanEditThisTree, 403);
      return await saveCollaborativeEdit(r, u!, b);
    }
    if (b.action === "moveFolder") {
      if (b.folder !== null && typeof b.folder !== "string") return fail(messages.invalidFolder);
      if (t.version !== b.version) return fail(messages.treeChangedBeforeMove, 409);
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
      const [sourceData, destData, actor] = await Promise.all([
        readAuditedNodes(source).then(separateNodeAudit),
        readAuditedNodes(t).then(separateNodeAudit),
        readAuditActor(u!.id, u!.email),
      ]);
      const sourceState = resolveProperties(source, validateNodes(sourceData.nodes)),
        destState = resolveProperties(t, validateNodes(destData.nodes));
      const sourceNodes = sourceState.nodes,
        destNodes = destState.nodes;
      const root = sourceNodes.find((n) => n.id === b.nodeId);
      if (!root) return fail(messages.branchNotFound);
      const branchIds = descendants(sourceNodes, root.id);
      const ids = new Map(
        sourceNodes.filter((n) => branchIds.has(n.id)).map((n) => [n.id, crypto.randomUUID()]),
      );
      const branch = sourceNodes
        .filter((n) => branchIds.has(n.id))
        .map((n) => ({
          ...n,
          id: ids.get(n.id)!,
          ...(n.shortcutTo ? { shortcutTo: ids.get(n.shortcutTo) ?? crypto.randomUUID() } : {}),
          parentId: n.id === root.id ? b.parentId || null : ids.get(n.parentId!)!,
          ...(n.id === root.id && !b.parentId ? { relationTypeId: undefined } : {}),
          order: n.id === root.id ? destNodes.length : n.order,
        }));
      const merged = mergePropertySchemas(
        destState.propertyDefinitions,
        sourceState.propertyDefinitions,
        branch,
      );
      const next = validateNodes([...destNodes, ...merged.nodes]);
      const [destLevels, sourceLevels] = await Promise.all([
        readNodeLevels(t),
        readNodeLevels(source),
      ]);
      validateRankedTree(next, destLevels);
      const [destRelations, sourceRelations] = await Promise.all([
        readRelationTypes(t),
        readRelationTypes(source),
      ]);
      const mergedRelations = mergeRelationTypes(destRelations, sourceRelations);
      validateNodeRelations(next, mergedRelations);
      validatePropertyLevels(merged.propertyDefinitions, destLevels);
      const now = Date.now();
      const transferredAudit = Object.fromEntries(
        [...ids].map(([oldId, newId]) => [
          newId,
          { ...sourceData.nodeAudit[oldId], updatedAt: now, updatedBy: actor },
        ]),
      );
      const destStored = await storeNodes(
        t.id,
        attachNodeAudit(next, { ...destData.nodeAudit, ...transferredAudit }),
        destLevels,
        mergedRelations,
      );
      const sourceStored = await storeNodes(
        source.id,
        attachNodeAudit(
          sourceNodes.filter((n) => !branchIds.has(n.id)),
          sourceData.nodeAudit,
        ),
        sourceLevels,
        sourceRelations,
      );
      const marker = crypto.randomUUID();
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
        .prepare("UPDATE trees SET pending=1,version=version+1,updated=? WHERE id=?")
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
      if (t.version !== b.version) return fail(messages.treeChangedBeforeMove, 409);
      const data = separateNodeAudit(await readAuditedNodes(t));
      const resolved = resolveProperties(t, validateNodes(data.nodes));
      const nodes = resolved.nodes;
      const root = nodes.find((n) => n.id === b.nodeId);
      if (!root) return fail(messages.nodeNotFound);
      if (root.shortcutTo) return fail(messages.cannotDetachShortcut);
      const set = descendants(nodes, root.id);
      const branch = nodes
        .filter((n) => set.has(n.id))
        .map((n) => (n.id === root.id ? { ...n, parentId: null, relationTypeId: undefined } : n));
      const id = crypto.randomUUID();
      const now = Date.now();
      const actor = await readAuditActor(u!.id, u!.email);
      const movedAudit = Object.fromEntries(
        branch.map((n) => [n.id, { ...data.nodeAudit[n.id], updatedAt: now, updatedBy: actor }]),
      );
      const nodeLevels = await readNodeLevels(t);
      const relationTypes = await readRelationTypes(t);
      const destStored = await storeNodes(
        id,
        attachNodeAudit(branch, movedAudit),
        nodeLevels,
        relationTypes,
      );
      const sourceStored = await storeNodes(
        t.id,
        attachNodeAudit(
          nodes.filter((n) => !set.has(n.id)),
          data.nodeAudit,
        ),
        nodeLevels,
        relationTypes,
      );
      // The INSERT is conditional on the same revision as the source update, within one atomic batch.
      const result = await db().batch([
        db()
          .prepare(
            "INSERT INTO trees(id,owner,folder,name,type,color,visibility,pending,data,media_refs,property_schema,task_stages,version,updated) SELECT ?,owner,folder,?,type,color,'private',0,?,?,?,task_stages,1,? FROM trees WHERE id=? AND version=?",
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
    if (t.version !== b.version) return fail(messages.saveConflictReloadTree, 409);
    if (b.type !== undefined && b.type !== t.type && !(await availableTreeType(b.type, u!.id)))
      return fail(messages.treeTypeNotFound);
    const type = b.type ?? t.type;
    const previous = separateNodeAudit(await readAuditedNodes(t));
    const baseline = resolveProperties(t, validateNodes(previous.nodes));
    const propertyDefinitions =
      b.propertyDefinitions === undefined
        ? baseline.propertyDefinitions
        : validateDefinitions(b.propertyDefinitions);
    const nodes = normalizeProperties(validateNodes(b.nodes), propertyDefinitions);
    if (
      b.folder &&
      !(await db()
        .prepare("SELECT id FROM folders WHERE id=? AND owner=?")
        .bind(b.folder, u!.id)
        .first())
    )
      return fail(messages.invalidFolder);
    const color = b.color === undefined ? t.color : treeColor(b.color);
    const taskStages =
      b.taskStages === undefined
        ? (t.task_stages ?? null)
        : JSON.stringify(validateTaskStages(b.taskStages) ?? null);
    const variants =
      b.nameVariants === undefined ? undefined : validateNameVariants(b.nameVariants);
    const now = Date.now();
    const actor = nodes.length ? await readAuditActor(u!.id, u!.email) : undefined;
    const audited = stampNodeAudit(nodes, baseline.nodes, previous.nodeAudit, now, actor);
    const nodeLevels =
      b.nodeLevels === undefined ? await readNodeLevels(t) : normalizeNodeLevels(b.nodeLevels);
    validateRankedTree(nodes, nodeLevels);
    const relationTypes =
      b.relationTypes === undefined
        ? await readRelationTypes(t)
        : normalizeRelationTypes(b.relationTypes);
    validateNodeRelations(nodes, relationTypes);
    validatePropertyLevels(propertyDefinitions, nodeLevels);
    validateRequiredPropertyChanges(nodes, baseline.nodes, propertyDefinitions);
    const stored = await storeNodes(t.id, audited, nodeLevels, relationTypes);
    const marker = crypto.randomUUID();
    const update = db()
      .prepare(
        "UPDATE trees SET name=?,folder=?,type=?,color=?,data=?,media_refs=?,property_schema=?,task_stages=?,version=version+1,updated=?,last_op=? WHERE id=? AND owner=? AND version=?",
      )
      .bind(
        b.name.trim(),
        b.folder || null,
        type,
        color,
        stored.data,
        stored.mediaRefs,
        JSON.stringify(propertyDefinitions),
        taskStages,
        now,
        marker,
        t.id,
        u!.id,
        b.version,
      );
    const [result] =
      variants === undefined
        ? [await update.run()]
        : await db().batch([
            update,
            updateLibraryName(
              "tree",
              u!.id,
              t.id,
              { source: b.name.trim(), variants },
              {
                sql: "EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=? AND last_op=?)",
                binds: [t.id, u!.id, marker],
              },
            ),
          ]);
    return result.meta.changes
      ? reply({
          version: t.version + 1,
          typeChanged: type !== t.type,
          nodeAudit: separateNodeAudit(audited).nodeAudit,
        })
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
      db().prepare("DELETE FROM trees WHERE id=? AND owner=?").bind(b.id, u!.id),
      db().prepare("DELETE FROM tree_chunks WHERE tree_id=?").bind(b.id),
      deleteLibraryName("tree", u!.id, b.id),
    ]);
    return reply({ ok: true });
  } catch (e) {
    return fail(String(e));
  }
}
