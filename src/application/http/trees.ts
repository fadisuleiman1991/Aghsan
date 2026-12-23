import { summarizeTreeActivity } from "../../domain/trees/activity";
import { activityRevisionGuard, activityStatements } from "../../infrastructure/cloudflare/tree-activity";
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
import { normalizeExamPlan } from "../../domain/trees/quiz-exam-plan";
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
  readExamPlan,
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
      normalizeExamPlan(b.examPlan),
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
    await db().batch([
      insert,
      ...(Object.keys(variants).length
        ? [insertLibraryName("tree", u!.id, id, { source: b.name.trim(), variants })]
        : []),
      ...activityStatements({
        treeId: id, at: now, kind: "save", actor: await readAuditActor(u!.id),
        summary: summarizeTreeActivity([], nodes),
        guard: { sql: "EXISTS (SELECT 1 FROM trees WHERE id=?)", args: [id] },
      }),
    ]);
    return reply({ id }, 201);
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.createFailed);
  }
}
async function updateTreeSharing(
  treeId: string, actorId: string, visibility: string | null, pending: number,
) {
  const marker = crypto.randomUUID();
  const at = Date.now();
  await db().batch([
    db().prepare(`UPDATE trees SET visibility=COALESCE(?,visibility),pending=?,version=version+1,updated=?,last_op=?
      WHERE id=? AND (visibility<>COALESCE(?,visibility) OR pending<>?)`)
      .bind(visibility, pending, at, marker, treeId, visibility, pending),
    ...activityStatements({
      treeId, at, kind: "sharing", actor: await readAuditActor(actorId),
      guard: activityRevisionGuard(treeId, marker),
    }),
  ]);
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
      await updateTreeSharing(t.id, u!.id, b.action === "approve" ? "public" : "private", 0);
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
      const at = Date.now();
      const marker = crypto.randomUUID();
      const update = db()
        .prepare(
          "UPDATE trees SET folder=?,version=version+1,updated=?,last_op=? WHERE id=? AND owner=? AND version=? AND (? IS NULL OR EXISTS (SELECT 1 FROM folders WHERE id=? AND owner=?))",
        )
        .bind(b.folder || null, at, marker, t.id, u!.id, b.version,
          b.folder || null, b.folder || null, u!.id);
      const [result] = await db().batch([
        update,
        ...((t.folder || null) !== (b.folder || null) ? activityStatements({
          treeId: t.id, at, kind: "save", actor: await readAuditActor(u!.id),
          guard: activityRevisionGuard(t.id, marker),
        }) : []),
      ]);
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
        await readExamPlan(t),
      );
      const sourceStored = await storeNodes(
        source.id,
        attachNodeAudit(
          sourceNodes.filter((n) => !branchIds.has(n.id)),
          sourceData.nodeAudit,
        ),
        sourceLevels,
        sourceRelations,
        await readExamPlan(source),
      );
      const marker = crypto.randomUUID();
      const sourceMarker = crypto.randomUUID();
      const activityActor = await readAuditActor(u!.id);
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
            "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,updated=?,last_op=? WHERE id=? AND version=? AND EXISTS (SELECT id FROM trees WHERE id=? AND last_op=?)",
          )
          .bind(
            sourceStored.data,
            sourceStored.mediaRefs,
            JSON.stringify(sourceState.propertyDefinitions),
            now,
            sourceMarker,
            source.id,
            b.sourceVersion,
            t.id,
            marker,
          ),
        ...activityStatements({
          treeId: t.id, at: now, kind: "save", actor: activityActor,
          summary: summarizeTreeActivity(destNodes, next),
          guard: activityRevisionGuard(t.id, marker),
        }),
        ...activityStatements({
          treeId: source.id, at: now, kind: "save", actor: activityActor,
          summary: summarizeTreeActivity(sourceNodes, sourceNodes.filter((n) => !branchIds.has(n.id))),
          guard: activityRevisionGuard(source.id, sourceMarker),
        }),
      ]);
      if (!result[0].meta.changes) return fail(messages.saveConflict, 409);
      return reply({ id: ids.get(root.id) });
    }
    if (b.action === "requestPublic") {
      await updateTreeSharing(t.id, u!.id, null, 1);
      return reply({ ok: true });
    }
    if (b.action === "private") {
      await updateTreeSharing(t.id, u!.id, "private", 0);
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
      const marker = crypto.randomUUID();
      const activityActor = await readAuditActor(u!.id);
      const actor = await readAuditActor(u!.id, u!.email);
      const movedAudit = Object.fromEntries(
        branch.map((n) => [n.id, { ...data.nodeAudit[n.id], updatedAt: now, updatedBy: actor }]),
      );
      const nodeLevels = await readNodeLevels(t);
      const relationTypes = await readRelationTypes(t);
      const examPlan = await readExamPlan(t);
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
        examPlan,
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
            "UPDATE trees SET data=?,media_refs=?,property_schema=?,version=version+1,updated=?,last_op=? WHERE id=? AND version=?",
          )
          .bind(
            sourceStored.data,
            sourceStored.mediaRefs,
            JSON.stringify(resolved.propertyDefinitions),
            now,
            marker,
            t.id,
            b.version,
          ),
        ...activityStatements({
          treeId: t.id, at: now, kind: "save", actor: activityActor,
          summary: summarizeTreeActivity(nodes, nodes.filter((n) => !set.has(n.id))),
          guard: activityRevisionGuard(t.id, marker),
        }),
        ...activityStatements({
          treeId: id, at: now, kind: "save", actor: activityActor,
          summary: summarizeTreeActivity([], branch),
          guard: { sql: "EXISTS (SELECT 1 FROM trees WHERE id=?)", args: [id] },
        }),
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
        : validateDefinitions(b.propertyDefinitions, baseline.propertyDefinitions);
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
    const [priorLevels, priorRelations, priorExam] = await Promise.all([
      readNodeLevels(t), readRelationTypes(t), readExamPlan(t),
    ]);
    const nodeLevels = b.nodeLevels === undefined ? priorLevels : normalizeNodeLevels(b.nodeLevels);
    validateRankedTree(nodes, nodeLevels);
    const relationTypes = b.relationTypes === undefined ? priorRelations : normalizeRelationTypes(b.relationTypes);
    validateNodeRelations(nodes, relationTypes);
    validatePropertyLevels(propertyDefinitions, nodeLevels);
    validateRequiredPropertyChanges(nodes, baseline.nodes, propertyDefinitions);
    const examPlan = b.examPlan === undefined ? priorExam : normalizeExamPlan(b.examPlan);
    const stored = await storeNodes(t.id, audited, nodeLevels, relationTypes, examPlan);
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
    const summary = summarizeTreeActivity(baseline.nodes, nodes);
    const changed = Object.values(summary.counts).some(Boolean) ||
      JSON.stringify([b.name.trim(), b.folder || null, type, color, taskStages, propertyDefinitions, nodeLevels, relationTypes, examPlan]) !==
      JSON.stringify([t.name, t.folder || null, t.type, t.color, t.task_stages ?? null, baseline.propertyDefinitions, priorLevels, priorRelations, priorExam]);
    const guard = activityRevisionGuard(t.id, marker);
    const [result] = await db().batch([
      update,
      ...(variants === undefined ? [] : [
        updateLibraryName("tree", u!.id, t.id, { source: b.name.trim(), variants },
          { sql: guard.sql, binds: [t.id, marker] }),
      ]),
      ...(changed ? activityStatements({
        treeId: t.id, at: now, kind: "save", actor: await readAuditActor(u!.id), summary, guard,
      }) : []),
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
