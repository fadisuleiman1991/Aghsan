import {builtinKeys} from "./policy";
import {displayProfileKey} from "../../shared/accounts/display-profile";
// Server binds viewer identity from authenticated session, never client-supplied actor IDs.
// These statements are intended for parameterized D1 use, not direct client execution.
export const visibleGroupsSql=`
SELECT g.id,g.name,g.owner_id AS ownerId,
  (SELECT p.value FROM user_preferences p WHERE p.owner=g.owner_id AND p.key='${displayProfileKey}') AS ownerProfile,
  CASE WHEN g.owner_id=?1 THEN (SELECT count(*) FROM permission_group_roster r WHERE r.group_id=g.id) ELSE NULL END AS memberCount,
  CASE WHEN g.owner_id=?1 THEN g.folder_id ELSE NULL END AS folderId,
  CASE WHEN g.owner_id<>?1 THEN (SELECT p.folder_id FROM permission_incoming_placements p WHERE p.group_id=g.id AND p.user_id=?1) ELSE NULL END AS placementFolderId,
  CASE WHEN g.owner_id=?1 THEN 1 ELSE 0 END AS own
FROM permission_groups g
JOIN users viewer ON viewer.id=?1
WHERE viewer.must_change=0 AND NOT EXISTS (SELECT 1 FROM user_preferences p WHERE p.owner=viewer.id AND p.key='internal:accountSuspended')
 AND (g.owner_id=viewer.id OR EXISTS (
 SELECT 1 FROM permission_active_members am WHERE am.group_id=g.id AND am.user_id=viewer.id))
ORDER BY own DESC,g.name,g.id LIMIT 1001`;
export const ownFoldersSql=`
SELECT f.id,f.name,f.parent_id AS parentId FROM permission_group_folders f JOIN users u ON u.id=f.owner_id
WHERE f.owner_id=?1 AND u.must_change=0 AND NOT EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended')
ORDER BY f.name,f.id LIMIT 1001`;
export const groupRosterSql=`
SELECT m.email FROM permission_group_roster m JOIN permission_groups g ON g.id=m.group_id
JOIN users u ON u.id=g.owner_id
WHERE g.id=?1 AND g.owner_id=?2 AND u.must_change=0
AND NOT EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended')
ORDER BY m.email LIMIT 1001`;
// List only genuinely accessible tree rows; known field keys come from the actual
// schema and built-in catalogue, not arbitrary stale rule IDs. The same guard is
// used in the tree-detail query before returning even the title.
const approvedRead=(actor:string)=>`EXISTS(SELECT 1 FROM permission_matrix_read_requests r WHERE r.group_id=m.group_id AND r.tree_id=m.tree_id AND r.user_id=${actor} AND r.status='approved' AND r.matrix=m.matrix)`;
const pendingRead=`m.group_id IS NOT NULL AND (json_extract(m.matrix,'$.tree.read')='propose' OR EXISTS(SELECT 1 FROM json_each(m.matrix,'$.fields') WHERE json_extract(value,'$.read')='propose'))`;
const knownFieldGrantSql=(actor:string)=>`EXISTS (
 WITH RECURSIVE defs(value) AS (
   SELECT value FROM json_each(CASE WHEN json_valid(t.property_schema) THEN t.property_schema ELSE '[]' END)
   UNION ALL SELECT c.value FROM defs d,json_each(d.value,'$.children') c WHERE json_type(d.value,'$.children')='array'
 ), keys(key) AS (
   SELECT value FROM json_each('${JSON.stringify(builtinKeys.map(k=>"builtin:"+k))}')
   UNION SELECT 'custom:'||json_extract(d.value,'$.id') FROM defs d WHERE json_type(d.value,'$.id')='text'
 )
 SELECT 1 FROM keys k LEFT JOIN permission_group_fields f
 ON f.group_id=gt.group_id AND f.tree_id=gt.tree_id AND f.field_key=k.key
 WHERE (m.group_id IS NULL AND COALESCE(f.role,gt.whole_role)<>'none') OR (m.group_id IS NOT NULL AND (COALESCE((SELECT json_extract(value,'$.read') FROM json_each(m.matrix,'$.fields') WHERE key=k.key),json_extract(m.matrix,'$.tree.read'))='direct' OR (COALESCE((SELECT json_extract(value,'$.read') FROM json_each(m.matrix,'$.fields') WHERE key=k.key),json_extract(m.matrix,'$.tree.read'))='propose' AND ${approvedRead(actor)})))
)`;
const groupTreeName=`CASE WHEN g.owner_id=u.id OR (m.group_id IS NULL AND (gt.scope_mode='whole' AND gt.whole_role<>'none')) OR ${knownFieldGrantSql('u.id')} THEN t.name ELSE NULL END`;
const groupTreeRows=(actor:string,groupCondition:string)=>`
FROM permission_group_trees gt JOIN permission_groups g ON g.id=gt.group_id
JOIN trees t ON t.id=gt.tree_id AND t.owner=g.owner_id
LEFT JOIN permission_operation_matrices m ON m.group_id=gt.group_id AND m.tree_id=gt.tree_id
JOIN users u ON u.id=${actor}
WHERE ${groupCondition}u.must_change=0 AND NOT EXISTS (SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended')
AND (g.owner_id=u.id OR EXISTS(SELECT 1 FROM permission_scoped_grants m WHERE m.group_id=g.id AND m.tree_id=t.id AND m.user_id=u.id))
-- Even group members must not see the names of trees with no permission at all.
AND (g.owner_id=u.id OR (m.group_id IS NULL AND gt.scope_mode='whole' AND gt.whole_role<>'none') OR ${knownFieldGrantSql('u.id')} OR (${pendingRead}))`;
export const ownOrMemberGroupTreesSql=`
SELECT gt.tree_id AS treeId,${groupTreeName} AS name,CASE WHEN g.owner_id<>u.id AND ${pendingRead} AND NOT ${approvedRead('u.id')} THEN 1 ELSE 0 END AS readApprovalRequired,CASE WHEN g.owner_id<>u.id AND EXISTS(SELECT 1 FROM permission_matrix_read_requests r WHERE r.group_id=m.group_id AND r.tree_id=m.tree_id AND r.user_id=u.id AND r.status='pending' AND r.matrix=m.matrix) THEN 1 ELSE 0 END AS readRequestPending,gt.whole_role AS wholeRole,COALESCE(m.scope_mode,gt.scope_mode) AS scopeMode,m.matrix AS matrix
${groupTreeRows("?2","g.id=?1 AND ")}
ORDER BY name,t.id LIMIT 1001`;
// Lightweight asset projection. Do not select member rosters, matrix values,
// field overrides, or protected titles in this bulk read.
export const permissionAssetTreesSql=`
SELECT g.id AS groupId,gt.tree_id AS treeId,${groupTreeName} AS name,COALESCE(m.scope_mode,gt.scope_mode) AS scopeMode
${groupTreeRows("?1","")}
ORDER BY groupId,name,t.id LIMIT 20001`;
export const fieldRulesSql=`
SELECT s.group_id AS groupId,s.whole_role AS wholeRole,COALESCE(m.scope_mode,s.scope_mode) AS scopeMode,f.field_key AS fieldKey,f.role,m.matrix AS matrix,CASE WHEN ${approvedRead('s.user_id')} THEN 1 ELSE 0 END AS readApproved
FROM permission_scoped_grants s LEFT JOIN permission_group_fields f
ON f.group_id=s.group_id AND f.tree_id=s.tree_id
LEFT JOIN permission_operation_matrices m ON m.group_id=s.group_id AND m.tree_id=s.tree_id
WHERE s.tree_id=?1 AND s.user_id=?2
ORDER BY s.group_id,f.field_key`;

const groupOwnerGuard=(group:string,actor:string)=>`EXISTS (
 SELECT 1 FROM permission_groups g JOIN users u ON u.id=g.owner_id
 WHERE g.id=${group} AND g.owner_id=${actor} AND u.must_change=0
 AND NOT EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended'))`;
const ownerActive=(actor:string)=>`EXISTS (SELECT 1 FROM users u WHERE u.id=${actor} AND u.must_change=0
 AND NOT EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended'))`;
const incomingMemberGuard=(group:string,actor:string)=>`EXISTS(
 SELECT 1 FROM permission_groups g JOIN permission_active_members am ON am.group_id=g.id
 WHERE g.id=${group} AND g.owner_id<>${actor} AND am.user_id=${actor})`;
export const moveIncomingGroupSql=`INSERT INTO permission_incoming_placements(group_id,user_id,folder_id)
SELECT ?1,?2,?3 WHERE ${incomingMemberGuard("?1","?2")} AND (?3 IS NULL OR EXISTS(
 SELECT 1 FROM permission_group_folders f WHERE f.id=?3 AND f.owner_id=?2))
ON CONFLICT(group_id,user_id) DO UPDATE SET folder_id=excluded.folder_id`;
export const leaveGroupSql=`INSERT INTO permission_group_departures(group_id,user_id)
SELECT ?1,?2 WHERE ${incomingMemberGuard("?1","?2")}`;
export const createFolderSql=`INSERT INTO permission_group_folders(id,owner_id,parent_id,name)
SELECT ?1,?2,?3,?4 WHERE ${ownerActive("?2")}`;
export const createGroupSql=`INSERT INTO permission_groups(id,owner_id,folder_id,name,name_key)
SELECT ?1,?2,?3,?4,?5 WHERE ${ownerActive("?2")}`;
export const addMemberSql=`INSERT INTO permission_group_members(group_id,email)
SELECT ?1,?2 WHERE ${groupOwnerGuard("?1","?3")}
ON CONFLICT(group_id,email) DO UPDATE SET email=excluded.email WHERE EXISTS(SELECT 1 FROM permission_group_departures d JOIN users u ON u.id=d.user_id WHERE d.group_id=?1 AND u.email=?2)`;
export const revokeBoundMemberSql=`DELETE FROM permission_group_bound_members WHERE group_id=?1 AND 'legacy-'||substr(group_id,8)||'@account.invalid'=?2 AND ${groupOwnerGuard("?1","?3")}`;
export const revokeMemberSql=`DELETE FROM permission_group_members WHERE group_id=?1 AND email=?2 AND ${groupOwnerGuard("?1","?3")}`;
// Creating a group membership is intentionally insert-only: a second
// request must never replace an existing permission grant or scope.
export const attachGroupTreeSql=`INSERT INTO permission_group_trees(group_id,tree_id,whole_role,scope_mode)
SELECT ?1,?2,'none','scoped' WHERE ${groupOwnerGuard("?1","?3")}
AND EXISTS(SELECT 1 FROM trees t WHERE t.id=?2 AND t.owner=?3 AND t.id<>'system-code' AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id))
ON CONFLICT(group_id,tree_id) DO NOTHING`;
export const setTreeRoleSql=`INSERT INTO permission_group_trees(group_id,tree_id,whole_role,scope_mode)
SELECT ?1,?2,?3,COALESCE(?5,'scoped') WHERE ${groupOwnerGuard("?1","?4")}
AND EXISTS(SELECT 1 FROM trees t WHERE t.id=?2 AND t.owner=?4 AND t.id<>'system-code' AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id))
ON CONFLICT(group_id,tree_id) DO UPDATE SET whole_role=excluded.whole_role,scope_mode=COALESCE(?5,CASE WHEN excluded.whole_role='none' THEN 'scoped' ELSE permission_group_trees.scope_mode END) WHERE NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=?1 AND m.tree_id=?2)`;
export const setFieldRoleSql=`INSERT INTO permission_group_fields(group_id,tree_id,field_key,role)
SELECT ?1,?2,?3,?4 WHERE ${groupOwnerGuard("?1","?5")}
AND EXISTS(SELECT 1 FROM permission_group_trees gt JOIN trees t ON t.id=gt.tree_id WHERE gt.group_id=?1 AND gt.tree_id=?2 AND t.owner=?5 AND t.property_schema IS ?6 AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=?1 AND m.tree_id=?2))
ON CONFLICT(group_id,tree_id,field_key) DO UPDATE SET role=excluded.role`;
export const clearFieldRoleSql=`DELETE FROM permission_group_fields WHERE group_id=?1 AND tree_id=?2 AND field_key=?3 AND ${groupOwnerGuard("?1","?4")}
AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=?1 AND m.tree_id=?2)
AND EXISTS(SELECT 1 FROM trees t WHERE t.id=?2 AND t.owner=?4 AND t.id<>'system-code' AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id))`;
export const removeGroupTreeSql=`DELETE FROM permission_group_trees WHERE group_id=?1 AND tree_id=?2 AND ${groupOwnerGuard("?1","?3")}`;
export const groupDetailsSql=`
SELECT g.id,g.name,g.owner_id AS ownerId,
 (SELECT p.value FROM user_preferences p WHERE p.owner=g.owner_id AND p.key='${displayProfileKey}') AS ownerProfile,
 CASE WHEN g.owner_id=?2 THEN (SELECT count(*) FROM permission_group_roster r WHERE r.group_id=g.id) ELSE NULL END AS memberCount,
 CASE WHEN g.owner_id<>?2 THEN (SELECT p.folder_id FROM permission_incoming_placements p WHERE p.group_id=g.id AND p.user_id=?2) ELSE NULL END AS placementFolderId,
 CASE WHEN g.owner_id=?2 THEN 1 ELSE 0 END AS own
FROM permission_groups g JOIN users u ON u.id=?2
WHERE g.id=?1 AND u.must_change=0 AND NOT EXISTS (SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended')
 AND (g.owner_id=u.id OR EXISTS (SELECT 1 FROM permission_active_members am WHERE am.group_id=g.id AND am.user_id=u.id))`;
export const ownerGroupTreeFieldsSql=`
SELECT f.tree_id AS treeId,f.field_key AS fieldKey,f.role,NULL AS operations
FROM permission_group_fields f JOIN permission_groups g ON g.id=f.group_id JOIN trees t ON t.id=f.tree_id AND t.owner=g.owner_id
WHERE g.id=?1 AND ${groupOwnerGuard("?1","?2")}
 AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=f.group_id AND m.tree_id=f.tree_id)
UNION ALL
SELECT m.tree_id AS treeId,f.key AS fieldKey,'none' AS role,f.value AS operations
FROM permission_operation_matrices m JOIN permission_groups g ON g.id=m.group_id JOIN trees t ON t.id=m.tree_id AND t.owner=g.owner_id,
json_each(m.matrix,'$.fields') f
WHERE g.id=?1 AND ${groupOwnerGuard("?1","?2")}
ORDER BY treeId,fieldKey LIMIT 1001`;
export const renameGroupSql=`UPDATE permission_groups SET name=?2,folder_id=?3,name_key=COALESCE(?5,name_key) WHERE id=?1 AND name=?6 AND ${groupOwnerGuard("?1","?4")}`;
export const renameFolderSql=`UPDATE permission_group_folders SET name=?2,parent_id=?3 WHERE id=?1 AND owner_id=?4 AND ${ownerActive("?4")}`;
export const deleteFolderSql=`DELETE FROM permission_group_folders WHERE id=?1 AND owner_id=?2 AND ${ownerActive("?2")}`;
export const deleteGroupSql=`DELETE FROM permission_groups WHERE id=?1 AND ${groupOwnerGuard("?1","?2")}`;
export const ownedTreeSchemaSql=`SELECT property_schema AS propertySchema FROM trees WHERE id=?1 AND owner=?2 AND ${ownerActive("?2")}`;


// One snapshot for an incoming member's exact group-tree policy, including all
// overrides, with no membership roster or other group policy returned.
export const memberTreePolicySql=`
SELECT t.id AS treeId,t.name,gt.whole_role AS wholeRole,COALESCE(m.scope_mode,gt.scope_mode) AS scopeMode,m.matrix AS matrix,CASE WHEN ${approvedRead('s.user_id')} THEN 1 ELSE 0 END AS readApproved,t.property_schema AS propertySchema,
 COALESCE((SELECT json_group_object(f.field_key,f.role) FROM permission_group_fields f
 WHERE f.group_id=gt.group_id AND f.tree_id=gt.tree_id),'{}') AS overrides
FROM permission_group_trees gt JOIN trees t ON t.id=gt.tree_id
JOIN permission_scoped_grants s ON s.group_id=gt.group_id AND s.tree_id=gt.tree_id
LEFT JOIN permission_operation_matrices m ON m.group_id=gt.group_id AND m.tree_id=gt.tree_id
WHERE gt.group_id=?1 AND s.user_id=?2 AND t.id=?3
 AND ((m.group_id IS NULL AND gt.scope_mode='whole' AND gt.whole_role<>'none') OR ${knownFieldGrantSql('s.user_id')})`;

// These statements retain the same owner/member predicates and ordering.
// Offset pagination exposes only authorized row results, never hidden cursors.
export const pageSql=(sql:string)=>sql.replace(/LIMIT 1001$/,"LIMIT ? OFFSET ?");

/** Server-only SQL fragment: require the exact positive membership/field-rule
 * snapshot that authorized the patch. Compare both directions in the write
 * statement itself; a revocation, downgrade, override or concurrent new rule
 * cannot race the preceding JavaScript validation. Expressions must be trusted
 * SQL parameter placeholders, never values supplied by the requester. */
export function permissionPolicyUnchangedSql(tree:string,actor:string,snapshot:string){
 const current=`SELECT s.group_id,s.whole_role,COALESCE(m.scope_mode,s.scope_mode),f.field_key,f.role,m.matrix,CASE WHEN ${approvedRead('s.user_id')} THEN 1 ELSE 0 END
 FROM permission_scoped_grants s LEFT JOIN permission_group_fields f
 ON f.group_id=s.group_id AND f.tree_id=s.tree_id
 LEFT JOIN permission_operation_matrices m ON m.group_id=s.group_id AND m.tree_id=s.tree_id
 WHERE s.tree_id=${tree} AND s.user_id=${actor}`;
 const expected=`SELECT json_extract(value,'$.groupId'),json_extract(value,'$.wholeRole'),
 json_extract(value,'$.scopeMode'),json_extract(value,'$.fieldKey'),json_extract(value,'$.role'),json_extract(value,'$.matrix'),json_extract(value,'$.readApproved')
 FROM json_each(${snapshot})`;
 return `json_array_length(${snapshot}) BETWEEN 1 AND 10000
 AND NOT EXISTS (${current} EXCEPT ${expected})
 AND NOT EXISTS (${expected} EXCEPT ${current})`;
}

export const setOperationMatrixSql=`INSERT INTO permission_operation_matrices(group_id,tree_id,scope_mode,matrix)
SELECT ?1,?2,?3,?4 WHERE ${groupOwnerGuard("?1","?5")}
AND EXISTS(SELECT 1 FROM permission_group_trees gt JOIN trees t ON t.id=gt.tree_id
WHERE gt.group_id=?1 AND gt.tree_id=?2 AND t.owner=?5 AND t.property_schema IS ?6 AND t.id<>'system-code'
AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id))
ON CONFLICT(group_id,tree_id) DO UPDATE SET scope_mode=excluded.scope_mode,matrix=excluded.matrix`;

export const requestMatrixReadSql=`INSERT INTO permission_matrix_read_requests(group_id,tree_id,user_id,status,matrix,requested_at)
SELECT s.group_id,s.tree_id,s.user_id,'pending',m.matrix,?4 FROM permission_scoped_grants s
JOIN permission_operation_matrices m ON m.group_id=s.group_id AND m.tree_id=s.tree_id
WHERE s.group_id=?1 AND s.tree_id=?2 AND s.user_id=?3 AND ${pendingRead}
ON CONFLICT(group_id,tree_id,user_id) DO NOTHING`;
export const approveMatrixReadSql=`UPDATE permission_matrix_read_requests SET status='approved'
WHERE group_id=?1 AND tree_id=?2 AND user_id=?3 AND status='pending' AND ${groupOwnerGuard("?1","?4")}
AND EXISTS(SELECT 1 FROM permission_scoped_grants s JOIN permission_operation_matrices m ON m.group_id=s.group_id AND m.tree_id=s.tree_id
WHERE s.group_id=?1 AND s.tree_id=?2 AND s.user_id=?3 AND m.matrix=permission_matrix_read_requests.matrix)`;
export const revokeMatrixReadSql=`DELETE FROM permission_matrix_read_requests WHERE group_id=?1 AND tree_id=?2 AND user_id=?3 AND ${groupOwnerGuard("?1","?4")}`;
export const readRequestsSql=`SELECT r.tree_id AS treeId,r.user_id AS userId,u.email,r.status,r.requested_at AS requestedAt
FROM permission_matrix_read_requests r JOIN users u ON u.id=r.user_id WHERE r.group_id=?1 AND ${groupOwnerGuard("?1","?2")} ORDER BY r.requested_at LIMIT 1001`;

/** One event per genuinely affected tree. Run before the corresponding
 * mutation inside the same D1 batch, mirroring its owner and change guards.
 * This intentionally stores no member emails, permission values or roster. */
const auditTrees=(group:string,actor:string,extra:string)=>`
SELECT gt.tree_id AS tree_id FROM permission_group_trees gt JOIN trees t ON t.id=gt.tree_id
JOIN permission_groups g ON g.id=gt.group_id AND g.owner_id=t.owner
WHERE gt.group_id=${group} AND ${groupOwnerGuard(group,actor)} AND (${extra})`;
export function permissionAuditTargets(sql:string):string|undefined {
 switch(sql){
 case deleteFolderSql:return `
 WITH RECURSIVE selected(id) AS (
   SELECT id FROM permission_group_folders WHERE id=?1 AND owner_id=?2 AND ${ownerActive("?2")}
   UNION SELECT f.id FROM permission_group_folders f JOIN selected s ON s.id=f.parent_id WHERE f.owner_id=?2
 ), affectedGroups(id) AS (
   SELECT g.id FROM permission_groups g JOIN selected s ON s.id=g.folder_id WHERE g.owner_id=?2
   UNION SELECT p.group_id FROM permission_incoming_placements p JOIN selected s ON s.id=p.folder_id
   JOIN permission_groups g ON g.id=p.group_id AND g.owner_id<>?2
   JOIN permission_active_members am ON am.group_id=p.group_id AND am.user_id=p.user_id WHERE p.user_id=?2
 )
 SELECT DISTINCT gt.tree_id AS tree_id FROM permission_group_trees gt JOIN affectedGroups a ON a.id=gt.group_id
 JOIN permission_groups g ON g.id=gt.group_id JOIN trees t ON t.id=gt.tree_id AND t.owner=g.owner_id`;
 case leaveGroupSql:return `SELECT gt.tree_id AS tree_id FROM permission_group_trees gt JOIN trees t ON t.id=gt.tree_id JOIN permission_groups g ON g.id=gt.group_id AND g.owner_id=t.owner WHERE gt.group_id=?1 AND ${incomingMemberGuard("?1","?2")}`;
 case addMemberSql:return auditTrees("?1","?3",
   "NOT EXISTS(SELECT 1 FROM permission_group_members m WHERE m.group_id=?1 AND m.email=?2) OR EXISTS(SELECT 1 FROM permission_group_departures d JOIN users u ON u.id=d.user_id WHERE d.group_id=?1 AND u.email=?2)");
 case revokeBoundMemberSql:return auditTrees("?1","?3",
   "EXISTS(SELECT 1 FROM permission_group_bound_members b WHERE b.group_id=?1 AND 'legacy-'||substr(b.group_id,8)||'@account.invalid'=?2)");
 case revokeMemberSql:return auditTrees("?1","?3",
   "EXISTS(SELECT 1 FROM permission_group_members m WHERE m.group_id=?1 AND m.email=?2)");
 case attachGroupTreeSql:return `
 SELECT t.id AS tree_id FROM trees t WHERE t.id=?2 AND t.owner=?3 AND ${groupOwnerGuard("?1","?3")}
 AND t.id<>'system-code' AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id)
 AND NOT EXISTS(SELECT 1 FROM permission_group_trees gt WHERE gt.group_id=?1 AND gt.tree_id=?2)`;
 case setTreeRoleSql:return `
 SELECT t.id AS tree_id FROM trees t WHERE t.id=?2 AND t.owner=?4 AND ${groupOwnerGuard("?1","?4")}
 AND t.id<>'system-code' AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id)
 AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=?1 AND m.tree_id=?2)
 AND NOT EXISTS(SELECT 1 FROM permission_group_trees gt WHERE gt.group_id=?1 AND gt.tree_id=?2 AND gt.whole_role=?3
 AND gt.scope_mode=COALESCE(?5,CASE WHEN ?3='none' THEN 'scoped' ELSE gt.scope_mode END))`;
 case setFieldRoleSql:return auditTrees("?1","?5",`gt.tree_id=?2 AND t.property_schema IS ?6
   AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=?1 AND m.tree_id=?2)
   AND NOT EXISTS(SELECT 1 FROM permission_group_fields f WHERE f.group_id=?1 AND f.tree_id=?2 AND f.field_key=?3 AND f.role=?4)`);
 case clearFieldRoleSql:return auditTrees("?1","?4",`gt.tree_id=?2 AND t.id<>'system-code'
   AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id)
   AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=?1 AND m.tree_id=?2)
   AND EXISTS(SELECT 1 FROM permission_group_fields f WHERE f.group_id=?1 AND f.tree_id=?2 AND f.field_key=?3)`);
 case setOperationMatrixSql:return auditTrees("?1","?5",`gt.tree_id=?2 AND t.property_schema IS ?6
   AND t.id<>'system-code' AND NOT EXISTS(SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id)
   AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=?1 AND m.tree_id=?2 AND m.scope_mode=?3 AND m.matrix=?4)`);
 case removeGroupTreeSql:return auditTrees("?1","?3","gt.tree_id=?2");
 case deleteGroupSql:return auditTrees("?1","?2","1");
 case approveMatrixReadSql:return auditTrees("?1","?4",`gt.tree_id=?2 AND EXISTS(
   SELECT 1 FROM permission_matrix_read_requests r JOIN permission_scoped_grants s
   ON s.group_id=r.group_id AND s.tree_id=r.tree_id AND s.user_id=r.user_id
   JOIN permission_operation_matrices m ON m.group_id=r.group_id AND m.tree_id=r.tree_id
   WHERE r.group_id=?1 AND r.tree_id=?2 AND r.user_id=?3 AND r.status='pending' AND m.matrix=r.matrix)`);
 case revokeMatrixReadSql:return auditTrees("?1","?4",
   "gt.tree_id=?2 AND EXISTS(SELECT 1 FROM permission_matrix_read_requests r WHERE r.group_id=?1 AND r.tree_id=?2 AND r.user_id=?3 AND r.status='approved')");
 default:return undefined;
 }
}
