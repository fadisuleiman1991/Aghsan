import {termsRequired} from "../../infrastructure/cloudflare/moderation-safety";
import {canWrite,db,digest,fail,reply,safe,user} from "../../infrastructure/cloudflare/server";
import {boundedJSON,BoundedJSONError} from "../../infrastructure/http/bounded-json";
import {readPermissionSnapshot} from "../../infrastructure/cloudflare/permission-tree-access";
import {saveScopedPermissionEdit} from "../permission-tree-edit";
import {activeAccountSql} from "../../infrastructure/cloudflare/tree-access";
import {messages} from "../../shared/i18n/translations";

const validId=(x:unknown):x is string=>typeof x==="string"&&/^[A-Za-z0-9._:-]{1,100}$/.test(x);
const invalid=()=>fail(messages.couldNotCompleteTheOperation,400);
const unavailable=()=>fail(messages.treeUnavailable,404);
type Proposal={id:string;tree_id:string;tree_owner:string;author_id:string;base_version:number;created_at:number;patches:string};
const currentOwner=(treeId:string,actorId:string)=>db().prepare(`SELECT id,version FROM trees WHERE id=?1 AND owner=?2
 AND archived=0 AND id<>'system-code' AND ${activeAccountSql("?2")}`).bind(treeId,actorId).first<{id:string;version:number}>();
export async function GET(r:Request){
 try{
   const actor=await user(r);if(!canWrite(actor))return fail(messages.pleaseLogIn,401);
   const p=new URL(r.url).searchParams,id=p.get("id"),proposalId=p.get("proposalId"),offset=Number(p.get("offset")??"0");
   if(!validId(id)||proposalId!==null&&!validId(proposalId)||!Number.isSafeInteger(offset)||offset<0||offset>10000||
     (proposalId!==null&&p.has("offset"))||Array.from(p.keys()).some(k=>!["id","proposalId","offset"].includes(k)||p.getAll(k).length!==1))return invalid();
   const owner=await currentOwner(id,actor!.id);
   if(!owner&&!await readPermissionSnapshot(id,actor!.id))return unavailable();
   const access=`JOIN trees t ON t.id=p.tree_id AND t.owner=p.tree_owner AND t.archived=0
   WHERE p.tree_id=?1 AND (t.owner=?2 OR p.author_id=?2)
   AND ${activeAccountSql("?2")}`;
   if(proposalId!==null){
     const result=await db().prepare(`SELECT p.id,p.tree_id,p.author_id,p.tree_owner,p.base_version,p.created_at,p.patches
       FROM permission_scoped_proposals p ${access} AND p.id=?3`).bind(id,actor!.id,proposalId).first<Proposal>();
     if(!result)return unavailable();
     if(!owner){
       const snap=await readPermissionSnapshot(id,actor!.id);
       if(!snap||!await snap.stillCurrent())return unavailable();
     }else if(!await currentOwner(id,actor!.id))return unavailable();
     const payload=JSON.parse(result.patches);
     return reply({id:result.id,authorId:result.author_id,version:result.base_version,createdAt:result.created_at,...(Array.isArray(payload)?{patches:payload}:{patches:[],structuralPatches:payload.structuralPatches})});
   }
   const rows=(await db().prepare(`SELECT p.id,p.author_id AS authorId,p.base_version AS version,p.created_at AS createdAt
     FROM permission_scoped_proposals p ${access} ORDER BY p.created_at DESC,p.id LIMIT 101 OFFSET ?3`).bind(id,actor!.id,offset).all()).results;
   if(owner?!await currentOwner(id,actor!.id):!await readPermissionSnapshot(id,actor!.id))return unavailable();
   return reply({rows:rows.slice(0,100),nextOffset:rows.length>100?offset+100:null});
 }catch{return invalid();}
}
export async function POST(r:Request){
 try{
   const actor=await user(r);if(!canWrite(actor))return fail(messages.pleaseLogIn,401);
   safe(r);
   const raw=await boundedJSON(r,4096);
   if(!raw||typeof raw!=="object"||Array.isArray(raw))return invalid();
   const body=raw as Record<string,unknown>,{id,proposalId,action}=body;
   if(!validId(id)||!validId(proposalId)||(action!=="approve"&&action!=="reject")||
     Object.keys(body).some(k=>!["id","proposalId","action"].includes(k)))return invalid();
   const owner=await currentOwner(id,actor!.id);if(!owner)return unavailable();
   const record=await db().prepare(`SELECT p.* FROM permission_scoped_proposals p JOIN trees t ON t.id=p.tree_id AND t.owner=p.tree_owner
    WHERE p.id=?1 AND p.tree_id=?2 AND t.owner=?3 AND t.archived=0`).bind(proposalId,id,actor!.id).first<Proposal>();
   if(!record)return unavailable();
   if(action==="approve"){
     const terms=await termsRequired(actor!.id);if(terms)return terms;
     if(record.base_version!==owner.version)return fail(messages.couldNotCompleteTheOperation,409);
     const payload=JSON.parse(record.patches);
     return await saveScopedPermissionEdit(r,actor!,{id,version:record.base_version,intent:"propose",...(Array.isArray(payload)?{patches:payload}:{structuralPatches:payload.structuralPatches})},
        {id:record.id,authorId:record.author_id,payload:record.patches});
   }
   const token=r.headers.get("cookie")?.match(/(?:^|; )tree_session=([a-f0-9]{64})/)?.[1];if(!token)return unavailable();
   const deleted=await db().prepare(`DELETE FROM permission_scoped_proposals WHERE id=?1 AND tree_id=?2 AND tree_owner=?3
     AND EXISTS(SELECT 1 FROM trees t WHERE t.id=?2 AND t.owner=?3 AND t.archived=0)
     AND EXISTS(SELECT 1 FROM sessions s WHERE s.token=?4 AND s.user_id=?3 AND s.expires>?5) AND ${activeAccountSql("?3")}`)
     .bind(proposalId,id,actor!.id,await digest(token),Date.now()).run();
   return deleted.meta.changes?reply({ok:true}):unavailable();
 }catch(error){return fail(messages.couldNotCompleteTheOperation,error instanceof BoundedJSONError&&error.reason==="limit"?413:400);}
}
