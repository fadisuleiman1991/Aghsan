import {termsRequired} from "../../infrastructure/cloudflare/moderation-safety";
import {canWrite,fail,reply,user,safe} from "../../infrastructure/cloudflare/server";
import {readPermissionSnapshot} from "../../infrastructure/cloudflare/permission-tree-access";
import {messages} from "../../shared/i18n/translations";

export async function GET(r:Request){
 try{
   const actor=await user(r);if(!canWrite(actor))return fail(messages.pleaseLogIn,401);
   const p=new URL(r.url).searchParams,id=p.get("id");
   if(!id||id.length>100||!/^[A-Za-z0-9._:-]+$/.test(id)||p.getAll("id").length!==1||Array.from(p.keys()).some(k=>k!=="id"))return fail(messages.treeUnavailable,404);
   const snapshot=await readPermissionSnapshot(id,actor!.id);
   if(!snapshot||!(await user(r))||!await snapshot.stillCurrent())return fail(messages.treeUnavailable,404);
   const {tree,projection,taskStageOptions}=snapshot;
   // No media list, raw schema, raw node payload, private roster, owner profile,
   // default view, audit, relation/levels, or session metadata leaves the API.
   return reply({id:tree.id,name:tree.name,version:tree.version,...projection.dto,...(taskStageOptions?{taskStageOptions}:{})});
 }catch{return fail(messages.treeUnavailable,404);}
}

import {boundedJSON,BoundedJSONError} from "../../infrastructure/http/bounded-json";
import {saveScopedPermissionEdit} from "../permission-tree-edit";
export async function POST(r:Request){
 try{
   const actor=await user(r);if(!canWrite(actor))return fail(messages.pleaseLogIn,401);
   safe(r);
   const terms=await termsRequired(actor!.id);if(terms)return terms;
   const body=await boundedJSON(r,256_000);
   if(!body||typeof body!=="object"||Array.isArray(body))return fail(messages.couldNotCompleteTheOperation,400);
   return await saveScopedPermissionEdit(r,actor!,body as Record<string,unknown>);
 }catch(error){
   // A validation failure may concern a hidden required/computed value. Never
   // return original domain error text, rule details, values or SQL errors.
   return fail(messages.couldNotCompleteTheOperation,error instanceof BoundedJSONError&&error.reason==="limit"?413:400);
 }
}
