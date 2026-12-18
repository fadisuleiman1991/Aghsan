CREATE TABLE task_types (id TEXT PRIMARY KEY NOT NULL, tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE, name TEXT NOT NULL, color TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX task_types_tree ON task_types(tree_id);
--> statement-breakpoint
CREATE TABLE task_collaboration (tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE, node_id TEXT NOT NULL, type_id TEXT REFERENCES task_types(id) ON DELETE SET NULL, assignee_id TEXT REFERENCES users(id) ON DELETE SET NULL, task_name TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(tree_id,node_id));
--> statement-breakpoint
CREATE TABLE task_assignment_notices (id INTEGER PRIMARY KEY AUTOINCREMENT, recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE, node_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('assigned','removed')), task_name TEXT NOT NULL, created INTEGER NOT NULL, read_at INTEGER);
--> statement-breakpoint
CREATE INDEX task_assignment_notices_recipient ON task_assignment_notices(recipient, created DESC);
--> statement-breakpoint
CREATE TRIGGER task_assignment_insert AFTER INSERT ON task_collaboration WHEN NEW.assignee_id IS NOT NULL BEGIN
  INSERT INTO task_assignment_notices(recipient,tree_id,node_id,kind,task_name,created) VALUES (NEW.assignee_id,NEW.tree_id,NEW.node_id,'assigned',NEW.task_name,NEW.updated);
END;
--> statement-breakpoint
CREATE TRIGGER task_assignment_update AFTER UPDATE OF assignee_id ON task_collaboration WHEN OLD.assignee_id IS NOT NEW.assignee_id BEGIN
  INSERT INTO task_assignment_notices(recipient,tree_id,node_id,kind,task_name,created) SELECT OLD.assignee_id,NEW.tree_id,NEW.node_id,'removed',NEW.task_name,NEW.updated WHERE OLD.assignee_id IS NOT NULL AND EXISTS (SELECT 1 FROM users WHERE id=OLD.assignee_id);
  INSERT INTO task_assignment_notices(recipient,tree_id,node_id,kind,task_name,created) SELECT NEW.assignee_id,NEW.tree_id,NEW.node_id,'assigned',NEW.task_name,NEW.updated WHERE NEW.assignee_id IS NOT NULL;
END;
