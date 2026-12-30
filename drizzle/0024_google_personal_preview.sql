CREATE TABLE `google_personal_preview_states` (
	`state_hash` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`session_hash` text NOT NULL,
	`encrypted_verifier` text NOT NULL,
	`language` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `google_personal_preview_states_owner_unique` ON `google_personal_preview_states` (`owner`);--> statement-breakpoint
CREATE INDEX `google_personal_preview_states_expiry` ON `google_personal_preview_states` (`expires`);