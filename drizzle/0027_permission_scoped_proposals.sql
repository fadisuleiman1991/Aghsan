CREATE TABLE `permission_scoped_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`author_id` text NOT NULL,
	`tree_owner` text NOT NULL,
	`base_version` integer NOT NULL,
	`created_at` integer NOT NULL,
	`patches` text NOT NULL,
	`media_refs` text NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "permission_scoped_proposals_patch_size" CHECK(length("permission_scoped_proposals"."patches") BETWEEN 2 AND 256000 AND json_valid("permission_scoped_proposals"."patches")),
	CONSTRAINT "permission_scoped_proposals_media" CHECK(json_valid("permission_scoped_proposals"."media_refs") AND json_type("permission_scoped_proposals"."media_refs")='array')
);
--> statement-breakpoint
CREATE INDEX `permission_scoped_proposals_owner` ON `permission_scoped_proposals` (`tree_owner`,`tree_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `permission_scoped_proposals_tree_author` ON `permission_scoped_proposals` (`tree_id`,`author_id`);--> statement-breakpoint
-- A proposal belongs to the owner at the time it was submitted.
CREATE TRIGGER permission_scoped_proposals_owner_changed AFTER UPDATE OF owner ON trees
WHEN OLD.owner<>NEW.owner
BEGIN DELETE FROM permission_scoped_proposals WHERE tree_id=NEW.id; END;
