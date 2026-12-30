-- Matrix policy is a separate atomic row. The original policy remains intact
-- for existing rows; once a matrix is set old setters cannot mutate it.
CREATE TABLE permission_operation_matrices (
 group_id TEXT NOT NULL, tree_id TEXT NOT NULL, scope_mode TEXT NOT NULL CHECK(scope_mode IN ('scoped','whole')),
 matrix TEXT NOT NULL CHECK(json_valid(matrix)),
 PRIMARY KEY(group_id,tree_id),
 FOREIGN KEY(group_id,tree_id) REFERENCES permission_group_trees(group_id,tree_id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE permission_matrix_read_requests (
 group_id TEXT NOT NULL, tree_id TEXT NOT NULL,user_id TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','approved')),
 matrix TEXT NOT NULL, requested_at INTEGER NOT NULL,
 PRIMARY KEY(group_id,tree_id,user_id),
 FOREIGN KEY(group_id,tree_id) REFERENCES permission_operation_matrices(group_id,tree_id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TRIGGER permission_matrix_read_policy_change AFTER UPDATE OF matrix,scope_mode ON permission_operation_matrices
WHEN OLD.matrix IS NOT NEW.matrix OR OLD.scope_mode IS NOT NEW.scope_mode
BEGIN DELETE FROM permission_matrix_read_requests WHERE group_id=NEW.group_id AND tree_id=NEW.tree_id; END;
--> statement-breakpoint
CREATE TRIGGER permission_matrix_read_member_revoked AFTER DELETE ON permission_group_members
BEGIN DELETE FROM permission_matrix_read_requests WHERE group_id=OLD.group_id AND user_id IN (SELECT id FROM users WHERE email=OLD.email); END;
--> statement-breakpoint
CREATE TRIGGER permission_matrix_read_identity_changed AFTER UPDATE OF email,email_verified,must_change ON users
WHEN OLD.email IS NOT NEW.email OR NEW.email_verified=0 OR NEW.must_change<>0
BEGIN DELETE FROM permission_matrix_read_requests WHERE user_id=NEW.id; END;
--> statement-breakpoint
DROP VIEW effective_broad_tree_grants;
--> statement-breakpoint
CREATE VIEW effective_broad_tree_grants AS
WITH grants(tree_id,user_id,rank) AS (
 SELECT tree_id,user_id,CASE role WHEN 'edit' THEN 3 WHEN 'propose' THEN 2 WHEN 'read' THEN 1 ELSE 0 END FROM effective_tree_grants
 UNION ALL
 SELECT s.tree_id,s.user_id,
 CASE WHEN m.group_id IS NULL THEN CASE s.whole_role WHEN 'edit' THEN 3 WHEN 'propose' THEN 2 WHEN 'read' THEN 1 ELSE 0 END
 WHEN (json_extract(m.matrix,'$.tree.read')='direct' OR (json_extract(m.matrix,'$.tree.read')='propose' AND EXISTS(SELECT 1 FROM permission_matrix_read_requests rr WHERE rr.group_id=s.group_id AND rr.tree_id=s.tree_id AND rr.user_id=s.user_id AND rr.status='approved' AND rr.matrix=m.matrix))) THEN
 CASE WHEN json_extract(m.matrix,'$.tree.add')='direct' AND json_extract(m.matrix,'$.tree.edit')='direct' AND json_extract(m.matrix,'$.tree.delete')='direct' THEN 3
 WHEN json_extract(m.matrix,'$.tree.add')='propose' AND json_extract(m.matrix,'$.tree.edit')='propose' AND json_extract(m.matrix,'$.tree.delete')='propose' THEN 2
 WHEN json_extract(m.matrix,'$.tree.add')='none' AND json_extract(m.matrix,'$.tree.edit')='none' AND json_extract(m.matrix,'$.tree.delete')='none' THEN 1 ELSE 0 END ELSE 0 END
 FROM permission_scoped_grants s LEFT JOIN permission_operation_matrices m ON m.group_id=s.group_id AND m.tree_id=s.tree_id
 WHERE (m.group_id IS NULL AND s.scope_mode='whole' AND s.whole_role<>'none'
 AND NOT EXISTS(SELECT 1 FROM permission_group_fields f WHERE f.group_id=s.group_id AND f.tree_id=s.tree_id))
 OR (m.scope_mode='whole' AND NOT EXISTS(SELECT 1 FROM json_each(m.matrix,'$.fields')))
)
SELECT tree_id,user_id,CASE MAX(rank) WHEN 3 THEN 'edit' WHEN 2 THEN 'propose' WHEN 1 THEN 'read' END AS role
FROM grants WHERE rank>0 GROUP BY tree_id,user_id;
--> statement-breakpoint
-- Retired custom IDs cannot reclaim their former grants on reuse. Preserve
-- scope and the remaining matrix exactly, including active denied overrides.
CREATE TRIGGER permission_schema_removed_matrix_field AFTER UPDATE OF property_schema ON trees
WHEN OLD.property_schema IS NOT NEW.property_schema
BEGIN
 UPDATE permission_operation_matrices
 SET matrix=json_set(matrix,'$.fields',json(COALESCE((
  WITH RECURSIVE defs(value) AS (
   SELECT value FROM json_each(CASE WHEN json_valid(NEW.property_schema) THEN NEW.property_schema ELSE '[]' END)
   UNION ALL SELECT child.value FROM defs d,json_each(d.value,'$.children') child WHERE json_type(d.value,'$.children')='array'
  )
  SELECT json_group_object(f.key,json(f.value)) FROM json_each(matrix,'$.fields') f
  WHERE f.key NOT LIKE 'custom:%' OR EXISTS (
   SELECT 1 FROM defs d WHERE json_type(d.value,'$.id')='text' AND json_extract(d.value,'$.id')=substr(f.key,8)
  )
 ),'{}')))
 WHERE tree_id=NEW.id;
END;
