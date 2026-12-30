import {db, hashPassword} from '../../infrastructure/cloudflare/server';
import {throttle} from './account';
import {messages} from '../../shared/i18n/translations';
import {communityContactPrefix} from '../../infrastructure/cloudflare/community-settings';
import {completeAccountObjectErasure,withErasureBackupLock} from '../backups/backups';

export class ErasureError extends Error {constructor(readonly status:number,message:string){super(message);}}
const invalid=()=>new ErasureError(400,messages.invalidOperation);
const forbidden=()=>new ErasureError(403,messages.accountErasureForbidden);
export async function deletionStatus(id:string){
 const row=await db().prepare('SELECT requested_at AS requestedAt FROM account_erasure_requests WHERE user_id=?').bind(id).first<{requestedAt:number}>();
 return {requestedAt:row?.requestedAt??null};
}
async function reauthenticate(id:string,password:unknown){
 if(typeof password!=='string'||password.length<1||password.length>128)throw invalid();
 await throttle('account-erasure:'+id,5);
 const row=await db().prepare("SELECT salt,hash FROM users WHERE id=? AND role='user' AND must_change=0").bind(id).first<{salt:string;hash:string}>();
 if(!row||id==='administrator'||await hashPassword(password,row.salt)!==row.hash)throw forbidden();
 return row;
}
export async function requestErasure(id:string,password:unknown,confirmation:unknown){
 if(confirmation!==true)throw invalid();
 const row=await reauthenticate(id,password), now=Date.now();
 const result=await db().prepare(`INSERT INTO account_erasure_requests(user_id,requested_at)
 SELECT id,? FROM users WHERE id=? AND role='user' AND must_change=0 AND salt=? AND hash=?
 ON CONFLICT(user_id) DO NOTHING`).bind(now,id,row.salt,row.hash).run();
 const status=await deletionStatus(id);if(!result.meta.changes&&!status.requestedAt)throw forbidden();
 return status;
}
export async function cancelErasure(id:string,password:unknown){
 const row=await reauthenticate(id,password);
 await db().prepare(`DELETE FROM account_erasure_requests WHERE user_id=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND salt=? AND hash=?)`).bind(id,id,row.salt,row.hash).run();
 return {requestedAt:null};
}
export async function pendingErasureRequests(){
 const requests=await db().prepare(`SELECT u.id,u.email,r.requested_at AS requestedAt,r.source FROM account_erasure_requests r JOIN users u ON u.id=r.user_id WHERE u.role='user' ORDER BY r.requested_at LIMIT 100`).all();
 const jobs=await db().prepare(`SELECT user_id AS id,started_at AS startedAt FROM account_erasure_jobs WHERE completed_at IS NULL ORDER BY started_at LIMIT 100`).all();
 return {requests:requests.results,jobs:jobs.results};
}
// The separately documented e-mail route is processed only after the
// administrator has verified an actual request from the account holder.
export async function registerVerifiedEmailRequest(admin:string,emailInput:unknown,confirmation:unknown,identityVerified:unknown){
 if(typeof emailInput!=='string'||emailInput.length>254||identityVerified!==true||confirmation!==emailInput)throw invalid();
 const email=emailInput.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw invalid();
 await throttle('admin-verified-erasure:'+admin,5);
 const result=await db().prepare(`INSERT INTO account_erasure_requests(user_id,requested_at,source) SELECT id,?,'manual' FROM users WHERE email=? AND role='user' AND id<>? AND id<>'administrator' ON CONFLICT(user_id) DO NOTHING`).bind(Date.now(),email,admin).run();
 if(!result.meta.changes)throw new ErasureError(404,messages.accountErasureMissing);
 return {ok:true};
}
// All relational mutations share one atomic D1 batch guarded by a unique
// claim. Replaying a stale admin action cannot affect a newly registered user
// with the same e-mail. Never delete trees belonging to other accounts.
export async function eraseVerifiedAccount(admin:string,id:unknown,confirmation:unknown){
 if(typeof id!=='string'||!id||id.length>100||id===admin||id==='administrator'||confirmation!==id)throw invalid();
 const account=await db().prepare(`SELECT u.email FROM users u JOIN account_erasure_requests r ON r.user_id=u.id WHERE u.id=? AND u.role='user'`).bind(id).first<{email:string}>();
 if(!account)throw new ErasureError(404,messages.accountErasureMissing);
 // This functionality is disabled for an account whose provider credentials
 // require an explicit revocation before erasure. No live credentials are read.
 const external=await db().prepare('SELECT owner FROM google_source_connections WHERE owner=? UNION SELECT owner FROM google_sync_profiles WHERE owner=? LIMIT 1').bind(id,id).first();
 if(external)throw new ErasureError(409,messages.accountErasureDisconnect);
 const claim=crypto.randomUUID(),now=Date.now();
 const guard="EXISTS(SELECT 1 FROM account_erasure_jobs j WHERE j.user_id=?1 AND j.claim=?2)";
 const stmt=(sql:string,...args:unknown[])=>db().prepare(sql).bind(id,claim,...args);
 const email=account.email;
 const result=await withErasureBackupLock(()=>db().batch([
  db().prepare(`INSERT INTO account_erasure_jobs(user_id,claim,started_at) SELECT u.id,?,? FROM users u JOIN account_erasure_requests r ON r.user_id=u.id WHERE u.id=? AND u.email=? AND u.role='user' AND NOT EXISTS(SELECT 1 FROM google_source_connections WHERE owner=u.id) AND NOT EXISTS(SELECT 1 FROM google_sync_profiles WHERE owner=u.id) ON CONFLICT(user_id) DO NOTHING`).bind(claim,now,id,email),
  stmt(`INSERT OR IGNORE INTO account_erasure_objects(user_id,kind,object_id) SELECT ?1,'tree',id FROM trees WHERE owner=?1 AND ${guard}`),
  stmt(`INSERT OR IGNORE INTO account_erasure_objects(user_id,kind,object_id) SELECT ?1,'tree',tree_id FROM draft_tree_deletions d WHERE owner=?1 AND NOT EXISTS(SELECT 1 FROM trees t WHERE t.id=d.tree_id AND t.owner<>?1) AND ${guard}`),
  stmt(`INSERT OR IGNORE INTO account_erasure_objects(user_id,kind,object_id) SELECT ?1,'media',id FROM media WHERE owner=?1 AND ${guard}`),
  stmt(`DELETE FROM tree_chunks WHERE tree_id IN (SELECT object_id FROM account_erasure_objects WHERE user_id=?1 AND kind='tree') AND ${guard}`),
  stmt(`DELETE FROM trees WHERE owner=?1 AND ${guard}`),
  stmt(`DELETE FROM media WHERE owner=?1 AND ${guard}`),
  stmt(`DELETE FROM folders WHERE owner=?1 AND ${guard}`),
  stmt(`DELETE FROM tree_types WHERE owner=?1 AND ${guard}`),
  stmt(`DELETE FROM library_state WHERE owner=?1 AND ${guard}`),
  stmt(`DELETE FROM sessions WHERE user_id=?1 AND ${guard}`),
  stmt(`DELETE FROM account_tokens WHERE user_id=?1 AND ${guard}`),
  // Inbound email invites must not attach automatically to a later account.
  stmt(`DELETE FROM permission_group_members WHERE email=?3 AND ${guard}`,email),
  stmt(`DELETE FROM permission_legacy_origin WHERE ((kind='email' AND subject=?3) OR (kind='id' AND subject=?1)) AND ${guard}`,email),
  stmt(`DELETE FROM user_preferences WHERE (owner=?1 OR key=?3||?1) AND ${guard}`,communityContactPrefix),
  stmt(`DELETE FROM users WHERE id=?1 AND role='user' AND ${guard}`),
 ]));
 if(!result[0].meta.changes)throw new ErasureError(409,messages.accountErasureChanged);
 return await finishErasure(id);
}
export async function finishErasure(id:unknown){
 if(typeof id!=='string'||!id||id.length>100)throw invalid();
 const job=await db().prepare('SELECT completed_at AS completedAt FROM account_erasure_jobs WHERE user_id=?').bind(id).first<{completedAt:number|null}>();
 if(!job)throw new ErasureError(404,messages.accountErasureMissing);
 if(job.completedAt)return {ok:true,complete:true};
 try{
  await completeAccountObjectErasure(id);
  await db().prepare('UPDATE account_erasure_jobs SET completed_at=? WHERE user_id=? AND completed_at IS NULL').bind(Date.now(),id).run();
  return {ok:true,complete:true};
 }catch{
  // Account and access are already gone. Retain the tombstones and a
  // pending job for retriable storage cleanup; do not claim completion.
  return {ok:true,complete:false};
 }
}
