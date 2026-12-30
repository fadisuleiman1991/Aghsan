CREATE TABLE `google_sync_previews` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`profile_id` text NOT NULL,
	`revision` integer NOT NULL,
	`generation` text NOT NULL,
	`tree_version` integer NOT NULL,
	`cipher` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`profile_id`) REFERENCES `google_sync_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `google_sync_previews_expiry` ON `google_sync_previews` (`expires`);--> statement-breakpoint
CREATE INDEX `google_sync_previews_profile` ON `google_sync_previews` (`profile_id`);--> statement-breakpoint
CREATE TABLE `google_sync_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`tree_id` text NOT NULL,
	`source` text NOT NULL,
	`generation` text NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created` integer NOT NULL,
	`last_checked` integer,
	`last_status` text DEFAULT 'never' NOT NULL,
	`last_imported` integer,
	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `google_sync_profiles_owner` ON `google_sync_profiles` (`owner`);--> statement-breakpoint
CREATE UNIQUE INDEX `google_sync_profiles_binding` ON `google_sync_profiles` (`owner`,`tree_id`,`source`,`generation`);--> statement-breakpoint
ALTER TABLE `google_source_connections` ADD `generation` text;
