CREATE TABLE `permission_group_departures` (
	`group_id` text NOT NULL,
	`user_id` text NOT NULL,
	PRIMARY KEY(`group_id`, `user_id`),
	FOREIGN KEY (`group_id`) REFERENCES `permission_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `permission_incoming_placements` (
	`group_id` text NOT NULL,
	`user_id` text NOT NULL,
	`folder_id` text,
	PRIMARY KEY(`group_id`, `user_id`),
	FOREIGN KEY (`group_id`) REFERENCES `permission_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`folder_id`,`user_id`) REFERENCES `permission_group_folders`(`id`,`owner_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `permission_incoming_placements_folder` ON `permission_incoming_placements` (`folder_id`,`user_id`);
--> statement-breakpoint
-- Leaving removes BOTH current verified-email and bound grants, never other
-- members. The departure record also guards any older email invitation until
-- an owner explicitly re-grants it.
CREATE TRIGGER permission_self_departure AFTER INSERT ON permission_group_departures
BEGIN
 DELETE FROM permission_group_members WHERE group_id=NEW.group_id AND email=(SELECT email FROM users WHERE id=NEW.user_id AND email_verified=1);
 DELETE FROM permission_group_bound_members WHERE group_id=NEW.group_id AND user_id=NEW.user_id;
 DELETE FROM permission_matrix_read_requests WHERE group_id=NEW.group_id AND user_id=NEW.user_id;
 DELETE FROM permission_incoming_placements WHERE group_id=NEW.group_id AND user_id=NEW.user_id;
END;
--> statement-breakpoint
CREATE TRIGGER permission_departure_regrant AFTER INSERT ON permission_group_members
BEGIN
 DELETE FROM permission_group_departures WHERE group_id=NEW.group_id AND user_id IN (SELECT id FROM users WHERE email=NEW.email);
END;
--> statement-breakpoint
CREATE TRIGGER permission_departure_regrant_existing AFTER UPDATE OF email ON permission_group_members
BEGIN
 DELETE FROM permission_group_departures WHERE group_id=NEW.group_id AND user_id IN (SELECT id FROM users WHERE email=NEW.email);
END;
--> statement-breakpoint
CREATE TRIGGER permission_placement_email_revoked AFTER DELETE ON permission_group_members
BEGIN
 DELETE FROM permission_incoming_placements WHERE group_id=OLD.group_id AND user_id IN (
 SELECT id FROM users WHERE email=OLD.email AND NOT EXISTS (
 SELECT 1 FROM permission_group_bound_members b WHERE b.group_id=OLD.group_id AND b.user_id=users.id));
END;
--> statement-breakpoint
CREATE TRIGGER permission_placement_bound_revoked AFTER DELETE ON permission_group_bound_members
BEGIN
 DELETE FROM permission_incoming_placements WHERE group_id=OLD.group_id AND user_id=OLD.user_id
 AND NOT EXISTS (SELECT 1 FROM permission_group_members m JOIN users u ON u.email=m.email AND u.email_verified=1 WHERE m.group_id=OLD.group_id AND u.id=OLD.user_id);
END;
--> statement-breakpoint
DROP VIEW permission_active_members;
--> statement-breakpoint
CREATE VIEW permission_active_members AS
SELECT m.group_id,u.id AS user_id FROM permission_group_members m
JOIN users u ON u.email=m.email AND u.email_verified=1
WHERE u.must_change=0 AND NOT EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended')
 AND NOT EXISTS(SELECT 1 FROM permission_group_departures d WHERE d.group_id=m.group_id AND d.user_id=u.id)
UNION
SELECT m.group_id,u.id AS user_id FROM permission_group_bound_members m
JOIN users u ON u.id=m.user_id
WHERE u.must_change=0 AND NOT EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended')
 AND NOT EXISTS(SELECT 1 FROM permission_group_departures d WHERE d.group_id=m.group_id AND d.user_id=u.id);
--> statement-breakpoint
-- Legacy email grants are also consumed by the broad compatibility relation.
-- Prevent an old invitation from bypassing the membership departure guard.
DROP VIEW effective_tree_grants;
--> statement-breakpoint
CREATE VIEW effective_tree_grants AS
SELECT tree_id,user_id,role FROM tree_grants
UNION ALL
SELECT g.tree_id,u.id,g.role FROM tree_email_grants g
JOIN users u ON u.email=g.email AND u.email_verified=1
WHERE NOT EXISTS (SELECT 1 FROM permission_legacy_id_precedence d WHERE d.tree_id=g.tree_id AND d.user_id=u.id)
 AND NOT EXISTS (SELECT 1 FROM permission_legacy_origin p JOIN permission_group_departures d ON d.group_id=p.group_id WHERE p.kind='email' AND p.tree_id=g.tree_id AND p.subject=g.email AND d.user_id=u.id);
--> statement-breakpoint
-- Deleting a viewer-owned folder recursively removes its owned groups via
-- existing foreign-key cascades. Each cascaded descendant folder also fires
-- this trigger before its viewer-local placements disappear: leave inbound
-- groups rather than deleting the foreign owner's group or their trees.
CREATE TRIGGER permission_folder_leave_incoming BEFORE DELETE ON permission_group_folders
BEGIN
 INSERT INTO permission_group_departures(group_id,user_id)
 SELECT p.group_id,p.user_id FROM permission_incoming_placements p
 JOIN permission_groups g ON g.id=p.group_id AND g.owner_id<>OLD.owner_id
 JOIN permission_active_members am ON am.group_id=p.group_id AND am.user_id=p.user_id
 WHERE p.folder_id=OLD.id AND p.user_id=OLD.owner_id
 ON CONFLICT(group_id,user_id) DO NOTHING;
END;
