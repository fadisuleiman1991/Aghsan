-- Whole-tree roles are independent grants. A scoped group, even if it happens
-- to expose every individual field, NEVER enters the legacy full-tree routes.
-- The old direct-over-email precedence remains unchanged inside its own source.
CREATE VIEW effective_broad_tree_grants AS
WITH grants(tree_id,user_id,rank) AS (
 SELECT tree_id,user_id,CASE role WHEN 'edit' THEN 3 WHEN 'propose' THEN 2 WHEN 'read' THEN 1 ELSE 0 END
 FROM effective_tree_grants
 UNION ALL
 SELECT s.tree_id,s.user_id,CASE s.whole_role WHEN 'edit' THEN 3 WHEN 'propose' THEN 2 WHEN 'read' THEN 1 ELSE 0 END
 FROM permission_scoped_grants s WHERE s.scope_mode='whole' AND s.whole_role<>'none'
 AND NOT EXISTS(SELECT 1 FROM permission_group_fields f WHERE f.group_id=s.group_id AND f.tree_id=s.tree_id)
)
SELECT tree_id,user_id,CASE MAX(rank) WHEN 3 THEN 'edit' WHEN 2 THEN 'propose' WHEN 1 THEN 'read' END AS role
FROM grants WHERE rank>0 GROUP BY tree_id,user_id;
