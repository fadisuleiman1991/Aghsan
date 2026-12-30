CREATE TABLE tree_email_grants (
  tree_id text NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL,
  updated integer NOT NULL,
  PRIMARY KEY(tree_id,email),
  CONSTRAINT tree_email_grants_role CHECK(role IN ('read','propose','edit')),
  CONSTRAINT tree_email_grants_normalized CHECK(email=lower(trim(email)))
);
--> statement-breakpoint
CREATE INDEX tree_email_grants_email ON tree_email_grants(email);
--> statement-breakpoint
CREATE VIEW effective_tree_grants AS
SELECT tree_id,user_id,role FROM tree_grants
UNION ALL
SELECT g.tree_id,u.id,g.role FROM tree_email_grants g
JOIN users u ON u.email=g.email AND u.email_verified=1
WHERE NOT EXISTS (SELECT 1 FROM tree_grants d WHERE d.tree_id=g.tree_id AND d.user_id=u.id);
--> statement-breakpoint
CREATE TRIGGER invalidate_email_verification_on_change AFTER UPDATE OF email ON users
WHEN OLD.email<>NEW.email
BEGIN
  UPDATE users SET email_verified=0 WHERE id=NEW.id;
  DELETE FROM account_tokens WHERE user_id=NEW.id;
END;
