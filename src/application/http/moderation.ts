import { db, user, canWrite, fail, reply, safe } from "../../infrastructure/cloudflare/server";
import { throttle } from "../accounts/account";
import { hasAcceptedTerms } from "../../infrastructure/cloudflare/moderation-safety";
import { termsVersion, moderationReasons, validModerationId } from "../../shared/accounts/moderation";
import { communityContactPrefix, communityVisibilityKey } from "../../infrastructure/cloudflare/community-settings";
import { displayProfileKey, normalizeDisplayProfile } from "../../shared/accounts/display-profile";
import { boundedJSON } from "../../infrastructure/http/bounded-json";
import { messages as m } from "../../shared/i18n/translations";

const noStore = (body:unknown,status=200) => {const response=reply(body,status);response.headers.set("Cache-Control","private, no-store");return response;};
// A user may act only on accounts already discoverable through public trees,
// an opted-in directory profile, or that user's own existing contact relation.
// Hidden, unrelated accounts cannot be probed by an arbitrary identifier.
const knownUserSql=`EXISTS (SELECT 1 FROM users target WHERE target.id=?2 AND target.id<>?1 AND (
 EXISTS(SELECT 1 FROM user_preferences p WHERE p.owner=target.id AND p.key='${communityVisibilityKey}' AND p.value='true') OR
 EXISTS(SELECT 1 FROM trees t WHERE t.owner=target.id AND t.visibility='public' AND t.archived=0) OR
 EXISTS(SELECT 1 FROM user_preferences c WHERE c.owner=min(?1,?2) AND c.key='${communityContactPrefix}'||max(?1,?2)
   AND json_valid(c.value) AND json_extract(c.value,'$.state') IN ('pending','active'))
 ))`;
const reasons = new Set<string>(moderationReasons);
const exact=(value:Record<string,unknown>,keys:string[])=>Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
export async function GET(r:Request) {
 try {
  const actor=await user(r); if(!actor)return fail(m.pleaseLogIn,401);
  const params=new URL(r.url).searchParams;
  if(params.get("review")==="1"){
   if(!canWrite(actor)||actor.role!=="admin")return fail(m.administratorsOnly,403);
   const offset=Number(params.get("offset")||0);if(!Number.isInteger(offset)||offset<0||offset>10000)return fail(m.invalidOperation);
   const list=await db().prepare(`SELECT r.id,r.target_kind AS kind,r.target_id AS target,r.reason,r.created,r.status,
    CASE WHEN r.target_kind='tree' THEN (SELECT name FROM trees t WHERE t.id=r.target_id AND t.visibility='public' AND t.archived=0) ELSE NULL END AS publicTitle
    FROM moderation_reports r ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END,r.created DESC,r.id LIMIT 51 OFFSET ?`).bind(offset).all();
   return noStore({reports:list.results.slice(0,50),more:list.results.length>50});
  }
  if(params.has("review")||Array.from(params.keys()).length)return fail(m.invalidOperation);
  const blocks=await db().prepare(`SELECT b.blocked AS id,p.value AS profile FROM user_blocks b LEFT JOIN user_preferences p ON p.owner=b.blocked AND p.key=? AND EXISTS(SELECT 1 FROM user_preferences v WHERE v.owner=b.blocked AND v.key=? AND v.value='true') WHERE b.blocker=? ORDER BY b.created DESC LIMIT 200`).bind(displayProfileKey,communityVisibilityKey,actor.id).all<{id:string;profile:string|null}>();
  return noStore({accepted:await hasAcceptedTerms(actor.id),version:termsVersion,blocks:blocks.results.map(({id,profile})=>{let name="";try{if(profile)name=normalizeDisplayProfile(JSON.parse(profile))?.primaryName||"";}catch{}return{id,name};})});
 }catch{return fail(m.couldNotCompleteTheOperation,503);}
}
export async function POST(r:Request) {
 try {
  safe(r);const actor=await user(r); if(!canWrite(actor))return fail(m.pleaseLogIn,401);
  const data=await boundedJSON(r,4096);if(!data||typeof data!=="object"||Array.isArray(data))return fail(m.invalidOperation);
  const b=data as Record<string,unknown>,action=b.action,id=actor!.id,now=Date.now();
  if(action==="acceptTerms"){
   if(!exact(b,["action","version","confirm"])||b.version!==termsVersion||b.confirm!==true)return fail(m.invalidOperation);
   await db().prepare("INSERT OR IGNORE INTO accepted_terms(user_id,version,accepted_at) VALUES (?,?,?)").bind(id,termsVersion,now).run();
   return noStore({accepted:true,version:termsVersion});
  }
  if(action==="unblock"){
   if(!exact(b,["action","target"])||!validModerationId(b.target))return fail(m.invalidOperation);
   await db().prepare("DELETE FROM user_blocks WHERE blocker=? AND blocked=?").bind(id,b.target).run();return noStore({ok:true});
  }
  if(action==="block"){
   if(!exact(b,["action","target"])||!validModerationId(b.target)||b.target===id)return fail(m.invalidOperation);
   await throttle("moderation-block:"+id,30);
   // Atomic limit and discoverability checks. No content/permission is deleted.
   const written=await db().prepare(`INSERT OR IGNORE INTO user_blocks(blocker,blocked,created) SELECT ?1,?2,?3 WHERE ${knownUserSql} AND (SELECT count(*) FROM user_blocks WHERE blocker=?1)<200`).bind(id,b.target,now).run();
   if(!written.meta.changes&&!await db().prepare("SELECT 1 FROM user_blocks WHERE blocker=? AND blocked=?").bind(id,b.target).first())return fail(m.treeUnavailable,404);
   return noStore({ok:true});
  }
  if(action==="report"){
   if(!exact(b,["action","kind","target","reason"])||!validModerationId(b.target)||(b.kind!=="user"&&b.kind!=="tree")||typeof b.reason!=="string"||!reasons.has(b.reason))return fail(m.invalidOperation);
   await throttle("moderation-report:"+id,10);
   const sql=b.kind==="tree"?`SELECT ?3,?1,'tree',t.id,t.owner,?4,?5,'pending' FROM trees t WHERE t.id=?2 AND t.owner<>?1 AND t.visibility='public' AND t.archived=0`:`SELECT ?3,?1,'user',?2,?2,?4,?5,'pending' WHERE ${knownUserSql}`;
   const written=await db().prepare(`INSERT OR IGNORE INTO moderation_reports(id,reporter_id,target_kind,target_id,target_owner,reason,created,status) ${sql}`).bind(id,b.target,crypto.randomUUID(),b.reason,now).run();
   if(!written.meta.changes&&!await db().prepare("SELECT 1 FROM moderation_reports WHERE reporter_id=? AND target_kind=? AND target_id=?").bind(id,b.kind,b.target).first())return fail(m.treeUnavailable,404);
   return noStore({ok:true});
  }
  if(action==="review"){
   if(actor!.role!=="admin")return fail(m.administratorsOnly,403);
   if(!exact(b,["action","report","status"])||!validModerationId(b.report)||(b.status!=="reviewed"&&b.status!=="dismissed"))return fail(m.invalidOperation);
   const changed=await db().prepare("UPDATE moderation_reports SET status=?,reviewed_at=? WHERE id=? AND status='pending'").bind(b.status,now,b.report).run();
   return changed.meta.changes?noStore({ok:true}):fail(m.notFound,404);
  }
  return fail(m.invalidOperation);
 }catch(error){return error instanceof Error&&error.message===m.tooManyAttempts?fail(m.tooManyAttempts,429):fail(m.couldNotCompleteTheOperation,400);}
}
