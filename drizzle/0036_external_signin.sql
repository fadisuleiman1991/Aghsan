-- Stable external identities and tightly scoped one-time OpenID Connect transactions. No provider access or refresh tokens.
CREATE TABLE `external_auth_identities` (
	`provider` text NOT NULL,
	`subject` text NOT NULL,
	`account_id` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`provider`, `subject`),
	FOREIGN KEY (`account_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `external_auth_identities_account_id_provider_unique` ON `external_auth_identities` (`account_id`,`provider`);--> statement-breakpoint
CREATE TABLE `external_auth_transactions` (
	`state_hash` text PRIMARY KEY NOT NULL,
	`binding_hash` text NOT NULL,
	`provider` text NOT NULL,
	`nonce` text NOT NULL,
	`verifier` text NOT NULL,
	`mode` text NOT NULL,
	`account_id` text,
	`session_hash` text,
	`expires` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "external_auth_transaction_mode" CHECK("external_auth_transactions"."mode" IN ('login','register','link'))
);
--> statement-breakpoint
CREATE INDEX `external_auth_transactions_expires` ON `external_auth_transactions` (`expires`);