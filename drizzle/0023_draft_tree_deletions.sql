CREATE TABLE `draft_tree_deletions` (
	`owner` text NOT NULL,
	`tree_id` text NOT NULL,
	PRIMARY KEY(`owner`, `tree_id`),
	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
