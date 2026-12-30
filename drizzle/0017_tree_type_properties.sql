ALTER TABLE tree_types ADD COLUMN property_schema TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE tree_types ADD COLUMN schema_version INTEGER NOT NULL DEFAULT 0;
