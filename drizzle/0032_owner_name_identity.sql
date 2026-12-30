-- Keep stable IDs and original spelling. Legacy records deliberately remain
-- unkeyed: the API compares their canonical names before every new identity.
ALTER TABLE trees ADD COLUMN name_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX tree_owner_name_key_unique ON trees(owner,name_key) WHERE name_key IS NOT NULL;
--> statement-breakpoint
ALTER TABLE permission_groups ADD COLUMN name_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX permission_group_owner_name_key_unique ON permission_groups(owner_id,name_key) WHERE name_key IS NOT NULL;
