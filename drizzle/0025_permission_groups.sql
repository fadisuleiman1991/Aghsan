CREATE TABLE `permission_group_fields` (
	`group_id` text NOT NULL,
	`tree_id` text NOT NULL,
	`field_key` text NOT NULL,
	`role` text NOT NULL,
	PRIMARY KEY(`group_id`, `tree_id`, `field_key`),
	FOREIGN KEY (`group_id`,`tree_id`) REFERENCES `permission_group_trees`(`group_id`,`tree_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "permission_group_field_key" CHECK(length("permission_group_fields"."field_key") BETWEEN 8 AND 112 AND ("permission_group_fields"."field_key" LIKE 'custom:%' OR "permission_group_fields"."field_key" LIKE 'builtin:%')),
	CONSTRAINT "permission_group_field_role" CHECK("permission_group_fields"."role" IN ('none','read','propose','edit'))
);
--> statement-breakpoint
CREATE TABLE `permission_group_folders` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parent_id`,`owner_id`) REFERENCES `permission_group_folders`(`id`,`owner_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "permission_folder_name" CHECK(length(trim("permission_group_folders"."name")) BETWEEN 1 AND 100),
	CONSTRAINT "permission_folder_parent" CHECK("permission_group_folders"."parent_id" IS NULL OR "permission_group_folders"."parent_id"<>"permission_group_folders"."id")
);
--> statement-breakpoint
CREATE INDEX `permission_group_folders_owner` ON `permission_group_folders` (`owner_id`,`parent_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `permission_group_folders_id_owner_id_unique` ON `permission_group_folders` (`id`,`owner_id`);--> statement-breakpoint
CREATE TABLE `permission_group_members` (
	`group_id` text NOT NULL,
	`email` text NOT NULL,
	PRIMARY KEY(`group_id`, `email`),
	FOREIGN KEY (`group_id`) REFERENCES `permission_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "permission_group_member_email" CHECK("permission_group_members"."email"=lower(trim("permission_group_members"."email")) AND length("permission_group_members"."email") BETWEEN 3 AND 254 AND instr("permission_group_members"."email",'@')>1)
);
--> statement-breakpoint
CREATE INDEX `permission_group_members_email` ON `permission_group_members` (`email`,`group_id`);--> statement-breakpoint
CREATE TABLE `permission_group_trees` (
	`group_id` text NOT NULL,
	`tree_id` text NOT NULL,
	`whole_role` text DEFAULT 'none' NOT NULL,
	PRIMARY KEY(`group_id`, `tree_id`),
	FOREIGN KEY (`group_id`) REFERENCES `permission_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "permission_group_tree_role" CHECK("permission_group_trees"."whole_role" IN ('none','read','propose','edit'))
);
--> statement-breakpoint
CREATE INDEX `permission_group_trees_tree` ON `permission_group_trees` (`tree_id`,`group_id`);--> statement-breakpoint
CREATE TABLE `permission_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`folder_id` text,
	`name` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`folder_id`,`owner_id`) REFERENCES `permission_group_folders`(`id`,`owner_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "permission_group_name" CHECK(length(trim("permission_groups"."name")) BETWEEN 1 AND 100)
);
--> statement-breakpoint
CREATE INDEX `permission_groups_owner` ON `permission_groups` (`owner_id`,`folder_id`);
--> statement-breakpoint
CREATE TRIGGER permission_folder_no_cycle BEFORE UPDATE OF parent_id ON permission_group_folders
WHEN NEW.parent_id IS NOT NULL AND EXISTS (
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_id UNION SELECT f.parent_id FROM permission_group_folders f
    JOIN ancestors a ON a.id=f.id WHERE f.parent_id IS NOT NULL AND f.owner_id=NEW.owner_id
  ) SELECT 1 FROM ancestors WHERE id=NEW.id
)
BEGIN SELECT RAISE(ABORT,'permission folder cycle'); END;
--> statement-breakpoint
CREATE TRIGGER permission_folder_no_owner_change BEFORE UPDATE OF owner_id ON permission_group_folders
WHEN OLD.owner_id<>NEW.owner_id BEGIN SELECT RAISE(ABORT,'permission folder owner immutable'); END;
--> statement-breakpoint
CREATE TRIGGER permission_group_no_owner_change BEFORE UPDATE OF owner_id ON permission_groups
WHEN OLD.owner_id<>NEW.owner_id BEGIN SELECT RAISE(ABORT,'permission group owner immutable'); END;
--> statement-breakpoint
CREATE TRIGGER permission_group_tree_guard_insert BEFORE INSERT ON permission_group_trees
WHEN NOT EXISTS (SELECT 1 FROM permission_groups g JOIN trees t ON t.owner=g.owner_id WHERE g.id=NEW.group_id AND t.id=NEW.tree_id)
BEGIN SELECT RAISE(ABORT,'tree not owned by group owner'); END;
--> statement-breakpoint
CREATE TRIGGER permission_group_tree_immutable BEFORE UPDATE OF group_id,tree_id ON permission_group_trees
WHEN OLD.group_id<>NEW.group_id OR OLD.tree_id<>NEW.tree_id
BEGIN SELECT RAISE(ABORT,'permission group tree identity immutable'); END;
--> statement-breakpoint
CREATE VIEW permission_active_members AS
SELECT m.group_id,u.id AS user_id
FROM permission_group_members m JOIN users u ON u.email=m.email AND u.email_verified=1
WHERE u.must_change=0 AND NOT EXISTS (
  SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended'
);
--> statement-breakpoint
CREATE VIEW permission_scoped_grants AS
SELECT gt.group_id,gt.tree_id,am.user_id,gt.whole_role
FROM permission_group_trees gt
JOIN permission_groups g ON g.id=gt.group_id
JOIN trees t ON t.id=gt.tree_id AND t.owner=g.owner_id
JOIN permission_active_members am ON am.group_id=g.id
WHERE am.user_id<>g.owner_id;
--> statement-breakpoint
CREATE TRIGGER permission_tree_owner_change AFTER UPDATE OF owner ON trees
WHEN OLD.owner<>NEW.owner
BEGIN DELETE FROM permission_group_trees WHERE tree_id=NEW.id; END;
--> statement-breakpoint
CREATE TRIGGER permission_group_tree_private_guard BEFORE INSERT ON permission_group_trees
WHEN NEW.tree_id='system-code' OR EXISTS (SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=NEW.tree_id)
BEGIN SELECT RAISE(ABORT,'protected permission tree'); END;
--> statement-breakpoint
-- A deleted custom definition cannot silently regain its previous grant if
-- its stable identifier is later reused. Only walk actual definition children.
CREATE TRIGGER permission_schema_removed_field AFTER UPDATE OF property_schema ON trees
WHEN OLD.property_schema IS NOT NEW.property_schema
BEGIN
 DELETE FROM permission_group_fields
 WHERE tree_id=NEW.id AND field_key LIKE 'custom:%' AND NOT EXISTS (
   WITH RECURSIVE definitions(value) AS (
     SELECT value FROM json_each(CASE WHEN json_valid(NEW.property_schema) THEN NEW.property_schema ELSE '[]' END)
     UNION ALL SELECT child.value FROM definitions d,json_each(d.value,'$.children') child WHERE json_type(d.value,'$.children')='array'
   )
   SELECT 1 FROM definitions d WHERE json_type(d.value,'$.id')='text' AND json_extract(d.value,'$.id')=substr(permission_group_fields.field_key,8)
 );
END;
