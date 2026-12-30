-- A handle is distinct from the existing email login and localized display
-- name. Every existing account remains valid without a claimed handle.
ALTER TABLE users ADD COLUMN username TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX users_username_unique ON users(username) WHERE username IS NOT NULL;

--> statement-breakpoint
-- Database defense in depth: reject bypassed validation, even in a direct SQL writer.
CREATE TRIGGER username_validate_insert BEFORE INSERT ON users
WHEN NEW.username IS NOT NULL AND (
 length(NEW.username) NOT BETWEEN 3 AND 32 OR NEW.username NOT GLOB '[a-z]*'
 OR NEW.username GLOB '*[^a-z0-9_]*' OR NEW.username IN ('admin','administrator','root','system','aghsan','support','help','security','moderator','official','api','login','logout','register','account','settings','public','private','anonymous','guest','owner','null','undefined','info','contact','billing','staff','team')
 OR substr(NEW.username,1,instr(NEW.username,'_')-1) IN ('admin','administrator','root','system','aghsan','support','help','security','moderator','official','api','login','logout','register','account','settings','public','private','anonymous','guest','owner','null','undefined','info','contact','billing','staff','team')
)
BEGIN SELECT RAISE(ABORT,'invalid or reserved username'); END;
--> statement-breakpoint
CREATE TRIGGER username_validate_update BEFORE UPDATE OF username ON users
WHEN NEW.username IS NOT NULL AND (
 length(NEW.username) NOT BETWEEN 3 AND 32 OR NEW.username NOT GLOB '[a-z]*'
 OR NEW.username GLOB '*[^a-z0-9_]*' OR NEW.username IN ('admin','administrator','root','system','aghsan','support','help','security','moderator','official','api','login','logout','register','account','settings','public','private','anonymous','guest','owner','null','undefined','info','contact','billing','staff','team')
 OR substr(NEW.username,1,instr(NEW.username,'_')-1) IN ('admin','administrator','root','system','aghsan','support','help','security','moderator','official','api','login','logout','register','account','settings','public','private','anonymous','guest','owner','null','undefined','info','contact','billing','staff','team')
)
BEGIN SELECT RAISE(ABORT,'invalid or reserved username'); END;
