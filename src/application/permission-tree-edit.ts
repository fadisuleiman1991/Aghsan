import {db, digest, readAuditedNodes,readNodeLevels,readRelationTypes,readExamPlan,prepareStoredNodes,reply,fail,type User} from "../infrastructure/cloudflare/server";
import {readPermissionSnapshot} from "../infrastructure/cloudflare/permission-tree-access";
import {permissionPolicyUnchangedSql} from "../domain/permissions/queries";
import {planStructuralPatches,parseStructuralPatches} from "../domain/permissions/structural-patch";
import {planScopedValues,parseScopedValuePatches} from "../domain/permissions/scoped-patch";
import {resolveProperties} from "../domain/properties/tree-properties";
import {validateNodes} from "../domain/trees/model";
import {validateTreeCandidate} from "../domain/trees/validate-tree-candidate";
import {readTaskStages} from "../domain/trees/task-stages";
import {separateNodeAudit,stampNodeAudit} from "../domain/trees/node-audit";
import {readAuditActor} from "../infrastructure/cloudflare/audit-actor";
import {propertyFileMediaId,treeMediaIds} from "../domain/properties/typed-property-values";
import {summarizeTreeActivity} from "../domain/trees/activity";
import {activityRevisionGuard,activityStatements} from "../infrastructure/cloudflare/tree-activity";
import {messages} from "../shared/i18n/translations";

const bad=()=>fail(messages.couldNotCompleteTheOperation,400);
const stale=()=>fail(messages.couldNotCompleteTheOperation,409);
const denied=()=>fail(messages.treeUnavailable,404);
/** Group-scoped edit route accepts only explicit field changes, never an
 * ordinary tree body. Snapshot proof is checked within the same D1 write as
 * all revision/chunk/audit changes; no full payload is returned to the actor. */
export type ScopedProposalApproval={id:string;authorId:string;payload:string};
export async function saveScopedPermissionEdit(r:Request,actor:User,body:Record<string,unknown>,approval?:ScopedProposalApproval){
 if(Object.keys(body).some(k=>!["id","version","patches","structuralPatches","intent"].includes(k))||
   typeof body.id!=="string"||! /^[A-Za-z0-9._:-]{1,100}$/.test(body.id)||
   typeof body.version!=="number"||!Number.isSafeInteger(body.version)||body.version<1||
   Object.hasOwn(body,"patches")===Object.hasOwn(body,"structuralPatches")||
   (body.intent!=="edit"&&body.intent!=="propose")||approval&&body.intent!=="propose")return bad();
 const authorId=approval?.authorId??actor.id;
 const snapshot=await readPermissionSnapshot(body.id,authorId);
 if(!snapshot)return denied();
 const {tree,groups,policyFingerprint,projection}=snapshot;
 if(tree.version!==body.version||approval&&tree.owner!==actor.id)return stale();
 // No inferred IDs can be written as if they were persisted user definitions.
 // Owner may save a canonical explicit schema first.
 if(tree.property_schema===null)return bad();
 const token=r.headers.get("cookie")?.match(/(?:^|; )tree_session=([a-f0-9]{64})/)?.[1];
 if(!token)return denied();
 const [stored,levels,relations,exam]=await Promise.all([
   readAuditedNodes(tree),readNodeLevels(tree),readRelationTypes(tree),readExamPlan(tree)]);
 const previous=separateNodeAudit(stored);
 const baseline=resolveProperties(tree,validateNodes(previous.nodes));
 const structural=Object.hasOwn(body,"structuralPatches");
 const patches=structural?[]:parseScopedValuePatches(body.patches),taskStages=readTaskStages(tree.task_stages);
 const structuralPatches=structural?parseStructuralPatches(body.structuralPatches):[];
 const plan=structural?planStructuralPatches({baseline:baseline.nodes,definitions:baseline.propertyDefinitions,levels,relations,groups,patches:structuralPatches,intent:body.intent}):
   planScopedValues(baseline.nodes,baseline.propertyDefinitions,groups,patches,body.intent,taskStages);
 const candidate=validateTreeCandidate({nodes:plan.nodes,priorDefinitions:baseline.propertyDefinitions,
   priorNodeLevels:levels,priorRelationTypes:relations,baseline:baseline.nodes,nodeLevels:levels,relationTypes:relations});
 // Media references typed as text may also be indexed by the legacy store.
 // Validate every exact submitted ref, even if it already exists in a hidden
 // field of the tree. The actor can retain exactly visible refs or use their
 // own uploads, but cannot guess hidden file IDs and make them accessible.
 const refs=new Set(plan.mediaIds), priorRefs=new Set(treeMediaIds(baseline.nodes));
 for(const p of patches)for(const v of Array.isArray(p.value)?p.value:[p.value])if(typeof v==="string"){
   const id=propertyFileMediaId(v);if(id)refs.add(id);
 }
 for(const id of treeMediaIds(candidate.nodes))if(!priorRefs.has(id))refs.add(id);
 const requiredImages=patches.flatMap(p=>p.field==="builtin:image"&&typeof p.value==="string"&&propertyFileMediaId(p.value)?
   [propertyFileMediaId(p.value)!]:[]);
 const summary=summarizeTreeActivity(baseline.nodes,candidate.nodes);
 if(!summary.counts.edited&&!summary.counts.added&&!summary.counts.removed&&!summary.counts.moved){
   // No-op still requires a current authorization snapshot.
   return !approval&&await snapshot.stillCurrent()?reply({ok:true,version:tree.version}):stale();
 }
 if(!structural&&(summary.counts.added||summary.counts.removed||summary.counts.moved))return bad();
 const now=Date.now(),marker=crypto.randomUUID();
 const common=[
   tree.id,tree.version,tree.owner,tree.data,tree.property_schema,tree.name,tree.task_stages,
   now,await digest(token),actor.id,authorId,policyFingerprint,JSON.stringify([...refs]),
   JSON.stringify([...projection.mediaRefs]),JSON.stringify(requiredImages),
 ];
 const guard=`t.id=?1 AND t.version=?2 AND t.owner=?3 AND t.data=?4 AND t.property_schema IS ?5
 AND t.name=?6 AND t.task_stages IS ?7 AND t.archived=0
 AND EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?9 AND s.user_id=?10 AND s.expires>MAX(?8,CAST(strftime('%s','now') AS INTEGER)*1000)
   AND u.must_change=0 AND NOT EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=u.id AND p.key='internal:accountSuspended'))
 AND ${permissionPolicyUnchangedSql("t.id","?11","?12")}
 AND NOT EXISTS(SELECT 1 FROM json_each(?13) refs LEFT JOIN media m ON m.id=refs.value
   WHERE m.id IS NULL OR (m.owner<>?11 AND NOT EXISTS(SELECT 1 FROM json_each(?14) allowed WHERE allowed.value=m.id)))
 AND NOT EXISTS(SELECT 1 FROM json_each(?15) refs LEFT JOIN media m ON m.id=refs.value
   WHERE m.id IS NULL OR m.mime NOT LIKE 'image/%')`;
 if(body.intent==="propose"&&!approval){
   const proposalId=crypto.randomUUID(),payload=JSON.stringify(structural?{structuralPatches}:patches);
   const result=await db().prepare(`INSERT INTO permission_scoped_proposals(id,tree_id,author_id,tree_owner,base_version,created_at,patches,media_refs)
   SELECT ?16,t.id,?11,t.owner,t.version,?8,?17,?13 FROM trees t WHERE ${guard}
   ON CONFLICT(tree_id,author_id) DO NOTHING`)
    .bind(...common,proposalId,payload).run();
   if(result.meta.changes)return reply({proposed:true,proposalId,version:tree.version});
   // Exact retries are idempotent and only returned while the same policy and
   // baseline remain authorized. Never replace a different pending proposal,
   // including a structural request submitted after a field request.
   const existing=await db().prepare(`SELECT p.id FROM permission_scoped_proposals p JOIN trees t ON t.id=p.tree_id
     WHERE ${guard} AND p.tree_owner=t.owner AND p.author_id=?11 AND p.base_version=t.version
       AND p.patches=?16 AND p.media_refs=?13`).bind(...common,payload).first<{id:string}>();
   return existing?reply({proposed:true,proposalId:existing.id,version:tree.version}):stale();
 }
 const auditActor=await readAuditActor(authorId);
 const audited=stampNodeAudit(candidate.nodes,baseline.nodes,previous.nodeAudit,now,auditActor);
 const revision=prepareStoredNodes(tree.id,audited,levels,relations,
   {sql:"EXISTS (SELECT 1 FROM trees WHERE id=? AND last_op=?)",binds:[tree.id,marker]},exam);
 // Recheck author still has every validated permission, approving owner and
 // exact proposal all within the update transaction. No stale full snapshot.
 const proposalGuard=approval?`AND t.owner=?10 AND EXISTS(SELECT 1 FROM permission_scoped_proposals p
   WHERE p.id=?19 AND p.tree_id=t.id AND p.tree_owner=t.owner AND p.author_id=?11 AND p.base_version=t.version AND p.patches=?20)`:"";
 const update=db().prepare(`UPDATE trees AS t SET data=?17,media_refs=?18,version=version+1,updated=?8,last_op=?16
 WHERE ${guard} ${proposalGuard}`)
 .bind(...common,marker,revision.data,revision.mediaRefs,...(approval?[approval.id,approval.payload]:[]));
 const results=await db().batch([update,...revision.statements,...activityStatements({
   treeId:tree.id,at:now,kind:"save",actor:auditActor,summary,guard:activityRevisionGuard(tree.id,marker),
 }),...(approval?[db().prepare(`DELETE FROM permission_scoped_proposals WHERE id=? AND EXISTS(
   SELECT 1 FROM trees WHERE id=? AND last_op=?)`).bind(approval.id,tree.id,marker)]:[])]);
 return results[0].meta.changes?reply({ok:true,version:tree.version+1}):stale();
}
