import { summarizeTreeActivity } from "../domain/trees/activity";
import { activityRevisionGuard, activityStatements } from "../infrastructure/cloudflare/tree-activity";
import {
  validatePropertyLevels,
  validateRequiredPropertyChanges,
} from "../domain/properties/property-applicability";
import {
  validateDefinitions,
  normalizeProperties,
  resolveProperties,
} from "../domain/properties/tree-properties";
import { normalizeRelationTypes, validateNodeRelations } from "../domain/trees/node-relations";
import { normalizeNodeLevels, validateRankedTree } from "../domain/trees/node-levels";
import { validateNodes } from "../domain/trees/model";
import { separateNodeAudit, stampNodeAudit } from "../domain/trees/node-audit";
import { validateTaskStages, readTaskStages } from "../domain/trees/task-stages";
import {
  collaborationText,
  type CollaborationMessage,
} from "./http/collaboration-copy";
import { readAuditActor } from "../infrastructure/cloudflare/audit-actor";
import {
  db,
  fail,
  prepareStoredNodes,
  readAuditedNodes,
  readNodeLevels,
  readRelationTypes,
  readExamPlan,
  reply,
  type User,
} from "../infrastructure/cloudflare/server";
import {
  activeAccountSql,
  effectiveRoleSql,
  treeAccess,
  type TreeAccessRow,
} from "../infrastructure/cloudflare/tree-access";
import { allowedCollaborativeMedia } from "../infrastructure/cloudflare/tree-media-access";

type StoredTree = TreeAccessRow & {
  data: string;
  version: number;
  property_schema?: string;
  task_stages?: string;
};
type TreeInput = {
  id?: unknown;
  version?: unknown;
  nodes: unknown;
  propertyDefinitions?: unknown;
  taskStages?: unknown;
  nodeLevels?: unknown;
  relationTypes?: unknown;
};
type ProposedEdit = {
  id: string;
  tree_id: string;
  author_id: string;
  base_version: number;
  created_at: number;
  node_count: number;
};

export const collaborationFail = (r: Request, key: CollaborationMessage, status: number) =>
  fail(collaborationText(r, key), status);
export const validCollaborationId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);

async function validatedEdit(tree: StoredTree, b: TreeInput) {
  const previous = separateNodeAudit(await readAuditedNodes(tree));
  const baseline = resolveProperties(tree, validateNodes(previous.nodes));
  const propertyDefinitions =
    b.propertyDefinitions === undefined
      ? baseline.propertyDefinitions
      : validateDefinitions(b.propertyDefinitions, baseline.propertyDefinitions);
  const nodes = normalizeProperties(validateNodes(b.nodes), propertyDefinitions);
  const nodeLevels =
    b.nodeLevels === undefined ? await readNodeLevels(tree) : normalizeNodeLevels(b.nodeLevels);
  const relationTypes =
    b.relationTypes === undefined
      ? await readRelationTypes(tree)
      : normalizeRelationTypes(b.relationTypes);
  const taskStages =
    b.taskStages === undefined
      ? readTaskStages(tree.task_stages)
      : validateTaskStages(b.taskStages);
  validateRankedTree(nodes, nodeLevels);
  validateNodeRelations(nodes, relationTypes);
  validatePropertyLevels(propertyDefinitions, nodeLevels);
  validateRequiredPropertyChanges(nodes, baseline.nodes, propertyDefinitions);
  return {
    edit: { nodes, propertyDefinitions, nodeLevels, relationTypes, taskStages },
    previous,
    baseline,
  };
}

// Use separate proposal chunks: they must not be visible as live data or be
// garbage-collected with superseded tree revisions. Chunks fit D1 row limits.
function proposalChunks(id: string, value: Uint8Array) {
  const result = [];
  let previous = 0;
  let position = 0;
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  while (previous < value.length) {
    let end = Math.min(previous + 350_000, value.length);
    while (end < value.length && (value[end] & 0xc0) === 0x80) end--;
    result.push(
      db()
        .prepare(
          `INSERT INTO tree_edit_proposal_chunks(proposal_id,position,content)
      SELECT ?1,?2,?3 WHERE EXISTS (SELECT 1 FROM tree_edit_proposals WHERE id=?1)`,
        )
        .bind(id, position++, decoder.decode(value.subarray(previous, end))),
    );
    previous = end;
  }
  return result;
}

export async function readProposal(treeId: string, proposalId: string) {
  return db()
    .prepare("SELECT * FROM tree_edit_proposals WHERE tree_id=? AND id=?")
    .bind(treeId, proposalId)
    .first<ProposedEdit>();
}

export async function readProposalPayload(id: string): Promise<TreeInput | null> {
  const chunks = await db()
    .prepare("SELECT content FROM tree_edit_proposal_chunks WHERE proposal_id=? ORDER BY position")
    .bind(id)
    .all<{ content: string }>();
  if (!chunks.results.length) return null;
  try {
    return JSON.parse(chunks.results.map((row) => row.content).join(""));
  } catch {
    return null;
  }
}

const mediaRefsFor = (nodes: { image: string }[]) =>
  JSON.stringify([
    ...new Set(
      nodes.map((n) => /^\/api\/media\?id=([a-f0-9-]{36})$/.exec(n.image)?.[1]).filter(Boolean),
    ),
  ]);

export async function saveCollaborativeEdit(r: Request, u: User, b: TreeInput) {
  if (!validCollaborationId(b.id)) return collaborationFail(r, "invalid", 400);
  const tree = await db().prepare("SELECT * FROM trees WHERE id=?").bind(b.id).first<StoredTree>();
  const access = tree && (await treeAccess(tree, u));
  if (!tree || (access !== "propose" && access !== "edit"))
    return collaborationFail(r, "restricted", 403);
  if (tree.version !== b.version) return collaborationFail(r, "stale", 409);
  const validated = await validatedEdit(tree, b);
  if (!(await allowedCollaborativeMedia(u.id, tree.id, validated.edit.nodes)))
    return collaborationFail(r, "invalidAttachment", 403);
  if (access === "propose") {
    // JSON normally omits undefined. Persist an explicit null so approving
    // a proposal to reset settings cannot silently restore the old settings.
    const encoder = new TextEncoder();
    const proposed = encoder.encode(
      JSON.stringify({
        ...validated.edit,
        nodeLevels: validated.edit.nodeLevels ?? null,
        relationTypes: validated.edit.relationTypes ?? null,
        taskStages: validated.edit.taskStages ?? null,
      }),
    );
    if (
      proposed.byteLength > 15_000_000 ||
      encoder.encode(JSON.stringify(validated.edit.nodes)).byteLength > 12_000_000
    )
      return collaborationFail(r, "large", 413);
    const id = crypto.randomUUID();
    const [result] = await db().batch([
      db()
        .prepare(
          `INSERT OR REPLACE INTO tree_edit_proposals(id,tree_id,author_id,base_version,created_at,node_count,media_refs)
        SELECT ?1,t.id,?2,t.version,?3,?4,?5 FROM trees t
        WHERE t.id=?6 AND t.version=?7 AND ${activeAccountSql("?2")} AND ${effectiveRoleSql("t.id", "?2")}='propose'`,
        )
        .bind(
          id,
          u.id,
          Date.now(),
          validated.edit.nodes.length,
          mediaRefsFor(validated.edit.nodes),
          tree.id,
          tree.version,
        ),
      ...proposalChunks(id, proposed),
    ]);
    return result.meta.changes
      ? reply({ proposed: true, proposalId: id, version: tree.version })
      : collaborationFail(r, "stale", 409);
  }
  return applyCollaborativeEdit(r, tree, validated, u);
}

async function applyCollaborativeEdit(
  r: Request,
  tree: StoredTree,
  { edit, previous, baseline }: Awaited<ReturnType<typeof validatedEdit>>,
  author: User,
  approval?: { owner: string; id: string },
) {
  const now = Date.now();
  // Do not store an email-derived name as collaborative provenance.
  const actor = await readAuditActor(author.id);
  const audited = stampNodeAudit(edit.nodes, baseline.nodes, previous.nodeAudit, now, actor);
  const marker = crypto.randomUUID();
  const stored = prepareStoredNodes(tree.id, audited, edit.nodeLevels, edit.relationTypes, {
    sql: "EXISTS (SELECT 1 FROM trees WHERE id=? AND last_op=?)",
    binds: [tree.id, marker],
  }, await readExamPlan(tree));
  const authorization = approval
    ? `t.owner=?10 AND ${activeAccountSql("?10")} AND ${activeAccountSql("?9")}
      AND ${effectiveRoleSql("t.id", "?9")} IN ('edit','propose')
      AND EXISTS (SELECT 1 FROM tree_edit_proposals p
        WHERE p.id=?11 AND p.tree_id=t.id AND p.author_id=?9 AND p.base_version=t.version)`
    : `${activeAccountSql("?9")} AND ${effectiveRoleSql("t.id", "?9")}='edit'`;
  const update = db()
    .prepare(
      `UPDATE trees AS t SET data=?1,media_refs=?2,property_schema=?3,task_stages=?4,
    version=version+1,updated=?5,last_op=?6 WHERE t.id=?7 AND t.version=?8 AND ${authorization}`,
    )
    .bind(
      stored.data,
      stored.mediaRefs,
      JSON.stringify(edit.propertyDefinitions),
      JSON.stringify(edit.taskStages ?? null),
      now,
      marker,
      tree.id,
      tree.version,
      author.id,
      ...(approval ? [approval.owner, approval.id] : []),
    );
  // Conditional INSERTs avoid unpublished revision chunks on a stale update.
  // Prepared tree chunk writes are already size-checked; writes are one transaction.
  const summary = summarizeTreeActivity(baseline.nodes, edit.nodes);
  const [priorLevels, priorRelations] = await Promise.all([readNodeLevels(tree), readRelationTypes(tree)]);
  const changed = Object.values(summary.counts).some(Boolean) ||
    JSON.stringify([edit.propertyDefinitions, edit.taskStages, edit.nodeLevels, edit.relationTypes]) !==
    JSON.stringify([baseline.propertyDefinitions, readTaskStages(tree.task_stages), priorLevels, priorRelations]);
  const result = await db().batch([
    update,
    ...stored.statements,
    ...(changed ? activityStatements({
      treeId: tree.id, at: now, kind: "save", actor, summary,
      guard: activityRevisionGuard(tree.id, marker),
    }) : []),
    ...(approval
      ? [
          db()
            .prepare(
              `DELETE FROM tree_edit_proposals WHERE id=? AND EXISTS
      (SELECT 1 FROM trees WHERE id=? AND last_op=?)`,
            )
            .bind(approval.id, tree.id, marker),
        ]
      : []),
  ]);
  if (!result[0].meta.changes) return collaborationFail(r, "stale", 409);
  return reply({ ok: true, version: tree.version + 1, typeChanged: false });
}

export async function reviewCollaborativeEdit(
  r: Request,
  owner: User,
  treeId: string,
  proposalId: string,
  decision: "approve" | "reject",
) {
  const tree = await db()
    .prepare("SELECT * FROM trees WHERE id=? AND owner=?")
    .bind(treeId, owner.id)
    .first<StoredTree>();
  if (!tree) return collaborationFail(r, "restricted", 403);
  const proposal = await readProposal(treeId, proposalId);
  if (!proposal) return collaborationFail(r, "missing", 404);
  if (decision === "reject") {
    const result = await db()
      .prepare(
        `DELETE FROM tree_edit_proposals WHERE id=?1 AND tree_id=?2
      AND EXISTS (SELECT 1 FROM trees WHERE id=?2 AND owner=?3) AND ${activeAccountSql("?3")}`,
      )
      .bind(proposalId, treeId, owner.id)
      .run();
    return result.meta.changes ? reply({ ok: true }) : collaborationFail(r, "missing", 404);
  }
  if (tree.version !== proposal.base_version) return collaborationFail(r, "stale", 409);
  const author = await db()
    .prepare(
      `SELECT u.id,u.email,u.role,u.must_change,u.email_verified FROM users u WHERE u.id=?1
    AND ${activeAccountSql("?1")}`,
    )
    .bind(proposal.author_id)
    .first<User>();
  const role = author && (await treeAccess(tree, author));
  if (!author || (role !== "propose" && role !== "edit"))
    return collaborationFail(r, "revoked", 409);
  const payload = await readProposalPayload(proposalId);
  if (!payload) return collaborationFail(r, "missing", 404);
  const validated = await validatedEdit(tree, payload);
  if (!(await allowedCollaborativeMedia(author.id, tree.id, validated.edit.nodes)))
    return collaborationFail(r, "invalidAttachment", 403);
  return applyCollaborativeEdit(r, tree, validated, author, { owner: owner.id, id: proposalId });
}
