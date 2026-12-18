import { displayProfileKey } from "../shared/accounts/display-profile";
import { db } from "../infrastructure/cloudflare/server";
import {
  activeAccountSql,
  collaborationName,
  effectiveRoleSql,
  isCollaborationRole,
  type CollaborationRole,
} from "../infrastructure/cloudflare/tree-access";
import type { Node, Tree } from "../domain/trees/model";
import { dataColors } from "../shared/theme/colors";

export function sharedMetaTreeId(nodeId: string): string | undefined {
  return nodeId.startsWith("shared:") ? nodeId.slice(7) : undefined;
}
type Grant = { treeId: string; profile: string | null; role: CollaborationRole };
type Inbound = Grant & { name: string; color: string | null; type: string; visibility: string };
export async function projectManagementCollaborations(tree: Tree, owner: string): Promise<Tree> {
  const [outbound, inbound] = await Promise.all([
    db()
      .prepare(
        `WITH candidates(treeId,userId) AS (SELECT tree_id,user_id FROM tree_grants)
      SELECT t.id AS treeId,p.value AS profile,${effectiveRoleSql("t.id", "c.userId")} AS role
      FROM trees t JOIN candidates c ON c.treeId=t.id LEFT JOIN user_preferences p ON p.owner=c.userId AND p.key=?
      WHERE t.owner=? AND c.userId<>t.owner AND ${activeAccountSql("c.userId")} ORDER BY t.id,p.value,c.userId`,
      )
      .bind(displayProfileKey, owner)
      .all<Grant>(),
    db()
      .prepare(
        `WITH actor AS (SELECT ? AS id)
      SELECT t.id AS treeId,t.name,t.color,t.type,t.visibility,p.value AS profile,${effectiveRoleSql("t.id", "actor.id")} AS role
      FROM trees t CROSS JOIN actor LEFT JOIN user_preferences p ON p.owner=t.owner AND p.key=?
      WHERE t.owner<>actor.id AND ${activeAccountSql("actor.id")} AND ${effectiveRoleSql("t.id", "actor.id")} IS NOT NULL ORDER BY t.name,t.id`,
      )
      .bind(owner, displayProfileKey)
      .all<Inbound>(),
  ]);
  const given = new Map<string, NonNullable<Node["metaPermissionGiven"]>>();
  for (const grant of outbound.results)
    if (isCollaborationRole(grant.role)) {
      const list = given.get(grant.treeId) || [];
      list.push({ name: collaborationName(grant.profile), role: grant.role });
      given.set(grant.treeId, list);
    }
  const nodes = tree.nodes.map((n) => ({ ...n, metaPermissionGiven: given.get(n.id.slice(5)) }));
  const shared: Node[] = inbound.results
    .filter((x) => isCollaborationRole(x.role))
    .map((row, i) => ({
      id: "shared:" + row.treeId,
      parentId: null,
      kind: "item",
      name: row.name,
      color: row.color || dataColors.node,
      order: nodes.length + i,
      description: "",
      image: "",
      props: [],
      metaType: row.type,
      metaVisibility: row.visibility,
      metaPermissionReceived: [{ name: collaborationName(row.profile), role: row.role }],
    }));
  return { ...tree, nodes: [...nodes, ...shared] };
}
