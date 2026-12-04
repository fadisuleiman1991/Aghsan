CREATE TABLE `library_state` (
	`owner` text PRIMARY KEY NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`operation` text
);
--> statement-breakpoint
ALTER TABLE `folders` ADD `color` text DEFAULT '#73dcc5' NOT NULL;--> statement-breakpoint
ALTER TABLE `folders` ADD `sort_order` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
WITH ranked AS (SELECT id, ROW_NUMBER() OVER (PARTITION BY owner,parent ORDER BY id)-1 AS position FROM folders)
UPDATE folders SET sort_order=(SELECT position FROM ranked WHERE ranked.id=folders.id);
