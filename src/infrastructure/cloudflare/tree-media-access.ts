import { publicTreeAllowedSql } from "./moderation-safety";
import {treeMediaIds} from "../../domain/properties/typed-property-values";
import type {Node} from "../../domain/trees/model";
import { activeAccountSql, directRoleSql } from "./tree-access";
import { db } from "./server";
import {readPermissionSnapshot} from "./permission-tree-access";

export const treeMediaReferenceSql = (alias: string, id: string, url: string) =>
  `(instr(${alias}.media_refs,${id})>0 OR EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(${alias}.data) THEN ${alias}.data ELSE '[]' END) AS legacyNode WHERE json_extract(CASE WHEN legacyNode.type='object' THEN legacyNode.value ELSE '{}' END,'$.image')=${url}))`;

export function mediaReadableInTreeSql(tree: string, user: string) {
  return `(${publicTreeAllowedSql(tree,user)} OR ${tree}.owner=${user} OR
    (${activeAccountSql(user)} AND ${directRoleSql(`${tree}.id`, user)} IS NOT NULL))`;
}

// New media in a collaborative save may be contributed by that editor, or be
// public. Existing references in this exact tree may be retained by editors.
export async function allowedCollaborativeMedia(
  u: string,
  treeId: string,
  nodes: { image: string;props?:Node["props"] }[],
) {
  return allowedMediaIds(u,treeId,treeMediaIds(nodes));
}
export async function allowedOwnedMedia(owner: string, nodes: {image:string;props?:Node["props"]}[]) {
  const ids = treeMediaIds(nodes);
  if (!ids.length) return true;
  return !(await db().prepare(
    "SELECT refs.value FROM json_each(?) refs LEFT JOIN media m ON m.id=refs.value WHERE m.id IS NULL OR m.owner<>? LIMIT 1",
  ).bind(JSON.stringify(ids),owner).first());
}
async function allowedMediaIds(u:string,treeId:string,ids:string[]) {
  if (!ids.length) return true;
  const forbidden = await db()
    .prepare(
      `SELECT refs.value FROM json_each(?1) refs
    LEFT JOIN media m ON m.id=refs.value
    WHERE m.id IS NULL OR (m.owner<>?2 AND NOT EXISTS
      (SELECT 1 FROM trees t WHERE (t.id=?3 OR ${publicTreeAllowedSql("t","?2")}) AND
        ${treeMediaReferenceSql("t", "refs.value", "'/api/media?id=' || refs.value")} ))
    LIMIT 1`,
    )
    .bind(JSON.stringify(ids), u, treeId)
    .first();
  return !forbidden;
}


// Candidate lookup is only a prefilter, never proof of access. Evaluate the
// exact typed-media reference on a fresh scoped projection, including the
// current member, allowed field, revision and all other matching groups.
export async function scopedMediaReadGuard(actorId:string,mediaId:string,treeHint?:string|null){
 if(treeHint&&/^[A-Za-z0-9._:-]{1,100}$/.test(treeHint)){
   const snapshot=await readPermissionSnapshot(treeHint,actorId);
   if(snapshot?.projection.mediaRefs.has(mediaId))return snapshot.stillCurrent;
   // A hint is never an authorization and never widens the search.
   return null;
 }
 const rows=await db().prepare(`SELECT DISTINCT t.id FROM trees t
 JOIN permission_scoped_grants s ON s.tree_id=t.id AND s.user_id=?1
 WHERE ${treeMediaReferenceSql("t","?2","?3")}
 ORDER BY t.id LIMIT 17`).bind(actorId,mediaId,"/api/media?id="+mediaId).all<{id:string}>();
 if(rows.results.length>16)return null; // bounded fail-closed; future exact index
 for(const {id} of rows.results){
   const snapshot=await readPermissionSnapshot(id,actorId);
   if(snapshot?.projection.mediaRefs.has(mediaId))return snapshot.stillCurrent;
 }
 return null;
}

/** Private proposed attachments are visible only to the current active owner
 * of the exact destination. Proposal identity and exact JSON references are
 * checked again after R2 I/O, so withdrawal/review/transfer cannot race read. */
export async function scopedProposalOwnerMediaGuard(actorId:string,mediaId:string){
 const sql=`SELECT p.id FROM permission_scoped_proposals p JOIN trees t ON t.id=p.tree_id AND t.owner=p.tree_owner
 WHERE t.owner=?1 AND t.archived=0 AND ${activeAccountSql("?1")}
 AND EXISTS(SELECT 1 FROM json_each(p.media_refs) ref WHERE ref.value=?2) ORDER BY p.id LIMIT 1`;
 const proof=await db().prepare(sql).bind(actorId,mediaId).first<{id:string}>();
 if(!proof)return null;
 return async()=>!!await db().prepare(`SELECT p.id FROM permission_scoped_proposals p JOIN trees t ON t.id=p.tree_id AND t.owner=p.tree_owner
 WHERE t.owner=?1 AND t.archived=0 AND ${activeAccountSql("?1")} AND p.id=?3
 AND EXISTS(SELECT 1 FROM json_each(p.media_refs) ref WHERE ref.value=?2)`).bind(actorId,mediaId,proof.id).first();
}
