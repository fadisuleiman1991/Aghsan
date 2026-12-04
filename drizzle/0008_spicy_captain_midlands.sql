CREATE TABLE `shared_tree_placements` (
	`owner` text NOT NULL,
	`tree_id` text NOT NULL,
	`folder` text,
	PRIMARY KEY(`owner`, `tree_id`),
	FOREIGN KEY (`owner`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tree_id`) REFERENCES `trees`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`folder`) REFERENCES `folders`(`id`) ON UPDATE no action ON DELETE set null
);
