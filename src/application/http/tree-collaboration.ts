import { activityStatements } from "../../infrastructure/cloudflare/tree-activity";
import { readAuditActor } from "../../infrastructure/cloudflare/audit-actor";
import { displayProfileKey } from "../../shared/accounts/display-profile";
import {
  collaborationFail,
  readProposal,
  readProposalPayload,
  reviewCollaborativeEdit,
  validCollaborationId,
} from "../tree-collaboration-service";
import { canWrite, db, fail, reply, safe, user } from "../../infrastructure/cloudflare/server";
import { communityVisibilityKey } from "../../infrastructure/cloudflare/community-settings";
import {
  activeAccountSql,
  collaborationName,
  effectiveRoleSql,
  isCollaborationRole,
  treeAccess,
  type CollaborationRole,
  type TreeAccessRow,
} from "../../infrastructure/cloudflare/tree-access";
import { messages } from "../../shared/i18n/translations";

type SummaryRow = {
  treeId: string;
  treeName: string;
  peerId: string;
  profile: string | null;
  role: CollaborationRole;
};
async function accessSummary(id: string) {
  const d = db();
  const [incoming, outgoing] = await Promise.all([
    d
      .prepare(
        `SELECT t.id AS treeId,t.name AS treeName,t.owner AS peerId,
      p.value AS profile,r.role
      FROM tree_grants r JOIN trees t ON t.id=r.tree_id LEFT JOIN user_preferences p ON p.owner=t.owner AND p.key=?1
      WHERE r.user_id=?2 AND t.owner<>?2 ORDER BY t.name,t.id`,
      )
      .bind(displayProfileKey, id)
      .all<SummaryRow>(),
    d
      .prepare(
        `SELECT t.id AS treeId,t.name AS treeName,r.user_id AS peerId,
      p.value AS profile,r.role
      FROM tree_grants r JOIN trees t ON t.id=r.tree_id LEFT JOIN user_preferences p ON p.owner=r.user_id AND p.key=?1
      WHERE t.owner=?2 AND r.user_id<>?2 AND ${activeAccountSql("r.user_id")} ORDER BY t.name,t.id`,
      )
      .bind(displayProfileKey, id)
      .all<SummaryRow>(),
  ]);
  return reply({
    incoming: incoming.results
      .filter((x) => isCollaborationRole(x.role))
      .map(({ peerId, profile, ...rest }) => ({
        ...rest,
        ownerId: peerId,
        ownerName: collaborationName(profile),
      })),
    outgoing: outgoing.results
      .filter((x) => isCollaborationRole(x.role))
      .map(({ peerId, profile, ...rest }) => ({
        ...rest,
        userId: peerId,
        name: collaborationName(profile),
      })),
  });
}

export async function GET(r: Request) {
  const u = await user(r);
  if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
  const params = new URL(r.url).searchParams;
  const treeId = params.get("treeId");
  const proposalId = params.get("proposalId");
  if (treeId === null && proposalId === null) return accessSummary(u!.id);
  if (!validCollaborationId(treeId) || (proposalId !== null && !validCollaborationId(proposalId)))
    return collaborationFail(r, "invalid", 400);
  const t = await db()
    .prepare("SELECT id,owner,visibility,pending FROM trees WHERE id=?")
    .bind(treeId)
    .first<TreeAccessRow>();
  const access = t && (await treeAccess(t, u));
  if (!access) return collaborationFail(r, "restricted", 404);
  if (access !== "owner") {
    if (proposalId) return collaborationFail(r, "restricted", 403);
    return reply({ access, grants: [], proposals: [] });
  }
  const d = db();
  const [grants, proposals] = await Promise.all([
    d
      .prepare(
        `SELECT g.user_id AS userId,g.role,p.value AS profile FROM tree_grants g
      LEFT JOIN user_preferences p ON p.owner=g.user_id AND p.key=?
      WHERE g.tree_id=? ORDER BY g.updated,g.user_id`,
      )
      .bind(displayProfileKey, treeId)
      .all<{ userId: string; role: CollaborationRole; profile: string | null }>(),
    d
      .prepare(
        `SELECT e.id,e.author_id AS authorId,e.base_version AS baseVersion,e.created_at AS createdAt,e.node_count AS nodeCount,p.value AS profile
      FROM tree_edit_proposals e LEFT JOIN user_preferences p ON p.owner=e.author_id AND p.key=?
      WHERE e.tree_id=? ORDER BY e.created_at DESC,e.id`,
      )
      .bind(displayProfileKey, treeId)
      .all<{
        id: string;
        authorId: string;
        baseVersion: number;
        createdAt: number;
        nodeCount: number;
        profile: string | null;
      }>(),
  ]);
  const result = {
    access,
    grants: grants.results.map(({ profile, ...row }) => ({
      ...row,
      name: collaborationName(profile),
    })),
    proposals: proposals.results.map(({ profile, ...row }) => ({
      ...row,
      authorName: collaborationName(profile),
    })),
  };
  if (!proposalId) return reply(result);
  if (!(await readProposal(treeId, proposalId))) return collaborationFail(r, "missing", 404);
  const proposal = await readProposalPayload(proposalId);
  return proposal ? reply({ ...result, proposal }) : collaborationFail(r, "missing", 404);
}

export async function PUT(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
    const { treeId, userId, role } = (await r.json()) as {
      treeId?: unknown;
      userId?: unknown;
      role?: unknown;
    };
    if (
      !validCollaborationId(treeId) ||
      !validCollaborationId(userId) ||
      userId === u!.id ||
      (role !== null && !isCollaborationRole(role))
    )
      return collaborationFail(r, "invalid", 400);
    const d = db();
    if (
      !(await d.prepare("SELECT id FROM trees WHERE id=? AND owner=?").bind(treeId, u!.id).first())
    )
      return collaborationFail(r, "restricted", 403);
    const at = Date.now();
    const actor = await readAuditActor(u!.id);
    const ownerGuard = `EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=?) AND ${activeAccountSql("?")}`;
    const currentRole = "(SELECT role FROM tree_grants WHERE tree_id=? AND user_id=?)";
    if (role === null) {
      const update = d.prepare(
          `DELETE FROM tree_grants WHERE tree_id=?1 AND user_id=?2
        AND EXISTS (SELECT 1 FROM trees WHERE id=?1 AND owner=?3) AND ${activeAccountSql("?3")}`,
        )
        .bind(treeId, userId, u!.id);
      await d.batch([
        ...activityStatements({
          treeId, at, kind: "permission", actor,
          guard: { sql: `${ownerGuard} AND ${currentRole} IS NOT NULL`,
            args: [treeId, u!.id, u!.id, treeId, userId] },
        }),
        update,
      ]);
      return reply({ ok: true });
    }
    const update = d.prepare(
        `INSERT INTO tree_grants(tree_id,user_id,role,updated)
      SELECT t.id,?2,?3,?4 FROM trees t WHERE t.id=?1 AND t.owner=?5
      AND ${activeAccountSql("?5")} AND ${activeAccountSql("?2")}
      AND (${effectiveRoleSql("t.id", "?2")} IS NOT NULL OR EXISTS
        (SELECT 1 FROM user_preferences WHERE owner=?2 AND key=?6 AND value='true'))
      ON CONFLICT(tree_id,user_id) DO UPDATE SET role=excluded.role,updated=excluded.updated`,
      )
      .bind(treeId, userId, role, at, u!.id, communityVisibilityKey);
    const results = await d.batch([
      ...activityStatements({
        treeId, at, kind: "permission", actor,
        guard: { sql: `${ownerGuard} AND ${activeAccountSql("?")}
          AND ${currentRole} IS NOT ? AND (${currentRole} IS NOT NULL OR EXISTS
            (SELECT 1 FROM user_preferences WHERE owner=? AND key=? AND value='true'))`,
          args: [treeId, u!.id, u!.id, userId, treeId, userId, role, treeId, userId, userId, communityVisibilityKey] },
      }),
      update,
    ]);
    return results.at(-1)?.meta.changes
      ? reply({ ok: true })
      : collaborationFail(r, "targetUnavailable", 404);
  } catch {
    return collaborationFail(r, "invalid", 400);
  }
}

export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
    const { treeId, proposalId, decision } = (await r.json()) as {
      treeId?: unknown;
      proposalId?: unknown;
      decision?: unknown;
    };
    if (
      !validCollaborationId(treeId) ||
      !validCollaborationId(proposalId) ||
      (decision !== "approve" && decision !== "reject")
    )
      return collaborationFail(r, "invalid", 400);
    return await reviewCollaborativeEdit(r, u!, treeId, proposalId, decision);
  } catch {
    return collaborationFail(r, "invalid", 400);
  }
}
