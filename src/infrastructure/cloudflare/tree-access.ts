import { isUnblocked } from "./moderation-safety";
import {
  displayProfileKey,
  normalizeDisplayProfile,
} from "../../shared/accounts/display-profile";
import { canWrite, db, type User } from "./server";
import { suspensionKey } from "./account-access";

export type CollaborationRole = "read" | "propose" | "edit";
export type TreeAccess = "owner" | CollaborationRole | null;
export type TreeAccessRow = {
  id: string;
  owner: string;
  visibility: string;
  pending?: number | boolean;
};
export const isCollaborationRole = (role: unknown): role is CollaborationRole =>
  role === "read" || role === "propose" || role === "edit";

// Every access mutation checks the individual tree grant again in its UPDATE/INSERT.
export const directRoleSql = (tree: string, user: string) =>
  `(SELECT role FROM effective_tree_grants WHERE tree_id=${tree} AND user_id=${user})`;
export const effectiveRoleSql = (tree: string, user: string) =>
  `(SELECT role FROM effective_broad_tree_grants WHERE tree_id=${tree} AND user_id=${user})`;

export const activeAccountSql = (
  user: string,
) => `EXISTS (SELECT 1 FROM users ca WHERE ca.id=${user}
  AND ca.must_change=0 AND NOT EXISTS (SELECT 1 FROM user_preferences cp
    WHERE cp.owner=ca.id AND cp.key='${suspensionKey}'))`;

export async function treeAccess(tree: TreeAccessRow, u: User | null): Promise<TreeAccess> {
  if (tree.owner === u?.id) return "owner";
  if (canWrite(u)) {
    const row = await db()
      .prepare(
        `SELECT ${effectiveRoleSql("scope.id", "actor.id")} AS role
      FROM trees scope, users actor WHERE scope.id=? AND actor.id=? AND ${activeAccountSql("actor.id")}`,
      )
      .bind(tree.id, u!.id)
      .first<{ role: CollaborationRole | null }>();
    if (isCollaborationRole(row?.role)) return row.role;
  }
  return (tree.visibility === "public" && (!u||await isUnblocked(u.id,tree.owner))) || (u?.role === "admin" && !!tree.pending) ? "read" : null;
}

export type TreeCollaborator = { userId: string; name: string; role: CollaborationRole };
export function collaborationName(value: string | null | undefined): string {
  try {
    return value ? normalizeDisplayProfile(JSON.parse(value))?.primaryName || "" : "";
  } catch {
    return "";
  }
}

export async function readTreeCollaborators(treeId: string, ownerView=false): Promise<TreeCollaborator[]> {
  const rows = await db()
    .prepare(
      `SELECT u.id AS userId, p.value AS profile, g.role
    FROM ${ownerView?"effective_broad_tree_grants":"effective_tree_grants"} g JOIN users u ON u.id=g.user_id JOIN trees t ON t.id=g.tree_id
    LEFT JOIN user_preferences p ON p.owner=u.id AND p.key=?2
    WHERE g.tree_id=?1 AND u.id<>t.owner AND ${activeAccountSql("u.id")}`,
    )
    .bind(treeId, displayProfileKey)
    .all<{ userId: string; profile: string | null; role: CollaborationRole }>();
  return rows.results
    .filter((row) => isCollaborationRole(row.role))
    .map(({ userId, profile, role }) => ({ userId, name: collaborationName(profile), role }));
}
