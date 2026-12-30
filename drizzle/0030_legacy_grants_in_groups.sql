-- Legacy memberships retain the original binding: a user ID is not a verified
-- email address. An existing email invitation remains redeemable only after verification.
CREATE TABLE permission_group_bound_members (
 group_id TEXT NOT NULL REFERENCES permission_groups(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 PRIMARY KEY(group_id,user_id)
);
--> statement-breakpoint
CREATE TABLE permission_legacy_origin (
 group_id TEXT PRIMARY KEY REFERENCES permission_groups(id) ON DELETE CASCADE,
 tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CONSTRAINT legacy_origin_kind CHECK(kind IN ('id','email')),
 subject TEXT NOT NULL,
 updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE legacy_permission_seed (
 group_id TEXT PRIMARY KEY, tree_id TEXT NOT NULL, owner_id TEXT NOT NULL,
 kind TEXT NOT NULL, subject TEXT NOT NULL, role TEXT NOT NULL, updated INTEGER NOT NULL
);
--> statement-breakpoint
INSERT INTO legacy_permission_seed
SELECT 'legacy:'||lower(hex(randomblob(16))),g.tree_id,t.owner,'id',g.user_id,g.role,g.updated
FROM tree_grants g JOIN trees t ON t.id=g.tree_id
UNION ALL
SELECT 'legacy:'||lower(hex(randomblob(16))),g.tree_id,t.owner,'email',g.email,g.role,g.updated
FROM tree_email_grants g JOIN trees t ON t.id=g.tree_id;
--> statement-breakpoint
INSERT INTO permission_groups(id,owner_id,folder_id,name)
SELECT group_id,owner_id,NULL,'Imported permission · '||substr(group_id,8,8) FROM legacy_permission_seed;
--> statement-breakpoint
INSERT INTO permission_group_bound_members(group_id,user_id)
SELECT group_id,subject FROM legacy_permission_seed WHERE kind='id';
--> statement-breakpoint
INSERT INTO permission_group_members(group_id,email)
SELECT group_id,subject FROM legacy_permission_seed WHERE kind='email';
--> statement-breakpoint
-- Existing protected-tree grants fail the whole migration rather than silently
-- bypass a protection or revoke access. Run preflight before deploying.
INSERT INTO permission_group_trees(group_id,tree_id,whole_role,scope_mode)
SELECT group_id,tree_id,role,'whole' FROM legacy_permission_seed;
--> statement-breakpoint
INSERT INTO permission_legacy_origin(group_id,tree_id,kind,subject,updated)
SELECT group_id,tree_id,kind,subject,updated FROM legacy_permission_seed;
--> statement-breakpoint
DROP TABLE legacy_permission_seed;
--> statement-breakpoint
DROP VIEW effective_tree_grants;
--> statement-breakpoint
-- Retire individual writable grant stores; stable compatibility relations are
-- generated exclusively from group policies that retain the old whole role.
DROP TABLE tree_grants;
--> statement-breakpoint
DROP TABLE tree_email_grants;
--> statement-breakpoint
CREATE VIEW tree_grants AS
SELECT p.tree_id,b.user_id,t.whole_role AS role,p.updated
FROM permission_legacy_origin p
JOIN permission_group_bound_members b ON b.group_id=p.group_id AND b.user_id=p.subject
JOIN permission_group_trees t ON t.group_id=p.group_id AND t.tree_id=p.tree_id
WHERE p.kind='id' AND t.scope_mode='whole' AND t.whole_role<>'none'
 AND NOT EXISTS(SELECT 1 FROM permission_group_fields f WHERE f.group_id=t.group_id AND f.tree_id=t.tree_id)
 AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=t.group_id AND m.tree_id=t.tree_id);
--> statement-breakpoint
CREATE VIEW tree_email_grants AS
SELECT p.tree_id,b.email,t.whole_role AS role,p.updated
FROM permission_legacy_origin p
JOIN permission_group_members b ON b.group_id=p.group_id AND b.email=p.subject
JOIN permission_group_trees t ON t.group_id=p.group_id AND t.tree_id=p.tree_id
WHERE p.kind='email' AND t.scope_mode='whole' AND t.whole_role<>'none'
 AND NOT EXISTS(SELECT 1 FROM permission_group_fields f WHERE f.group_id=t.group_id AND f.tree_id=t.tree_id)
 AND NOT EXISTS(SELECT 1 FROM permission_operation_matrices m WHERE m.group_id=t.group_id AND m.tree_id=t.tree_id);
--> statement-breakpoint
CREATE VIEW permission_legacy_id_precedence AS
SELECT p.tree_id,b.user_id
FROM permission_legacy_origin p
JOIN permission_group_bound_members b ON b.group_id=p.group_id AND b.user_id=p.subject
JOIN permission_group_trees t ON t.group_id=p.group_id AND t.tree_id=p.tree_id
WHERE p.kind='id';
--> statement-breakpoint
CREATE VIEW effective_tree_grants AS
SELECT tree_id,user_id,role FROM tree_grants
UNION ALL
SELECT g.tree_id,u.id,g.role FROM tree_email_grants g
JOIN users u ON u.email=g.email AND u.email_verified=1
WHERE NOT EXISTS (SELECT 1 FROM permission_legacy_id_precedence d WHERE d.tree_id=g.tree_id AND d.user_id=u.id);
--> statement-breakpoint
DROP VIEW permission_active_members;
--> statement-breakpoint
CREATE VIEW permission_active_members AS
SELECT m.group_id,u.id AS user_id
FROM permission_group_members m JOIN users u ON u.email=m.email AND u.email_verified=1
WHERE u.must_change=0 AND NOT EXISTS (SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended')
UNION
SELECT m.group_id,u.id AS user_id
FROM permission_group_bound_members m JOIN users u ON u.id=m.user_id
WHERE u.must_change=0 AND NOT EXISTS (SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended');
--> statement-breakpoint
DROP VIEW permission_scoped_grants;
--> statement-breakpoint
CREATE VIEW permission_scoped_grants AS
SELECT gt.group_id,gt.tree_id,am.user_id,gt.whole_role,gt.scope_mode
FROM permission_group_trees gt
JOIN permission_groups g ON g.id=gt.group_id
JOIN trees t ON t.id=gt.tree_id AND t.owner=g.owner_id AND t.archived=0 AND t.id<>'system-code'
JOIN permission_active_members am ON am.group_id=g.id
JOIN users owner ON owner.id=g.owner_id AND owner.must_change=0
WHERE am.user_id<>g.owner_id AND NOT EXISTS (
 SELECT 1 FROM user_preferences p WHERE p.owner=owner.id AND p.key='internal:accountSuspended'
) AND NOT EXISTS (SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id)
AND NOT EXISTS (
 SELECT 1 FROM permission_legacy_origin p JOIN users u ON u.id=am.user_id
 JOIN permission_legacy_id_precedence dg ON dg.tree_id=p.tree_id AND dg.user_id=u.id
 WHERE p.group_id=gt.group_id AND p.tree_id=gt.tree_id AND p.kind='email' AND p.subject=u.email
);
--> statement-breakpoint
-- Migrated account-ID members cannot be re-bound by another email address.
-- Their owner may remove them through the ordinary group roster operation.
CREATE VIEW permission_group_roster AS
SELECT group_id,email FROM permission_group_members
UNION
SELECT b.group_id,'legacy-'||substr(b.group_id,8)||'@account.invalid' FROM permission_group_bound_members b;
--> statement-breakpoint
CREATE TRIGGER permission_bound_member_immutable BEFORE UPDATE ON permission_group_bound_members
BEGIN SELECT RAISE(ABORT,'bound permission member immutable'); END;
--> statement-breakpoint
CREATE TRIGGER permission_bound_member_removed AFTER DELETE ON permission_group_bound_members
BEGIN DELETE FROM permission_matrix_read_requests WHERE group_id=OLD.group_id AND user_id=OLD.user_id; END;
