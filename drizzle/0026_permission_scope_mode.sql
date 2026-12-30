ALTER TABLE `permission_group_trees` ADD `scope_mode` text DEFAULT 'scoped' NOT NULL;--> statement-breakpoint
-- Scope is an explicit choice, never inferred from the absence of exceptions.
CREATE TRIGGER permission_scope_valid_insert BEFORE INSERT ON permission_group_trees
WHEN NEW.scope_mode NOT IN ('scoped','whole') OR (NEW.scope_mode='whole' AND NEW.whole_role='none')
BEGIN SELECT RAISE(ABORT,'invalid permission scope'); END;
--> statement-breakpoint
CREATE TRIGGER permission_scope_valid_update BEFORE UPDATE OF scope_mode,whole_role ON permission_group_trees
WHEN NEW.scope_mode NOT IN ('scoped','whole') OR (NEW.scope_mode='whole' AND (NEW.whole_role='none' OR EXISTS (
 SELECT 1 FROM permission_group_fields f WHERE f.group_id=NEW.group_id AND f.tree_id=NEW.tree_id)))
BEGIN SELECT RAISE(ABORT,'invalid permission scope'); END;
--> statement-breakpoint
CREATE TRIGGER permission_scope_on_field_insert AFTER INSERT ON permission_group_fields
BEGIN UPDATE permission_group_trees SET scope_mode='scoped' WHERE group_id=NEW.group_id AND tree_id=NEW.tree_id; END;
--> statement-breakpoint
CREATE TRIGGER permission_scope_on_field_update AFTER UPDATE OF role ON permission_group_fields
BEGIN UPDATE permission_group_trees SET scope_mode='scoped' WHERE group_id=NEW.group_id AND tree_id=NEW.tree_id; END;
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
) AND NOT EXISTS (SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=t.id);
