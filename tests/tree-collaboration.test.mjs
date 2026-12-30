import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
registerHooks({resolve(specifier,context,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const sqlite=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
// Unrelated route fixtures represent users who have already accepted the current conduct terms.
const {termsVersion:fixtureTermsVersion}=await import("../src/shared/accounts/moderation.ts");
sqlite.exec(`CREATE TRIGGER test_fixture_accept_terms AFTER INSERT ON users BEGIN INSERT OR IGNORE INTO accepted_terms(user_id,version,accepted_at) VALUES (NEW.id,'${fixtureTermsVersion}',0); END`);
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async run(){if(/^SELECT/i.test(this.sql))return {results:sqlite.prepare(this.sql).all(...this.args),success:true,meta:{changes:0}};const r=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(r.changes)}}}async first(){return sqlite.prepare(this.sql).get(...this.args)||null}async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}}
const DB={prepare(sql){return new Statement(sql)},async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e}}};
globalThis.__env={DB,ADMIN_EMAIL:'admin@example.test',ADMIN_PASSWORD_SALT:'test-salt',AUTH_PEPPER:'local-test-pepper'};
const server=await import('../src/infrastructure/cloudflare/server.ts');
globalThis.__env.ADMIN_PASSWORD_HASH=await server.hashPassword('temporary-admin-test-password','test-salt');
const auth=await import('../app/api/auth/route.ts');
const trees=await import('../app/api/trees/route.ts');
const base='https://local.example.test';
async function request(module,method,body,cookie='',query=''){const req=new Request(base+'/api/test'+query,{method,headers:{'Content-Type':'application/json','Origin':base,...(cookie?{Cookie:cookie}:{})},body:method==='GET'?undefined:JSON.stringify(body)});const r=await module[method](req);return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
const collab=await import('../app/api/tree-collaboration/route.ts');
const groupApi=await import('../app/api/permission-groups/route.ts');
const active=await import('../src/infrastructure/cloudflare/tree-access.ts');
const named = async (slug) => {
  const account = await request(auth,'POST',{action:'register',email:slug+'@example.test',password:'collaboration-test-password',displayName:slug});
  assert.equal(account.status,200);
  const id = account.body.user.id;
  sqlite.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,'internal:community-visible','true',0)").run(id);
  if(slug!=='later')sqlite.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(id);
  return {id,cookie:account.cookie,name:slug};
};
const owner=await named('owner'), guest=await named('guest'), outsider=await named('outsider');
const cookie=person=>person?.cookie||'';
const put=(mod,b,person)=>request(mod,'PUT',b,cookie(person));
const post=(mod,b,person)=>request(mod,'POST',b,cookie(person));
const read=(mod,person,q='')=>request(mod,'GET',null,cookie(person),q);
const node=(id,name=id)=>({id,parentId:null,kind:'item',name,color:'#73dcc5',image:'',description:'',props:[],order:0});
const fixture=await post(trees,{name:'Shared work',type:'content',nodes:[node('root')]},owner);
assert.equal(fixture.status,201);
const id=fixture.body.id, q='?id='+id, tq='?treeId='+id;
const testGroups=new Map();
async function setGrant({treeId,userId,email,role},actor=owner) {
 const address=typeof email==='string'?email.trim().toLowerCase():sqlite.prepare('SELECT email FROM users WHERE id=?').get(userId)?.email;
 if(!['read','propose','edit',null].includes(role))return {status:400};
 if(!address||!address.includes('@'))return {status:400};
 const key=treeId+'|'+address;let groupId=testGroups.get(key);
 if(role===null){
  if(!groupId)return {status:200};
  const result=await post(groupApi,{action:'deleteGroup',groupId},actor);
  if(result.status===200)testGroups.delete(key);return result;
 }
 if(!groupId){
  const created=await post(groupApi,{action:'createGroup',name:'Test grant group '+treeId+' '+address.slice(0,address.indexOf('@'))},actor);
  groupId=created.body.id;
  const added=await post(groupApi,{action:'addMember',groupId,email:address},actor);
  if(added.status!==200)return added;
  const result=await post(groupApi,{action:'setTreeRole',groupId,treeId,role,scopeMode:'whole'},actor);
  if(result.status===200)testGroups.set(key,groupId);return result;
 }
 return post(groupApi,{action:'setTreeRole',groupId,treeId,role,scopeMode:'whole'},actor);
}
const grant=(role,actor=owner,target=guest)=>setGrant({treeId:id,userId:target.id,role},actor);
assert.equal((await read(trees,guest,q)).status,404);
assert.equal((await read(collab,guest,tq)).status,404);
assert.equal((await put(collab,{treeId:id,userId:guest.id,role:'edit'},owner)).status,405);
assert.equal((await grant('edit',outsider)).status,404);
assert.equal((await grant('invalid')).status,400);
assert.equal((await grant('read')).status,200);
assert.equal((await read(trees,guest,q)).body.collaborationAccess,'read');
assert.equal((await read(trees,outsider,q)).status,404);
assert.equal((await read(trees,null,q)).status,404);
assert.equal((await read(collab,guest,tq)).body.grants.length,0);
assert.deepEqual((await read(collab,owner)).body.outgoing,[{treeId:id,treeName:'Shared work',userId:guest.id,name:guest.name,role:'read'}]);
assert.deepEqual((await read(collab,guest)).body.incoming,[{treeId:id,treeName:'Shared work',ownerId:owner.id,ownerName:owner.name,role:'read'}]);
assert.equal((await put(trees,{id,version:1,nodes:[node('root','attempt')]},guest)).status,403);
assert.equal((await grant('propose')).status,200);
const submit=(version,name)=>put(trees,{id,version,name:'unauthorized rename',type:'invalid',folder:'unauthorized',visibility:'public',nodes:[node('root',name)]},guest);
let p=await submit(1,'first proposed name');
assert.equal(p.status,200);
assert.equal(p.body.proposed,true);
assert.equal((await read(trees,owner,q)).body.nodes[0].name,'root');
assert.equal((await read(collab,guest,tq+'&proposalId='+p.body.proposalId)).status,403);
assert.equal((await read(collab,owner,tq+'&proposalId='+p.body.proposalId)).body.proposal.nodes[0].name,'first proposed name');
const oldProposal=p.body.proposalId;
p=await submit(1,'approved proposal');
assert.equal(p.status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_edit_proposal_chunks WHERE proposal_id=?").get(oldProposal).n,0);
const decision=async (id,proposalId,decision,person=owner)=>post(collab,{treeId:id,proposalId,decision},person);
assert.equal((await decision(id,p.body.proposalId,'approve',guest)).status,403);
assert.equal((await decision(id,p.body.proposalId,'approve')).status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_edit_proposal_chunks WHERE proposal_id=?").get(p.body.proposalId).n,0);
let t=(await read(trees,owner,q)).body;
assert.equal(t.nodes[0].name,'approved proposal');
assert.equal(t.nodeAudit.root.updatedBy.primaryName,guest.name);
assert.equal(t.name,'Shared work');
assert.equal(t.type,'content');
assert.equal(t.folder,null);
assert.equal(t.visibility,'private');
assert.equal(t.version,2);
assert.equal((await submit(1,'stale submission')).status,409);
p=await submit(2,'stale after owner save');
assert.equal(p.status,200);
assert.equal((await put(trees,{id,version:2,name:t.name,nodes:[node('root','owner revision')]},owner)).status,200);
assert.equal((await decision(id,p.body.proposalId,'approve')).status,409);
assert.equal((await decision(id,p.body.proposalId,'reject')).status,200);
assert.equal((await read(trees,owner,q)).body.nodes[0].name,'owner revision');
p=await submit(3,'revoked proposer');
assert.equal(p.status,200);
assert.equal((await grant(null)).status,200);
assert.equal((await decision(id,p.body.proposalId,'approve')).status,409);
assert.equal((await read(trees,guest,q)).status,404);
assert.equal((await decision(id,p.body.proposalId,'reject')).status,200);

// Dormant legacy group records do not grant any access or appear in sharing lists.
sqlite.prepare("INSERT INTO collaboration_groups(id,owner_id,name) VALUES ('g',?,'Team')").run(owner.id);
sqlite.prepare("INSERT INTO group_trees(group_id,tree_id) VALUES ('g',?)").run(id);
sqlite.prepare("INSERT INTO group_members(group_id,user_id,role) VALUES ('g',?,'edit')").run(guest.id);
assert.equal((await read(trees,guest,q)).status,404);
assert.equal((await read(collab,guest,tq)).status,404);
assert.deepEqual((await read(collab,owner)).body.outgoing,[]);
assert.deepEqual((await read(collab,guest)).body.incoming,[]);
assert.deepEqual(await active.readTreeCollaborators(id),[]);
assert.equal((await grant('read')).status,200);
assert.equal((await read(trees,guest,q)).body.collaborationAccess,'read');
assert.equal((await submit(3,'forbidden read-only edit')).status,403);
assert.equal((await grant('edit')).status,200);
assert.equal((await read(trees,guest,q)).body.collaborationAccess,'edit');
assert.equal((await read(collab,owner)).body.outgoing[0].role,'edit');
assert.equal((await active.readTreeCollaborators(id,true))[0].userId,guest.id);
assert.equal((await put(trees,{id,type:'invalid',folder:'unauthorized',version:3,nodes:[node('root','direct save')]},guest)).status,200);
assert.equal((await read(trees,owner,q)).body.nodes[0].name,'direct save');
assert.equal((await put(trees,{id,version:4,action:'editScope',nodes:[]},guest)).status,403);
assert.equal((await put(trees,{id,action:'private'},guest)).status,403);
assert.equal((await request(trees,'DELETE',{id},guest.cookie)).status,403);
assert.equal((await grant(null)).status,200);
assert.equal((await submit(4,'forbidden after grant revocation')).status,403);
assert.equal((await read(trees,guest,q)).status,404);

// Public readability does not confer any edit access. Individual direct edit
// works without allowing tree relocation, publishing, or ownership changes.
sqlite.prepare("UPDATE trees SET visibility='public' WHERE id=?").run(id);
assert.equal((await read(trees,null,q)).status,200);
assert.equal((await submit(4,'anonymous inference')).status,403);
assert.equal((await grant('edit')).status,200);
assert.equal((await submit(4,'public collaborator')).status,200);
assert.equal((await read(trees,null,q)).body.nodes[0].name,'public collaborator');
assert.equal((await put(trees,{id,action:'moveFolder',folder:null,version:5},guest)).status,403);
const forbiddenMedia='12345678-0000-0000-0000-000000000001';
sqlite.prepare("INSERT INTO media(id,owner,mime) VALUES (?,?,'image/png')").run(forbiddenMedia,outsider.id);
assert.equal((await put(trees,{id,version:5,nodes:[{...node('root'),image:'/api/media?id='+forbiddenMedia}]},guest)).status,403);
assert.equal((await read(trees,null,q)).body.version,5);
// A review intentionally resetting optional settings must round-trip nulls.
assert.equal((await put(trees,{id,version:5,name:'Shared work',nodes:[node('root')],
  taskStages:{before:[],after:[],labels:{todo:'Start'}},
  relationTypes:[{id:'ref',label:'Reference'}]},owner)).status,200);
assert.equal((await grant('propose')).status,200);
p=await put(trees,{id,version:6,nodes:[node('root')],taskStages:null,relationTypes:null},guest);
assert.equal(p.status,200);
assert.equal((await read(collab,owner,tq+'&proposalId='+p.body.proposalId)).body.proposal.taskStages,null);
assert.equal((await decision(id,p.body.proposalId,'approve')).status,200);
t=(await read(trees,owner,q)).body;
assert.equal(t.taskStages,undefined);
assert.equal(t.relationTypes,undefined);
assert.equal((await request(trees,'DELETE',{id},owner.cookie)).status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_grants WHERE tree_id=?").get(id).n,0);
console.log("PASS individual grants and dormant legacy rows, private isolation, proposals and review, optimistic updates, ownership boundaries, media authorization, and cascade cleanup");

// A quiz plan belongs to a tree revision, rather than the owner's preferences.
const quizNodes = [{...node('topic'),kind:'category'}, {...node('quiz'),parentId:'topic'}];
const plan = {count:1,minimumPoints:1,totalPoints:20};
const quizTree = await post(trees,{name:'Exam plan',type:'quiz',nodes:quizNodes,examPlan:plan},owner);
assert.equal(quizTree.status,201);
const quizId=quizTree.body.id, quizQuery='?id='+quizId;
assert.deepEqual((await read(trees,owner,quizQuery)).body.examPlan,plan);
assert.equal((await read(trees,outsider,quizQuery)).status,404);
assert.equal((await put(trees,{id:quizId,version:1,name:'Revised',nodes:quizNodes},owner)).status,200);
assert.deepEqual((await read(trees,owner,quizQuery)).body.examPlan,plan);
assert.equal((await setGrant({treeId:quizId,userId:guest.id,role:'edit'},owner)).status,200);
assert.equal((await put(trees,{id:quizId,version:2,nodes:quizNodes,examPlan:null},guest)).status,200);
assert.deepEqual((await read(trees,owner,quizQuery)).body.examPlan,plan);
assert.equal((await put(trees,{id:quizId,version:3,name:'Revised',nodes:quizNodes,examPlan:{count:1,minimumPercent:85,totalPoints:12.5,quotas:{topic:1}}},owner)).status,200);
assert.deepEqual((await read(trees,owner,quizQuery)).body.examPlan,{count:1,minimumPercent:85,totalPoints:12.5});

// Activity reads enforce ownership separately from the visibility and collaboration role.
const history = await import('../app/api/tree-activity/route.ts');
const activityFixture = await post(trees,{name:'History private',type:'content',nodes:[node('root','Sensitive original')]},owner);
assert.equal(activityFixture.status,201);
const activityId=activityFixture.body.id;
const log = (range, who=owner, extra='') => read(history,who,'?treeId='+activityId+'&range='+range+extra);
assert.equal((await log('month',null)).status,401);
assert.equal((await log('month',outsider)).status,404);
const rename = await put(trees,{id:activityId,version:1,name:'History private',nodes:[node('root','Sensitive updated')]},owner);
assert.equal(rename.status,200);
assert.equal((await put(trees,{id:activityId,version:1,name:'History private',nodes:[]},owner)).status,409);
assert.equal((await setGrant({treeId:activityId,userId:guest.id,role:'edit'},owner)).status,200);
assert.equal((await setGrant({treeId:activityId,userId:guest.id,role:'edit'},owner)).status,200);
assert.equal((await log('month',guest)).status,404);
assert.equal((await put(trees,{id:activityId,version:2,nodes:[node('root','Sensitive collaborator edit')]},guest)).status,200);
const changedLog = await log('today',owner,'&midnight='+(Date.now()-3_600_000));
assert.equal(changedLog.status,200);
assert.equal(changedLog.body.entries.length,4);
assert.doesNotMatch(JSON.stringify(changedLog.body),/Sensitive|@example/);
assert.equal(changedLog.body.entries.filter(x=>x.kind==='permission').length,1);
assert.ok(changedLog.body.entries.some(x=>x.actor?.primaryName===guest.name && x.summary?.counts.edited===1));
const stamp=Date.now();
const insertHistory=sqlite.prepare("INSERT INTO tree_activity(id,tree_id,at,kind) VALUES (?,?,?,'sharing')");
// UUIDs deliberately oppose insertion order at identical timestamps.
const tieIds=Array.from({length:22},(_,i)=>'00000000-0000-4000-8000-'+String(100-i).padStart(12,'0'));
for(const entryId of tieIds)insertHistory.run(entryId,activityId,stamp+1000);
insertHistory.run(crypto.randomUUID(),activityId,stamp-8*86_400_000);
insertHistory.run(crypto.randomUUID(),activityId,stamp-31*86_400_000);
const firstPage=(await log('week')).body;
assert.deepEqual(firstPage.entries.map(x=>x.id),tieIds.slice(2).reverse());
const erase=async (activityIdToDelete,who=owner,treeId=activityId) =>
  request(history,'DELETE',{treeId,activityId:activityIdToDelete},cookie(who));
assert.equal((await erase(firstPage.entries[0].id,guest)).status,404);
assert.equal((await erase(firstPage.entries[0].id,owner,id)).status,404);
const anchor=firstPage.entries.at(-1);
assert.equal((await erase(anchor.id)).status,200);
assert.equal((await erase(anchor.id)).status,404);
const secondPage=(await log('week',owner,'&cursor='+encodeURIComponent(firstPage.next))).body;
assert.equal(firstPage.entries.length,20);
assert.equal(secondPage.entries.length,6);
assert.equal(new Set([...firstPage.entries,...secondPage.entries].map(x=>x.id)).size,26);
const monthly=(await log('month',owner,'&cursor='+encodeURIComponent(firstPage.next))).body;
assert.equal(monthly.entries.length,7);
const unchangedTree=await read(trees,owner,'?id='+activityId);
assert.equal(unchangedTree.body.nodes[0].name,'Sensitive collaborator edit');
assert.equal((await put(trees,{id:activityId,version:3,name:'History private',nodes:[]},owner)).status,200);
const removedEntry=JSON.parse(sqlite.prepare("SELECT summary FROM tree_activity WHERE tree_id=? AND json_extract(summary,'$.counts.removed')=1").get(activityId).summary);
assert.deepEqual(removedEntry?.removedNames,[{id:'root',name:'Sensitive collaborator edit'}]);
assert.equal((await request(trees,'DELETE',{id:activityId},cookie(owner))).status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_activity WHERE tree_id=?").get(activityId).n,0);

// Clear the whole log, even outside the active filter, with strict owner/tree boundaries.
const logTree = await post(trees,{name:'Clear only this history',type:'content',nodes:[node('root')]},owner);
assert.equal(logTree.status,201);
const logTreeId=logTree.body.id;
const clearLog=(who,more={})=>request(history,'DELETE',{treeId:logTreeId,action:'clear',...more},cookie(who));
insertHistory.run(crypto.randomUUID(),logTreeId,stamp-25*86_400_000);
const oldTreeEntryCount=sqlite.prepare("SELECT count(*) AS n FROM tree_activity WHERE tree_id=?").get(id).n;
assert.equal((await clearLog(guest)).status,404);
assert.equal((await clearLog(owner,{activityId:crypto.randomUUID()})).status,400);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_activity WHERE tree_id=?").get(logTreeId).n,2);
assert.equal((await clearLog(owner)).status,200);
assert.equal((await clearLog(owner)).status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_activity WHERE tree_id=?").get(logTreeId).n,0);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_activity WHERE tree_id=?").get(id).n,oldTreeEntryCount);
const afterClear = await read(trees,owner,'?id='+logTreeId);
assert.equal(afterClear.body.nodes[0].name,'root');
assert.equal(afterClear.body.version,1);
assert.equal((await put(trees,{id:logTreeId,version:1,name:'Clear only this history',nodes:[node('root','Next activity')]},owner)).status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_activity WHERE tree_id=?").get(logTreeId).n,1);

// Email grants are address-bound and available only to accounts proving ownership.
{
  const fresh = await post(trees,{name:'Email-shared private work',type:'content',nodes:[node('root')]},owner);
  const eid=fresh.body.id, eq='?id='+eid, etq='?treeId='+eid;
  const address='later@example.test';
  const emailGrant=(role,email=address,actor=owner)=>setGrant({treeId:eid,email,role},actor);
  const workspace=await import('../app/api/workspace/route.ts');
  assert.equal((await emailGrant('read','bad')).status,400);
  assert.equal((await emailGrant('read',address,outsider)).status,404);
  assert.equal((await emailGrant('read',' LaTeR@Example.Test ')).status,200);
  assert.equal((await emailGrant('read')).status,200);
  assert.deepEqual((await read(groupApi,owner,'?groupId='+testGroups.get(eid+'|'+address))).body.members,[{email:address}]);
  assert.equal((await read(trees,outsider,eq)).status,404);
  assert.equal((await read(trees,null,eq)).status,404);
  const recipient=await named('later');
  assert.equal((await read(trees,recipient,eq)).status,404);
  assert.equal((await read(workspace,recipient)).body.trees.some(x=>x.id===eid),false);
  assert.deepEqual((await read(collab,recipient)).body.incoming,[]);
  const accountApi=await import('../app/api/account/route.ts');
  const verifyToken='a'.repeat(64), staleToken='b'.repeat(64);
  const issueVerificationToken=async(token)=>sqlite.prepare("INSERT INTO account_tokens(token,user_id,purpose,expires,used) VALUES (?,?,'verify',?,NULL)").run(await server.digest(token),recipient.id,Date.now()+60000);
  await issueVerificationToken(verifyToken);
  assert.equal((await post(accountApi,{action:'verify',token:verifyToken},recipient)).status,200);
  assert.equal((await read(trees,recipient,eq)).body.collaborationAccess,'read');
  assert.equal((await read(workspace,recipient)).body.trees.some(x=>x.id===eid),true);
  assert.equal((await read(collab,recipient)).body.incoming[0].treeId,eid);
  assert.deepEqual((await read(collab,recipient,etq)).body.emailGrants,[]);
  assert.equal((await put(trees,{id:eid,version:1,nodes:[node('root','no write')]},recipient)).status,403);
  assert.equal((await emailGrant('edit')).status,200);
  assert.equal((await put(trees,{id:eid,version:1,nodes:[node('root','email edit')]},recipient)).status,200);
  assert.equal((await emailGrant('read')).status,200);
  assert.equal((await read(trees,recipient,eq)).body.collaborationAccess,'read');
  assert.equal((await emailGrant('edit')).status,200);
  assert.equal((await read(trees,recipient,eq)).body.collaborationAccess,'edit');
  await issueVerificationToken(staleToken);
  sqlite.prepare("UPDATE users SET email='changed@example.test' WHERE id=?").run(recipient.id);
  assert.equal((await post(accountApi,{action:'verify',token:staleToken},recipient)).status,410);
  assert.equal(sqlite.prepare("SELECT email_verified FROM users WHERE id=?").get(recipient.id).email_verified,0);
  assert.equal((await read(trees,recipient,eq)).status,404);
  sqlite.prepare("UPDATE users SET email_verified=1 WHERE id=?").run(recipient.id);
  assert.equal((await read(trees,recipient,eq)).status,404);
  sqlite.prepare("UPDATE users SET email=? WHERE id=?").run(address,recipient.id);
  assert.equal((await read(trees,recipient,eq)).status,404);
  sqlite.prepare("UPDATE users SET email_verified=1 WHERE id=?").run(recipient.id);
  assert.equal((await read(trees,recipient,eq)).body.collaborationAccess,'edit');
  assert.equal((await emailGrant(null)).status,200);
  assert.equal((await read(trees,recipient,eq)).status,404);
  assert.equal((await read(workspace,recipient)).body.trees.some(x=>x.id===eid),false);
  assert.equal((await emailGrant('read')).status,200);
  assert.equal((await request(trees,'DELETE',{id:eid},owner.cookie)).status,200);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM tree_email_grants WHERE tree_id=?").get(eid).n,0);
  console.log("PASS email grant normalization, unknown recipient, unverified/verified access, private library isolation, edit role, direct-role precedence, email change, revocation and cleanup");
}
// A shared default is a single explicit snapshot, not another user's preferences.
const sharedViewRoute=await import('../app/api/tree-default-view/route.ts');
const preferencesRoute=await import('../app/api/preferences/route.ts');
const {defaultCardFaces}=await import('../src/domain/trees/card-faces.ts');
const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
const sharedTree=(await post(trees,{name:'Shared default presentation',type:'content',nodes:[node('root')]},owner)).body.id;
const sharedQuery='?id='+sharedTree;
const sharedView={
  id:'default-view',name:'Demo',view:'grid',search:'root',searchOptions:{...defaultRule(),field:'all'},
  filters:{name:{...defaultRule(),value:'root'}},sort:{key:'name',dir:1},
  columns:{pinned:['name']},operationsColumns:null,
  formats:{outline:{density:'compact',spacing:'narrow',guides:true},slides:{counter:true,image:'contain',transition:false},
    gridColumns:3,taskBoardLayout:'auto',cardFaces:defaultCardFaces,gridFlipOnClick:false,slideFlipOnClick:true}
};
assert.equal((await read(trees,owner,sharedQuery)).body.sharedDefaultView,undefined);
assert.equal((await post(sharedViewRoute,{treeId:sharedTree,view:sharedView},guest)).status,403);
assert.equal((await post(sharedViewRoute,{treeId:sharedTree,view:{...sharedView,view:'invalid'}},owner)).status,400);
assert.equal((await post(sharedViewRoute,{treeId:sharedTree,view:sharedView},owner)).status,200);
assert.deepEqual((await read(trees,owner,sharedQuery)).body.sharedDefaultView,sharedView);
assert.equal((await read(trees,outsider,sharedQuery)).status,404);
assert.equal((await setGrant({treeId:sharedTree,userId:guest.id,role:'edit'},owner)).status,200);
assert.deepEqual((await read(trees,guest,sharedQuery)).body.sharedDefaultView,sharedView);
assert.equal((await post(sharedViewRoute,{treeId:sharedTree,view:{...sharedView,name:'stolen'}},guest)).status,403);
assert.equal((await read(trees,owner,sharedQuery)).body.sharedDefaultView.name,'Demo');
const ownerPrefs=(await read(preferencesRoute,owner)).body.values;
assert.equal(Object.keys(ownerPrefs).some(key=>key.startsWith('internal:shared-default-view:')),false);
assert.equal((await post(preferencesRoute,{owner:guest.id,key:'internal:shared-default-view:'+sharedTree,value:sharedView},guest)).status,400);
assert.equal((await post(sharedViewRoute,{treeId:sharedTree,view:{...sharedView,name:'Demo 2',view:'slides'}},owner)).status,200);
assert.equal((await read(trees,guest,sharedQuery)).body.sharedDefaultView.view,'slides');
