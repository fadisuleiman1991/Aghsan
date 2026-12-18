CREATE TABLE collaboration_groups (
 id text PRIMARY KEY NOT NULL,
 owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100)
);
--> statement-breakpoint
CREATE INDEX collaboration_groups_owner ON collaboration_groups(owner_id);
--> statement-breakpoint
CREATE TABLE group_members (
 group_id text NOT NULL REFERENCES collaboration_groups(id) ON DELETE CASCADE,
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role text NOT NULL CHECK (role IN ('read','propose','edit')),
 PRIMARY KEY (group_id,user_id)
);
--> statement-breakpoint
CREATE INDEX group_members_user ON group_members(user_id,group_id);
--> statement-breakpoint
CREATE TABLE group_trees (
 group_id text NOT NULL REFERENCES collaboration_groups(id) ON DELETE CASCADE,
 tree_id text NOT NULL UNIQUE REFERENCES trees(id) ON DELETE CASCADE,
 PRIMARY KEY (group_id,tree_id)
);
--> statement-breakpoint
CREATE TABLE group_invitations (
 group_id text NOT NULL REFERENCES collaboration_groups(id) ON DELETE CASCADE,
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role text NOT NULL CHECK (role IN ('read','propose','edit')),
 PRIMARY KEY (group_id,user_id)
);
--> statement-breakpoint
CREATE INDEX group_invitations_user ON group_invitations(user_id,group_id);
