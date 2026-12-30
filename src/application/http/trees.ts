import { termsRequired } from "../../infrastructure/cloudflare/moderation-safety";
import { assertAvailableTreeName,treeNameConflict } from "../../infrastructure/cloudflare/owner-tree-name";
import { recordTreeDeletion } from "../draft-lifecycle";
import {allowedCollaborativeMedia} from "../../infrastructure/cloudflare/tree-media-access";
import { summarizeTreeActivity } from "../../domain/trees/activity";
import { activityRevisionGuard, activityStatements } from "../../infrastructure/cloudflare/tree-activity";
import { saveCollaborativeEdit } from "../tree-collaboration-service";
import {
  validatePropertyLevels,
} from "../../domain/properties/property-applicability";
import {
  mergeRelationTypes,
  normalizeRelationTypes,
  validateNodeRelations,
} from "../../domain/trees/node-relations";
import { normalizeNodeLevels, validateRankedTree } from "../../domain/trees/node-levels";
import { normalizeExamPlan } from "../../domain/trees/quiz-exam-plan";
import { validateTaskStages, readTaskStages } from "../../domain/trees/task-stages";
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
import { validateSiblingNames } from "../../domain/trees/unique-node-path";
import { validateTreeCandidate } from "../../domain/trees/validate-tree-candidate";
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
/** Validation for new trees is shared by POST and read-only import preflight. */
async function prepareCreation(b: any, owner: string) {
  if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 200)
    return fail(messages.treeNameRequired);
  if (
    b.folder &&
    !(await db()
      .prepare("SELECT id FROM folders WHERE id=? AND owner=?")
      .bind(b.folder, owner)
      .first())
  )
    return fail(messages.folderNotFound);
  if (!(await availableTreeType(b.type, owner))) return fail(messages.treeTypeNotFound);
  const variants = validateNameVariants(b.nameVariants);
  const taskStages = validateTaskStages(b.taskStages);
  const color = treeColor(b.color);
  const rawNodes = validateNodes(b.nodes || []);
  const nodeLevels = normalizeNodeLevels(b.nodeLevels);
  const relationTypes = normalizeRelationTypes(b.relationTypes);
  let propertyDefinitions =
    b.propertyDefinitions === undefined
      ? inferDefinitions(rawNodes)
      : validateDefinitions(b.propertyDefinitions);
  let sourceNodes = rawNodes;
  if (b.useTypeDefaults === true || b.propertyDefinitions === undefined) {
    const type = await db().prepare("SELECT property_schema FROM tree_types WHERE id=? AND owner=?")
      .bind(b.type, owner).first<{property_schema:string}>();
    const defaults = type ? validateDefinitions(JSON.parse(type.property_schema), true) : [];
    if (defaults.length) {
      const merged = mergePropertySchemas(defaults, propertyDefinitions, rawNodes);
      propertyDefinitions = merged.propertyDefinitions;
      sourceNodes = merged.nodes;
    }
  }
  const candidate = validateTreeCandidate({
    nodes: sourceNodes, priorDefinitions: propertyDefinitions, nodeLevels, relationTypes,
  });
  const {nodes} = candidate;
  if (!(await allowedCollaborativeMedia(owner,"",nodes))) return fail(messages.invalidFilePropertyValue,403);
  const nameKey = await assertAvailableTreeName(owner,b.name);
  return {...candidate, nameKey, variants, taskStages, color, examPlan: normalizeExamPlan(b.examPlan)};
}

async function prepareOwnedUpdate(b: any, t: any, owner: string) {
  if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 200)
    return fail(messages.invalidName);
  if (t.version !== b.version) return fail(messages.saveConflictReloadTree, 409);
  if (b.type !== undefined && b.type !== t.type && !(await availableTreeType(b.type, owner)))
    return fail(messages.treeTypeNotFound);
  if (
    b.folder &&
    !(await db().prepare("SELECT id FROM folders WHERE id=? AND owner=?").bind(b.folder, owner).first())
  ) return fail(messages.invalidFolder);
  const previous = separateNodeAudit(await readAuditedNodes(t));
  const baseline = resolveProperties(t, validateNodes(previous.nodes));
  const [priorLevels, priorRelations, priorExam] = await Promise.all([
    readNodeLevels(t), readRelationTypes(t), readExamPlan(t),
  ]);
  const candidate = validateTreeCandidate({
    nodes: b.nodes, definitions: b.propertyDefinitions, priorDefinitions: baseline.propertyDefinitions,
    nodeLevels: b.nodeLevels === undefined ? priorLevels : b.nodeLevels,
    relationTypes: b.relationTypes === undefined ? priorRelations : b.relationTypes,
    baseline: baseline.nodes, priorNodeLevels:priorLevels, priorRelationTypes:priorRelations,
  });
  if (!(await allowedCollaborativeMedia(owner,t.id,candidate.nodes))) return fail(messages.invalidFilePropertyValue,403);
  const type = b.type ?? t.type;
  const color = b.color === undefined ? t.color : treeColor(b.color);
  const taskStages = b.taskStages === undefined ? (t.task_stages ?? null)
    : JSON.stringify(validateTaskStages(b.taskStages,readTaskStages(t.task_stages)) ?? null);
  const variants = b.nameVariants === undefined ? undefined : validateNameVariants(b.nameVariants);
  const examPlan = b.examPlan === undefined ? priorExam : normalizeExamPlan(b.examPlan);
  const nameKey = await assertAvailableTreeName(owner,b.name,t);
  return {...candidate, nameKey, previous, baseline, priorLevels, priorRelations, priorExam, type, color, taskStages, variants, examPlan};
}

export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.signInAndChangeTemporaryPassword, 401);
    const b: any = await r.json();
    if (b.action === "validateImport") {
      // Only authenticate/read the exact destination; never create records or
      // stage uploads as a side effect of candidate validation.
      if (!Array.isArray(b.nodes)) return fail(messages.invalidTreeData);
      if (b.targetId !== undefined) {
        if (typeof b.targetId !== "string" || !b.targetId) return fail(messages.onlyTheOwnerCanEditThisTree,403);
        const t = await ownerTree(b.targetId, u);
        if (!t) return fail(messages.onlyTheOwnerCanEditThisTree,403);
        const prepared = await prepareOwnedUpdate(b,t,u!.id);
        return prepared instanceof Response ? prepared : reply({ok:true});
      }
      const prepared = await prepareCreation(b,u!.id);
      return prepared instanceof Response ? prepared : reply({ok:true});
    }
    const terms=await termsRequired(u!.id);if(terms)return terms;
    const prepared = await prepareCreation(b,u!.id);
    if (prepared instanceof Response) return prepared;
    const {nodes,propertyDefinitions,nodeLevels,relationTypes,variants,taskStages,color,examPlan,nameKey} = prepared;
    const id = crypto.randomUUID();
    const now = Date.now();
    const actor = nodes.length ? await readAuditActor(u!.id, u!.email) : undefined;
    const stored = await storeNodes(
      id,
      stampNodeAudit(nodes, [], {}, now, actor),
      nodeLevels,
      relationTypes,
      examPlan,
    );
    const insert = db()
      .prepare(
        "INSERT INTO trees(id,owner,folder,name,name_key,type,color,visibility,pending,data,media_refs,property_schema,task_stages,version,updated) VALUES (?,?,?,?,?,?,?,'private',0,?,?,?,?,1,?)",
      )
      .bind(
        id,
        u!.id,
        b.folder || null,
        b.name.trim(),
        nameKey,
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
    if(treeNameConflict(e))return fail(messages.duplicateNamedEntry,409);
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
      if(b.action==="approve"){const terms=await termsRequired(t.owner);if(terms)return terms;}
      await updateTreeSharing(t.id, u!.id, b.action === "approve" ? "public" : "private", 0);
      return reply({ ok: true });
    }
    const t = await ownerTree(b.id, u);
    if (!t) {
      if (b.action !== undefined) return fail(messages.onlyTheOwnerCanEditThisTree, 403);
      const terms=await termsRequired(u!.id);if(terms)return terms;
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
      const terms=await termsRequired(u!.id);if(terms)return terms;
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
      // A moved branch may contain unchanged legacy sibling collisions; only
      // forbid a new collision of the incoming root in its destination.
      validateSiblingNames(next,[...destNodes,...merged.nodes.filter(n=>n.id!==ids.get(root.id))]);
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
      const terms=await termsRequired(u!.id);if(terms)return terms;
      await updateTreeSharing(t.id, u!.id, null, 1);
      return reply({ ok: true });
    }
    if (b.action === "private") {
      await updateTreeSharing(t.id, u!.id, "private", 0);
      return reply({ ok: true });
    }
    if (b.action === "detach") {
      const terms=await termsRequired(u!.id);if(terms)return terms;
      if (t.version !== b.version) return fail(messages.treeChangedBeforeMove, 409);
      const data = separateNodeAudit(await readAuditedNodes(t));
      const resolved = resolveProperties(t, validateNodes(data.nodes));
      const nodes = resolved.nodes;
      const root = nodes.find((n) => n.id === b.nodeId);
      if (!root) return fail(messages.nodeNotFound);
      if (root.shortcutTo) return fail(messages.cannotDetachShortcut);
      const nameKey=await assertAvailableTreeName(u!.id,root.name);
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
            "INSERT INTO trees(id,owner,folder,name,name_key,type,color,visibility,pending,data,media_refs,property_schema,task_stages,version,updated) SELECT ?,owner,folder,?,?,type,color,'private',0,?,?,?,task_stages,1,? FROM trees WHERE id=? AND version=?",
          )
          .bind(
            id,
            root.name,
            nameKey,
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
    if(t.visibility==="public"||t.pending||await db().prepare("SELECT 1 FROM permission_group_trees WHERE tree_id=? LIMIT 1").bind(t.id).first()){const terms=await termsRequired(u!.id);if(terms)return terms;}
    const prepared = await prepareOwnedUpdate(b,t,u!.id);
    if (prepared instanceof Response) return prepared;
    const {nodes,propertyDefinitions,nodeLevels,relationTypes,previous,baseline,priorLevels,priorRelations,priorExam,type,color,taskStages,variants,examPlan,nameKey} = prepared;
    const now = Date.now();
    const actor = nodes.length ? await readAuditActor(u!.id, u!.email) : undefined;
    const audited = stampNodeAudit(nodes, baseline.nodes, previous.nodeAudit, now, actor);
    const stored = await storeNodes(t.id, audited, nodeLevels, relationTypes, examPlan);
    const marker = crypto.randomUUID();
    const update = db()
      .prepare(
        "UPDATE trees SET name=?,name_key=COALESCE(?,name_key),folder=?,type=?,color=?,data=?,media_refs=?,property_schema=?,task_stages=?,version=version+1,updated=?,last_op=? WHERE id=? AND owner=? AND version=?",
      )
      .bind(
        b.name.trim(),
        nameKey,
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
    if(treeNameConflict(e))return fail(messages.duplicateNamedEntry,409);
    return fail(e instanceof Error ? e.message : messages.editFailed);
  }
}
export async function DELETE(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    const b: any = await r.json();
    if (!canWrite(u) || typeof b.id !== "string" || !b.id)
      return fail(messages.onlyOwnerCanDelete, 403);
    // A hard deletion receipt proves the authenticated owner deleted this exact
    // tree. D1 reports cascaded activity/grant rows in meta.changes, so a
    // successful delete can have changes > 1. Never interpret that as denial.
    // The receipt also makes retry safe for stale clients that saw a failed
    // response to a successful deletion. An unrelated or still-present tree
    // cannot satisfy this predicate.
    const receiptSql = "SELECT tree_id FROM draft_tree_deletions WHERE owner=? AND tree_id=? AND NOT EXISTS (SELECT 1 FROM trees WHERE id=?)";
    const receipt = () => db().prepare(receiptSql).bind(u!.id, b.id, b.id);
    const t = await ownerTree(b.id, u);
    if (!t) return await receipt().first()
      ? reply({ ok: true })
      : fail(messages.onlyOwnerCanDelete, 403);
    const [, , , , proof] = await db().batch([
      recordTreeDeletion(u!.id, t.id),
      db().prepare("DELETE FROM trees WHERE id=? AND owner=?").bind(t.id, u!.id),
      db().prepare("DELETE FROM tree_chunks WHERE tree_id=? AND NOT EXISTS (SELECT 1 FROM trees WHERE id=?)").bind(t.id, t.id),
      deleteLibraryName("tree", u!.id, t.id),
      receipt(),
    ]);
    return proof.results.length === 1 ? reply({ ok: true }) : fail(messages.onlyOwnerCanDelete, 403);
  } catch (e) {
    return fail(String(e));
  }
}
