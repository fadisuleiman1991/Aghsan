import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
registerHooks({resolve(specifier,context,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const sqlite=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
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
let r=await request(auth,'POST',{action:'login',email:'admin@example.test',password:'temporary-admin-test-password'});assert.equal(r.status,200);assert.equal(r.body.user.must_change,1);const adminInitial=r.cookie;
r=await request(trees,'POST',{name:'Blocked',type:'content',nodes:[]},adminInitial);assert.equal(r.status,401);
r=await request(auth,'POST',{action:'password',currentPassword:'temporary-admin-test-password',password:'new-admin-test-password'},adminInitial);assert.equal(r.status,200);const admin=r.cookie;
r=await request(auth,'GET',null,adminInitial);assert.equal(r.body.user,null);
r=await request(auth,'POST',{action:'register',email:'empty-name@example.test',password:'user-one-test-password',displayName:'  '});
assert.equal(r.status,400);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM users WHERE email='empty-name@example.test'").get().n,0);
r=await request(auth,'POST',{action:'register',email:'named-user@example.test',password:'user-one-test-password',displayName:'  اسم تجريبي  '});assert.equal(r.status,200);const namedUser=r.cookie;
const initialProfile=await request(await import('../app/api/preferences/route.ts'),'GET',null,namedUser);
assert.deepEqual(initialProfile.body.values['account:displayProfile'],{primaryName:'اسم تجريبي',arabicName:'',followLanguage:false});
r=await request(auth,'POST',{action:'register',email:'user1@example.test',password:'user-one-test-password'});assert.equal(r.status,200);const user1=r.cookie;

r=await request(auth,'POST',{action:'register',email:'user2@example.test',password:'user-two-test-password'});assert.equal(r.status,200);const user2=r.cookie;
const customType = {action:'type',name:'  Project  ',icon:'P',semantics:'tasks',nameVariants:{de:' Projekt ',ar:'مشروع'}};
r=await request(space,'POST',customType,user1);
assert.equal(r.status,200);const customTypeId=r.body.id;
const storedTypes=await request(space,'GET',null,user1);
const savedCustomType=storedTypes.body.types.find(type=>type.id===customTypeId);
assert.deepEqual(savedCustomType.localizedName,{source:'Project',variants:{de:'Projekt',ar:'مشروع'}});
const {displayTreeTypeName}=await import('../src/domain/trees/model.ts');
assert.equal(displayTreeTypeName(savedCustomType,'de',value=>value),'Projekt');
assert.equal(displayTreeTypeName(savedCustomType,'fr',value=>value),'Project');
assert.equal((await request(space,'GET',null,user2)).body.types.some(type=>type.id===customTypeId),false);
assert.equal((await request(space,'POST',{...customType,name:'Invalid translated type',nameVariants:{de:7}},user1)).status,400);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM tree_types WHERE name='Invalid translated type'").get().n,0);
console.log('PASS custom type localized name: stored atomically, shown by language, owner-scoped, rejected invalid payload');
const node=(id,parentId,kind='item')=>({id,parentId,kind,name:id,color:'#73dcc5',image:'',description:'',props:[],order:0});

const auditId=(await request(trees,'POST',{name:'Audit fixture',type:'content',nodes:[
  {...node('tracked',null),_audit:{createdAt:1,createdBy:{primaryName:'Forged'}}},
  node('unchanged',null),
]},namedUser)).body.id;
let auditTree=(await request(trees,'GET',null,namedUser,'?id='+auditId)).body;
const created=auditTree.nodeAudit.tracked;
assert(created.createdAt > 1);
assert.deepEqual(created.createdBy,{primaryName:'اسم تجريبي'});
assert.equal(created.updatedAt,undefined);
assert(auditTree.nodes.every(n=>!('_audit' in n)));
const auditRecord=sqlite.prepare('SELECT * FROM trees WHERE id=?').get(auditId);
assert(!(JSON.stringify(await server.readNodes(auditRecord))).includes('اسم تجريبي'));
assert.deepEqual((await server.readTreeNodeAudit(auditRecord)).tracked,created);

const firstVersion=auditTree.version;
let auditSaved=await request(trees,'PUT',{...auditTree,nodes:auditTree.nodes.map(n=>n.id==='tracked'?{...n,name:'Edited',_audit:{updatedAt:1,updatedBy:{primaryName:'Forged'}}}:n)},namedUser);
assert.equal(auditSaved.status,200);
assert.equal(auditSaved.body.nodeAudit.tracked.createdAt,created.createdAt);
assert(auditSaved.body.nodeAudit.tracked.updatedAt>=created.createdAt);
assert.deepEqual(auditSaved.body.nodeAudit.tracked.updatedBy,created.createdBy);
assert.equal(auditSaved.body.nodeAudit.unchanged.updatedAt,undefined);
auditTree=(await request(trees,'GET',null,namedUser,'?id='+auditId)).body;
assert.equal(auditTree.version,firstVersion+1);
const noChange=await request(trees,'PUT',auditTree,namedUser);
assert.deepEqual(noChange.body.nodeAudit,auditSaved.body.nodeAudit);
const legacy=sqlite.prepare('SELECT owner FROM trees WHERE id=?').get(auditId).owner;
sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,updated) VALUES ('old-audit-fixture',?,'Legacy audit','content',?,1)").run(legacy,JSON.stringify([node('old-node',null)]));
const old=(await request(trees,'GET',null,namedUser,'?id=old-audit-fixture')).body;
assert.deepEqual(old.nodeAudit,{});
const oldSave=await request(trees,'PUT',{...old,nodes:old.nodes.map(n=>({...n,name:'Now edited'}))},namedUser);
assert(!Object.hasOwn(oldSave.body.nodeAudit['old-node'],'createdAt'));
assert(oldSave.body.nodeAudit['old-node'].updatedAt>1);
assert.equal((await request(trees,'PUT',{id:auditId,action:'approve'},admin)).status,200);
for(const viewer of ['',user1,admin]){
  const publicAuditTree=(await request(trees,'GET',null,viewer,'?id='+auditId)).body;
  assert.equal(publicAuditTree.nodeAudit,undefined);
  assert(publicAuditTree.nodes.every(n=>!('_audit' in n)));
  assert(!JSON.stringify(publicAuditTree).includes('اسم تجريبي'));
}
assert.equal((await request(trees,'DELETE',{id:auditId},namedUser)).status,200);
assert.equal((await request(trees,'DELETE',{id:'old-audit-fixture'},namedUser)).status,200);

r=await request(trees,'POST',{name:'Private tree',type:'content',nodes:[node('root',null,'category'),node('leaf','root')]},user1);assert.equal(r.status,201);const id=r.body.id;
r=await request(trees,'GET',null,user2,'?id='+id);assert.equal(r.status,404);
r=await request(trees,'GET',null,'','?id='+id);assert.equal(r.status,404);
const missingTree=await request(trees,'GET',null,'','?id=missing-share-target');
assert.deepEqual(r.body,missingTree.body,'private and missing links expose the same response');
assert.deepEqual(Object.keys(r.body),['error']);
r=await request(trees,'PUT',{id,name:'stolen',nodes:[],version:1},user2);assert.equal(r.status,403);
r=await request(trees,'PUT',{id,name:'Invalid',nodes:[node('item',null),node('category','item','category')],version:1},user1);assert.equal(r.status,400);
r=await request(trees,'PUT',{id,name:'Updated',nodes:[node('root',null,'category'),node('leaf','root')],version:1},user1);assert.equal(r.status,200);
r=await request(trees,'PUT',{id,name:'Stale',nodes:[],version:1},user1);assert.equal(r.status,409);
r=await request(trees,'PUT',{id,action:'approve'},user1);assert.equal(r.status,403);
r=await request(trees,'PUT',{id,action:'requestPublic'},user1);assert.equal(r.status,200);
r=await request(trees,'GET',null,admin,'?id='+id);assert.equal(r.status,200);
r=await request(trees,'PUT',{id,action:'approve'},admin);assert.equal(r.status,200);
r=await request(trees,'GET',null,'','?id='+id);assert.equal(r.status,200);const version=r.body.version;
const shortcutSource = await request(trees,'POST',{name:'Shortcut split fixture',type:'content',nodes:[
  node('r',null,'category'), node('internal','r'), {...node('link','r'), shortcutTo:'internal'},
]},user1);
assert.equal(shortcutSource.status,201);
const shortcutId=shortcutSource.body.id;
const refuseShortcut=await request(trees,'PUT',{id:shortcutId,action:'detach',nodeId:'link',version:1},user1);
assert.equal(refuseShortcut.status,400);
const unmodifiedShortcutSource=await request(trees,'GET',null,user1,'?id='+shortcutId);
assert.equal(unmodifiedShortcutSource.body.version,1);
assert.equal(unmodifiedShortcutSource.body.nodes.find(n=>n.id==='link').shortcutTo,'internal');
const linkedDetach=await request(trees,'PUT',{id:shortcutId,action:'detach',nodeId:'r',version:1},user1);
assert.equal(linkedDetach.status,200);
const linkedDestination=await request(trees,'GET',null,user1,'?id='+linkedDetach.body.id);
assert.equal(linkedDestination.body.nodes.find(n=>n.id==='link').shortcutTo,'internal');
assert.equal((await request(trees,'DELETE',{id:linkedDetach.body.id},user1)).status,200);
assert.equal((await request(trees,'DELETE',{id:shortcutId},user1)).status,200);
r=await request(trees,'PUT',{id,action:'detach',nodeId:'leaf',version},user1);assert.equal(r.status,200);const detached=r.body.id;
r=await request(trees,'GET',null,user1,'?id='+detached);assert.equal(r.body.nodes[0].parentId,null);assert.equal(r.body.visibility,'private');
r=await request(trees,'GET',null,user1,'?id='+id);assert.equal(r.body.nodes.length,1);
r=await request(space,'POST',{action:'folder',name:'Folder'},user1);assert.equal(r.status,200);const folder=r.body.id;
r=await request(trees,'POST',{name:'Wrong folder',folder,type:'content',nodes:[]},user2);assert.equal(r.status,400);
r=await request(trees,'POST',{name:'Destination',type:'content',nodes:[]},user1);const destination=r.body.id;
r=await request(trees,'GET',null,user1,'?id='+id);const sourceVersion=r.body.version;
r=await request(trees,'PUT',{id:destination,version:1,action:'transfer',sourceId:id,sourceVersion,nodeId:'root',parentId:null},user1);assert.equal(r.status,200);
r=await request(trees,'GET',null,user1,'?id='+destination);assert.equal(r.body.nodes.length,1);assert.notEqual(r.body.nodes[0].id,'root');
r=await request(trees,'GET',null,user1,'?id='+id);assert.equal(r.body.nodes.length,0);
r=await request(trees,'DELETE',{id},user2);assert.equal(r.status,403);
const {initialQuizNodes}=await import('../src/domain/trees/quiz-example.ts');
const {baseTypes}=await import('../src/domain/trees/model.ts');
const {translateText}=await import('../src/shared/i18n/i18n.ts');
const seed=initialQuizNodes(true,'quiz',baseTypes,(key,...values)=>translateText(key,'de',...values));
r=await request(trees,'POST',{name:'Quiz example',type:'quiz',folder,nodes:seed},user1);
assert.equal(r.status,201);const quizExampleId=r.body.id;
r=await request(trees,'GET',null,user1,'?id='+quizExampleId);
assert.equal(r.body.visibility,'private');
assert.equal(r.body.folder,folder);
assert.equal(r.body.nodes.filter(n=>n.kind==='item'&&n.quiz).length,18);
assert.equal(r.body.nodes.filter(n=>n.kind==='category'&&n.quizPassMinimum===3).length,2);
assert.equal(r.body.nodes.find(n=>n.quiz?.correct==='0,3').quiz.kind,'choice');
r=await request(trees,'DELETE',{id:quizExampleId},user1);
assert.equal(r.status,200);
console.log('PASS private quiz example creation: persisted eighteen questions, localized data, multi-select and category targets');
const {initialTreeExample}=await import('../src/domain/trees/tree-example.ts');
const {messages:exampleMessages}=await import('../src/shared/i18n/translations.ts');
for(const type of ['content','tasks','knowledge','properties']){
  const payload=initialTreeExample(true,type,baseTypes,(key,...values)=>translateText(key,'de',...values));
  assert.equal(payload.nodes.length,20);
  r=await request(trees,'POST',{name:type+' example',type,folder,...payload},user1);
  assert.equal(r.status,201,JSON.stringify(r.body));const exampleId=r.body.id;
  r=await request(trees,'GET',null,user1,'?id='+exampleId);
  assert.equal(r.body.visibility,'private');
  assert.equal(r.body.type,type);
  assert.equal(r.body.nodes.length,payload.nodes.length);
  if (type === 'content') {
    const { readFileSync } = await import('node:fs');
    const { normalizeImage } = await import('../src/features/import/import-mapping.ts');
    const itinerary = r.body.nodes.find(node => node.name === translateText(
      exampleMessages.examplePlan, 'de'));
    const slides = r.body.nodes.filter(node => node.parentId === itinerary.id);
    assert.equal(slides.length, 9);
    assert.deepEqual(slides.map(slide => slide.order), Array.from({length: 9}, (_, index) => index));
    assert.equal(new Set(slides.map(slide => slide.image)).size, 9);
    for (const slide of slides) {
      assert.equal(slide.kind, 'item');
      assert.ok(slide.description);
      const asset = readFileSync(new URL('../public' + slide.image, import.meta.url));
      assert.equal(asset.subarray(8, 12).toString(), 'WEBP');
      assert.equal(normalizeImage('https://example.test' + slide.image, 'https://example.test'), slide.image);
      assert.equal(normalizeImage('https://foreign.test' + slide.image, 'https://example.test'), '');
    }
    const invalid = await request(trees, 'POST', { name:'Invalid media', type, nodes:
      payload.nodes.map((node, index) => index === 0
        ? {...node, image:'/examples/day-trip-v1/not-an-example.webp'} : node) }, user1);
    assert.equal(invalid.status, 400, 'bundled illustrations do not authorize any other image URL');
    assert.deepEqual(initialTreeExample(false, type, baseTypes, String).nodes, []);
  }
  if(type==='tasks')assert(r.body.nodes.some(n=>n.status==='blocked'));
  if(type==='properties'){
    assert.equal(r.body.nodes[0].props.find(p=>p.id==='example-quantity').value,'131');
    assert.equal(r.body.propertyDefinitions.find(p=>p.id==='example-storage').type,'select');
  }
  r=await request(trees,'GET',null,user2,'?id='+exampleId);assert.equal(r.status,404);
  r=await request(trees,'DELETE',{id:exampleId},user1);assert.equal(r.status,200);
}
console.log('PASS new tree examples persist privately across supported tree types');
{
  const { treeCreationExample } = await import('../src/domain/trees/tree-example.ts');
  const { baseTypes, flatten } = await import('../src/domain/trees/model.ts');
  const { translateText } = await import('../src/shared/i18n/i18n.ts');
  const t = (message, ...args) => translateText(message, 'en', args);
  const options = { nodes: 1000, depth: 8, properties: 20, relations: 235, shortcuts: 180, valueType: 'mixed' };
  const generated = treeCreationExample(true, 'tasks', baseTypes, t, options);
  r = await request(trees, 'POST', { name: 'Large configurable sample', type: 'tasks', ...generated }, user1);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const id = r.body.id;
  r = await request(trees, 'GET', null, user1, '?id=' + id);
  assert.equal(r.status, 200);
  assert.equal(r.body.nodes.length, options.nodes);
  assert.equal(r.body.nodes.filter(n => n.shortcutTo).length, options.shortcuts);
  assert.equal(r.body.nodes.filter(n => n.relationTypeId).length, options.relations);
  assert.equal(Math.max(...flatten(r.body.nodes).map(row => row.depth)) + 1, options.depth);
  assert.equal(r.body.propertyDefinitions.length, options.properties);
  assert.equal(r.body.relationTypes.length, 3);
  assert.equal((await request(trees, 'GET', null, user2, '?id=' + id)).status, 404);
  assert.equal((await request(trees, 'DELETE', { id }, user1)).status, 200);
}
console.log('PASS configurable 1,000-node sample persists with its properties, links and shortcuts');

const imageMediaId = crypto.randomUUID(), pdfMediaId = crypto.randomUUID(), unknownMediaId = crypto.randomUUID();
const addMedia = sqlite.prepare("INSERT INTO media(id,owner,mime) VALUES (?,?,?)");
addMedia.run(imageMediaId,"owner-only-fixture","image/png");
addMedia.run(pdfMediaId,"owner-only-fixture","application/pdf");
const mediaLink = id => "/api/media?id=" + id;
r = await request(trees,'POST',{name:'Image hints',type:'content',nodes:[imageMediaId, pdfMediaId, unknownMediaId]
  .map((id, i) => ({...seed.find(node => node.kind === 'item'), id: 'media-' + i, parentId:null, image:mediaLink(id)}))},user1);
assert.equal(r.status,201);
const mediaTreeId = r.body.id;
r = await request(trees,'GET',null,user1,'?id='+mediaTreeId);
assert.deepEqual(r.body.imageAttachments,{[mediaLink(imageMediaId)]:true},'only recognized image references get immediate-render hints');
r = await request(trees,'GET',null,user2,'?id='+mediaTreeId);
assert.equal(r.status,404);
assert.equal(r.body.imageAttachments,undefined);
r = await request(trees,'DELETE',{id:mediaTreeId},user1);
assert.equal(r.status,200);
r=await request(auth,'POST',{action:'logout'},user1);assert.equal(r.status,200);
r=await request(auth,'GET',null,user1);assert.equal(r.body.user,null);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name='names'").get().n,0);
console.log('PASS API: accounts, mandatory password change, session revocation, private tree isolation, write authorization, optimistic locking, publish approval, atomic detach and cross-tree transfer, folder isolation, logout, old-table removal');
// Upgrade tests use only the disposable in-memory database and mocked delivery.
const accounts=await import('../app/api/account/route.ts');
const assistant=await import('../app/api/assistant/route.ts');
let delivered=[];const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');delivered.push(JSON.parse(options.body));return new Response(JSON.stringify({id:'test-delivery'}),{status:200})};
globalThis.__env.MAIL_API_KEY='test-only-mail-key';globalThis.__env.MAIL_FROM='noreply@example.test';
r=await request(auth,'POST',{action:'login',email:'user1@example.test',password:'user-one-test-password'});const activeUser1=r.cookie;
r=await request(accounts,'POST',{action:'sendVerification',language:'en'},activeUser1);assert.equal(r.status,200);assert.equal(delivered.length,1);
const verify=delivered[0].text.match(/#verify=([a-f0-9]{64})/)[1];assert.equal(sqlite.prepare('SELECT * FROM account_tokens WHERE token=?').get(verify),undefined);
r=await request(accounts,'POST',{action:'verify',token:verify});assert.equal(r.status,200);
r=await request(auth,'GET',null,activeUser1);assert.equal(r.body.user.email_verified,1);
r=await request(accounts,'POST',{action:'verify',token:verify});assert.equal(r.status,410);
r=await request(accounts,'POST',{action:'forgotPassword',email:'user1@example.test',language:'de'});assert.equal(r.status,200);const expired=delivered.at(-1).text.match(/#reset=([a-f0-9]{64})/)[1];
sqlite.prepare("UPDATE account_tokens SET expires=0 WHERE purpose='reset'").run();
r=await request(accounts,'POST',{action:'reset',token:expired,password:'replacement-user-one-password'});assert.equal(r.status,410);
r=await request(accounts,'POST',{action:'forgotPassword',email:'user1@example.test'});assert.equal(r.status,200);const reset=delivered.at(-1).text.match(/#reset=([a-f0-9]{64})/)[1];
r=await request(accounts,'POST',{action:'reset',token:reset,password:'replacement-user-one-password'});assert.equal(r.status,200);
r=await request(auth,'GET',null,activeUser1);assert.equal(r.body.user,null);
r=await request(accounts,'POST',{action:'reset',token:reset,password:'another-replacement-password'});assert.equal(r.status,410);
r=await request(auth,'POST',{action:'login',email:'user1@example.test',password:'user-one-test-password'});assert.equal(r.status,401);
r=await request(auth,'POST',{action:'login',email:'user1@example.test',password:'replacement-user-one-password'});assert.equal(r.status,200);const upgradedUser=r.cookie;
delete globalThis.__env.MAIL_API_KEY;
r=await request(accounts,'POST',{action:'forgotPassword',email:'user1@example.test'});assert.equal(r.status,200);assert.equal(delivered.length,3,'no email is attempted without a configured provider');
const large=Array.from({length:12000},(_,i)=>({...node('n'+i,null),name:'عقدة متعددة اللغات '+i,description:'نص عربي آمن UTF-8'}));
r=await request(trees,'POST',{name:'Large synthetic test',type:'content',nodes:large},upgradedUser);assert.equal(r.status,201);const largeId=r.body.id;
const saved=sqlite.prepare('SELECT data FROM trees WHERE id=?').get(largeId);assert.ok(saved.data.startsWith('@chunks:'));assert.ok(sqlite.prepare('SELECT count(*) AS n FROM tree_chunks WHERE tree_id=?').get(largeId).n>1);
r=await request(trees,'GET',null,upgradedUser,'?id='+largeId);assert.equal(r.body.nodes.length,12000);assert.equal(r.body.nodes.at(-1).name,'عقدة متعددة اللغات 11999');
r=await request(assistant,'POST',{treeId:largeId,message:'add item "New item"',mode:'commands',nodes:[]},user2);assert.equal(r.status,403);
r=await request(assistant,'POST',{treeId:largeId,message:'add item "New item"',mode:'commands',nodes:[],language:'en'},upgradedUser);assert.equal(r.status,200);assert.equal(r.body.plan.operations[0].name,'New item');
r=await request(assistant,'POST',{treeId:largeId,message:'add item "New item"',mode:'ai',nodes:[]},upgradedUser);assert.equal(r.status,503);
globalThis.fetch=originalFetch;
console.log('PASS upgrades: hashed one-use email tokens, delivery adapter, expiry/replay rejection, password reset and session revocation, unconfigured-service behavior, 12000-node UTF-8 chunk round trip, chatbot ownership and plan validation');
// Shared typed definitions are tree-owned; nodes can supply values but cannot define fields.
const definitions=[{id:'cost',name:'Cost',type:'number',options:[],children:[]},{id:'state',name:'State',type:'select',options:['Open','Closed'],children:[]},{id:'details',name:'Details',type:'tree',options:[],children:[{id:'weight',name:'Weight',type:'number',options:[],children:[]}]}];
const canonicalDefs=definitions.map(d=>d.type==='tree'?{...d,type:'text'}:d);
const typedNode={...node('typed-root',null,'category'),props:[{id:'cost',name:'Cost',value:'10.5',children:[]},{id:'state',name:'State',value:'Open',children:[]},{id:'details',name:'Details',value:'Parent value',children:[{id:'weight',name:'Weight',value:'0',children:[]}]}]};
r=await request(trees,'POST',{name:'Typed',type:'content',propertyDefinitions:definitions,nodes:[typedNode]},upgradedUser);assert.equal(r.status,201);const typedId=r.body.id;
r=await request(trees,'GET',null,upgradedUser,'?id='+typedId);assert.deepEqual(r.body.propertyDefinitions,canonicalDefs);assert.equal(r.body.nodes[0].props[2].value,"Parent value");assert.equal(r.body.nodes[0].props[2].children[0].value,'0');
for(const value of ['not-a-number','Infinity']){r=await request(trees,'POST',{name:'Bad',type:'content',propertyDefinitions:definitions,nodes:[{...typedNode,props:[{id:'cost',name:'Cost',value,children:[]}]}]},upgradedUser);assert.equal(r.status,400);}
r=await request(trees,'POST',{name:'Bad enum',type:'content',propertyDefinitions:definitions,nodes:[{...typedNode,props:[{id:'state',name:'State',value:'Other',children:[]}]}]},upgradedUser);assert.equal(r.status,400);
r=await request(trees,'POST',{name:'Unknown field',type:'content',propertyDefinitions:definitions,nodes:[{...typedNode,props:[{id:'unknown',name:'Unknown',value:'x',children:[]}]}]},upgradedUser);assert.equal(r.status,400);
r=await request(trees,'POST',{name:'Missing choices',type:'content',propertyDefinitions:[{...definitions[1],options:[]}],nodes:[]},upgradedUser);assert.equal(r.status,400);
const renamed=definitions.map(d=>d.id==='cost'?{...d,name:'Price'}:d);
r=await request(trees,'PUT',{id:typedId,name:'Typed',version:1,nodes:[typedNode],propertyDefinitions:renamed},upgradedUser);assert.equal(r.status,200);
r=await request(trees,'GET',null,upgradedUser,'?id='+typedId);assert.equal(r.body.nodes[0].props[0].name,'Price');assert.equal(r.body.nodes[0].props[0].value,'10.5');
r=await request(trees,'PUT',{id:typedId,action:'detach',nodeId:'typed-root',version:2},upgradedUser);assert.equal(r.status,200);const typedDetached=r.body.id;
r=await request(trees,'GET',null,upgradedUser,'?id='+typedDetached);assert.deepEqual(r.body.propertyDefinitions,renamed.map(d=>d.type==="tree"?{...d,type:"text"}:d));
r=await request(trees,'POST',{name:'Typed transfer target',type:'content',propertyDefinitions:[],nodes:[]},upgradedUser);const target=r.body.id;
r=await request(trees,'PUT',{id:target,version:1,action:'transfer',sourceId:typedDetached,sourceVersion:1,nodeId:'typed-root',parentId:null},upgradedUser);assert.equal(r.status,200);
r=await request(trees,'GET',null,upgradedUser,'?id='+target);assert.equal(r.body.propertyDefinitions[0].name,'Price');assert.equal(r.body.propertyDefinitions[0].type,'number');assert.equal(r.body.nodes[0].props[0].id,r.body.propertyDefinitions[0].id);assert.equal(r.body.nodes[0].props[0].value,'10.5');
// Older inline data is exposed with a shared schema, without writing or dropping nested values.
const legacyNodes=[{...node('old-a',null),props:[{id:'random-old',name:'Old',value:'one',children:[]}]},{...node('old-b',null),props:[{id:'other-old',name:'Old',value:'two',children:[]}]}];
sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,updated) VALUES ('old-inline',?,'Legacy','content',?,1)").run(r.body.owner,JSON.stringify(legacyNodes));
r=await request(trees,'GET',null,upgradedUser,'?id=old-inline');assert.equal(r.status,200);assert.equal(r.body.propertyDefinitions.length,1);assert.equal(r.body.nodes[0].props[0].id,r.body.nodes[1].props[0].id);assert.equal(r.body.nodes[1].props[0].value,'two');assert.equal(sqlite.prepare("SELECT property_schema FROM trees WHERE id='old-inline'").get().property_schema,null);
console.log('PASS tree schemas: typed persistence, finite numeric values, allowed choices, unknown-field rejection, shared rename without value loss, detach/transfer schema preservation, lazy legacy conversion');
// Library folders: ordered hierarchy, colors, atomic optimistic edits, and non-destructive removal.
async function folderCommand(body,cookie=upgradedUser){const snapshot=await request(space,'GET',null,cookie);return request(space,'POST',{...body,libraryVersion:snapshot.body.folderRevision},cookie);}
r=await folderCommand({action:'folder',name:'Red root',color:'#cc3344',parent:null});assert.equal(r.status,200);const redFolder=r.body.id;
r=await folderCommand({action:'folder',name:'Blue child',color:'#3344cc',parent:redFolder});const blueFolder=r.body.id;
r=await folderCommand({action:'folder',name:'Nested child',color:'#44cc66',parent:blueFolder});const nestedFolder=r.body.id;
r=await folderCommand({action:'folder',name:'Last root',color:'#8877aa',parent:null});const lastFolder=r.body.id;
r=await request(space,'GET',null,upgradedUser);const libraryRevision=r.body.folderRevision;assert.equal(r.body.folders.find(f=>f.id===blueFolder).parent,redFolder);assert.equal(r.body.folders.find(f=>f.id===redFolder).color,'#cc3344');
r=await request(space,'POST',{action:'updateFolder',id:redFolder,name:'Cycle',color:'#cc3344',parent:nestedFolder,libraryVersion:libraryRevision},upgradedUser);assert.equal(r.status,400);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(redFolder).parent,null);
r=await request(space,'POST',{action:'reorderFolder',id:lastFolder,direction:-1,libraryVersion:libraryRevision},upgradedUser);assert.equal(r.status,200);
r=await request(space,'POST',{action:'renameFolder',id:redFolder,name:'Stale overwrite',libraryVersion:libraryRevision},upgradedUser);assert.equal(r.status,409);assert.equal(sqlite.prepare('SELECT name FROM folders WHERE id=?').get(redFolder).name,'Red root');
r=await folderCommand({action:'updateFolder',id:blueFolder,name:'Moved blue',color:'#123456',parent:null,position:0});assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(nestedFolder).parent,blueFolder);
r=await request(space,'GET',null,upgradedUser);assert.equal(r.body.folders.filter(f=>f.parent===null)[0].id,blueFolder);
r=await folderCommand({action:'updateFolder',id:blueFolder,name:'Moved back',color:'#123456',parent:redFolder,position:0});assert.equal(r.status,200);
r=await request(trees,'POST',{name:'Tree kept on folder removal',folder:redFolder,type:'content',nodes:[]},upgradedUser);assert.equal(r.status,201);const preservedTree=r.body.id;
r=await folderCommand({action:'deleteFolder',id:redFolder});assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT id FROM folders WHERE id=?').get(redFolder),undefined);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(blueFolder).parent,null);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(nestedFolder).parent,blueFolder);assert.equal(sqlite.prepare('SELECT folder FROM trees WHERE id=?').get(preservedTree).folder,null);
r=await folderCommand({action:'folder',name:'Foreign root',parent:null,color:'#ffffff'},user2);const foreignFolder=r.body.id;
r=await folderCommand({action:'updateFolder',id:foreignFolder,name:'Stolen',parent:null,color:'#000000'});assert.equal(r.status,400);assert.equal(sqlite.prepare('SELECT name FROM folders WHERE id=?').get(foreignFolder).name,'Foreign root');
r=await folderCommand({action:'updateFolder',id:blueFolder,name:'Wrong parent',parent:foreignFolder,color:'#000000'});assert.equal(r.status,400);
r=await folderCommand({action:'folder',name:'Invalid color',color:'url(evil)',parent:null});assert.equal(r.status,400);
r=await request(space,'GET',null,upgradedUser);for(const parent of new Set(r.body.folders.map(f=>f.parent))){const values=r.body.folders.filter(f=>f.parent===parent).map(f=>f.sort_order);assert.deepEqual(values,values.map((_,i)=>i));}
console.log('PASS library: nested creation, color validation, rename/move/reorder, cycle rejection, stale-write conflict, owner isolation, contiguous sibling positions, deleting a folder preserves trees and descendant folders');

r=await request(trees,'POST',{name:'Colored tree',type:'content',color:'#AABBCC',nodes:[]},upgradedUser);assert.equal(r.status,201);const coloredId=r.body.id;
r=await request(trees,'GET',null,upgradedUser,'?id='+coloredId);assert.equal(r.body.color,'#aabbcc');
r=await request(trees,'PUT',{id:coloredId,name:'Colored tree',version:1,color:'#123456',nodes:[]},user2);assert.equal(r.status,403);
r=await request(trees,'PUT',{id:coloredId,name:'Colored tree',version:1,color:'red',nodes:[]},upgradedUser);assert.equal(r.status,400);
r=await request(trees,'PUT',{id:coloredId,name:'Colored tree',version:1,color:'#123456',nodes:[]},upgradedUser);assert.equal(r.status,200);
r=await request(trees,'PUT',{id:coloredId,name:'Still colored',version:2,nodes:[]},upgradedUser);assert.equal(r.status,200);
r=await request(space,'GET',null,upgradedUser);assert.equal(r.body.trees.find(t=>t.id===coloredId).color,'#123456');
r=await request(trees,'PUT',{id:coloredId,name:'Stale color',version:1,color:'#abcdef',nodes:[]},upgradedUser);assert.equal(r.status,409);
console.log('PASS tree colors: persisted independently, included in library, retained on older-client saves, validated, owner-only and protected from stale writes');

r=await request(trees,'POST',{name:'Drag-safe tree',type:'content',nodes:[node('drag-root',null,'category'),node('drag-leaf','drag-root')]},upgradedUser);assert.equal(r.status,201);const dragTreeId=r.body.id;
const beforeMove=sqlite.prepare('SELECT * FROM trees WHERE id=?').get(dragTreeId);
r=await request(trees,'PUT',{id:dragTreeId,action:'moveFolder',folder:blueFolder,version:1},user2);assert.equal(r.status,403);
r=await request(trees,'PUT',{id:dragTreeId,action:'moveFolder',folder:foreignFolder,version:1},upgradedUser);assert.equal(r.status,400);
r=await request(trees,'PUT',{id:dragTreeId,action:'moveFolder',folder:'missing',version:1},upgradedUser);assert.equal(r.status,400);
r=await request(trees,'PUT',{id:dragTreeId,action:'moveFolder',folder:blueFolder,version:0},upgradedUser);assert.equal(r.status,409);
r=await request(trees,'PUT',{id:dragTreeId,action:'moveFolder',folder:blueFolder,version:1},upgradedUser);assert.equal(r.status,200);assert.equal(r.body.version,2);
const afterMove=sqlite.prepare('SELECT * FROM trees WHERE id=?').get(dragTreeId);
assert.equal(afterMove.folder,blueFolder);for(const field of ['data','property_schema','media_refs','name','color','visibility','owner'])assert.equal(afterMove[field],beforeMove[field],field+' must remain unchanged on a library move');
r=await request(trees,'PUT',{id:dragTreeId,action:'moveFolder',folder:null,version:2},upgradedUser);assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT folder FROM trees WHERE id=?').get(dragTreeId).folder,null);
console.log('PASS library tree moves: metadata-only owner/version-guarded folder and root moves, inaccessible/absent targets rejected, node data/schema/media/visibility preserved');

r=await request(trees,'POST',{name:'Shared source for personal organization',type:'content',folder:foreignFolder,nodes:[node('shared-root',null)]},user2);assert.equal(r.status,201);const sharedForFolder=r.body.id;
r=await request(trees,'PUT',{id:sharedForFolder,action:'approve'},admin);assert.equal(r.status,200);
const sharedBefore=sqlite.prepare('SELECT * FROM trees WHERE id=?').get(sharedForFolder);
r=await request(space,'GET',null,upgradedUser);const placementRevision=r.body.folderRevision;assert.equal(r.body.trees.find(t=>t.id===sharedForFolder).folder,null,'another owner folder never becomes a personal location');
r=await request(space,'POST',{action:'placeSharedTree',id:sharedForFolder,folder:blueFolder,libraryVersion:placementRevision},upgradedUser);assert.equal(r.status,200);
r=await request(space,'GET',null,upgradedUser);assert.equal(r.body.trees.find(t=>t.id===sharedForFolder).folder,blueFolder);
r=await request(space,'GET',null,user2);assert.equal(r.body.trees.find(t=>t.id===sharedForFolder).folder,foreignFolder);
assert.deepEqual(sqlite.prepare('SELECT * FROM trees WHERE id=?').get(sharedForFolder),sharedBefore,'personal placement cannot change the shared source or its version');
r=await request(space,'POST',{action:'placeSharedTree',id:sharedForFolder,folder:foreignFolder},upgradedUser);assert.equal(r.status,400);
r=await request(space,'POST',{action:'placeSharedTree',id:sharedForFolder,folder:null,libraryVersion:placementRevision},upgradedUser);assert.equal(r.status,409);
r=await request(trees,'POST',{name:'Private foreign source',type:'content',nodes:[]},user2);const hiddenSource=r.body.id;
r=await request(space,'POST',{action:'placeSharedTree',id:hiddenSource,folder:blueFolder},upgradedUser);assert.equal(r.status,400);
r=await request(space,'POST',{action:'placeSharedTree',id:sharedForFolder,folder:blueFolder},'');assert.equal(r.status,401);
r=await folderCommand({action:'folder',name:'Personal shared folder',parent:null,color:'#abcdef'});const personalFolder=r.body.id;
r=await request(space,'POST',{action:'placeSharedTree',id:sharedForFolder,folder:personalFolder},upgradedUser);assert.equal(r.status,200);
r=await folderCommand({action:'deleteFolder',id:personalFolder});assert.equal(r.status,200);
r=await request(space,'GET',null,upgradedUser);assert.equal(r.body.trees.find(t=>t.id===sharedForFolder).folder,null);
assert.deepEqual(sqlite.prepare('SELECT * FROM trees WHERE id=?').get(sharedForFolder),sharedBefore);
console.log('PASS personal shared placement: per-user folder mapping, source/version/ownership preservation, foreign/private/guest rejection, revision conflicts and safe folder deletion');

const prefs=await import('../app/api/preferences/route.ts');
const prefOwner=(await request(auth,'GET',null,upgradedUser)).body.user.id;
const prefOwner2=(await request(auth,'GET',null,user2)).body.user.id;
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:'account:locale',value:{language:'de',theme:'forest'}},upgradedUser)).status,200);
assert.equal((await request(prefs,'GET',null,upgradedUser)).body.values['account:locale'].language,'de');
assert.deepEqual((await request(prefs,'GET',null,user2)).body.values,{});
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:'account:locale',value:{}},user2)).status,409);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:'trees:owner',value:'hijack'},upgradedUser)).status,400);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:'account:export',value:'a'.repeat(1100000)},upgradedUser)).status,400);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:'account:locale',value:{}},'')).status,401);
const sharedFavorites='tree:'+sharedForFolder+':favorites',sharedAnswers='tree:'+sharedForFolder+':quizAnswers',sharedEffects='tree:'+sharedForFolder+':taskEffects';
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedFavorites,value:['shared-root']},upgradedUser)).status,200);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedAnswers,value:{'shared-root':'42'}},upgradedUser)).status,200);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedEffects,value:{strikeDone:false,redBlocked:true}},upgradedUser)).status,200);
const sharedExam='tree:'+sharedForFolder+':quizExam';
const examHistory={passed:2,completed:3,settings:{count:5,minimumPercent:80}};
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedExam,value:examHistory},upgradedUser)).status,200);
assert.deepEqual((await request(prefs,'GET',null,upgradedUser)).body.values[sharedExam],examHistory);
assert.equal((await request(prefs,'GET',null,user2)).body.values[sharedExam],undefined);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedExam,value:examHistory},user2)).status,409);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedExam,value:{passed:4,completed:3}},upgradedUser)).status,400);
assert.deepEqual((await request(prefs,'GET',null,upgradedUser)).body.values[sharedFavorites],['shared-root']);
assert.deepEqual((await request(prefs,'GET',null,upgradedUser)).body.values[sharedAnswers],{'shared-root':'42'});
assert.deepEqual((await request(prefs,'GET',null,user2)).body.values,{});
assert.deepEqual(sqlite.prepare('SELECT * FROM trees WHERE id=?').get(sharedForFolder),sharedBefore,'public tree personal preferences cannot mutate the shared source');
assert.equal((await request(prefs,'POST',{owner:prefOwner2,key:sharedFavorites,value:['shared-root']},upgradedUser)).status,409);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedAnswers,value:{'shared-root':42}},upgradedUser)).status,400);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedFavorites,value:{'shared-root':true}},upgradedUser)).status,400);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:sharedEffects,value:{strikeDone:false,redBlocked:'true'}},upgradedUser)).status,400);

await request(prefs,'POST',{owner:prefOwner2,key:'account:library',value:'type'},user2);
const beforeReset=sqlite.prepare('SELECT * FROM trees ORDER BY id').all();
const beforeFolders=sqlite.prepare('SELECT * FROM folders ORDER BY id').all();
await request(prefs,'POST',{owner:prefOwner,key:'tree:one_a:view',value:{view:'grid'}},upgradedUser);
await request(prefs,'POST',{owner:prefOwner,key:'tree:oneXa:view',value:{view:'slides'}},upgradedUser);
assert.equal((await request(prefs,'POST',{owner:prefOwner,action:'resetTree',treeId:'one_a'},user2)).status,409);
assert.equal((await request(prefs,'POST',{owner:prefOwner,action:'resetTree',treeId:'%'},upgradedUser)).status,400);
assert.equal((await request(prefs,'POST',{owner:prefOwner,action:'resetTree',treeId:'one_a'},upgradedUser)).status,200);
const scopedValues=(await request(prefs,'GET',null,upgradedUser)).body.values;
assert.equal(scopedValues['tree:one_a:view'],undefined);assert.equal(scopedValues['tree:oneXa:view'].view,'slides');assert.equal(scopedValues['account:locale'].language,'de');
await request(prefs,'POST',{owner:prefOwner,action:'reset'},upgradedUser);
assert.deepEqual((await request(prefs,'GET',null,upgradedUser)).body.values,{});
assert.equal((await request(prefs,'GET',null,user2)).body.values['account:library'],'type');
assert.deepEqual(sqlite.prepare('SELECT * FROM trees ORDER BY id').all(),beforeReset);
assert.deepEqual(sqlite.prepare('SELECT * FROM folders ORDER BY id').all(),beforeFolders);
console.log('PASS preferences API: account isolation, stale session-owner rejection, key/size/auth validation; reset preserves all trees/folders and other accounts');
const profileKey='account:displayProfile';
const fixtureProfile={primaryName:'Site Owner',arabicName:'صاحب الموقع',followLanguage:true};
globalThis.__env.AGS_SITE_OWNER_DISPLAY_PROFILE=JSON.stringify(fixtureProfile);
assert.deepEqual((await request(prefs,'GET',null,admin)).body.values[profileKey],fixtureProfile);
assert.equal((await request(prefs,'GET',null,user2)).body.values[profileKey],undefined);
assert.equal((await request(prefs,'GET',null,'')).body.values[profileKey],undefined);
const ownerProfile={primaryName:'  My Display Name  ',arabicName:'',followLanguage:false};
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:profileKey,value:ownerProfile},upgradedUser)).status,200);
assert.equal((await request(prefs,'POST',{owner:prefOwner,key:profileKey,value:{...ownerProfile,followLanguage:true}},upgradedUser)).status,400);
assert.equal((await request(prefs,'POST',{owner:'administrator',key:profileKey,value:ownerProfile},user2)).status,409);
assert.equal((await request(prefs,'POST',{owner:prefOwner,action:'reset'},upgradedUser)).status,200);
assert.deepEqual((await request(prefs,'GET',null,upgradedUser)).body.values[profileKey],{...ownerProfile,primaryName:'My Display Name'});
assert.equal((await request(prefs,'GET',null,user2)).body.values[profileKey],undefined);
delete globalThis.__env.AGS_SITE_OWNER_DISPLAY_PROFILE;
console.log('PASS display profile is private, validated, and preserved when resetting preferences');


// Unified library movement is atomic and never rewrites node content.
const createFolder=async(name,parent=null)=>(await folderCommand({action:'folder',name,parent,color:'#abcdef'})).body.id;
const moveParent=await createFolder('Movement parent');
const moveA=await createFolder('Movement A',moveParent),moveB=await createFolder('Movement B',moveParent),moveC=await createFolder('Movement C',moveParent);
const moveKid=await createFolder('Movement child',moveB);
r=await request(trees,'POST',{name:'Movement tree',type:'content',folder:moveB,nodes:[node('movement-node',null)]},upgradedUser);assert.equal(r.status,201);const movementTree=r.body.id;
const movementData=sqlite.prepare('SELECT data FROM trees WHERE id=?').get(movementTree).data;
async function unifiedMove(command,override={}) {
 const current=(await request(space,'GET',null,upgradedUser)).body;
 return request(space,'POST',{action:'moveLibrary',libraryVersion:current.folderRevision,treeVersions:Object.fromEntries(current.trees.map(t=>[t.id,t.version])),...command,...override},upgradedUser);
}
r=await unifiedMove({id:'folder:'+moveB,mode:'indentOnly'});assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(moveB).parent,moveA);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(moveKid).parent,moveA);assert.equal(sqlite.prepare('SELECT folder FROM trees WHERE id=?').get(movementTree).folder,moveA);assert.equal(sqlite.prepare('SELECT data FROM trees WHERE id=?').get(movementTree).data,movementData);
r=await unifiedMove({id:'folder:'+moveB,mode:'outdent'});assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(moveB).parent,moveParent);
r=await unifiedMove({id:'folder:'+moveB,parent:'folder:'+moveParent,before:'folder:'+moveC});assert.equal(r.status,200);
r=await unifiedMove({id:'tree:'+movementTree,parent:'folder:'+moveParent});assert.equal(r.status,200);
r=await unifiedMove({id:'folder:'+moveB,mode:'outdentMerge'});assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(moveB).parent,null);assert.equal(sqlite.prepare('SELECT parent FROM folders WHERE id=?').get(moveC).parent,moveB);assert.equal(sqlite.prepare('SELECT folder FROM trees WHERE id=?').get(movementTree).folder,moveB);
const movementSnapshot=sqlite.prepare('SELECT id,parent,sort_order FROM folders ORDER BY id').all();
r=await unifiedMove({id:'folder:'+moveB,parent:'folder:'+moveC});assert.equal(r.status,400);assert.deepEqual(sqlite.prepare('SELECT id,parent,sort_order FROM folders ORDER BY id').all(),movementSnapshot);
r=await unifiedMove({id:'folder:'+moveC,parent:'tree:'+movementTree});assert.equal(r.status,400);
r=await unifiedMove({id:'tree:'+movementTree,parent:null},{libraryVersion:-1});assert.equal(r.status,409);
r=await unifiedMove({id:'tree:'+movementTree,parent:null},{treeVersions:{[movementTree]:-1}});assert.equal(r.status,409);
r=await unifiedMove({id:'tree:'+movementTree,parent:null});assert.equal(r.status,200);assert.equal(r.body.treeUpdates[0].id,movementTree);
r=await unifiedMove({id:'tree:'+movementTree,parent:null,before:'tree:'+sharedForFolder});assert.equal(r.status,200);
const movedWorkspace=(await request(space,'GET',null,upgradedUser)).body;assert.equal(typeof movedWorkspace.libraryOrder[movementTree],'number');
r=await unifiedMove({id:'tree:'+movementTree,parent:'tree:'+sharedForFolder});assert.equal(r.status,400);
const sourceBeforeUnified=sqlite.prepare('SELECT * FROM trees WHERE id=?').get(sharedForFolder);
r=await unifiedMove({id:'tree:'+sharedForFolder,parent:'folder:'+moveParent});assert.equal(r.status,200);assert.deepEqual(sqlite.prepare('SELECT * FROM trees WHERE id=?').get(sharedForFolder),sourceBeforeUnified);
r=await unifiedMove({id:'tree:'+hiddenSource,parent:null});assert.equal(r.status,400);
console.log('PASS unified library API: atomic indent-only promotion, outdent and merge of folders/trees, persistent ordering, cycle/leaf/foreign rejection, stale library and tree versions, unchanged content and shared source');

// A normal tree's type changes atomically with Save; existing data survives semantic changes.
const mixedNode = {
  ...typedNode, kind: 'item', status: 'blocked',
  quiz: {points: 3, kind: 'value', prompt: 'Two plus two?', choices: [], correct: '4', correctExplanation: '2+2=4', wrongExplanation: 'Try adding again.'},
};
r=await request(trees,'POST',{name:'Tree type conversion',type:'content',folder:moveParent,color:'#123456',nodes:[mixedNode],propertyDefinitions:definitions},upgradedUser);
assert.equal(r.status,201);const typeTreeId=r.body.id;
const initialTypeTree=(await request(trees,'GET',null,upgradedUser,'?id='+typeTreeId)).body;
const convert=(type,version=1,cookie=upgradedUser)=>request(trees,'PUT',{
  id:typeTreeId,name:initialTypeTree.name,folder:initialTypeTree.folder,version,nodes:initialTypeTree.nodes,
  propertyDefinitions:initialTypeTree.propertyDefinitions,...(type===undefined?{}:{type}),
},cookie);
const hiddenType=(await request(space,'POST',{action:'type',name:'Private type from another account',semantics:'content'},user2)).body.id;
for(const value of ['missing',null,{},hiddenType]) assert.equal((await convert(value)).status,400);
assert.equal((await convert('tasks',1,user2)).status,403);
assert.equal((await convert('tasks',0)).status,409);
assert.equal((await request(trees,'GET',null,upgradedUser,'?id='+typeTreeId)).body.type,'content');
r=await convert('tasks');assert.equal(r.status,200);assert.equal(r.body.typeChanged,true);
const tasksTypeTree=(await request(trees,'GET',null,upgradedUser,'?id='+typeTreeId)).body;
assert.equal(tasksTypeTree.type,'tasks');
for(const key of ['id','name','owner','folder','color','visibility','pending','nodes','propertyDefinitions'])
  assert.deepEqual(tasksTypeTree[key],initialTypeTree[key],key+' survives changing the type');
assert.equal((await request(space,'GET',null,upgradedUser)).body.trees.find(t=>t.id===typeTreeId).type,'tasks');
r=await convert(undefined,2);assert.equal(r.status,200);assert.equal(r.body.typeChanged,false);
r=await convert('quiz',3);assert.equal(r.status,200);assert.equal(r.body.typeChanged,true);
const quizTypeTree=(await request(trees,'GET',null,upgradedUser,'?id='+typeTreeId)).body;
assert.equal(quizTypeTree.type,'quiz');
assert.deepEqual(quizTypeTree.nodes,initialTypeTree.nodes);
const ownType=(await request(space,'POST',{action:'type',name:'Custom type',semantics:'knowledge'},upgradedUser)).body.id;
assert.equal((await convert(ownType,4)).status,200);
const sharedTypeTree=(await request(trees,'POST',{name:'Public type source',type:hiddenType,nodes:[]},user2)).body.id;
assert.equal((await request(trees,'PUT',{id:sharedTypeTree,action:'approve'},admin)).status,200);
assert.equal((await convert(hiddenType,5)).status,200);
assert.equal((await request(trees,'PUT',{id:sharedTypeTree,action:'unpublish'},admin)).status,200);
assert.equal((await convert(hiddenType,6)).status,200,'an unavailable type is retained on an unchanged save');
console.log('PASS tree-type conversion: authorized, revision-guarded changes; owned/public types allowed; inaccessible types rejected; task, quiz and custom data preserved');

const nameOwner = namedUser;
const variants = {en: 'Trip', de: 'Reise', 'fr-CA': 'Voyage'};
let named = await request(space, 'POST', {action:'folder', name:'رحلة', nameVariants:variants}, nameOwner);
assert.equal(named.status, 200);
const translatedFolder = named.body.id;
named = await request(trees, 'POST', {name:'رحلة', type:'content', folder:translatedFolder, nameVariants:variants}, nameOwner);
assert.equal(named.status, 201);
const translatedTree = named.body.id;
const hasNames = async () => {
  const snapshot = (await request(space, 'GET', null, nameOwner)).body;
  assert.equal(snapshot.trees.find(row => row.id === translatedTree).name, 'رحلة');
  assert.deepEqual(snapshot.trees.find(row => row.id === translatedTree).localizedName, {source:'رحلة', variants});
  assert.deepEqual(snapshot.folders.find(row => row.id === translatedFolder).localizedName, {source:'رحلة', variants});
};
await hasNames();
const translatedOwnerId = (await request(space,'GET',null,nameOwner)).body.user.id;
assert.equal((await request(prefs,'POST',{action:'reset',owner:translatedOwnerId},nameOwner)).status,200);
await hasNames();
assert.equal(Object.keys((await request(prefs,'GET',null,nameOwner)).body.values).some(key=>key.startsWith('library-name:')), false);
assert.equal((await request(trees,'POST',{name:'Bad',type:'content',nameVariants:{de:'x'.repeat(201)}},nameOwner)).status,400);
assert.equal((await request(space,'POST',{action:'folder',name:'Bad',nameVariants:{'constructor': {}}},nameOwner)).status,400);
assert.equal((await request(trees,'PUT',{id:translatedTree,action:'requestPublic'},nameOwner)).status,200);
assert.equal((await request(trees,'PUT',{id:translatedTree,action:'approve'},admin)).status,200);
const otherLibrary = (await request(space,'GET',null,user2)).body;
assert.equal(otherLibrary.trees.find(row=>row.id===translatedTree)?.localizedName,undefined);
assert.equal(otherLibrary.folders.find(row=>row.id===translatedFolder),undefined);
const {libraryName,matchesLibraryName} = await import('../src/domain/library/localized-library-name.ts');
const item = {name:'رحلة', localizedName:{source:'رحلة', variants}};
assert.equal(libraryName(item,'de'),'Reise');
assert.equal(libraryName(item,'ar'),'رحلة');
assert.equal(libraryName({...item,name:'Renamed'},'de'),'Renamed');
assert.equal(matchesLibraryName(item,'de','REISE'),true);
assert.equal(matchesLibraryName(item,'de','رحلة'),true);
const priorNameVersion = (await request(trees,'GET',null,nameOwner,'?id='+translatedTree)).body.version;
const translatedNode = { ...node('text',null), name: 'Source', description: 'Original description',
  dataTranslations: [{ source: 'Source', values: { 'fr-CA': 'Texte' } }] };
const translatedDef = { id: 'selection', name: 'Color', type: 'select', children: [], options: ['Blue'],
  dataTranslations: [{source:'Color',values:{de:'Farbe'}},{source:'Blue',values:{de:'Blau'}}] };
const newVariants = { ...variants, de: 'Ausflug' };
assert.equal((await request(trees,'PUT',{id:translatedTree,name:'رحلة',folder:translatedFolder,
  version:priorNameVersion,nodes:[translatedNode],propertyDefinitions:[translatedDef],nameVariants:newVariants},nameOwner)).status,200);
assert.equal((await request(trees,'PUT',{id:translatedTree,name:'Someone else',version:priorNameVersion,
  nodes:[],nameVariants:{de:'Stale'}},nameOwner)).status,409);
const editedTree = (await request(trees,'GET',null,nameOwner,'?id='+translatedTree)).body;
assert.deepEqual(editedTree.localizedName,{source:'رحلة',variants:newVariants});
assert.deepEqual(editedTree.nodes[0].dataTranslations,translatedNode.dataTranslations);
assert.deepEqual(editedTree.propertyDefinitions[0].dataTranslations,translatedDef.dataTranslations);
assert.equal((await request(trees,'GET',null,user2,'?id='+translatedTree)).body.localizedName,undefined);
const namedLibrary = (await request(space,'GET',null,nameOwner)).body;
assert.equal((await request(space,'POST',{action:'updateFolder',id:translatedFolder,name:'رحلة',parent:null,
  nameVariants:newVariants,libraryVersion:namedLibrary.folderRevision},nameOwner)).status,200);
assert.equal((await request(space,'POST',{action:'renameFolder',id:translatedFolder,name:'Ignored',
  nameVariants:{de:'Stale'},libraryVersion:namedLibrary.folderRevision},nameOwner)).status,409);
assert.deepEqual((await request(space,'GET',null,nameOwner)).body.folders.find(f=>f.id===translatedFolder).localizedName,
  {source:'رحلة',variants:newVariants});
assert.equal((await request(trees,'DELETE',{id:translatedTree},nameOwner)).status,200);
assert.equal((await request(space,'POST',{action:'deleteFolder',id:translatedFolder},nameOwner)).status,200);
assert.equal(sqlite.prepare("SELECT count(*) AS n FROM user_preferences WHERE key IN (?,?)")
  .get('library-name:tree:'+translatedTree,'library-name:folder:'+translatedFolder).n,0);
console.log('PASS translated library names: validation, ownership, language fallback, preservation and cleanup');

const extraStageId = 'stage-21c3830e-8281-4667-a364-bac0d532bcb9';
const taskStages = {labels: {todo:'Backlog'}, before:[{id:extraStageId,name:'Plan'}], after:[]};
r=await request(trees,'POST',{name:'Board',type:'tasks',nodes:[{...node('plan',null),kind:'item',status:'inProgress',taskStageId:extraStageId}],taskStages},nameOwner);
assert.equal(r.status,201,JSON.stringify(r.body));
const boardId=r.body.id;
const readBoard=async()=>await request(trees,'GET',null,nameOwner,'?id='+boardId);
let board=(await readBoard()).body;
assert.deepEqual(board.taskStages,taskStages);
assert.equal(board.nodes[0].taskStageId,extraStageId);
assert.equal((await request(trees,'PUT',{id:boardId,version:board.version,name:'Board',nodes:board.nodes,
  taskStages:{...taskStages,after:taskStages.before}},nameOwner)).status,400);
const renamedStages={...taskStages,labels:{...taskStages.labels,done:'Shipped'}};
assert.equal((await request(trees,'PUT',{id:boardId,version:board.version,name:'Board',nodes:board.nodes,taskStages:renamedStages},nameOwner)).status,200);
board=(await readBoard()).body;
assert.deepEqual(board.taskStages,renamedStages);
assert.equal(board.nodes[0].taskStageId,extraStageId);
assert.equal((await request(trees,'PUT',{id:boardId,version:board.version,name:'Board renamedStages',nodes:board.nodes},nameOwner)).status,200);
assert.deepEqual((await readBoard()).body.taskStages,renamedStages);
console.log('PASS task stage configuration is validated, saved with the tree and survives older clients');

const archiveLogin = await request(auth, 'POST', {action:'register',email:'archive-owner@example.test',password:'archive-owner-password'});
const archiveVisitorLogin = await request(auth, 'POST', {action:'register',email:'archive-visitor@example.test',password:'archive-visitor-password'});
const archiver = archiveLogin.cookie, archiveVisitor = archiveVisitorLogin.cookie;
assert.equal(archiveLogin.status,200);
assert.equal(archiveVisitorLogin.status,200);
const archiveOwner = (await request(auth,'GET',null,archiver)).body.user.id;
const archiveVersion = async cookie => (await request(space,'GET',null,cookie)).body.folderRevision;
const archiveItem = async (cookie, kind, id, archived, currentVersion) =>
  request(space,'POST',{action:'archiveLibraryItem',kind,id,archived,libraryVersion:currentVersion ?? await archiveVersion(cookie)},cookie);
const archivedFolderResult = await request(space,'POST',{action:'folder',name:'Archive test folder',libraryVersion:await archiveVersion(archiver)},archiver);
assert.ok([200,201].includes(archivedFolderResult.status), JSON.stringify(archivedFolderResult.body));
const archivedFolder = archivedFolderResult.body.id;
const libraryArchiveTree = await request(trees,'POST',{name:'Archive test tree',type:'content',folder:archivedFolder},archiver);
assert.equal(libraryArchiveTree.status,201);
const archiveTreeId = libraryArchiveTree.body.id;
sqlite.prepare("UPDATE trees SET visibility='public' WHERE id=?").run(archiveTreeId);
const archiveStart = await archiveVersion(archiver);
assert.equal((await archiveItem(archiveVisitor,'tree',archiveTreeId,true)).status,409,'cannot archive someone else’s published tree');
assert.equal((await archiveItem(archiver,'folder',archivedFolder,true,archiveStart)).status,200);
assert.equal((await archiveItem(archiver,'tree',archiveTreeId,true,archiveStart)).status,409,'stale archive action does not write');
let archiveCatalog = (await request(space,'GET',null,archiver)).body;
assert.equal(archiveCatalog.folders.find(f=>f.id===archivedFolder).archived,1);
assert.equal(archiveCatalog.trees.find(t=>t.id===archiveTreeId).archived,0,'inherited hiding does not mutate descendants');
const archiveMetaRoute = await import('../app/api/meta/route.ts');
const archiveMeta = async () => (await request(archiveMetaRoute,'GET',null,archiver)).body;
let archiveMetaState=await archiveMeta();
assert.equal(archiveMetaState.nodes.find(n=>n.id==='folder:'+archivedFolder).metaArchived,true);
assert.equal(archiveMetaState.nodes.find(n=>n.id==='tree:'+archiveTreeId).metaArchived,true);
assert.equal((await archiveItem(archiver,'tree',archiveTreeId,true)).status,200);
let publicArchivedTree=(await request(space,'GET',null,archiveVisitor)).body.trees.find(t=>t.id===archiveTreeId);
assert.equal(publicArchivedTree.visibility,'public','archive does not unpublish the item');
assert.equal(publicArchivedTree.archived,undefined,'archive state is private to the owner');
const publicArchiveRead=await request(trees,'GET',null,archiveVisitor,'?id='+archiveTreeId);
assert.equal(publicArchiveRead.status,200,'public link still works');
assert.equal(publicArchiveRead.body.archived,undefined);
assert.equal((await archiveItem(archiver,'folder',archivedFolder,false)).status,200);
archiveMetaState=await archiveMeta();
assert.equal(archiveMetaState.nodes.find(n=>n.id==='tree:'+archiveTreeId).metaArchived,true,'directly archived item stays archived after restoring folder');
assert.equal((await archiveItem(archiver,'tree',archiveTreeId,false)).status,200);
archiveMetaState=await archiveMeta();
assert.equal(archiveMetaState.nodes.find(n=>n.id==='tree:'+archiveTreeId).metaArchived,false);
assert.equal(sqlite.prepare("SELECT version FROM trees WHERE id=? AND owner=?").get(archiveTreeId,archiveOwner).version,1,'archive metadata does not change content versions');
console.log('PASS library archive: ownership, stale guard, folder inheritance, restoration and public access');

{
 const tasks=await import('../app/api/task-collaboration/route.ts');
 const permissions=await import('../app/api/tree-collaboration/route.ts');
 const meta=await import('../app/api/meta/route.ts');
 const reader=await request(auth,'POST',{action:'register',email:'collaboration-member@example.test',password:'test-group-member-password',displayName:'Reader'});
 const editor=await request(auth,'POST',{action:'register',email:'collaboration-editor@example.test',password:'test-group-editor-password',displayName:'Editor'});
 assert.equal(reader.status,200); assert.equal(editor.status,200);
 const readerId=reader.body.user.id, editorId=editor.body.user.id;
 const ownerId=sqlite.prepare("SELECT id FROM users WHERE email='named-user@example.test'").get().id;
 const {communityVisibilityKey}=await import('../src/infrastructure/cloudflare/community-settings.ts');
 const show=sqlite.prepare('INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?)');
 show.run(readerId,communityVisibilityKey,'true',Date.now());
 show.run(editorId,communityVisibilityKey,'true',Date.now());
 const made=await request(trees,'POST',{name:'Collaboration task fixture',type:'tasks',nodes:[node('work',null)]},namedUser);
 assert.equal(made.status,201);
 const treeId=made.body.id;
 const query='?treeId='+treeId;
 const grant=(id,role)=>request(permissions,'PUT',{treeId,userId:id,role},namedUser);
 assert.equal((await request(tasks,'GET',null,reader.cookie,query)).status,404);
 assert.equal((await grant(readerId,'read')).status,200);
 assert.equal((await grant(editorId,'propose')).status,200);
 assert.equal((await request(tasks,'GET',null,'',query)).status,404);
 assert.equal((await request(tasks,'GET',null,admin,query)).status,404);
 const details=(await request(tasks,'GET',null,reader.cookie,query)).body;
 assert.equal(details.canAssign,true); assert.equal(details.canEditType,false);
 assert.ok(details.candidates.some(p=>p.id===editorId));
 assert.ok(!details.candidates.some(p=>p.id===readerId));
 assert.ok(!JSON.stringify(details).includes('@example.test'));
 const given=(await request(meta,'GET',null,namedUser)).body.nodes.find(n=>n.id==='tree:'+treeId);
 assert.equal(given.metaPermissionGiven.length,2);
 const inbound=(await request(meta,'GET',null,reader.cookie)).body.nodes.find(n=>n.id==='shared:'+treeId);
 assert.equal(inbound.metaPermissionReceived[0].role,'read');
 assert.equal((await request(meta,'GET',null,admin)).body.nodes.some(n=>n.id==='shared:'+treeId),false);

 const set=(action,cookie,fields={})=>request(tasks,'POST',{action,treeId,nodeId:'work',...fields},cookie);
 const localizedName={source:'Bug',variants:{de:'Fehler',ar:'خلل'}};
 const bug=await set('saveType',namedUser,{name:'Bug',color:'#1133FF',localizedName});
 assert.equal(bug.status,200);
 assert.equal((await set('saveType',reader.cookie,{id:bug.body.id,name:'Bug',color:'#1133FF',localizedName:null})).status,404);
 assert.equal((await set('saveType',namedUser,{id:bug.body.id,name:'Bug',color:'#224488'})).status,200);
 assert.deepEqual((await request(tasks,'GET',null,reader.cookie,query)).body.types[0],
   {id:bug.body.id,name:'Bug',color:'#224488',localizedName});
 assert.equal((await set('saveType',namedUser,{id:bug.body.id,name:'Bug',color:'#224488',localizedName:{source:'Bug',variants:{de:'a'.repeat(81)}}})).status,400);
 assert.equal((await set('setType',reader.cookie,{typeId:bug.body.id})).status,404);
 assert.equal((await set('setType',namedUser,{typeId:bug.body.id})).status,200);
 assert.equal((await set('assign',reader.cookie,{assigneeId:readerId,expectedAssigneeId:null})).status,404);
 assert.equal((await set('assign',reader.cookie,{assigneeId:editorId,expectedAssigneeId:null})).status,200);
 assert.equal((await set('assign',reader.cookie,{assigneeId:ownerId,expectedAssigneeId:null})).status,409);
 assert.equal((await set('assign',reader.cookie,{assigneeId:ownerId,expectedAssigneeId:editorId})).status,200);
 assert.deepEqual((await request(tasks,'GET',null,editor.cookie,'?notices=1')).body.notices.map(n=>n.kind),['removed','assigned']);
 const inbox=(await request(tasks,'GET',null,namedUser,'?notices=1')).body.notices;
 assert.equal(inbox[0].kind,'assigned');
 await set('readNotice',reader.cookie,{id:inbox[0].id});
 assert.equal((await request(tasks,'GET',null,namedUser,'?notices=1')).body.notices[0].readAt,null);
 await set('readNotice',namedUser,{id:inbox[0].id});
 assert.ok((await request(tasks,'GET',null,namedUser,'?notices=1')).body.notices[0].readAt);
 assert.equal((await request(tasks,'GET',null,namedUser,query)).body.entries[0].typeId,bug.body.id);
 assert.equal((await grant(readerId,null)).status,200);
 assert.equal((await request(tasks,'GET',null,reader.cookie,query)).status,404);
 sqlite.prepare("UPDATE trees SET visibility='public' WHERE id=?").run(treeId);
 assert.equal((await request(trees,'GET',null,'','?id='+treeId)).status,200);
 assert.equal((await request(tasks,'GET',null,reader.cookie,query)).body.canAssign,true);
 assert.equal((await set('assign','',{assigneeId:null,expectedAssigneeId:ownerId})).status,404);
 assert.equal((await set('assign',reader.cookie,{assigneeId:null,expectedAssigneeId:ownerId})).status,200);
 assert.equal((await request(tasks,'GET',null,namedUser,'?notices=1')).body.notices[0].kind,'removed');
 const publicTree=(await request(trees,'GET',null,reader.cookie,'?id='+treeId)).body;
 assert.notEqual((await request(trees,'PUT',{...publicTree,nodes:[]},reader.cookie)).status,200);
 console.log('PASS individual permission columns; any authenticated tree reader can assign to eligible editors and both parties are notified');
}
