CREATE TABLE `accepted_terms` (
	`user_id` text NOT NULL,
	`version` text NOT NULL,
	`accepted_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `version`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `moderation_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`reporter_id` text NOT NULL,
	`target_kind` text NOT NULL,
	`target_id` text NOT NULL,
	`target_owner` text NOT NULL,
	`reason` text NOT NULL,
	`created` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`reviewed_at` integer,
	FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "moderation_reports_target_kind" CHECK("moderation_reports"."target_kind" IN ('user','tree')),
	CONSTRAINT "moderation_reports_reason" CHECK("moderation_reports"."reason" IN ('abuse','harassment','illegal','spam','privacy','other')),
	CONSTRAINT "moderation_reports_status_values" CHECK("moderation_reports"."status" IN ('pending','reviewed','dismissed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `moderation_reports_unique` ON `moderation_reports` (`reporter_id`,`target_kind`,`target_id`);--> statement-breakpoint
CREATE INDEX `moderation_reports_status` ON `moderation_reports` (`status`,`created`,`id`);--> statement-breakpoint
CREATE TABLE `user_blocks` (
	`blocker` text NOT NULL,
	`blocked` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`blocker`, `blocked`),
	FOREIGN KEY (`blocker`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`blocked`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_blocks_distinct" CHECK("user_blocks"."blocker" <> "user_blocks"."blocked")
);
--> statement-breakpoint
CREATE INDEX `user_blocks_reverse` ON `user_blocks` (`blocked`,`blocker`);