import {termsRequired} from "../../infrastructure/cloudflare/moderation-safety";
import {db,fail,reply,random} from "../../infrastructure/cloudflare/server";
import {readLibraryNames} from "../../infrastructure/cloudflare/library-name-storage";
import {externalFolderPreference,isExternalFolder} from "../../domain/external-sources/source-library";
import {googleScopes,sealGoogleSecret,openGoogleSecret,parseGoogleConfiguration,type GoogleSource,type GooglePage} from "../../infrastructure/external-sources/google-oauth";
import {googleSelectedLinks} from "../../infrastructure/external-sources/google-snapshot";
import {commitSourceLibrary,prepareSourceLibrary,sourceLibraryPreview,sourceTreeId,ownerOnlySql} from "./external-source-library";
import type {User} from "../../shared/accounts/user";
import {accountAvailableSql,suspensionKey} from "../../infrastructure/cloudflare/account-access";
import {messages as m} from "../../shared/i18n/translations";

type Config=NonNullable<ReturnType<typeof parseGoogleConfiguration>>;
export type GoogleConnection={encrypted_token:string;scopes:string;updated:number;generation:string|null};
export const googleSourcesFor=(scopes:string)=>(["youtube","drive"] as const).filter(source=>scopes.split(" ").includes(googleScopes[source]));
type Profile={id:string;owner:string;tree_id:string;source:GoogleSource;generation:string;enabled:number;revision:number;created:number;last_checked:number|null;last_status:string;last_imported:number|null;schedule_interval_ms:number;next_check:number|null;lease_until:number|null};
type Preview={id:string;owner:string;profile_id:string;revision:number;generation:string;tree_version:number;cipher:string;expires:number};
type Target={id:string;name:string;folder:string;version:number};
const sourceName=(source:GoogleSource)=>source==="youtube"?"YouTube":"Google Drive";
const validSource=(s:unknown):s is GoogleSource=>s==="youtube"||s==="drive";
const profileId=(v:unknown)=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const ttl=15*60*1000;
export const googleSyncDaily=24*60*60*1000;
const scheduledTtl=2*googleSyncDaily,leaseMs=2*60*1000;

/** A generation is assigned once and survives token rotation. Legacy code may
 * briefly insert a null generation during rollout; claim it once atomically. */
export async function googleConnection(owner:string):Promise<GoogleConnection|null>{
  const query=()=>db().prepare("SELECT encrypted_token,scopes,updated,generation FROM google_source_connections WHERE owner=?").bind(owner).first<GoogleConnection>();
  const saved=await query();
  if(!saved||saved.generation)return saved;
  await db().prepare("UPDATE google_source_connections SET generation=? WHERE owner=? AND generation IS NULL AND encrypted_token=?").bind(random(),owner,saved.encrypted_token).run();
  return await query();
}
export async function removeGoogleConnection(owner:string,generation:string|null,expectedCipher?:string){
  const conn="owner=? AND generation IS ?"+(expectedCipher!==undefined?" AND encrypted_token=?":"");
  await db().batch([
    db().prepare("DELETE FROM google_source_connections WHERE "+conn).bind(owner,generation,...(expectedCipher!==undefined?[expectedCipher]:[])),
    db().prepare("UPDATE google_sync_profiles SET enabled=0,revision=revision+1,last_status='disconnected',schedule_interval_ms=0,next_check=NULL,lease_until=NULL WHERE owner=? AND enabled=1 AND generation IS ? AND NOT EXISTS (SELECT 1 FROM google_source_connections c WHERE c.owner=? AND c.generation IS ?)").bind(owner,generation,owner,generation),
    db().prepare("DELETE FROM google_sync_previews WHERE owner=? AND generation IS ? AND NOT EXISTS (SELECT 1 FROM google_source_connections c WHERE c.owner=? AND c.generation IS ?)").bind(owner,generation,owner,generation),
  ]);
}
async function target(owner:string,source:GoogleSource):Promise<Target|null>{
  const treeId=await sourceTreeId(owner,sourceName(source));
  const tree=await db().prepare("SELECT id,name,folder,version FROM trees WHERE id=? AND owner=? AND visibility='private' AND pending=0 AND archived=0 AND type='content' AND "+ownerOnlySql).bind(treeId,owner,treeId,treeId,treeId).first<Target>();
  if(!tree?.folder)return null;
  const folder=await db().prepare("SELECT * FROM folders WHERE id=? AND owner=? AND parent IS NULL AND archived=0").bind(tree.folder,owner).first<any>();
  if(!folder)return null;
  const pref=await db().prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?").bind(owner,externalFolderPreference).first<{value:string}>();
  if(pref){if(JSON.parse(pref.value)!==folder.id)return null;}
  else {
    const names=await readLibraryNames(owner);
    if(!isExternalFolder({...folder,localizedName:names("folder",folder.id)}))return null;
  }
  return tree;
}
async function getProfile(owner:string,id:unknown){
  if(!profileId(id))return null;
  return await db().prepare("SELECT * FROM google_sync_profiles WHERE owner=? AND id=?").bind(owner,id).first<Profile>();
}
function connected(profile:Profile,connection:GoogleConnection|null){return !!connection&&profile.generation===connection.generation&&googleSourcesFor(connection.scopes).includes(profile.source);}
const activeSql="EXISTS (SELECT 1 FROM google_sync_profiles p JOIN google_source_connections c ON c.owner=p.owner AND c.generation=p.generation JOIN users u ON u.id=p.owner WHERE p.id=? AND p.owner=? AND p.tree_id=? AND p.generation=? AND p.revision=? AND p.enabled=1 AND u.role='admin' AND u.must_change=0 AND "+accountAvailableSql+")";
const activeBinds=(p:Profile)=>[p.id,p.owner,p.tree_id,p.generation,p.revision,suspensionKey];
const previewPurpose=(id:string)=>"google-sync-preview:"+id;
export async function googleSyncStatus(owner:string,connection:GoogleConnection|null,configured:boolean){
  await db().prepare("DELETE FROM google_sync_previews WHERE owner=? AND expires<=?").bind(owner,Date.now()).run();
  const [rows,targets,pending]=await Promise.all([
    db().prepare("SELECT p.*,t.name AS tree_name FROM google_sync_profiles p JOIN trees t ON t.id=p.tree_id AND t.owner=p.owner WHERE p.owner=? ORDER BY p.created DESC,p.id").bind(owner).all<Profile&{tree_name:string}>(),
    configured&&connection?Promise.all(googleSourcesFor(connection.scopes).map(async source=>({source,tree:await target(owner,source)}))):[],
    db().prepare("SELECT q.id,q.profile_id,q.expires FROM google_sync_previews q JOIN google_sync_profiles p ON p.id=q.profile_id AND p.owner=q.owner AND p.revision=q.revision AND p.generation=q.generation WHERE q.owner=? AND q.expires>? AND p.enabled=1 ORDER BY q.expires DESC").bind(owner,Date.now()).all<{id:string;profile_id:string;expires:number}>(),
  ]);
  return {profiles:rows.results.map(p=>{const q=pending.results.find(q=>q.profile_id===p.id);return {id:p.id,treeId:p.tree_id,treeName:p.tree_name,source:p.source,enabled:!!p.enabled,currentConnection:configured&&connected(p,connection),revision:p.revision,lastChecked:p.last_checked,lastStatus:p.last_status,lastImported:p.last_imported,scheduleIntervalMs:p.schedule_interval_ms,nextCheck:p.next_check,checking:!!p.lease_until&&p.lease_until>Date.now(),pendingPreview:q?{id:q.id,expires:q.expires}:null};}),targets:targets.flatMap(({source,tree})=>tree?[{source,treeId:tree.id,treeName:tree.name}]:[])};
}
async function exactProfilePlan(p:Profile,links:unknown,language:unknown){
  const destination=await target(p.owner,p.source);
  if(!destination||destination.id!==p.tree_id)throw Error(m.googleSyncTargetRequired);
  const body={links,language:language==="en"||language==="de"?language:"ar",folderId:destination.folder,privateOnly:true,classify:false};
  const plan=await prepareSourceLibrary(p.owner,body);
  if(plan.targets.length!==1||plan.targets[0].id!==p.tree_id||plan.targets[0].source!==sourceName(p.source)||!plan.targets[0].tree||plan.folderId!==destination.folder)throw Error(m.googleSyncTargetRequired);
  return {body,plan,destination};
}
async function finishCheck(p:Profile,status:"complete"|"partial"|"failed",now:number){
  const result=await db().prepare("UPDATE google_sync_profiles SET last_checked=?,last_status=?,lease_until=NULL WHERE id=? AND owner=? AND lease_until=? AND lease_until>? AND "+activeSql).bind(now,status,p.id,p.owner,p.lease_until,now,...activeBinds(p)).run();
  return !!result.meta.changes;
}
const privateTargetSql="EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=? AND folder=? AND version=? AND visibility='private' AND pending=0 AND archived=0 AND type='content') AND "+ownerOnlySql;
const privateTargetBinds=(owner:string,t:Target)=>[t.id,owner,t.folder,t.version,t.id,t.id,t.id];
const pendingSql="NOT EXISTS (SELECT 1 FROM google_sync_previews q WHERE q.profile_id=google_sync_profiles.id AND q.owner=google_sync_profiles.owner AND q.generation=google_sync_profiles.generation AND q.revision=google_sync_profiles.revision AND q.expires>?)";
type CheckResult={status:"complete"|"partial";added:number;skipped:number;treeName:string;previewId?:string;expires?:number;paths?:string[];folderPaths?:string[]};
type ReadPage=(source:GoogleSource,generation:string)=>Promise<GooglePage>;
async function checkProfile(p0:Profile,settings:Config,language:unknown,readPage:ReadPage,scheduled=false,now=Date.now()):Promise<CheckResult|null>{
  const owner=p0.owner,p={...p0},destination=await target(owner,p.source);
  if(!destination||destination.id!==p.tree_id)throw Error(m.googleSyncTargetRequired);
  const lease=now+leaseMs;
  const due=scheduled?" AND schedule_interval_ms=? AND next_check<=? AND "+pendingSql:"";
  const reserved=await db().batch([
    db().prepare("UPDATE google_sync_profiles SET revision=revision+1,last_status='checking',lease_until=?,next_check=CASE WHEN ?=1 THEN ? ELSE next_check END WHERE id=? AND owner=? AND (lease_until IS NULL OR lease_until<=?) AND "+activeSql+" AND "+privateTargetSql+due).bind(lease,scheduled?1:0,now+googleSyncDaily,p.id,owner,now,...activeBinds(p),...privateTargetBinds(owner,destination),...(scheduled?[googleSyncDaily,now,now]:[])),
    db().prepare("DELETE FROM google_sync_previews WHERE profile_id=? AND owner=? AND revision<=? AND EXISTS (SELECT 1 FROM google_sync_profiles WHERE id=? AND owner=? AND revision=? AND lease_until=?)").bind(p.id,owner,p.revision,p.id,owner,p.revision+1,lease),
  ]);
  if(!reserved[0].meta.changes)return null;
  p.revision++;p.lease_until=lease;
  try{
    // Bounded positive-only first page. No inference from absence, no archive.
    const page=await readPage(p.source,p.generation),checked=Date.now();
    const status=page.nextPageToken?"partial":"complete";
    if(!page.items.length){if(!await finishCheck(p,status,checked))return null;return {status,added:0,skipped:0,treeName:destination.name};}
    const links=googleSelectedLinks(p.source,page.items,new Set(page.items.map(item=>item.id)));
    const {body:input,plan}=await exactProfilePlan(p,links,language);
    const publicPlan=sourceLibraryPreview(plan),group=publicPlan.groups[0];
    if(!group.added){if(!await finishCheck(p,status,checked))return null;return {status,added:0,skipped:group.skipped,treeName:destination.name};}
    const previewId=random(),expires=checked+(scheduled?scheduledTtl:ttl);
    const plaintext=JSON.stringify({...input,token:plan.token});
    if(new TextEncoder().encode(plaintext).length>80_000)throw Error(m.externalLinksLimit);
    const cipher=await sealGoogleSecret(settings,owner,previewPurpose(previewId),plaintext);
    const finished=Date.now();
    const results=await db().batch([
      db().prepare("UPDATE google_sync_profiles SET last_checked=?,last_status=?,lease_until=NULL WHERE id=? AND owner=? AND lease_until=? AND lease_until>? AND "+activeSql).bind(checked,status,p.id,owner,p.lease_until,finished,...activeBinds(p)),
      db().prepare("INSERT INTO google_sync_previews(id,owner,profile_id,revision,generation,tree_version,cipher,expires) SELECT ?,?,?,?,?,?,?,? WHERE "+activeSql+" AND EXISTS (SELECT 1 FROM google_sync_profiles WHERE id=? AND owner=? AND revision=? AND last_checked=? AND last_status=? AND lease_until IS NULL)").bind(previewId,owner,p.id,p.revision,p.generation,plan.targets[0].tree!.version,cipher,expires,...activeBinds(p),p.id,owner,p.revision,checked,status),
    ]);
    if(!results[0].meta.changes||!results[1].meta.changes)return null;
    return {status,previewId,expires,added:group.added,skipped:group.skipped,paths:group.paths,folderPaths:group.folderPaths,treeName:destination.name};
  }catch(error){await finishCheck(p,"failed",Date.now()).catch(()=>false);throw error;}
}
async function getPreview(p:Profile,id:unknown){
  if(!profileId(id))return null;
  return await db().prepare("SELECT * FROM google_sync_previews WHERE id=? AND owner=? AND profile_id=? AND revision=? AND generation=? AND expires>?").bind(id,p.owner,p.id,p.revision,p.generation,Date.now()).first<Preview>();
}
async function reviewPreview(p:Profile,preview:Preview,settings:Config){
  const stored=JSON.parse(await openGoogleSecret(settings,p.owner,previewPurpose(preview.id),preview.cipher));
  const {body:input,plan,destination}=await exactProfilePlan(p,stored.links,stored.language);
  if(plan.token!==stored.token||plan.targets[0].tree?.version!==preview.tree_version)throw Error(m.theTreeChangedWhilePreparingTheRequest);
  return {stored,input,plan,destination,group:sourceLibraryPreview(plan).groups[0]};
}
/** Called only by the authenticated owner-only Site MCP dispatcher. It cannot
 * accept an owner/profile selector from tool arguments. Counts only; no links,
 * identifiers, private titles, or raw provider errors cross this surface. */
export async function checkDueGoogleProfiles(actor:User,settings:Config,connection:GoogleConnection|null,readPage:ReadPage){
  const summary={checked:0,partial:0,failed:0,skipped:0,pending:0,added:0,duplicates:0};
  if(actor.role!=="admin"||actor.must_change||actor.email.toLowerCase()!==settings.testEmail||!connection?.generation)return summary;
  const owner=actor.id,now=Date.now();
  await db().prepare("DELETE FROM google_sync_previews WHERE owner=? AND expires<=?").bind(owner,now).run();
  const due=(await db().prepare("SELECT * FROM google_sync_profiles WHERE owner=? AND generation=? AND enabled=1 AND schedule_interval_ms=? AND next_check<=? AND (lease_until IS NULL OR lease_until<=?) AND "+pendingSql+" ORDER BY next_check,id LIMIT 2").bind(owner,connection.generation,googleSyncDaily,now,now,now).all<Profile>()).results;
  for(const p of due){
    if(!connected(p,connection)){summary.skipped++;continue;}
    try{const result=await checkProfile(p,settings,"ar",readPage,true);
      if(!result){summary.skipped++;continue;}
      summary.checked++;if(result.status==="partial")summary.partial++;summary.added+=result.added;summary.duplicates+=result.skipped;
    }catch{summary.failed++;}
  }
  summary.pending=(await db().prepare("SELECT COUNT(*) AS n FROM google_sync_previews q JOIN google_sync_profiles p ON p.id=q.profile_id AND p.owner=q.owner AND p.revision=q.revision AND p.generation=q.generation WHERE p.owner=? AND p.enabled=1 AND p.generation=? AND p.schedule_interval_ms=? AND q.expires>?").bind(owner,connection.generation,googleSyncDaily,Date.now()).first<{n:number}>())?.n??0;
  return summary;
}
export async function googleSyncAction(actor:User,body:any,settings:Config|undefined,connection:GoogleConnection|null,readPage:(source:GoogleSource,generation:string)=>Promise<GooglePage>){
  const owner=actor.id;
  try{
    const action=body.action;
    if(action==="profileCancel"){
      const p=await getProfile(owner,body.profileId);if(!p)return fail(m.googleSyncProfileRequired,404);
      const preview=await getPreview(p,body.previewId);if(!preview)return fail(m.googleSyncPreviewExpired,409);
      const removed=await db().prepare("DELETE FROM google_sync_previews WHERE id=? AND owner=? AND profile_id=? AND revision=? AND generation=?").bind(preview.id,owner,p.id,p.revision,p.generation).run();
      return removed.meta.changes?reply({ok:true}):fail(m.googleSyncPreviewExpired,409);
    }
    if(action==="profileDisable"){
      const p=await getProfile(owner,body.profileId);if(!p)return fail(m.googleSyncProfileRequired,404);
      if(body.revision!==p.revision)return fail(m.theTreeChangedWhilePreparingTheRequest,409);
      const result=await db().batch([
        db().prepare("UPDATE google_sync_profiles SET enabled=0,revision=revision+1,schedule_interval_ms=0,next_check=NULL,lease_until=NULL,last_status=CASE WHEN last_status='checking' THEN 'cancelled' ELSE last_status END WHERE id=? AND owner=? AND revision=?").bind(p.id,owner,p.revision),
        db().prepare("DELETE FROM google_sync_previews WHERE profile_id=? AND owner=? AND revision<=?").bind(p.id,owner,p.revision),
      ]);
      return result[0].meta.changes?reply({ok:true}):fail(m.theTreeChangedWhilePreparingTheRequest,409);
    }
    if(!settings||!connection?.generation)return fail(m.googleSourceConnectRequired,403);
    // Expired snapshots are encrypted and promptly removed during normal use.
    await db().prepare("DELETE FROM google_sync_previews WHERE expires<=?").bind(Date.now()).run();
    if(action==="profileEnable"){
      if(!validSource(body.source)||!googleSourcesFor(connection.scopes).includes(body.source))return fail(m.googleSourceConnectRequired,403);
      const to=await target(owner,body.source);if(!to||to.id!==body.treeId)return fail(m.googleSyncTargetRequired,409);
      // A new connection always creates a new profile. No old profile can be
      // updated to point at another connection generation or another tree.
      const r=await db().prepare("INSERT INTO google_sync_profiles(id,owner,tree_id,source,generation,enabled,revision,created) SELECT ?,?,?,?,?,1,1,? WHERE EXISTS (SELECT 1 FROM google_source_connections WHERE owner=? AND generation=?) AND EXISTS (SELECT 1 FROM trees WHERE id=? AND owner=? AND folder=? AND visibility='private' AND pending=0 AND archived=0 AND type='content') AND "+ownerOnlySql+" ON CONFLICT(owner,tree_id,source,generation) DO UPDATE SET enabled=1,revision=google_sync_profiles.revision+1,lease_until=NULL").bind(random(),owner,to.id,body.source,connection.generation,Date.now(),owner,connection.generation,to.id,owner,to.folder,to.id,to.id,to.id).run();
      return r.meta.changes?reply({ok:true}):fail(m.googleSyncTargetRequired,409);
    }
    const p=await getProfile(owner,body.profileId);if(!p||!p.enabled||!connected(p,connection))return fail(m.googleSyncProfileRequired,403);
    if(action==="profileSchedule"){
      const interval=body.intervalMs;
      if(interval!==0&&interval!==googleSyncDaily)return fail(m.invalidOperation);
      if(body.revision!==p.revision)return fail(m.theTreeChangedWhilePreparingTheRequest,409);
      if(interval===p.schedule_interval_ms)return reply({ok:true});
      const destination=interval?await target(owner,p.source):null;
      if(interval&&(!destination||destination.id!==p.tree_id))return fail(m.googleSyncTargetRequired,409);
      const changed=await db().batch([
        db().prepare("UPDATE google_sync_profiles SET schedule_interval_ms=?,next_check=?,revision=revision+1,lease_until=NULL,last_status=CASE WHEN last_status='checking' THEN 'cancelled' ELSE last_status END WHERE id=? AND owner=? AND "+activeSql).bind(interval,interval?Date.now():null,p.id,owner,...activeBinds(p)),
        db().prepare("DELETE FROM google_sync_previews WHERE profile_id=? AND owner=? AND revision<=?").bind(p.id,owner,p.revision),
      ]);
      return changed[0].meta.changes?reply({ok:true}):fail(m.theTreeChangedWhilePreparingTheRequest,409);
    }
    if(action==="profileRefresh"){
      if(body.revision!==p.revision)return fail(m.theTreeChangedWhilePreparingTheRequest,409);
      const result=await checkProfile(p,settings,body.language,readPage);
      return result?reply(result):fail(m.theTreeChangedWhilePreparingTheRequest,409);
    }
    if(action==="profileReview"){
      const preview=await getPreview(p,body.previewId);if(!preview)return fail(m.googleSyncPreviewExpired,409);
      const {destination,group}=await reviewPreview(p,preview,settings);
      // A concurrent cancellation/profile change cannot reopen the preview.
      if(!await getPreview(p,preview.id)||!(await db().prepare("SELECT id FROM google_sync_profiles WHERE id=? AND "+activeSql).bind(p.id,...activeBinds(p)).first()))return fail(m.googleSyncPreviewExpired,409);
      return reply({status:p.last_status,previewId:preview.id,expires:preview.expires,added:group.added,skipped:group.skipped,paths:group.paths,folderPaths:group.folderPaths,treeName:destination.name});
    }
    if(action==="profileConfirm"){
      const terms=await termsRequired(owner);if(terms)return terms;
      const preview=await getPreview(p,body.previewId);if(!preview)return fail(m.googleSyncPreviewExpired,409);
      const {stored,input,plan}=await reviewPreview(p,preview,settings);
      const updated=Date.now();
      await commitSourceLibrary(actor,{...input,token:stored.token},plan,{
        sql:activeSql+" AND EXISTS (SELECT 1 FROM google_sync_previews WHERE id=? AND owner=? AND profile_id=? AND generation=? AND revision=? AND tree_version=? AND expires>?)",
        binds:[...activeBinds(p),preview.id,owner,p.id,p.generation,p.revision,preview.tree_version,updated],
        statements:guard=>[
          db().prepare("UPDATE google_sync_profiles SET last_imported=?,revision=revision+1 WHERE id=? AND owner=? AND revision=? AND "+guard.sql).bind(updated,p.id,owner,p.revision,...guard.binds),
          db().prepare("DELETE FROM google_sync_previews WHERE id=? AND owner=? AND profile_id=? AND "+guard.sql).bind(preview.id,owner,p.id,...guard.binds),
        ],
      });
      return reply({ok:true,treeId:p.tree_id,added:plan.targets[0].added});
    }
    return fail(m.invalidOperation);
  }catch(error){const message=error instanceof Error&&Object.values(m).includes(error.message)?error.message:m.googleSourceProviderError;return fail(message,message===m.theTreeChangedWhilePreparingTheRequest?409:400);}
}
