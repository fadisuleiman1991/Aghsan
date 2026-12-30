import {canonicalListName} from "../trees/unique-list-name";
import * as q from "./queries";
import {normalizeDisplayProfile} from "../../shared/accounts/display-profile";
import {activityRetention} from "../trees/activity";
import type {AuditActor} from "../trees/node-audit";
import {parseMatrix,legacyOperations,fieldOperations,type MatrixPolicy} from "./operations";
import {builtinKeys,effectiveField,roleIs,unrestrictedRole,validFieldKey,type FieldKey,type GroupRule,type ScopeMode} from "./policy";
interface Statement {
 all<T=Record<string,unknown>>():Promise<{results:T[]}>;
 first<T=Record<string,unknown>>():Promise<T|null>;
 run():Promise<{meta:{changes:number}}>;
}
export interface Database {
 prepare(sql:string):{bind(...args:unknown[]):Statement};
 batch(statements:Statement[]):Promise<{meta:{changes:number}}[]>;
}
export class PermissionError extends Error {
  status:number; constructor(status:number,message:string){super(message);this.status=status;}
}
function id(v:unknown){if(typeof v!=="string"||!v||v.length>100||!/^[A-Za-z0-9._:-]+$/.test(v))throw new PermissionError(400,"invalid ID");return v;}
function optionalId(v:unknown){if(v===null||v===undefined)return null;return id(v);}
function name(v:unknown){if(typeof v!=="string"||!v.trim()||v.trim().length>100)throw new PermissionError(400,"invalid name");return v.trim();}
function email(v:unknown){if(typeof v!=="string")throw new PermissionError(400,"invalid email");const e=v.trim().toLowerCase();if(e.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))throw new PermissionError(400,"invalid email");return e;}
function role(v:unknown){if(!roleIs(v))throw new PermissionError(400,"invalid role");return v;}
function definitionIds(source:string|null):Set<string>{
 const result=new Set<string>();
 const defs:unknown=JSON.parse(source||"[]");
 function visit(rows:unknown,depth=0){
  if(!Array.isArray(rows)||depth>12)throw new PermissionError(409,"invalid tree definitions");
  for(const x of rows){if(!x||typeof x.id!=="string"||result.has(x.id))throw new PermissionError(409,"invalid tree definitions");result.add(x.id);visit(x.children??[],depth+1);}
 }
 visit(defs);return result;
}
const boundedRows=<T>(rows:T[])=>{if(rows.length>1000)throw new PermissionError(409,"group limit exceeded");return rows;};
const denied=()=>new PermissionError(404,"group or resource unavailable");
/** Only the owner's explicitly configured display name, never the owner's
 * login address, raw profile/localized variants, or incoming roster counts. */
function publicGroup(row:Record<string,unknown>):Record<string,unknown>&{ownerName:string;memberCount?:number}{
 const {ownerProfile,memberCount,...group}=row;
 let ownerName="";
 if(typeof ownerProfile==="string")try{ownerName=normalizeDisplayProfile(JSON.parse(ownerProfile))?.primaryName??"";}catch{}
 return {...group,ownerName,...(group.own===1&&typeof memberCount==="number"?{memberCount}:{})};
}
function memberTreeRow({treeId,name,scopeMode,readApprovalRequired,readRequestPending}:Record<string,unknown>){
 return {treeId,name,...(typeof name==="string"&&(scopeMode==="whole"||scopeMode==="scoped")?{scopeMode}:{}),...(readApprovalRequired?{readApprovalRequired:true}:{}),...(readRequestPending?{readRequestPending:true}:{})};
}
/** Trusted caller must pass the authenticated account ID only. No actor from the request body. */
export async function permissionIndex(db:Database,actorId:string){
 const [folders,groups]=await Promise.all([
  db.prepare(q.ownFoldersSql).bind(actorId).all(),
  db.prepare(q.visibleGroupsSql).bind(actorId).all(),
 ]);
 return {folders:boundedRows(folders.results),groups:boundedRows(groups.results).map(publicGroup)};
}
/** One bounded hierarchy read instead of a roster/matrix request per group. */
export async function permissionAsset(db:Database,actorId:string){
 const [index,treeRows]=await Promise.all([
  permissionIndex(db,actorId),
  db.prepare(q.permissionAssetTreesSql).bind(actorId).all<{groupId:string;treeId:string;name:string|null;scopeMode:ScopeMode}>(),
 ]);
 if(treeRows.results.length>20000)throw new PermissionError(409,"group limit exceeded");
 const byGroup=new Map(index.groups.map(group=>[group.id,{group,trees:[] as ReturnType<typeof memberTreeRow>[]}]));
 for(const {groupId,...row} of treeRows.results){
  const detail=byGroup.get(groupId);
  if(!detail)continue;
  detail.trees.push(memberTreeRow(row));
  if(detail.trees.length>1000)throw new PermissionError(409,"group limit exceeded");
 }
 return {...index,details:[...byGroup.values()]};
}
export async function permissionGroup(db:Database,actorId:string,group:string){
 const groupId=id(group);
 const detail=await db.prepare(q.groupDetailsSql).bind(groupId,actorId).first<{id:string;name:string;ownerId:string;own:number}>();
 if(!detail)throw denied();
 const treeRows=await db.prepare(q.ownOrMemberGroupTreesSql).bind(groupId,actorId).all<{treeId:string;name:string|null;readApprovalRequired:number;readRequestPending:number;wholeRole:unknown;scopeMode:ScopeMode;matrix:string|null}>();
 if(!detail.own){
   // No roster, counts or foreign folder paths for incoming groups.
   // Return only tree identities, not owner-only configuration, no other members' roles.
   const trees=boundedRows(treeRows.results).map(memberTreeRow);
   return {group:publicGroup(detail),trees};
 }
 const [roster,fields,requests]=await Promise.all([
  db.prepare(q.groupRosterSql).bind(groupId,actorId).all(),
  db.prepare(q.ownerGroupTreeFieldsSql).bind(groupId,actorId).all(),
  db.prepare(q.readRequestsSql).bind(groupId,actorId).all(),
 ]);
 const trees=boundedRows(treeRows.results).map(({matrix,...row})=>({...row,operations:matrix?(JSON.parse(matrix) as MatrixPolicy).tree:legacyOperations(role(row.wholeRole))}));
 return {group:publicGroup(detail),trees,readRequests:boundedRows(requests.results),members:boundedRows(roster.results),fields:boundedRows(fields.results).map(({operations,...f})=>({...f,operations:typeof operations==="string"?JSON.parse(operations):legacyOperations(role(f.role))}))};
}
/** Owner-only management commands. All ownership checks are part of the write statement.
 * Group deletion is a permission revocation, never deletion of the underlying trees. */
export async function permissionCommand(db:Database,actorId:string,body:Record<string,unknown>,newId:()=>string,auditActor?:AuditActor){
 const run=async(sql:string,...args:unknown[])=>{
  const command=db.prepare(sql).bind(...args);
  const targets=q.permissionAuditTargets(sql);
  let result;
  if(targets){
    const at=Date.now();
    // Insert at most one event per affected tree. The guard mirrors the
    // mutation's authorization and data-change conditions; the following D1
    // transaction rolls back every event if the mutation errors.
    const actorJson=auditActor?JSON.stringify(auditActor):null;
    const event=db.prepare(`INSERT INTO tree_activity(id,tree_id,at,kind,actor,summary)
      SELECT lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-'||hex(randomblob(2))||'-'||hex(randomblob(2))||'-'||hex(randomblob(6))),
      tree_id,?${args.length+1},'permission',?${args.length+2},NULL FROM (${targets}) affected`)
      .bind(...args,at,actorJson);
    const cleanup=db.prepare("DELETE FROM tree_activity WHERE id IN (SELECT id FROM tree_activity WHERE at<? ORDER BY at LIMIT 50)").bind(at-activityRetention);
    const results=await db.batch([event,command,cleanup]);result=results[1];
  }else result=await command.run();
  if(!result.meta.changes)throw denied();return {ok:true};
 };
 // Compare legacy source names (SQLite cannot normalize Unicode). The index
 // reserves canonical identities atomically even if requests race each other.
 const groupNameKey=async(value:string,groupId?:string)=>{
  const rows=(await db.prepare("SELECT id,name FROM permission_groups WHERE owner_id=?").bind(actorId).all<{id:string;name:string}>()).results;
  const old=groupId?rows.find(row=>row.id===groupId):undefined;
  if(groupId&&!old)throw denied();
  const key=canonicalListName(value);
  if(old&&canonicalListName(old.name)===key)return {key:null,old:old.name};
  if(rows.some(row=>row.id!==groupId&&canonicalListName(row.name)===key))throw new PermissionError(409,"duplicate group name");
  return {key,old:old?.name};
 };
 const reserveGroup=async<T>(write:()=>Promise<T>):Promise<T>=>{
  try{return await write();}catch(error){
   if(error instanceof Error&&/UNIQUE constraint failed: permission_groups\.owner_id, permission_groups\.name_key/i.test(error.message))throw new PermissionError(409,"duplicate group name");
   throw error;
  }
 };
 switch(body.action){
  case "createFolder":{const key=id(newId());await run(q.createFolderSql,key,actorId,optionalId(body.parentId),name(body.name));return {ok:true,id:key};}
  case "createGroup":{const key=id(newId()),value=name(body.name),reservation=await groupNameKey(value);await reserveGroup(()=>run(q.createGroupSql,key,actorId,optionalId(body.folderId),value,reservation.key));return {ok:true,id:key};}
  case "updateFolder":return run(q.renameFolderSql,id(body.folderId),name(body.name),optionalId(body.parentId),actorId);
  case "updateGroup":{const groupId=id(body.groupId),value=name(body.name),reservation=await groupNameKey(value,groupId);return reserveGroup(()=>run(q.renameGroupSql,groupId,value,optionalId(body.folderId),actorId,reservation.key,reservation.old));}
  case "moveIncomingGroup":return run(q.moveIncomingGroupSql,id(body.groupId),actorId,optionalId(body.folderId));
  case "leaveGroup":return run(q.leaveGroupSql,id(body.groupId),actorId);
  case "addMember":{
   const address=email(body.email);
   if(address.endsWith("@account.invalid"))throw new PermissionError(400,"reserved member alias");
   return run(q.addMemberSql,id(body.groupId),address,actorId);
  }
  case "revokeMember":{
   const address=email(body.email);
   return run(/^legacy-[0-9a-f]{32}@account\.invalid$/.test(address)?q.revokeBoundMemberSql:q.revokeMemberSql,id(body.groupId),address,actorId);
  }
  case "requestMatrixRead":return run(q.requestMatrixReadSql,id(body.groupId),id(body.treeId),actorId,Date.now());
  case "approveMatrixRead":return run(q.approveMatrixReadSql,id(body.groupId),id(body.treeId),id(body.userId),actorId);
  case "revokeMatrixRead":return run(q.revokeMatrixReadSql,id(body.groupId),id(body.treeId),id(body.userId),actorId);
  case "setOperationMatrix":{
   const groupId=id(body.groupId),treeId=id(body.treeId),mode=body.scopeMode;
   if(mode!=="whole"&&mode!=="scoped")throw new PermissionError(400,"invalid scope");
   const schema=await db.prepare(q.ownedTreeSchemaSql).bind(treeId,actorId).first<{propertySchema:string|null}>();
   if(!schema)throw denied();
   const matrix=parseMatrix(body.tree,body.fields,definitionIds(schema.propertySchema),mode==="whole");
   return run(q.setOperationMatrixSql,groupId,treeId,mode,JSON.stringify(matrix),actorId,schema.propertySchema);
  }
  case "attachTree":return run(q.attachGroupTreeSql,id(body.groupId),id(body.treeId),actorId);
  case "setTreeRole":{const mode=body.scopeMode;if(mode!==undefined&&mode!=="whole"&&mode!=="scoped")throw new PermissionError(400,"invalid scope");return run(q.setTreeRoleSql,id(body.groupId),id(body.treeId),role(body.role),actorId,mode??null);}
  case "setFieldRole":{
   const groupId=id(body.groupId),treeId=id(body.treeId);
   const schema=await db.prepare(q.ownedTreeSchemaSql).bind(treeId,actorId).first<{propertySchema:string|null}>();
   if(!schema)throw denied();
   if(!validFieldKey(body.fieldKey,definitionIds(schema.propertySchema)))throw new PermissionError(400,"invalid field");
   return run(q.setFieldRoleSql,groupId,treeId,body.fieldKey,role(body.role),actorId,schema.propertySchema);
  }
  case "clearFieldRole":{const key=body.fieldKey;if(typeof key!=="string"||key.length>112||! /^(custom:|builtin:).+/.test(key))throw new PermissionError(400,"invalid field");return run(q.clearFieldRoleSql,id(body.groupId),id(body.treeId),key,actorId);}
  case "removeTree":return run(q.removeGroupTreeSql,id(body.groupId),id(body.treeId),actorId);
  case "deleteFolder":return run(q.deleteFolderSql,id(body.folderId),actorId);
  case "deleteGroup":return run(q.deleteGroupSql,id(body.groupId),actorId);
  default:throw new PermissionError(400,"invalid operation");
 }
}


type MemberPolicyRow={treeId:string;name:string;wholeRole:unknown;scopeMode:ScopeMode;propertySchema:string|null;overrides:string;matrix:string|null;readApproved:number};
/** Only the current incoming member's positive rights. A field denial is not
 * a field name/ID disclosure. No full definition, default or other member data. */
export async function permissionMemberTree(db:Database,actorId:string,group:string,tree:string){
 const row=await db.prepare(q.memberTreePolicySql).bind(id(group),actorId,id(tree)).first<MemberPolicyRow>();
 if(!row||!roleIs(row.wholeRole)||!(row.scopeMode==="whole"||row.scopeMode==="scoped"))throw denied();
 const known=definitionIds(row.propertySchema), labels=new Map<string,string>();
 function labelDefinitions(rows: {id:string;name?:string;children?:any[]}[]){
   for(const d of rows){const name=typeof d.name==="string"&&d.name.trim()?d.name:d.id;
     labels.set(d.id,name);labelDefinitions(d.children??[]);}
 }
 labelDefinitions(JSON.parse(row.propertySchema||"[]"));
 const raw=JSON.parse(row.overrides),fields:Record<string,ReturnType<typeof role>>=Object.create(null);
 for(const [key,value] of Object.entries(raw)){
  if(validFieldKey(key,known)&&roleIs(value))fields[key]=value;
 }
 // Keep even stale override entries from being interpreted as an unrestricted role:
 // the persisted scoped mode remains scoped regardless of any removed property.
 const rule:GroupRule={groupId:group,wholeRole:row.wholeRole,scopeMode:row.scopeMode,fields:row.matrix?{}:fields,...(row.matrix?{matrix:JSON.parse(row.matrix) as MatrixPolicy,readApproved:!!row.readApproved}:{})};
 const wholeTreeRole=unrestrictedRole("none",[rule]);
 const keys:FieldKey[]=[...builtinKeys.map(k=>"builtin:"+k as FieldKey),...Array.from(known,k=>"custom:"+k as FieldKey)];
 const allowed=keys.flatMap(key=>{const r=effectiveField("none",[rule],key);return r==="none"?[]:[{fieldKey:key,role:r,operations:rule.matrix?fieldOperations(rule.matrix,key):legacyOperations(r),...(key.startsWith("custom:")?{label:labels.get(key.slice(7))}: {})}];});
 if(!allowed.length&&wholeTreeRole==="none")throw denied();
 return {treeId:row.treeId,name:row.name,wholeTreeRole,fields:allowed};
}
export async function permissionPage(db:Database,actorId:string,collection:unknown,group:unknown,offset:number,limit:number){
 if(!Number.isInteger(offset)||offset<0||offset>100_000||!Number.isInteger(limit)||limit<1||limit>200)throw new PermissionError(400,"invalid pagination");
 let query:string,binds:unknown[],incoming=false;
 if(collection==="folders"||collection==="groups"){
   if(group!==null)throw new PermissionError(400,"unexpected group");
   query=collection==="folders"?q.ownFoldersSql:q.visibleGroupsSql;binds=[actorId];
 }else{
   const groupId=id(group);
   const detail=await db.prepare(q.groupDetailsSql).bind(groupId,actorId).first<{own:number}>();
   if(!detail)throw denied();
   if(collection==="trees"){query=q.ownOrMemberGroupTreesSql;incoming=!detail.own;}
   else if(collection==="members"&&detail.own)query=q.groupRosterSql;
   else if(collection==="fields"&&detail.own)query=q.ownerGroupTreeFieldsSql;
   else throw denied();
   binds=[groupId,actorId];
 }
 const rows=(await db.prepare(q.pageSql(query)).bind(...binds,limit+1,offset).all<Record<string,unknown>>()).results;
 const page=rows.slice(0,limit);
 return {rows:incoming?page.map(memberTreeRow):collection==="groups"?page.map(publicGroup):collection==="trees"?page.map(({matrix,...r})=>({...r,operations:typeof matrix==="string"?(JSON.parse(matrix) as MatrixPolicy).tree:legacyOperations(role(r.wholeRole))})):collection==="fields"?page.map(({operations,...r})=>({...r,operations:typeof operations==="string"?JSON.parse(operations):legacyOperations(role(r.role))})):page,nextOffset:rows.length>limit?offset+limit:null};
}
