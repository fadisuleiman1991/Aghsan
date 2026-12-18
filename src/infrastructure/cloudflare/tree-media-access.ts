import { activeAccountSql, effectiveRoleSql } from "./tree-access";
import { db } from "./server";

export const treeMediaReferenceSql = (alias: string, id: string, url: string) =>
  `(instr(${alias}.media_refs,${id})>0 OR (${alias}.data NOT LIKE '@chunks:%' AND instr(${alias}.data,${url})>0))`;

export function mediaReadableInTreeSql(tree: string, user: string) {
  return `(${tree}.visibility='public' OR ${tree}.owner=${user} OR
    (${activeAccountSql(user)} AND ${effectiveRoleSql(`${tree}.id`, user)} IS NOT NULL))`;
}

// New media in a collaborative save may be contributed by that editor, or be
// public. Existing references in this exact tree may be retained by editors.
export async function allowedCollaborativeMedia(
  u: string,
  treeId: string,
  nodes: { image: string }[],
) {
  const ids = [
    ...new Set(
      nodes.map((n) => /^\/api\/media\?id=([a-f0-9-]{36})$/.exec(n.image)?.[1]).filter(Boolean),
    ),
  ];
  if (!ids.length) return true;
  const forbidden = await db()
    .prepare(
      `SELECT refs.value FROM json_each(?1) refs
    LEFT JOIN media m ON m.id=refs.value
    WHERE m.id IS NULL OR (m.owner<>?2 AND NOT EXISTS
      (SELECT 1 FROM trees t WHERE (t.id=?3 OR t.visibility='public') AND
        ${treeMediaReferenceSql("t", "refs.value", "'/api/media?id=' || refs.value")} ))
    LIMIT 1`,
    )
    .bind(JSON.stringify(ids), u, treeId)
    .first();
  return !forbidden;
}
