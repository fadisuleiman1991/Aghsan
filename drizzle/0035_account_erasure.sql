-- A user can ask to erase their account, and the authenticated administrator
-- can execute that exact verified request, with retryable physical erasure.
CREATE TABLE account_erasure_requests (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_at INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'account' CHECK(source IN ('account','manual'))
);
--> statement-breakpoint
CREATE TABLE account_erasure_jobs (
  user_id TEXT PRIMARY KEY NOT NULL,
  claim TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  completed_at INTEGER
);
--> statement-breakpoint
CREATE TABLE account_erasure_objects (
  user_id TEXT NOT NULL REFERENCES account_erasure_jobs(user_id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('tree','media')),
  object_id TEXT NOT NULL,
  PRIMARY KEY(kind,object_id)
);
--> statement-breakpoint
CREATE INDEX account_erasure_objects_user ON account_erasure_objects(user_id);
--> statement-breakpoint
-- A late write authorized before erasure must not recreate account-owned
-- data. Tombstones contain only opaque IDs, not account credentials or text.
CREATE TRIGGER erased_tree_insert BEFORE INSERT ON trees WHEN EXISTS(SELECT 1 FROM account_erasure_jobs WHERE user_id=NEW.owner) BEGIN SELECT RAISE(ABORT,'erased account'); END;
--> statement-breakpoint
CREATE TRIGGER erased_tree_owner BEFORE UPDATE OF owner ON trees WHEN EXISTS(SELECT 1 FROM account_erasure_jobs WHERE user_id=NEW.owner) BEGIN SELECT RAISE(ABORT,'erased account'); END;
--> statement-breakpoint
CREATE TRIGGER erased_media_insert BEFORE INSERT ON media WHEN EXISTS(SELECT 1 FROM account_erasure_jobs WHERE user_id=NEW.owner) BEGIN SELECT RAISE(ABORT,'erased account'); END;
--> statement-breakpoint
CREATE TRIGGER erased_folder_insert BEFORE INSERT ON folders WHEN EXISTS(SELECT 1 FROM account_erasure_jobs WHERE user_id=NEW.owner) BEGIN SELECT RAISE(ABORT,'erased account'); END;
--> statement-breakpoint
CREATE TRIGGER erased_type_insert BEFORE INSERT ON tree_types WHEN EXISTS(SELECT 1 FROM account_erasure_jobs WHERE user_id=NEW.owner) BEGIN SELECT RAISE(ABORT,'erased account'); END;
--> statement-breakpoint
CREATE TRIGGER erased_library_insert BEFORE INSERT ON library_state WHEN EXISTS(SELECT 1 FROM account_erasure_jobs WHERE user_id=NEW.owner) BEGIN SELECT RAISE(ABORT,'erased account'); END;
--> statement-breakpoint
CREATE TRIGGER erased_chunks_insert BEFORE INSERT ON tree_chunks WHEN EXISTS(SELECT 1 FROM account_erasure_objects WHERE kind='tree' AND object_id=NEW.tree_id) BEGIN SELECT RAISE(ABORT,'erased tree'); END;
