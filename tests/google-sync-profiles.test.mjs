import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
registerHooks({resolve(specifier,context,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const sqlite=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
// Unrelated route fixtures represent users who have already accepted the current conduct terms.
const {termsVersion:fixtureTermsVersion}=await import("../src/shared/accounts/moderation.ts");
sqlite.exec(`CREATE TRIGGER test_fixture_accept_terms AFTER INSERT ON users BEGIN INSERT OR IGNORE INTO accepted_terms(user_id,version,accepted_at) VALUES (NEW.id,'${fixtureTermsVersion}',0); END`);
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async run(){if(/^SELECT/i.test(this.sql))return {results:sqlite.prepare(this.sql).all(...this.args),success:true,meta:{changes:0}};const r=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(r.changes)}}}async first(){return sqlite.prepare(this.sql).get(...this.args)||null}async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}}
let beforeCommit;
const DB={prepare(sql){return new Statement(sql)},async batch(statements){if(beforeCommit&&statements.some(s=>s.sql.startsWith('UPDATE library_state')&&s.sql.includes('google_sync_previews'))){const race=beforeCommit;beforeCommit=undefined;race();}sqlite.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const base='https://local.example.test';
globalThis.__env={GOOGLE_SOURCE_COMPLIANCE_READY:'true',DB,ADMIN_EMAIL:'owner@example.test',AUTH_PEPPER:'fake-pepper',GOOGLE_OAUTH_CLIENT_ID:'test.apps.googleusercontent.com',GOOGLE_OAUTH_CLIENT_SECRET:'fake-client-secret',GOOGLE_OAUTH_ENCRYPTION_KEY:'ab'.repeat(32),GOOGLE_OAUTH_REDIRECT_URI:base+'/api/google-sources/callback',GOOGLE_OAUTH_TEST_EMAIL:'owner@example.test'};
const server=await import('../src/infrastructure/cloudflare/server.ts');
const google=await import('../app/api/google-sources/route.ts');
const callback=await import('../app/api/google-sources/callback/route.ts');
const library=await import('../app/api/external-source-library/route.ts');
const trees=await import('../app/api/trees/route.ts');
const mcp=await import('../app/mcp/route.ts');
const {parseGoogleConfiguration,googleScopes,sealGoogleSecret}=await import('../src/infrastructure/external-sources/google-oauth.ts');
const config=parseGoogleConfiguration(globalThis.__env);
const actor='owner',other='foreign';
for(const [id,email] of [[actor,'owner@example.test'],[other,'foreign@example.test']])sqlite.prepare("INSERT INTO users(id,email,salt,hash,role,must_change,created,email_verified) VALUES (?,?,?,?, 'admin',0,1,1)").run(id,email,'fake-salt','fake-hash');
const cookie=(await server.session(actor)).split(';')[0],otherCookie=(await server.session(other)).split(';')[0];
async function request(module,method,body,session=cookie,query=''){const req=new Request(base+'/api/test'+query,{method,headers:{'Content-Type':'application/json','Origin':base,...(session?{Cookie:session}:{})},body:method==='GET'?undefined:JSON.stringify(body)});const r=await module[method](req);return {status:r.status,body:await r.json()};}
const post=(body,session=cookie)=>request(google,'POST',body,session);
const status=async(session=cookie)=>(await request(google,'GET',null,session)).body;
const tree=async(id)=>(await request(trees,'GET',null,cookie,'?id='+id)).body;
const v=(id,title='Video '+id)=>({id,snippet:{title,channelTitle:'Test channel'}});
let page={items:[]},calls=[],failure=false,rotate=false,holdPage;
const originalFetch=globalThis.fetch;
after(()=>{globalThis.fetch=originalFetch;});
globalThis.fetch=async (url,options)=>{
 calls.push(String(url));
 if(url==='https://oauth2.googleapis.com/token'){
  if(options.body.get('grant_type')==='authorization_code')return Response.json({access_token:'test-access',refresh_token:'new-refresh',token_type:'Bearer',scope:googleScopes.youtube});
  assert.equal(options.body.get('grant_type'),'refresh_token');
  if(failure)return Response.json({error:'provider_unavailable'},{status:500});
  return Response.json({access_token:'test-access',token_type:'Bearer',scope:googleScopes.youtube,...(rotate?{refresh_token:'rotated-refresh'}:{})});
 }
 if(url==='https://oauth2.googleapis.com/revoke')return new Response('',{status:200});
 const u=new URL(url);assert.equal(u.origin,'https://www.googleapis.com');assert.equal(u.pathname,'/youtube/v3/videos');assert.equal(u.searchParams.get('myRating'),'like');assert.equal(u.searchParams.get('pageToken'),null);assert.equal(options.headers.Authorization,'Bearer test-access');if(holdPage)await holdPage();return Response.json(page);
};
async function connect(generation='a'.repeat(64)){
 const cipher=await sealGoogleSecret(config,actor,'refresh:'+googleScopes.youtube,'test-refresh');
 sqlite.prepare('INSERT INTO google_source_connections(owner,encrypted_token,scopes,updated,generation) VALUES (?,?,?,?,?)').run(actor,cipher,googleScopes.youtube,1,generation);
}
async function seed(){const input={links:[{url:'https://youtu.be/abcdefghijk',title:'Original manual link'}],language:'en',classify:false,privateOnly:true};const preview=await request(library,'POST',{action:'preview',...input});assert.equal(preview.status,200);assert.equal((await request(library,'POST',{action:'commit',...input,token:preview.body.token})).status,200);return preview.body.groups[0].id;}
let treeId,profile,firstGeneration;
async function current(){const s=await status();return s.sync.profiles.find(p=>p.currentConnection&&p.treeId===treeId);}
async function refresh(){profile=await current();return post({action:'profileRefresh',profileId:profile.id,revision:profile.revision,language:'en'});}
const confirm=(previewId,more={})=>post({action:'profileConfirm',profileId:profile.id,previewId,...more});

test('Google sync profiles bind an exact private source tree and refresh only explicit provider-positive previews',async()=>{
 await connect(null);assert.deepEqual((await status()).sync.targets,[]);
 firstGeneration=sqlite.prepare('SELECT generation FROM google_source_connections WHERE owner=?').get(actor).generation;assert.match(firstGeneration,/^[a-f0-9]{64}$/);assert.deepEqual((await status()).sync.targets,[]);assert.equal(sqlite.prepare('SELECT generation FROM google_source_connections WHERE owner=?').get(actor).generation,firstGeneration);
 assert.notEqual((await post({action:'profileEnable',source:'youtube',treeId:'fake'})).status,200);
 treeId=await seed();assert.equal((await status()).sync.targets[0].treeId,treeId);
 assert.equal((await post({action:'profileEnable',source:'youtube',treeId})).status,200);assert.equal(calls.length,0);
 profile=await current();assert.equal(profile.enabled,true);assert.equal(profile.lastStatus,'never');
 const before=await tree(treeId);
 page={items:[v('abcdefghijk'),v('zzzzzzzzzzz','Private title')],nextPageToken:'next'};rotate=true;
 const result=await refresh();rotate=false;assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.status,'partial');assert.equal(result.body.added,1);assert.equal(result.body.skipped,1);assert.equal(result.body.paths[0],'Private title');
 assert.equal(sqlite.prepare('SELECT generation FROM google_source_connections WHERE owner=?').get(actor).generation,firstGeneration);
 assert.ok(!(sqlite.prepare('SELECT cipher FROM google_sync_previews').get().cipher.includes('Private title')));
 assert.deepEqual(await tree(treeId),before);assert.equal((await status()).sync.profiles[0].lastStatus,'partial');
 assert.equal((await status(otherCookie)).sync.profiles.length,0);
 assert.notEqual((await post({action:'profileConfirm',profileId:profile.id,previewId:result.body.previewId},otherCookie)).status,200);
 assert.notEqual((await confirm('e'.repeat(64))).status,200);
 const saved=await confirm(result.body.previewId,{links:[{url:'https://evil.example/extra'}]});assert.equal(saved.status,200,JSON.stringify(saved.body));
 const after=await tree(treeId);assert.equal(after.nodes.length,2);assert.deepEqual(after.nodes.find(n=>n.id===before.nodes[0].id),before.nodes[0]);
 assert.equal(after.nodes.find(n=>n.name==='Private title').props.find(p=>p.id==='external-source-url').value,'https://www.youtube.com/watch?v=zzzzzzzzzzz');
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM google_sync_previews').get().n,0);assert.notEqual((await confirm(result.body.previewId)).status,200);
 assert.ok((await status()).sync.profiles[0].lastImported);
 page={items:[v('zzzzzzzzzzz')]};const repeat=await refresh();assert.equal(repeat.body.added,0);assert.equal(repeat.body.skipped,1);assert.equal(repeat.body.previewId,undefined);assert.deepEqual(await tree(treeId),after);
 page={items:[]};assert.equal((await refresh()).body.added,0);assert.deepEqual(await tree(treeId),after);
});
test('Google sync rejects paused stale shared expired and raced previews without losing nodes',async()=>{
 const before=await tree(treeId);page={items:[v('yyyyyyyyyyy')]};let result=await refresh();assert.equal(result.status,200);
 let p=await current();assert.equal((await post({action:'profileDisable',profileId:p.id,revision:p.revision})).status,200);assert.notEqual((await confirm(result.body.previewId)).status,200);assert.deepEqual(await tree(treeId),before);
 assert.equal((await post({action:'profileEnable',source:'youtube',treeId})).status,200);result=await refresh();assert.equal(result.status,200);
 sqlite.prepare('UPDATE google_sync_previews SET expires=0 WHERE id=?').run(result.body.previewId);assert.notEqual((await confirm(result.body.previewId)).status,200);assert.deepEqual(await tree(treeId),before);
 result=await refresh();assert.equal(result.status,200);sqlite.prepare('UPDATE trees SET version=version+1 WHERE id=?').run(treeId);const changed=await tree(treeId);assert.notEqual((await confirm(result.body.previewId)).status,200);assert.deepEqual(await tree(treeId),changed);
 // The retired direct grant store is read-only. Protected Google source
 // trees reject group associations both normally and during a preview.
 const targetOwner=sqlite.prepare("SELECT owner FROM trees WHERE id=?").get(treeId).owner;
 sqlite.prepare("INSERT INTO permission_groups(id,owner_id,name) VALUES ('google-protected-fixture',?,'Private')").run(targetOwner);
 const attemptedShare=()=>sqlite.prepare("INSERT INTO permission_group_trees(group_id,tree_id,whole_role,scope_mode) VALUES ('google-protected-fixture',?,'read','whole')").run(treeId);
 result=await refresh();assert.equal(result.status,200);assert.throws(attemptedShare,/protected permission tree/);
 assert.deepEqual(await tree(treeId),changed);
 assert.throws(()=>sqlite.prepare("INSERT INTO tree_email_grants(tree_id,email,role,updated) VALUES (?,?,?,?)").run(treeId,'unregistered@example.test','read',1));
 sqlite.exec("DELETE FROM permission_groups WHERE id='google-protected-fixture'");
 result=await refresh();assert.equal(result.status,200);beforeCommit=()=>sqlite.prepare('UPDATE google_sync_profiles SET revision=revision+1,enabled=0 WHERE id=?').run(profile.id);assert.notEqual((await confirm(result.body.previewId)).status,200);assert.deepEqual(await tree(treeId),changed);
});
test('Google reconnect never silently rebinds previous profiles and provider failure is not deletion evidence',async()=>{
 const before=await tree(treeId);const previous=profile.id;
 assert.equal((await post({action:'disconnect'})).status,200);assert.equal((await status()).sync.profiles.find(p=>p.id===previous).currentConnection,false);
 const start=await post({action:'connect',sources:['youtube']});assert.equal(start.status,200);
 const state=new URL(start.body.authorizationUrl).searchParams.get('state');
 const resultCallback=await callback.GET(new Request(base+'/api/google-sources/callback?state='+state+'&code=fake-code',{headers:{cookie}}));
 assert.equal(resultCallback.status,303);assert.match(resultCallback.headers.get('location'),/connected$/);
 assert.notEqual(sqlite.prepare('SELECT generation FROM google_source_connections WHERE owner=?').get(actor).generation,firstGeneration);
 assert.equal(await current(),undefined);
 assert.notEqual((await post({action:'profileRefresh',profileId:previous,revision:1,language:'en'})).status,200);
 assert.equal((await post({action:'profileEnable',source:'youtube',treeId})).status,200);assert.notEqual((await current()).id,previous);
 failure=true;let result=await refresh();failure=false;assert.notEqual(result.status,200);assert.equal((await current()).lastStatus,'failed');assert.deepEqual(await tree(treeId),before);
});

test('Google sync schema migration preserves legacy connections for lazy generation assignment',()=>{
 const old=new DatabaseSync(':memory:');
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')&&x<'0021').sort())old.exec(readFileSync('drizzle/'+file,'utf8'));
 for(const id of ['one','two']){old.prepare('INSERT INTO users(id,email,salt,hash,created) VALUES (?,?,?,?,1)').run(id,id+'@example.test','salt','hash');old.prepare('INSERT INTO google_source_connections(owner,encrypted_token,scopes,updated) VALUES (?,?,?,1)').run(id,'cipher-'+id,googleScopes.youtube);}
 old.exec(readFileSync('drizzle/0021_google_sync_profiles.sql','utf8'));
 const rows=old.prepare('SELECT * FROM google_source_connections ORDER BY owner').all();assert.equal(rows.length,2);assert.equal(rows[0].encrypted_token,'cipher-one');assert.equal(rows[1].encrypted_token,'cipher-two');assert.equal(rows[0].generation,null);assert.equal(rows[1].generation,null);old.close();
});
test('Google sync dialog exposes enable pause and manual refresh with a separate confirmation in three languages',async()=>{
 const React=(await import('react')).default,{act,create}=await import('react-test-renderer');
 const {mockMenuDocument}=await import('./helpers/ui-controls.mjs');
 const {WorkspaceContext}=await import('../src/workspace/context.tsx');
 const {default:GoogleSourcesDialog}=await import('../src/features/external-sources/components/GoogleSourcesDialog.tsx');
 const {catalog}=await import('../src/shared/i18n/translations.ts');
 const original=globalThis.fetch;globalThis.IS_REACT_ACT_ENVIRONMENT=true;mockMenuDocument();
 try{
  for(const lang of ['ar','en','de']){
   let ui,p=null,opened=0,refreshes=0;const actions=[];
   const tr=text=>Object.values(catalog).find(v=>v.ar===text)?.[lang]??text;
   globalThis.fetch=async(path,options)=>{
    assert.equal(path,'/api/google-sources');if(options.method==='GET')return Response.json({configured:true,connected:true,sources:['youtube'],pending:false,sync:{profiles:p?[p]:[],targets:[{source:'youtube',treeId:'known',treeName:'YouTube'}]}});
    const body=JSON.parse(options.body);actions.push(body.action);
    if(body.action==='read')return Response.json({items:[]});
    if(body.action==='profileEnable'){assert.equal(body.treeId,'known');p={id:'profile',treeId:'known',treeName:'YouTube',source:'youtube',enabled:true,currentConnection:true,revision:1,lastStatus:'never',lastChecked:null,lastImported:null,scheduleIntervalMs:0,pendingPreview:null};return Response.json({ok:true});}
    if(body.action==='profileRefresh'){assert.equal(body.revision,p.revision);p={...p,revision:p.revision+1,lastStatus:'partial',lastChecked:1,pendingPreview:{id:'preview',expires:Date.now()+86400000}};return Response.json({status:'partial',previewId:'preview',added:1,skipped:2,paths:['New title'],treeName:'YouTube'});}
    if(body.action==='profileCancel'){assert.equal(body.previewId,p.pendingPreview.id);p={...p,pendingPreview:null};return Response.json({ok:true});}
    if(body.action==='profileSchedule'){assert.equal(body.revision,p.revision);p={...p,revision:p.revision+1,scheduleIntervalMs:body.intervalMs,nextCheck:Date.now(),pendingPreview:null};return Response.json({ok:true});}
    if(body.action==='profileReview'){assert.equal(body.previewId,p.pendingPreview.id);return Response.json({status:'partial',previewId:body.previewId,added:1,skipped:0,paths:['Persisted title'],treeName:'YouTube'});}
    if(body.action==='profileConfirm'){assert.equal(body.previewId,'preview');assert.equal(body.profileId,'profile');p={...p,pendingPreview:null};return Response.json({ok:true,treeId:'known',added:1});}
    if(body.action==='profileDisable'){p={...p,enabled:false,revision:p.revision+1};return Response.json({ok:true});}
    assert.fail('Unexpected action '+body.action);
   };
   const h=React.createElement;const value={user:{id:'owner',role:'admin',must_change:0},modal:'googleSources',$tr:tr,busy:false,folders:[],language:lang,dirty:false,tree:{id:'known'},workspace:async()=>opened++,refreshCurrentTree:async()=>refreshes++,importFlow:{}};
   await act(async()=>{ui=create(h(WorkspaceContext.Provider,{value},h(GoogleSourcesDialog)));});
   const button=label=>ui.root.findAllByType('button').find(b=>b.children.includes(label));
   assert.deepEqual(actions,['read']);assert.equal(button(catalog.googleSyncConfirm[lang]),undefined);
   await act(async()=>button(catalog.googleSyncEnable[lang]).props.onClick());assert.deepEqual(actions,['read','profileEnable']);
   await act(async()=>button(catalog.googleSyncRefresh[lang]).props.onClick());assert.deepEqual(actions,['read','profileEnable','profileRefresh']);
   assert.ok(button(catalog.googleSyncConfirm[lang]));
   await act(async()=>button(catalog.cancel[lang]).props.onClick());assert.equal(button(catalog.googleSyncConfirm[lang]),undefined);assert.equal(actions.includes('profileConfirm'),false);assert.equal(actions.at(-1),'profileCancel');
   await act(async()=>button(catalog.googleSyncRefresh[lang]).props.onClick());await act(async()=>button(catalog.googleSyncConfirm[lang]).props.onClick());assert.equal(actions.at(-1),'profileConfirm');assert.equal(opened,1);assert.equal(refreshes,1);
   const schedule=()=>ui.root.findAllByType('label').find(l=>l.children.includes(catalog.googleSyncDailyCheck[lang])).findByType('input');
   assert.equal(schedule().props.checked,false);await act(async()=>schedule().props.onChange({target:{checked:true}}));assert.equal(schedule().props.checked,true);assert.equal(actions.at(-1),'profileSchedule');
   // Simulate a later unattended read. Opening/reloading status shows a stored preview, not its contents until review.
   p={...p,revision:p.revision+1,pendingPreview:{id:'scheduled',expires:Date.now()+86400000},lastStatus:'partial'};
   await act(async()=>button(catalog.googleSyncStatusRefresh[lang]).props.onClick());assert.ok(button(catalog.googleSyncPendingReview[lang]));assert.equal(button(catalog.googleSyncConfirm[lang]),undefined);
   assert.equal(button(catalog.googleSyncRefresh[lang]).props.disabled,true);
   await act(async()=>button(catalog.googleSyncPendingReview[lang]).props.onClick());assert.equal(actions.at(-1),'profileReview');assert.ok(button(catalog.googleSyncConfirm[lang]));
   await act(async()=>button(catalog.cancel[lang]).props.onClick());assert.equal(actions.at(-1),'profileCancel');assert.equal(button(catalog.googleSyncPendingReview[lang]),undefined);
   await act(async()=>button(catalog.googleSyncPause[lang]).props.onClick());assert.equal(actions.at(-1),'profileDisable');assert.ok(button(catalog.googleSyncResume[lang]));
   await act(async()=>ui.unmount());
  }
 }finally{globalThis.fetch=original;}
});

const day=86400000;
async function mcpCheck(args={},email='owner@example.test',identity='site-owner'){
 const result=await mcp.POST(new Request(base+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',...(email?{'oai-authenticated-user-email':email}:{}),...(identity?{'oai-authenticated-user-id':identity}:{})},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'google_sync_check_due',arguments:args}})}));
 const body=await result.json();return {status:result.status,data:body.result?.content?.[0]?.text?JSON.parse(body.result.content[0].text):undefined,error:body.error};
}
async function scheduleProfile(intervalMs){const p=await current();return post({action:'profileSchedule',profileId:p.id,revision:p.revision,intervalMs});}
const dueNow=async()=>{const p=await current();sqlite.prepare('UPDATE google_sync_profiles SET next_check=1 WHERE id=?').run(p.id);};

test('Owner-only scheduled Google checks require explicit opt-in and retain one private pending preview until review',async()=>{
 const before=await tree(treeId),initialCalls=calls.length;
 assert.equal((await current()).scheduleIntervalMs,0);
 const off=await mcpCheck();assert.equal(off.data.checked,0);assert.equal(calls.length,initialCalls);
 assert.equal((await mcpCheck({},'foreign@example.test')).status,403);assert.equal((await mcpCheck({},'owner@example.test','')).status,403);assert.ok((await mcpCheck({owner:'foreign'})).error);assert.equal(calls.length,initialCalls);
 assert.notEqual((await scheduleProfile(1)).status,200);
 assert.equal((await scheduleProfile(day)).status,200);assert.equal(calls.length,initialCalls);
 assert.equal((await current()).scheduleIntervalMs,day);assert.ok((await current()).nextCheck<=Date.now());
 page={items:[v('abcdefghijk'),v('xxxxxxxxxxx','Scheduled private title')],nextPageToken:'next'};
 const check=await mcpCheck();assert.deepEqual(check.data,{configured:true,checked:1,partial:1,failed:0,skipped:0,pending:1,added:1,duplicates:1});
 assert.ok(!JSON.stringify(check).includes('Scheduled private title'));assert.equal(calls.length,initialCalls+2);assert.deepEqual(await tree(treeId),before);
 let p=await current();assert.ok(p.nextCheck>Date.now()+day-3000);assert.ok(p.pendingPreview.expires>Date.now()+day);assert.equal(p.checking,false);
 const preview=p.pendingPreview.id;
 const cipher=sqlite.prepare('SELECT cipher FROM google_sync_previews WHERE id=?').get(preview).cipher;assert.ok(!cipher.includes('Scheduled private title'));
 await dueNow();assert.equal((await mcpCheck()).data.checked,0);assert.equal(calls.length,initialCalls+2);assert.equal((await current()).pendingPreview.id,preview);
 const review=await post({action:'profileReview',profileId:p.id,previewId:preview});assert.equal(review.status,200);assert.deepEqual(review.body.paths,['Scheduled private title']);assert.equal(calls.length,initialCalls+2);
 assert.notEqual((await post({action:'profileReview',profileId:p.id,previewId:preview},otherCookie)).status,200);
 assert.equal((await post({action:'profileCancel',profileId:p.id,previewId:preview})).status,200);assert.equal((await current()).pendingPreview,null);assert.notEqual((await post({action:'profileConfirm',profileId:p.id,previewId:preview})).status,200);
 assert.equal((await mcpCheck()).data.pending,1);p=await current();assert.notEqual(p.pendingPreview.id,preview);
 assert.deepEqual(await tree(treeId),before);
 assert.equal((await post({action:'profileConfirm',profileId:p.id,previewId:p.pendingPreview.id})).status,200);
 assert.equal((await tree(treeId)).nodes.length,before.nodes.length+1);assert.equal((await current()).pendingPreview,null);
});
test('Scheduled Google lease blocks concurrent calls and stopping the schedule invalidates a late read',async()=>{
 const before=await tree(treeId);await dueNow();page={items:[v('wwwwwwwwwww','Late private title')]};
 let started,release;const loading=new Promise(resolve=>started=resolve),gate=new Promise(resolve=>release=resolve);
 holdPage=()=>{started();return gate;};const initial=calls.length;
 const first=mcpCheck();await loading;
 try{
  const p=await current();assert.equal(p.checking,true);
  const second=await mcpCheck();assert.equal(second.data.checked,0);assert.equal(calls.length,initial+2);
  const stale=await post({action:'profileSchedule',profileId:p.id,revision:p.revision-1,intervalMs:0});assert.notEqual(stale.status,200);
  const disabled=await scheduleProfile(0);assert.equal(disabled.status,200);
 }finally{holdPage=undefined;release();}
 const done=await first;assert.equal(done.data.skipped,1);assert.equal(done.data.pending,0);assert.deepEqual(await tree(treeId),before);assert.equal((await current()).scheduleIntervalMs,0);assert.equal((await current()).pendingPreview,null);
 assert.equal((await mcpCheck()).data.checked,0);assert.equal(calls.length,initial+2);
});
test('Scheduled Google checks discard expired previews and provider failures without deleting tree nodes',async()=>{
 const before=await tree(treeId);assert.equal((await scheduleProfile(day)).status,200);page={items:[v('vvvvvvvvvvv')],nextPageToken:'next'};
 assert.equal((await mcpCheck()).data.pending,1);const p=await current();const expired=p.pendingPreview.id;
 sqlite.prepare('UPDATE google_sync_previews SET expires=0 WHERE id=?').run(expired);
 assert.equal((await current()).pendingPreview,null);assert.notEqual((await post({action:'profileReview',profileId:p.id,previewId:expired})).status,200);
 await dueNow();failure=true;let failed;try{failed=await mcpCheck();}finally{failure=false;}
 assert.equal(failed.data.failed,1);assert.equal(failed.data.pending,0);assert.equal((await current()).lastStatus,'failed');assert.deepEqual(await tree(treeId),before);
 // No account access even with correctly authenticated owner header while suspended.
 await dueNow();const initial=calls.length;sqlite.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,1)").run(actor,'internal:accountSuspended','true');
 assert.ok((await mcpCheck()).error);assert.equal(calls.length,initial);sqlite.prepare("DELETE FROM user_preferences WHERE owner=? AND key='internal:accountSuspended'").run(actor);
 // Empty positive result cannot remove existing links.
 page={items:[]};assert.equal((await mcpCheck()).data.checked,1);assert.deepEqual(await tree(treeId),before);
 assert.equal((await scheduleProfile(0)).status,200);
});
test('Google schedule migration leaves existing profiles opted out without backfill',()=>{
 const old=new DatabaseSync(':memory:');
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')&&x<'0022').sort())old.exec(readFileSync('drizzle/'+file,'utf8'));
 old.prepare('INSERT INTO users(id,email,salt,hash,created) VALUES (?,?,?,?,1)').run('owner','owner@example.test','salt','hash');
 old.prepare("INSERT INTO trees(id,owner,name,type,data,updated) VALUES ('tree','owner','Existing','content','[]',1)").run();
 old.prepare("INSERT INTO google_sync_profiles(id,owner,tree_id,source,generation,created) VALUES ('old','owner','tree','youtube','gen',1)").run();
 old.exec(readFileSync('drizzle/0022_google_sync_schedule.sql','utf8'));
 const row=old.prepare('SELECT * FROM google_sync_profiles').get();assert.equal(row.id,'old');assert.equal(row.generation,'gen');assert.equal(row.enabled,1);assert.equal(row.schedule_interval_ms,0);assert.equal(row.next_check,null);assert.equal(row.lease_until,null);old.close();
});

test("Google compliance gate defaults closed despite credentials and preserves cleanup",async()=>{
 const p=await current();assert.ok(p);
 assert.equal((await scheduleProfile(day)).status,200);
 await dueNow();page={items:[v("kkkkkkkkkkk")]};assert.equal((await mcpCheck()).data.pending,1);
 const pending=(await current()).pendingPreview.id;
 const before=await tree(treeId),initial=calls.length;
 delete globalThis.__env.GOOGLE_SOURCE_COMPLIANCE_READY;
 try{
  const s=await status();assert.equal(s.configured,false);assert.equal(s.compliancePaused,true);assert.equal(s.connected,true);
  assert.equal((await post({action:"connect",sources:["youtube"]})).status,503);
  assert.equal((await post({action:"read",source:"youtube"})).status,503);
  assert.equal((await post({action:"profileRefresh",profileId:p.id,revision:p.revision,language:"en"})).status,503);
  assert.equal((await post({action:"profileReview",profileId:p.id,previewId:pending})).status,503);
  assert.equal((await post({action:"profileConfirm",profileId:p.id,previewId:pending})).status,503);
  assert.equal((await mcpCheck()).data.configured,false);assert.equal(calls.length,initial);
  assert.equal((await post({action:"profileCancel",profileId:p.id,previewId:pending})).status,200);
  const dormant=(await status()).sync.profiles.find(row=>row.id===p.id);assert.equal(dormant.pendingPreview,null);
  assert.equal((await post({action:"profileDisable",profileId:p.id,revision:dormant.revision})).status,200);
  assert.equal((await post({action:"disconnect"})).status,200);assert.equal((await status()).connected,false);
  assert.deepEqual(calls.slice(initial),["https://oauth2.googleapis.com/revoke"]);
  assert.deepEqual(await tree(treeId),before);
 }finally{globalThis.__env.GOOGLE_SOURCE_COMPLIANCE_READY="true";}
});

// A wholly separate authorized personal test never enables full synchronization,
// serializes a provider page, or leaves a token in the connection tables.
test('Personal Mode one-shot likes preview is default-off, owner/session scoped, bounded and revoked before display',async()=>{
 const personal=await import('../app/api/google-personal-preview/route.ts');
 const personalCallback=await import('../app/api/google-personal-preview/callback/route.ts');
 const {personalPreviewConfig}=await import('../src/infrastructure/external-sources/google-personal-preview.ts');
 const env=globalThis.__env,previous={...env},previousFetch=globalThis.fetch;
 const initialTrees=sqlite.prepare('SELECT * FROM trees ORDER BY id').all();
 const initialConnections=sqlite.prepare('SELECT * FROM google_source_connections ORDER BY owner').all();
 const initialProfiles=sqlite.prepare('SELECT * FROM google_sync_profiles ORDER BY id').all();
 let calls=[],tokenResult,readFailure=false,revokeFailure=false;
 const token={access_token:'ephemeral-token',token_type:'Bearer',scope:googleScopes.youtube};
 const identityHeaders={Cookie:cookie,Origin:base,'Content-Type':'application/json','User-Agent':'Mozilla/5.0'};
 const start=(headers=identityHeaders)=>personal.POST(new Request(base+'/api/google-personal-preview',{method:'POST',headers,body:JSON.stringify({action:'start',language:'de'})}));
 const finish=(state,session=cookie,query='&code=temporary-code')=>personalCallback.GET(new Request(base+'/api/google-personal-preview/callback?state='+state+query,{headers:{Cookie:session}}));
 const configure=()=>Object.assign(env,{GOOGLE_PERSONAL_PREVIEW_ENABLED:'true',GOOGLE_PERSONAL_PREVIEW_PROJECT_MODE:'personal',GOOGLE_PERSONAL_PREVIEW_CLIENT_ID:'personal.apps.googleusercontent.com',GOOGLE_PERSONAL_PREVIEW_CLIENT_SECRET:'fake-personal-secret',GOOGLE_PERSONAL_PREVIEW_ENCRYPTION_KEY:'bc'.repeat(32),GOOGLE_PERSONAL_PREVIEW_REDIRECT_URI:base+'/api/google-personal-preview/callback',GOOGLE_PERSONAL_PREVIEW_ADMIN_EMAIL:'owner@example.test',GOOGLE_PERSONAL_PREVIEW_GOOGLE_EMAIL:'private@example.test'});
 try{
  delete env.GOOGLE_SOURCE_COMPLIANCE_READY;assert.equal((await start()).status,403);
  configure();assert.equal((await status()).personalPreview,true);assert.equal((await status(otherCookie)).personalPreview,false);assert.equal((await status()).configured,false);
  assert.equal((await post({action:'connect',sources:['youtube']})).status,503);
  assert.equal((await start({...identityHeaders,Cookie:otherCookie})).status,403);
  assert.equal((await start({...identityHeaders,Cookie:''})).status,401);
  assert.equal((await start({...identityHeaders,Origin:'https://unknown.example'})).status,400);
  assert.equal((await start({...identityHeaders,'User-Agent':'Mozilla/5.0 (Android; wv)'})).status,403);
  env.GOOGLE_SOURCE_COMPLIANCE_READY='true';assert.equal((await start()).status,403);delete env.GOOGLE_SOURCE_COMPLIANCE_READY;
  env.GOOGLE_PERSONAL_PREVIEW_PROJECT_MODE='external';assert.equal((await start()).status,403);configure();
  assert.equal(personalPreviewConfig({...env,GOOGLE_PERSONAL_PREVIEW_CLIENT_ID:env.GOOGLE_OAUTH_CLIENT_ID},base),undefined);
  globalThis.fetch=async (url,options)=>{
   calls.push(String(url));
   if(url==='https://oauth2.googleapis.com/token'){
    assert.equal(options.body.get('client_id'),'personal.apps.googleusercontent.com');
    assert.equal(options.body.get('redirect_uri'),base+'/api/google-personal-preview/callback');
    assert.equal(options.body.get('grant_type'),'authorization_code');assert(options.body.get('code_verifier'));
    return Response.json(tokenResult??token);
   }
   if(url==='https://oauth2.googleapis.com/revoke'){
    assert.ok(['ephemeral-token','unexpected-refresh'].includes(options.body.get('token')));
    return new Response('',{status:revokeFailure?500:200});
   }
   const u=new URL(url);assert.equal(u.pathname,'/youtube/v3/videos');assert.equal(u.searchParams.get('myRating'),'like');assert.equal(u.searchParams.get('maxResults'),'50');assert.equal(u.searchParams.get('pageToken'),null);
   assert.equal(options.headers.Authorization,'Bearer ephemeral-token');
   return readFailure?Response.json({error:'unavailable'},{status:500}):Response.json({items:[v('zzzzzzzzzzz','<script>Private test title</script>')],nextPageToken:'do-not-return'});
  };
  const begin=async()=>{
   const r=await start();assert.equal(r.status,200);const url=new URL((await r.json()).authorizationUrl);
   assert.equal(url.searchParams.get('scope'),googleScopes.youtube);assert.equal(url.searchParams.get('access_type'),'online');
   assert.equal(url.searchParams.get('login_hint'),'private@example.test');assert.equal(url.searchParams.get('redirect_uri'),base+'/api/google-personal-preview/callback');assert.equal(url.searchParams.get('code_challenge_method'),'S256');
   return url.searchParams.get('state');
  };
  let state=await begin();assert.equal(calls.length,0);
  assert.equal((await finish(state,otherCookie)).status,403);
  const sameAccountOtherSession=(await server.session(actor)).split(';')[0];
  assert.equal((await finish(state,sameAccountOtherSession)).status,502);assert.equal(calls.length,0);
  let result=await finish(state),html=await result.text();assert.equal(result.status,200);
  assert.match(result.headers.get('cache-control'),/no-store/);assert.equal(result.headers.get('referrer-policy'),'no-referrer');assert.match(result.headers.get('content-security-policy'),/default-src 'none'/);
  assert.match(html,/html lang="de"/);assert.match(html,/&lt;script&gt;Private test title&lt;\/script&gt;/);assert.match(html,/https:\/\/www.youtube.com\/watch\?v=zzzzzzzzzzz/);
  assert(!html.includes('<script>'));assert(!html.includes('do-not-return'));assert(!html.includes('ephemeral-token'));
  assert.equal(calls.length,3);assert.equal(calls.at(-1),'https://oauth2.googleapis.com/revoke');
  assert.equal((await finish(state)).status,502);assert.equal(calls.length,3);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM google_personal_preview_states').get().n,0);
  state=await begin();result=await finish(state,cookie,'&error=access_denied');assert.equal(result.status,200);assert.equal(calls.length,3);
  state=await begin();tokenResult={...token,scope:googleScopes.drive};result=await finish(state);assert.equal(result.status,502);assert.deepEqual(calls.slice(-2),['https://oauth2.googleapis.com/token','https://oauth2.googleapis.com/revoke']);tokenResult=undefined;
  state=await begin();readFailure=true;result=await finish(state);assert.equal(result.status,502);assert.equal(calls.at(-1),'https://oauth2.googleapis.com/revoke');readFailure=false;
  state=await begin();revokeFailure=true;result=await finish(state);html=await result.text();assert.equal(result.status,502);assert(!html.includes('Private test title'));assert.match(html,/myaccount.google.com\/permissions/);assert.deepEqual(calls.slice(-2),['https://oauth2.googleapis.com/revoke','https://oauth2.googleapis.com/revoke']);
  assert.deepEqual(sqlite.prepare('SELECT * FROM trees ORDER BY id').all(),initialTrees);assert.deepEqual(sqlite.prepare('SELECT * FROM google_source_connections ORDER BY owner').all(),initialConnections);assert.deepEqual(sqlite.prepare('SELECT * FROM google_sync_profiles ORDER BY id').all(),initialProfiles);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM google_personal_preview_states').get().n,0);
 }finally{
   for(const key of Object.keys(env))if(!Object.hasOwn(previous,key))delete env[key];
   Object.assign(env,previous);globalThis.fetch=previousFetch;
 }
});

test('Personal preview uses online tokens only and errors cannot disclose metadata before revocation',async()=>{
 const {oneShotYoutubePreview,personalPreviewConfig}=await import('../src/infrastructure/external-sources/google-personal-preview.ts');
 const settings=personalPreviewConfig({GOOGLE_PERSONAL_PREVIEW_ENABLED:'true',GOOGLE_PERSONAL_PREVIEW_PROJECT_MODE:'personal',GOOGLE_PERSONAL_PREVIEW_CLIENT_ID:'personal.apps.googleusercontent.com',GOOGLE_PERSONAL_PREVIEW_CLIENT_SECRET:'fake',GOOGLE_PERSONAL_PREVIEW_ENCRYPTION_KEY:'bc'.repeat(32),GOOGLE_PERSONAL_PREVIEW_REDIRECT_URI:base+'/api/google-personal-preview/callback',GOOGLE_PERSONAL_PREVIEW_ADMIN_EMAIL:'owner@example.test',GOOGLE_PERSONAL_PREVIEW_GOOGLE_EMAIL:'private@example.test'},base);
 const calls=[];
 const provider=async(url,options)=>{
   calls.push(String(url));
   if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'access',refresh_token:'unexpected',token_type:'Bearer',scope:googleScopes.youtube});
   assert.equal(url,'https://oauth2.googleapis.com/revoke');assert.ok(['access','unexpected'].includes(options.body.get('token')));return new Response('',{status:200});
 };
 assert.deepEqual(await oneShotYoutubePreview(settings,'fake','verifier',provider),{status:'error'});
 assert.deepEqual(calls,['https://oauth2.googleapis.com/token','https://oauth2.googleapis.com/revoke','https://oauth2.googleapis.com/revoke']);
 assert.deepEqual(await oneShotYoutubePreview(settings,'fake','verifier',async()=>{throw Error('network');}),{status:'revocationFailed'});
});

test('Personal preview UI starts only on explicit click while sync is paused, and blocks native webviews',async()=>{
 const React=(await import('react')).default,{act,create}=await import('react-test-renderer');
 const {WorkspaceContext}=await import('../src/workspace/context.tsx');
 const {default:GoogleSourcesDialog}=await import('../src/features/external-sources/components/GoogleSourcesDialog.tsx');
 const {messages:m}=await import('../src/shared/i18n/translations.ts');
 const oldFetch=globalThis.fetch,oldWindow=globalThis.window;
 const navigations=[],actions=[];
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 globalThis.window={location:{assign:url=>navigations.push(url)}};
 globalThis.fetch=async(path,options)=>{
   if(path==='/api/google-sources')return Response.json({configured:false,compliancePaused:true,personalPreview:true,connected:false,sources:[],pending:false});
   assert.equal(path,'/api/google-personal-preview');actions.push(JSON.parse(options.body));
   return Response.json({authorizationUrl:'https://accounts.google.com/o/oauth2/v2/auth?fake=1'});
 };
 try{
  const value={user:{id:'owner',role:'admin',must_change:0},modal:'googleSources',$tr:text=>text,busy:false,folders:[],language:'ar',dirty:false,importFlow:{}};
  const h=React.createElement,draw=()=>h(WorkspaceContext.Provider,{value},h(GoogleSourcesDialog));
  let ui;await act(async()=>{ui=create(draw());});
  const button=label=>ui.root.findAllByType('button').find(b=>b.children.includes(label));
  assert.deepEqual(actions,[]);assert.ok(button(m.googlePersonalPreviewStart));assert.equal(button(m.googleSourceConnect),undefined);assert.equal(button(m.googleSourceImportPreview),undefined);
  globalThis.window.NativeFiles={};await act(()=>button(m.googlePersonalPreviewStart).props.onClick());assert.deepEqual(actions,[]);
  assert.equal(ui.root.findByProps({role:'alert'}).children[0],m.googlePersonalPreviewBrowser);
  delete globalThis.window.NativeFiles;
  await act(async()=>button(m.googlePersonalPreviewStart).props.onClick());assert.deepEqual(actions,[{action:'start',language:'ar'}]);assert.equal(navigations.length,1);
  await act(()=>ui.unmount());
 }finally{globalThis.fetch=oldFetch;if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;}
});
