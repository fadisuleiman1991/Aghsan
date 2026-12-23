CREATE TABLE `tree_activity` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`at` integer NOT NULL,
	`kind` text NOT NULL,
	`actor` text,
	`summary` text,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tree_activity_recent` ON `tree_activity` (`tree_id`,`at`,`id`);--> statement-breakpoint
CREATE INDEX `tree_activity_expiry` ON `tree_activity` (`at`);