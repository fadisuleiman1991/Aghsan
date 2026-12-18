CREATE TABLE `tree_edit_proposal_chunks` (
	`proposal_id` text NOT NULL,
	`position` integer NOT NULL,
	`content` text NOT NULL,
	PRIMARY KEY(`proposal_id`, `position`),
	FOREIGN KEY (`proposal_id`) REFERENCES `tree_edit_proposals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tree_edit_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`author_id` text NOT NULL,
	`base_version` integer NOT NULL,
	`created_at` integer NOT NULL,
	`node_count` integer NOT NULL,
	`media_refs` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tree_edit_proposals_tree_author` ON `tree_edit_proposals` (`tree_id`,`author_id`);--> statement-breakpoint
CREATE TABLE `tree_grants` (
	`tree_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`updated` integer NOT NULL,
	PRIMARY KEY(`tree_id`, `user_id`),
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "tree_grants_valid_role" CHECK("tree_grants"."role" IN ('read','propose','edit'))
);
--> statement-breakpoint
CREATE INDEX `tree_grants_user` ON `tree_grants` (`user_id`);