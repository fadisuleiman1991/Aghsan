-- Must return zero before running 0030. Read-only; does not expose recipients.
SELECT COUNT(*) AS protected_grant_count
FROM (
 SELECT tree_id FROM tree_grants UNION ALL SELECT tree_id FROM tree_email_grants
) legacy
WHERE legacy.tree_id='system-code'
 OR EXISTS (SELECT 1 FROM google_sync_profiles p WHERE p.tree_id=legacy.tree_id);
-- Must return zero: the historic email route validated these constraints.
SELECT COUNT(*) AS invalid_email_grant_count
FROM tree_email_grants WHERE email<>lower(trim(email)) OR length(email) NOT BETWEEN 3 AND 254 OR instr(email,'@')<=1;
-- Estimate migration size before cutover, without including addresses or identities.
SELECT (SELECT COUNT(*) FROM tree_grants) AS direct_count,(SELECT COUNT(*) FROM tree_email_grants) AS pending_or_email_count;
-- A single owner must remain within the current group-index bound (1000).
WITH totals(owner_id,n) AS (
 SELECT owner_id,count(*) FROM permission_groups GROUP BY owner_id
 UNION ALL SELECT t.owner,count(*) FROM tree_grants g JOIN trees t ON t.id=g.tree_id GROUP BY t.owner
 UNION ALL SELECT t.owner,count(*) FROM tree_email_grants g JOIN trees t ON t.id=g.tree_id GROUP BY t.owner
), overloaded AS (SELECT owner_id FROM totals GROUP BY owner_id HAVING sum(n)>1000)
SELECT COUNT(*) AS owners_over_current_group_index_limit FROM overloaded;
WITH incoming(user_id,n) AS (
 SELECT user_id,count(*) FROM permission_active_members GROUP BY user_id
 UNION ALL SELECT g.user_id,count(*) FROM tree_grants g JOIN trees t ON t.id=g.tree_id AND t.owner<>g.user_id GROUP BY g.user_id
 UNION ALL SELECT u.id,count(*) FROM tree_email_grants g JOIN users u ON u.email=g.email AND u.email_verified=1 JOIN trees t ON t.id=g.tree_id AND t.owner<>u.id GROUP BY u.id
), overloaded AS (SELECT user_id FROM incoming GROUP BY user_id HAVING sum(n)>1000)
SELECT COUNT(*) AS recipients_over_current_group_index_limit FROM overloaded;
