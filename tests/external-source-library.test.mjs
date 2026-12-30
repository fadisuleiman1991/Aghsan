import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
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
const space=await import('../app/api/workspace/route.ts');
const base='https://local.example.test';
async function request(module,method,body,cookie='',query=''){const req=new Request(base+'/api/test'+query,{method,headers:{'Content-Type':'application/json','Origin':base,...(cookie?{Cookie:cookie}:{})},body:method==='GET'?undefined:JSON.stringify(body)});const r=await module[method](req);return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}

const route=await import("../app/api/external-source-library/route.ts");
const {externalLinkPackage,identifyExternalLink}=await import("../src/domain/external-sources/link-source.ts");
const prefs=await import("../app/api/preferences/route.ts");
const owner=(await request(auth,"POST",{action:"register",email:"owner@example.test",password:"user-one-test-password"})).cookie;
const other=(await request(auth,"POST",{action:"register",email:"other@example.test",password:"user-one-test-password"})).cookie;
const ownerId=sqlite.prepare("select id from users where email=?").get("owner@example.test").id;
const otherId=sqlite.prepare("select id from users where email=?").get("other@example.test").id;
const make=async (action,extra={},cookie=owner)=>request(route,"POST",{action,language:"en",classify:true,links:[{url:"https://youtu.be/abcdefghijk",title:"Python Tutorial"},{url:"https://drive.google.com/file/d/somefile123/view",title:"Documents"}],...extra},cookie);
const count=(table,id=ownerId)=>sqlite.prepare("SELECT count(*) AS n FROM "+table+" WHERE owner=?").get(id).n;
test("source library preview is read only, adopts own localized folder, creates private source trees and avoids repeats",async()=>{
  sqlite.prepare("INSERT INTO folders(id,owner,parent,name) VALUES (?, ?, NULL, ?)").run("adopt",ownerId,"الروابط الخارجية");
  sqlite.prepare("INSERT INTO folders(id,owner,parent,name) VALUES (?, ?, NULL, ?)").run("foreign",otherId,"External Links");
  const legacy=externalLinkPackage([identifyExternalLink("https://youtu.be/zzzzzzzzzzz"),identifyExternalLink("https://drive.google.com/file/d/legacy123/view")],"ar");
  const mixed=await request(trees,"POST",{name:"روابط خارجية",type:"content",nodes:legacy.data.nodes,propertyDefinitions:legacy.data.propertyDefinitions},owner);
  assert.equal(mixed.status,201);
  const oldMixed=sqlite.prepare("SELECT * FROM trees WHERE id=?").get(mixed.body.id);
  const preview=await make("preview");
  assert.equal(preview.status,200,JSON.stringify(preview.body));
  assert.equal(count("folders"),1);assert.equal(count("trees"),1);
  assert.deepEqual(preview.body.groups.map(x=>[x.source,x.added,x.existing]),[["YouTube",1,false],["Google Drive",1,false]]);
  const committed=await make("commit",{token:preview.body.token});
  assert.equal(committed.status,200,JSON.stringify(committed.body));
  assert.equal(count("folders"),1);assert.equal(count("trees"),3);assert.equal(count("trees",otherId),0);
  assert.deepEqual(sqlite.prepare("SELECT name,folder,visibility FROM trees WHERE owner=? AND id<>? ORDER BY name").all(ownerId,mixed.body.id).map(x=>[x.name,x.folder,x.visibility]),[["Google Drive","adopt","private"],["YouTube","adopt","private"]]);
  assert.deepEqual(sqlite.prepare("SELECT * FROM trees WHERE id=?").get(mixed.body.id),oldMixed);
  const repeat=await make("preview");
  assert.equal(repeat.status,200,JSON.stringify(repeat.body));
  assert.deepEqual(repeat.body.groups.map(x=>[x.existing,x.added,x.skipped]),[[true,0,1],[true,0,1]]);
  assert.notEqual((await make("commit",{token:repeat.body.token})).status,200);
  assert.equal(count("trees"),3);
  assert.equal(Object.keys((await request(prefs,"GET",null,owner)).body.values).some(key=>key==="internal:external-source-folder"),false);
});
test("source library append preserves IDs and fails closed on stale preview or another owner's token",async()=>{
  const current=(await make("preview")).body.groups[0].id;
  const before=(await request(trees,"GET",null,owner,"?id="+current)).body;
  const links=[{url:"https://youtu.be/abcdefghi12",title:"Python Guide"}];
  const p=await make("preview",{links});
  assert.equal(p.status,200,JSON.stringify(p.body));
  assert.notEqual((await make("commit",{links,token:p.body.token},other)).status,200);
  assert.equal((await make("commit",{links,token:p.body.token})).status,200);
  const after=(await request(trees,"GET",null,owner,"?id="+current)).body;
  assert.ok(before.nodes.every(n=>after.nodes.find(a=>a.id===n.id)));
  assert.equal(after.nodes.filter(n=>n.kind==="item").length,2);
  assert.equal((await make("commit",{links,token:p.body.token})).status,409);
});
test("source library requires explicit folder choice when names collide and creates nothing on conflict",async()=>{
  sqlite.prepare("INSERT INTO folders(id,owner,parent,name) VALUES (?, ?, NULL, ?)").run("second",otherId,"الخارج");
  sqlite.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?)").run(otherId,"library-name:folder:second",JSON.stringify({source:"الخارج",variants:{en:"External Links"}}),1);
  assert.notEqual((await make("preview",{},other)).status,200);
  const preview=await make("preview",{folderId:"second"},other);
  assert.equal(preview.status,200,JSON.stringify(preview.body));
  assert.equal(count("trees",otherId),0);
  assert.equal((await make("commit",{folderId:"second",token:preview.body.token},other)).status,200);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM trees WHERE owner=? AND folder='second'").get(otherId).n,2);
});
test("source library creates a localized folder only on confirmation and groups generic host aliases",async()=>{
  const cookie=(await request(auth,"POST",{action:"register",email:"third@example.test",password:"user-one-test-password"})).cookie;
  const id=sqlite.prepare("select id from users where email=?").get("third@example.test").id;
  const links=[{url:"https://www.example.org/page",source:"forged"},{url:"https://example.org/another"}];
  const preview=await make("preview",{links},cookie);
  assert.equal(preview.status,200,JSON.stringify(preview.body));
  assert.equal(preview.body.groups.length,1);assert.equal(preview.body.groups[0].source,"example.org");assert.equal(count("folders",id),0);
  assert.equal((await make("commit",{links,token:preview.body.token},cookie)).status,200);
  assert.equal(count("folders",id),1);assert.equal(count("trees",id),1);
  const library=(await request(space,"GET",null,cookie)).body;
  assert.equal(library.folders[0].localizedName.variants.de,"Externe Links");
  assert.equal(library.folders[0].localizedName.variants.en,"External Links");
});

test("Google metadata selection previews and appends privately without merging homonymous folders or altering previous items",async()=>{
 const {googleSelectedLinks}=await import('../src/infrastructure/external-sources/google-snapshot.ts');
 const cookie=(await request(auth,'POST',{action:'register',email:'google-owner@example.test',password:'user-one-test-password'})).cookie;
 const id=sqlite.prepare('select id from users where email=?').get('google-owner@example.test').id;
 const folder=(id,name)=>({id,name,folder:true,url:'https://drive.google.com/drive/folders/'+id});
 const file=(id,name,parentId)=>({id,name,parentId,url:'https://drive.google.com/open?id='+id});
 const drive=[folder('fold1','Projects'),folder('fold2','Projects'),file('file1','Report','fold1'),file('file2','Report','fold2'),file('excluded','Unselected','fold1')];
 const links=googleSelectedLinks('drive',drive,new Set(['file1','file2']));
 const args={links,classify:false,privateOnly:true};
 const p=await make('preview',args,cookie);
 assert.equal(p.status,200,JSON.stringify(p.body));assert.equal(count('trees',id),0);assert.equal(count('folders',id),0);
 const group=p.body.groups[0];assert.equal(group.source,'Google Drive');assert.equal(group.added,2);assert.deepEqual(group.folderPaths,['Projects','Projects']);
 assert.equal((await make('commit',{...args,token:p.body.token},cookie)).status,200);
 const before=(await request(trees,'GET',null,cookie,'?id='+group.id)).body;
 assert.equal(before.visibility,'private');assert.equal(before.nodes.length,2);
 assert.ok(before.nodes.every(n=>n.kind==='item'&&n.parentId===null&&n.props.find(p=>p.id==='external-source-folder-path')?.value==='Projects'));
 assert.deepEqual(before.nodes.map(n=>n.props.find(p=>p.id==='external-source-url')?.value),[drive[2].url,drive[3].url]);
 const repeat=await make('preview',args,cookie);assert.equal(repeat.body.groups[0].added,0);assert.equal(repeat.body.groups[0].skipped,2);
 const newLinks=googleSelectedLinks('drive',[file('new','Other file','unseen')],new Set(['new']));
 const addition=await make('preview',{links:newLinks,classify:false,privateOnly:true},cookie);assert.equal(addition.status,200);
 sqlite.prepare("INSERT INTO permission_groups(id,owner_id,name) SELECT 'shared-drive-fixture',owner,'Shared drive' FROM trees WHERE id=?").run(group.id);
 sqlite.exec("INSERT INTO permission_group_members VALUES('shared-drive-fixture','future@example.test')");
 sqlite.prepare("INSERT INTO permission_group_trees(group_id,tree_id,whole_role,scope_mode) VALUES ('shared-drive-fixture',?,'read','whole')").run(group.id);
 assert.notEqual((await make('commit',{links:newLinks,classify:false,privateOnly:true,token:addition.body.token},cookie)).status,200);
 assert.notEqual((await make('preview',{links:newLinks,classify:false,privateOnly:true},cookie)).status,200);
 assert.equal((await request(trees,'GET',null,cookie,'?id='+group.id)).body.nodes.length,2);
 sqlite.exec("DELETE FROM permission_groups WHERE id='shared-drive-fixture'");
 const fresh=await make('preview',{links:newLinks,classify:false,privateOnly:true},cookie);
 assert.equal((await make('commit',{links:newLinks,classify:false,privateOnly:true,token:fresh.body.token},cookie)).status,200);
 const after=(await request(trees,'GET',null,cookie,'?id='+group.id)).body;
 assert.equal(after.nodes.length,3);for(const n of before.nodes)assert.deepEqual(after.nodes.find(x=>x.id===n.id),n);
});

test("Public metadata endpoint fails closed without separate explicit readiness",async()=>{
 const route=await import("../app/api/external-sources/route.ts");
 const originalFetch=globalThis.fetch;
 const env=globalThis.__env;
 const prior=env.PUBLIC_LINK_METADATA_COMPLIANCE_READY;
 const priorGoogle=env.GOOGLE_SOURCE_COMPLIANCE_READY;
 let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error("unexpected provider request");};
 try{
  env.GOOGLE_SOURCE_COMPLIANCE_READY="true";
  const urls=["https://www.youtube.com/watch?v=abcdefghijk","https://www.tiktok.com/@example/video/123456789012345"];
  for(const flag of [undefined,false,true,"false","1","TRUE"]){
   if(flag===undefined)delete env.PUBLIC_LINK_METADATA_COMPLIANCE_READY;else env.PUBLIC_LINK_METADATA_COMPLIANCE_READY=flag;
   assert.equal((await request(route,"POST",{urls},owner)).status,503);
  }
  assert.equal((await request(route,"POST",{urls},"")).status,401);
  assert.equal(calls,0);
 }finally{
  globalThis.fetch=originalFetch;
  if(prior===undefined)delete env.PUBLIC_LINK_METADATA_COMPLIANCE_READY;else env.PUBLIC_LINK_METADATA_COMPLIANCE_READY=prior;
  if(priorGoogle===undefined)delete env.GOOGLE_SOURCE_COMPLIANCE_READY;else env.GOOGLE_SOURCE_COMPLIANCE_READY=priorGoogle;
 }
});
