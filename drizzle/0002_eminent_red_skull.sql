CREATE TABLE `account_tokens` (
	`token` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`purpose` text NOT NULL,
	`expires` integer NOT NULL,
	`used` text
);
--> statement-breakpoint
CREATE TABLE `tree_chunks` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`revision` text NOT NULL,
	`position` integer NOT NULL,
	`content` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `trees` ADD `media_refs` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `email_verified` integer DEFAULT 0 NOT NULL;