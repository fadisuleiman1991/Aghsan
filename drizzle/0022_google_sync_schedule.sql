ALTER TABLE `google_sync_profiles` ADD `schedule_interval_ms` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `google_sync_profiles` ADD `next_check` integer;--> statement-breakpoint
ALTER TABLE `google_sync_profiles` ADD `lease_until` integer;--> statement-breakpoint
CREATE INDEX `google_sync_profiles_due` ON `google_sync_profiles` (`owner`,`schedule_interval_ms`,`next_check`);