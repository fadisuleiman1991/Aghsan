CREATE TABLE `google_source_connections` (
	`owner` text PRIMARY KEY NOT NULL,
	`encrypted_token` text NOT NULL,
	`scopes` text NOT NULL,
	`updated` integer NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `google_source_states` (
	`state_hash` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`session_hash` text NOT NULL,
	`encrypted_verifier` text NOT NULL,
	`scopes` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `google_source_states_owner_unique` ON `google_source_states` (`owner`);--> statement-breakpoint
CREATE INDEX `google_source_states_owner` ON `google_source_states` (`owner`);--> statement-breakpoint
CREATE INDEX `google_source_states_expiry` ON `google_source_states` (`expires`);