import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
registerHooks({resolve(specifier,context,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+f,'utf8'));
// Unrelated route fixtures represent users who have already accepted the current conduct terms.
const {termsVersion:fixtureTermsVersion}=await import("../src/shared/accounts/moderation.ts");
sqlite.exec(`CREATE TRIGGER test_fixture_accept_terms AFTER INSERT ON users BEGIN INSERT OR IGNORE INTO accepted_terms(user_id,version,accepted_at) VALUES (NEW.id,'${fixtureTermsVersion}',0); END`);
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async run(){if(/^SELECT/i.test(this.sql))return {results:sqlite.prepare(this.sql).all(...this.args),meta:{changes:0}};return {meta:{changes:Number(sqlite.prepare(this.sql).run(...this.args).changes)}}}async first(){return sqlite.prepare(this.sql).get(...this.args)||null}async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}}
let beforeBatch;
globalThis.__env={DB:{prepare(sql){return new Statement(sql)},async batch(statements){
 if(beforeBatch){const hook=beforeBatch;beforeBatch=undefined;hook();}
 sqlite.exec("BEGIN");try{const results=[];for(const stmt of statements)results.push(await stmt.run());sqlite.exec("COMMIT");return results;}catch(e){sqlite.exec("ROLLBACK");throw e;}
}},AUTH_PEPPER:'permission-test-pepper'};
const server=await import('../src/infrastructure/cloudflare/server.ts');
const route=await import('../app/api/permission-groups/route.ts');
const sources=await import('../src/application/http/external-source-library.ts');
const accounts={};
for(const [id,verified] of [['owner',1],['guest',1],['other',1],['pending',0]]){
 sqlite.prepare("INSERT INTO users(id,email,salt,hash,created,email_verified) VALUES(?,?,?,?,0,?)").run(id,id+'@example.test','salt','hash',verified);
 const token=await server.session(id);accounts[id]=token.split(';')[0];
}
sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('t','owner','Demo','content','[]',?,0)").run(JSON.stringify([{id:'salary',children:[]},{id:'title',children:[]}]));
sqlite.exec("INSERT INTO trees(id,owner,name,type,data,updated) VALUES('x','other','Secret','content','[]',0),('system-code','owner','Code','content','[]',0),('no-access','owner','Hidden tree name','content','[]',0)");
const origin='https://local.example.test';
async function req(method,actor,body,query='',headers={}){
 const r=await route[method](new Request(origin+'/api/permission-groups'+query,{method,headers:{'Content-Type':'application/json',Origin:origin,...(actor?{Cookie:accounts[actor]}:{}),...headers},body:method==='GET'?undefined:typeof body==='string'?body:JSON.stringify(body)}));
 assert.equal(r.headers.get('cache-control'),'no-store');return {status:r.status,body:await r.json()};
}
const post=(actor,body,headers)=>req('POST',actor,body,'',headers);
const get=(actor,id)=>req('GET',actor,null,id?'?groupId='+id:'');
test('real authenticated route: owner-only group administration and no incoming member roster',async()=>{
 assert.equal((await get(null)).status,401);
 const f=(await post('owner',{action:'createFolder',name:'Private folders'})).body.id;assert.ok(f);
 const a=(await post('owner',{action:'createGroup',name:'Owned group',folderId:f})).body.id;assert.ok(a);
 const b=(await post('owner',{action:'createGroup',name:'Second group'})).body.id;assert.ok(b);
 assert.equal((await post('owner',{action:'createGroup',name:'  OWNED GROUP  '})).status,409);
 assert.equal((await post('other',{action:'createGroup',name:'Owned group'})).status,200);
 const unicode=await post('owner',{action:'createGroup',name:'Namensprüfung'});assert.equal(unicode.status,200);
 assert.equal((await post('owner',{action:'createGroup',name:'NAMENSPRÜFUNG',folderId:f})).status,409);
 assert.equal((await post('owner',{action:'updateGroup',groupId:unicode.body.id,name:'Second group'})).status,409);
 const race=await Promise.all([post('owner',{action:'createGroup',name:'Race Group'}),post('owner',{action:'createGroup',name:'RACE GROUP'})]);
 assert.equal(race.filter(result=>result.status===200).length,1);
 // Simulate duplicated pre-upgrade rows: reading and editing unchanged works;
 // adding a third or renaming another group into their name does not.
 sqlite.exec("INSERT INTO permission_groups(id,owner_id,name) VALUES('legacy-name-a','owner','Legacy name'),('legacy-name-b','owner','LEGACY NAME')");
 assert.equal((await get('owner','legacy-name-a')).status,200);
 assert.equal((await post('owner',{action:'updateGroup',groupId:'legacy-name-a',name:'Legacy name'})).status,200);
 assert.equal((await post('owner',{action:'createGroup',name:'Legacy name'})).status,409);
 assert.equal((await post('owner',{action:'updateGroup',groupId:'legacy-name-b',name:'Legacy repaired'})).status,200);
 // Remove test-only groups to preserve the original roster-count contract.
 for(const row of sqlite.prepare("SELECT id FROM permission_groups WHERE id NOT IN (?,?)").all(a,b))sqlite.prepare("DELETE FROM permission_groups WHERE id=?").run(row.id);

 for(const g of [a,b]){
  assert.equal((await post('owner',{action:'addMember',groupId:g,email:'GUEST@example.test'})).status,200);
  assert.equal((await post('owner',{action:'setTreeRole',groupId:g,treeId:'t',role:'none'})).status,200);
 }
 assert.equal((await post('owner',{action:'addMember',groupId:a,email:'other@example.test'})).status,200);
 assert.equal((await post('owner',{action:'addMember',groupId:a,email:'pending@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setFieldRole',groupId:a,treeId:'t',fieldKey:'custom:salary',role:'read'})).status,200);
 assert.equal((await post('owner',{action:'setFieldRole',groupId:b,treeId:'t',fieldKey:'custom:title',role:'edit'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:a,treeId:'no-access',role:'none'})).status,200);
 assert.equal((await get('pending',a)).status,404);
 assert.equal((await get('owner',a)).body.members.length,3);
 const guest=await get('guest',a);assert.equal(guest.status,200);
 assert.deepEqual(guest.body.trees,[{treeId:'t',name:'Demo',scopeMode:'scoped'}]);
 assert.doesNotMatch(JSON.stringify(guest.body),/other@example|pending@example|Hidden tree name|salary/);
 assert.equal((await get('guest')).body.groups.length,2);
 assert.deepEqual((await get('guest')).body.folders,[]);
 const guestAsset=await req("GET","guest",null,"?collection=asset");
 assert.equal(guestAsset.status,200);
 assert.equal(guestAsset.body.groups.length,2);
 assert.deepEqual(guestAsset.body.folders,[]);
 assert.deepEqual(guestAsset.body.details.find(d=>d.group.id===a).trees,guest.body.trees);
 assert.doesNotMatch(JSON.stringify(guestAsset.body),/other@example|pending@example|Hidden tree name|salary|memberCount|ownerProfile|wholeRole|operations/);
 const ownerAsset=await req("GET","owner",null,"?collection=asset");assert.equal(ownerAsset.status,200);
 assert.equal(ownerAsset.body.details.find(d=>d.group.id===a).trees.length,2);
 assert.equal(ownerAsset.body.folders[0].id,f);
 assert.doesNotMatch(JSON.stringify(ownerAsset.body),/guest@example|pending@example|salary|ownerProfile|wholeRole|operations/);
 assert.equal((await req("GET",null,null,"?collection=asset")).status,401);
 assert.equal((await req("GET","owner",null,"?collection=asset&groupId="+a)).status,400);

 assert.equal((await post('guest',{action:'deleteGroup',groupId:a})).status,404);
 assert.equal((await post('guest',{action:'setTreeRole',groupId:a,treeId:'t',role:'edit'})).status,404);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:a,treeId:'x',role:'edit'})).status,404);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:a,treeId:'system-code',role:'edit'})).status,404);
 assert.equal((await post('owner',{action:'setFieldRole',groupId:a,treeId:'t',fieldKey:'custom:bogus',role:'edit'})).status,400);
 assert.equal(sqlite.prepare('SELECT count(*) n FROM effective_tree_grants').get().n,0,'legacy broad access must remain unmodified');
 assert.equal(sqlite.prepare('SELECT '+sources.ownerOnlySql+' AS ok').get('t','t','t').ok,0,'source library cannot reuse group-linked tree');
 assert.equal((await post('owner',{action:'revokeMember',groupId:a,email:'guest@example.test'})).status,200);
 assert.equal((await get('guest',a)).status,404);
 assert.equal((await get('guest',b)).status,200);
 assert.equal((await post('owner',{action:'deleteFolder',folderId:f})).status,200);
 assert.equal((await get('owner',a)).status,404);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM trees WHERE id='t'").get().n,1);
});
test("attach permission group tree is insert-only and cannot overwrite existing grants",async()=>{
 const group=(await post("owner",{action:"createGroup",name:"Attach only"})).body.id;assert(group);
 const body={action:"attachTree",groupId:group,treeId:"t"};
 assert.equal((await post("other",body)).status,404);
 assert.equal((await post("owner",{...body,treeId:"x"})).status,404);
 assert.equal((await post("owner",{...body,treeId:"system-code"})).status,404);
 assert.equal((await post("owner",body)).status,200);
 const read=()=>sqlite.prepare("SELECT whole_role,scope_mode FROM permission_group_trees WHERE group_id=? AND tree_id='t'").get(group);
 assert.deepEqual({...read()},{whole_role:"none",scope_mode:"scoped"});
 assert.equal((await post("owner",{action:"setTreeRole",groupId:group,treeId:"t",role:"edit",scopeMode:"whole"})).status,200);
 assert.equal((await post("owner",body)).status,404);
 assert.deepEqual({...read()},{whole_role:"edit",scope_mode:"whole"});
 assert.equal((await post("owner",{action:"deleteGroup",groupId:group})).status,200);
});
test('route rejects spoofed actors, CSRF, oversized and invalid payloads',async()=>{
 assert.equal((await post('guest',{action:'createGroup',name:'Forged',ownerId:'owner'})).status,400);
 assert.equal((await post('owner',{action:'createGroup',name:'CSRF'},{Origin:'https://evil.example.test'})).status,400);
 assert.equal((await post('owner',JSON.stringify({action:'createGroup',name:'a'.repeat(17000)}))).status,413);
 assert.equal((await post('owner','null')).status,400);
 assert.equal((await req('GET','owner',null,'?groupId=a&groupId=b')).status,400);
 assert.equal((await post('owner',{action:'toString'})).status,400);
 sqlite.exec("UPDATE users SET must_change=1 WHERE id='guest'");
 assert.equal((await get('guest')).status,401);
 sqlite.exec("UPDATE users SET must_change=0 WHERE id='guest'");
 sqlite.exec("INSERT INTO user_preferences(owner,key,value,updated) VALUES('guest','internal:accountSuspended','true',0)");
 assert.equal((await get('guest')).status,401);
});
test('schema deletion atomically removes scoped field grants; reusing the ID does not revive them',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Schema'})).body.id;assert.ok(group);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'t',role:'none'})).status,200);
 assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'t',fieldKey:'custom:salary',role:'edit'})).status,200);
 sqlite.prepare("UPDATE trees SET property_schema=? WHERE id='t'").run(JSON.stringify([{id:'title',children:[]}]));
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_group_fields WHERE group_id=?").get(group).n,0);
 sqlite.prepare("UPDATE trees SET property_schema=? WHERE id='t'").run(JSON.stringify([{id:'salary',children:[]},{id:'title',children:[]}]));
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_group_fields WHERE group_id=?").get(group).n,0);
 assert.equal(sqlite.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
});
test('structural rights require explicit whole mode; field creation and deletion cannot silently restore them',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Scope test'})).body.id;assert.ok(group);
 sqlite.exec("DELETE FROM user_preferences WHERE owner='guest' AND key='internal:accountSuspended'");
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 const set=(role,scopeMode)=>post('owner',{action:'setTreeRole',groupId:group,treeId:'t',role,...(scopeMode?{scopeMode}:{})});
 const detail=()=>req('GET','guest',null,'?groupId='+group+'&treeId=t');
 assert.equal((await set('edit')).status,200);
 assert.equal((await detail()).body.wholeTreeRole,'none');
 assert.equal((await set('edit','whole')).status,200);
 assert.equal((await detail()).body.wholeTreeRole,'edit');
 assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'t',fieldKey:'custom:salary',role:'none'})).status,200);
 const result=await detail();
 assert.equal(result.body.wholeTreeRole,'none');
 assert.doesNotMatch(JSON.stringify(result.body),/salary|propertySchema|overrides|members/);
 assert.equal(result.body.fields.find(f=>f.fieldKey==='custom:title').role,'edit');
 assert.notEqual((await set('edit','whole')).status,200);
 sqlite.prepare("UPDATE trees SET property_schema=? WHERE id='t'").run(JSON.stringify([{id:'title',children:[]}]));
 assert.equal((await detail()).body.wholeTreeRole,'none');
 assert.equal((await set('edit')).status,200);
 assert.equal((await detail()).body.wholeTreeRole,'none');
 assert.equal((await set('edit','whole')).status,200);
 assert.equal((await detail()).body.wholeTreeRole,'edit');
 assert.equal((await set('none')).status,200);
 assert.equal((await detail()).status,404);
 assert.equal((await get('guest',group)).body.trees.length,0);
});
test('paginated group tree/member lists follow the same privacy policy; all-denied tree hidden',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Pagination'})).body.id;
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'other@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'t',role:'read',scopeMode:'scoped'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'no-access',role:'none'})).status,200);
 const {builtinKeys}=await import('../src/domain/permissions/policy.ts');
 for(const key of [...builtinKeys.map(k=>'builtin:'+k),'custom:title'])
  assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'t',fieldKey:key,role:'none'})).status,200);
 assert.equal((await get('guest',group)).body.trees.length,0);
 const query='?groupId='+group+'&collection=trees&limit=1';
 assert.deepEqual((await req('GET','guest',null,query)).body,{rows:[],nextOffset:null});
 assert.equal((await req('GET','guest',null,'?groupId='+group+'&treeId=t')).status,404);
 assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'t',fieldKey:'custom:title',role:'read'})).status,200);
 assert.deepEqual((await req('GET','guest',null,query)).body,{rows:[{treeId:'t',name:'Demo',scopeMode:'scoped'}],nextOffset:null});
 assert.equal((await req('GET','guest',null,'?groupId='+group+'&collection=members')).status,404);
 const memberQuery='?groupId='+group+'&collection=members&limit=1';
 const first=(await req('GET','owner',null,memberQuery)).body;
 assert.deepEqual(first,{rows:[{email:'guest@example.test'}],nextOffset:1});
 assert.deepEqual((await req('GET','owner',null,memberQuery+'&offset=1')).body,{rows:[{email:'other@example.test'}],nextOffset:null});
 assert.equal((await req('GET','owner',null,memberQuery+'&offset=-1')).status,400);
 sqlite.exec("UPDATE trees SET archived=1 WHERE id='t'");
 assert.equal((await req('GET','guest',null,'?groupId='+group+'&treeId=t')).status,404);
 assert.equal((await get('guest',group)).body.trees.length,0);
 sqlite.exec("UPDATE trees SET archived=0 WHERE id='t'");
});
test('scoped read returns only positive fields, does not expose hidden media, schema, translations, or dependent computed values',async()=>{
 const route=await import('../app/api/permission-tree/route.ts');
 const ordinary=await import('../app/api/trees/route.ts');
 const media=await import('../app/api/media/route.ts');
 const group=(await post('owner',{action:'createGroup',name:'Read projection'})).body.id;assert.ok(group);
 const d=(id,name,type,extra={})=>({id,name,type,options:[],children:[],...extra});
 const defs=[
 d('salary','Confidential pay','number'),
 d('title','Public caption','text'),
 d('formula','Calculated amount','number',{defaultMode:'expression',defaultValue:'{{p:salary}} * 2',readOnly:true}),
 d('secretFile','Confidential document','file'),
 d('visibleFile','Allowed document','file'),
 d('hiddenHeading','PRIVATE_HEADING','heading',{children:[d('nestedVisible','Visible child','text')]}),
 ];
 const hidden='/api/media?id=11111111-1111-1111-1111-111111111111',visible='/api/media?id=22222222-2222-2222-2222-222222222222';
 const node={id:'n',parentId:null,kind:'item',name:'PRIVATE_NODE_NAME',description:'PRIVATE_DESC',image:hidden,color:'#73dcc5',order:0,
 props:[{id:'salary',name:'Confidential pay',value:'123456',children:[]},{id:'title',name:'Public caption',value:'ALLOW_CAPTION',translations:{de:'Titel'},children:[]},
 {id:'formula',name:'Calculated amount',value:'246912',children:[]},{id:'secretFile',name:'Confidential document',value:hidden,children:[]},
 {id:'visibleFile',name:'Allowed document',value:visible,children:[]},{id:'hiddenHeading',name:'PRIVATE_HEADING',value:'',children:[{id:'nestedVisible',name:'Visible child',value:'visible child content',children:[]}]}],dataTranslations:[{source:'PRIVATE_DESC',values:{de:'PRIVATE_TRANSLATION'}}],_audit:{createdBy:{primaryName:'PRIVATE_ACTOR'}}};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('projection','owner','Projection demo','content',?,?,0)").run(JSON.stringify([node]),JSON.stringify(defs));
 sqlite.prepare("UPDATE trees SET media_refs=? WHERE id='projection'").run(JSON.stringify([hidden.split('=').at(-1),visible.split('=').at(-1)]));
 for(const url of [hidden,visible])sqlite.prepare("INSERT INTO media(id,owner,mime) VALUES(?,'owner','image/png')").run(url.split('=').at(-1));
 let bucketReads=0;
 globalThis.__env.BUCKET={get:async()=>{bucketReads++;return {size:3,body:new Uint8Array([1,2,3]),customMetadata:{filename:'file.png'}}},head:async()=>{bucketReads++;return {size:3,customMetadata:{filename:'file.png'}}}};
 const mediaReq=(url,method='GET')=>new Request(origin+url,{method,headers:{Cookie:accounts.guest}});
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'projection',role:'none'})).status,200);
 for(const key of ['custom:title','custom:formula','custom:visibleFile','custom:nestedVisible']){
  assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'projection',fieldKey:key,role:'read'})).status,200);
 }
 const reqFor=actor=>new Request(origin+'/api/permission-tree?id=projection',{headers:actor?{Cookie:accounts[actor]}:{}});
 const good=await route.GET(reqFor('guest'));assert.equal(good.status,200);
 const data=await good.json();assert.equal(data.scoped,true);
 assert.equal(data.nodes[0].props.find(p=>p.id==='title').value,'ALLOW_CAPTION');
 const groupPolicy=await req('GET','guest',null,'?groupId='+group+'&treeId=projection');assert.equal(groupPolicy.status,200);assert.doesNotMatch(JSON.stringify(groupPolicy.body),/PRIVATE_HEADING|hiddenHeading/);assert.equal(groupPolicy.body.fields.find(f=>f.fieldKey==='custom:nestedVisible').label,'Visible child');
 assert.equal(data.nodes[0].props.find(p=>p.id==='visibleFile').value,visible);
 assert.equal(data.propertyDefinitions.find(p=>p.id==='formula').valueRestricted,true);
 assert.doesNotMatch(JSON.stringify(data),/123456|246912|Confidential|PRIVATE_|11111111|defaultValue|property_schema|media_refs|_audit|manualValue/);
 assert.equal((await ordinary.GET(reqFor('guest'))).status,404,'legacy raw tree path remains closed');
 assert.equal((await route.GET(reqFor('other'))).status,404);
 assert.equal((await media.GET(mediaReq(hidden))).status,403);
 assert.equal((await media.HEAD(mediaReq(hidden,'HEAD'))).status,403);
 assert.equal(bucketReads,0,'hidden file never fetched from storage');
 const visibleMedia=await media.GET(mediaReq(visible));assert.equal(visibleMedia.status,200);
 assert.equal(visibleMedia.headers.get('cache-control'),'private, no-store');
 assert.equal((await media.HEAD(mediaReq(visible,'HEAD'))).status,200);
 assert.equal(bucketReads,2);
 assert.equal((await route.GET(reqFor(null))).status,401);
 assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'projection',fieldKey:'custom:salary',role:'read'})).status,200);
 const computed=await (await route.GET(reqFor('guest'))).json();
 assert.equal(computed.nodes[0].props.find(p=>p.id==='formula').value,'246912');
 globalThis.__env.BUCKET.get=async()=>{
   sqlite.prepare("DELETE FROM permission_group_members WHERE group_id=? AND email='guest@example.test'").run(group);
   return {size:3,body:new Uint8Array([9,9,9]),customMetadata:{filename:'file.png'}};
 };
 assert.equal((await media.GET(mediaReq(visible))).status,403,'revocation during storage fetch denies response');
 assert.equal((await route.GET(reqFor('guest'))).status,404);
 assert.equal((await media.GET(mediaReq(visible))).status,403);
});

test('scoped HTTP edit preserves hidden fields and rejects media forgery, stale revision, revocation and route spoof',async()=>{
 const route=await import('../app/api/permission-tree/route.ts');
 const group=(await post('owner',{action:'createGroup',name:'Scoped edit'})).body.id;assert.ok(group);
 const d=(id,name,type,extra={})=>({id,name,type,options:[],children:[],...extra});
 const defs=[d('public','Caption','text'),d('private','Secret','text'),d('file','Attachment','file')];
 const hidden='/api/media?id=33333333-3333-3333-3333-333333333333',owned='/api/media?id=44444444-4444-4444-4444-444444444444';
 const node={id:'n',parentId:null,kind:'item',name:'HIDDEN_NAME',description:'HIDDEN_DESCRIPTION',color:'#abcdef',image:hidden,order:1,
   props:[{id:'public',name:'Caption',value:'old',children:[]},{id:'private',name:'Secret',value:'SECRET_VALUE',children:[]}],_audit:{createdAt:1700,createdBy:{primaryName:'Owner'}}};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('editFixture','owner','Edit demo','content',?,?,0)").run(JSON.stringify([node]),JSON.stringify(defs));
 sqlite.prepare("INSERT INTO media(id,owner,mime) VALUES(?,'owner','image/png'),(?,'guest','application/pdf')").run(hidden.split('=').at(-1),owned.split('=').at(-1));
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'editFixture',role:'none'})).status,200);
 for(const key of ['custom:public','custom:file','builtin:color'])assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'editFixture',fieldKey:key,role:'edit'})).status,200);
 const edit=async(patches,version=1,actor='guest',extra={})=>{
   const r=await route.POST(new Request(origin+'/api/permission-tree',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(actor?{Cookie:accounts[actor]}:{})},body:JSON.stringify({id:'editFixture',version,intent:'edit',patches,...extra})}));
   assert.equal(r.headers.get('cache-control'),'no-store');const data=await r.json();assert.doesNotMatch(JSON.stringify(data),/HIDDEN|SECRET_VALUE|33333333|property_schema|_audit/);return {status:r.status,data};
 };
 const patch=(field,value)=>({nodeId:'n',field,value});
 assert.equal((await edit([patch('custom:public','new')],1,null)).status,401);
 assert.equal((await edit([patch('custom:private','new')])).status,400);
 assert.equal((await edit([patch('builtin:name','new')])).status,400);
 assert.equal((await edit([patch('custom:public','new')],1,'guest',{nodes:[]})).status,400);
 assert.equal((await edit([patch('custom:file',hidden)])).status,409);
 assert.equal((await edit([patch('custom:public',hidden)])).status,409);
 const good=await edit([patch('custom:public','new'),patch('custom:file',owned),patch('builtin:color','#123456')]);assert.equal(good.status,200);assert.equal(good.data.version,2);
 const t=sqlite.prepare("SELECT * FROM trees WHERE id='editFixture'").get();assert.equal(t.version,2);
 const saved=await server.readAuditedNodes(t);
 assert.equal(saved[0].name,'HIDDEN_NAME');assert.equal(saved[0].description,'HIDDEN_DESCRIPTION');assert.equal(saved[0].image,hidden);
 assert.equal(saved[0].props.find(p=>p.id==='private').value,'SECRET_VALUE');assert.equal(saved[0].props.find(p=>p.id==='public').value,'new');
 assert.equal(saved[0].props.find(p=>p.id==='file').value,owned);assert.equal(saved[0].color,'#123456');assert.equal(saved[0]._audit.createdAt,1700);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tree_activity WHERE tree_id='editFixture' AND kind='save'").get().n,1);
 assert.equal((await edit([patch('custom:public','stale')],1)).status,409);
 const chunksBefore=sqlite.prepare("SELECT count(*) n FROM tree_chunks WHERE tree_id='editFixture'").get().n;
 beforeBatch=()=>sqlite.prepare("DELETE FROM permission_group_members WHERE group_id=? AND email='guest@example.test'").run(group);
 assert.equal((await edit([patch('custom:public','revoked')],2)).status,409);
 assert.equal(sqlite.prepare("SELECT version FROM trees WHERE id='editFixture'").get().version,2);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tree_chunks WHERE tree_id='editFixture'").get().n,chunksBefore);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tree_activity WHERE tree_id='editFixture' AND kind='save'").get().n,1);
});

test('scoped propose/review roundtrip is owner-only and rechecks author policy on approval',async()=>{
 const route=await import('../app/api/permission-tree/route.ts');
 const proposals=await import('../app/api/permission-proposals/route.ts');
 const media=await import('../app/api/media/route.ts');
 const group=(await post('owner',{action:'createGroup',name:'Scoped proposals'})).body.id;assert.ok(group);
 const defs=[{id:'caption',name:'Caption',type:'text',options:[],children:[]},{id:'file',name:'File',type:'file',options:[],children:[]}];
 const url='/api/media?id=55555555-5555-5555-5555-555555555555';
 const node={id:'n',parentId:null,kind:'item',name:'PRIVATE_NAME',description:'PRIVATE_DESC',image:'',color:'#abcdef',order:0,
   props:[{id:'caption',name:'Caption',value:'old',children:[]}]};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('proposeFixture','owner','Proposal demo','content',?,?,0)").run(JSON.stringify([node]),JSON.stringify(defs));
 sqlite.prepare("INSERT INTO media(id,owner,mime) VALUES(?,'guest','application/pdf')").run(url.split('=').at(-1));
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'proposeFixture',role:'none'})).status,200);
 for(const key of ['custom:caption','custom:file'])assert.equal((await post('owner',{action:'setFieldRole',groupId:group,treeId:'proposeFixture',fieldKey:key,role:'propose'})).status,200);
 const rq=(api,method,actor,body,q='')=>new Request(origin+'/api/'+api+q,{method,headers:{Origin:origin,'Content-Type':'application/json',Cookie:accounts[actor]},...(method==='POST'?{body:JSON.stringify(body)}:{})});
 const patch=(field,value)=>({nodeId:'n',field:'custom:'+field,value});
 const submit=(intent,value='new',version=1)=>route.POST(rq('permission-tree','POST','guest',{id:'proposeFixture',version,intent,patches:[patch('caption',value),patch('file',url)]}));
 assert.equal((await submit('edit')).status,400);
 const saved=await submit('propose');assert.equal(saved.status,200);const proposal=(await saved.json()).proposalId;assert.ok(proposal);
 const retry=await submit('propose');assert.equal(retry.status,200);assert.equal((await retry.json()).proposalId,proposal);
 assert.equal((await submit('propose','different')).status,409);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_scoped_proposals WHERE id=?").get(proposal).n,1);
 assert.equal(sqlite.prepare("SELECT version FROM trees WHERE id='proposeFixture'").get().version,1);
 const q='?id=proposeFixture&proposalId='+proposal;
 assert.equal((await proposals.GET(rq('permission-proposals','GET','other',null,q))).status,404);
 const own=await proposals.GET(rq('permission-proposals','GET','guest',null,q));assert.equal(own.status,200);assert.doesNotMatch(JSON.stringify(await own.json()),/PRIVATE/);
 const owner=await proposals.GET(rq('permission-proposals','GET','owner',null,q));assert.equal(owner.status,200);
 assert.equal((await owner.json()).patches.length,2);
 globalThis.__env.BUCKET={get:async()=>({size:3,body:new Uint8Array([5,5,5]),customMetadata:{filename:'file.pdf'}})};
 const mediaReq=actor=>new Request(origin+url,{headers:{Cookie:accounts[actor]}});
 assert.equal((await media.GET(mediaReq('other'))).status,403);
 assert.equal((await media.GET(mediaReq('owner'))).status,200);
 const review=(actor,proposalId,action='approve')=>proposals.POST(rq('permission-proposals','POST',actor,{id:'proposeFixture',proposalId,action}));
 assert.equal((await review('guest',proposal)).status,404);
 assert.equal((await review('owner',proposal)).status,200);
 const tree=sqlite.prepare("SELECT * FROM trees WHERE id='proposeFixture'").get();
 assert.equal(tree.version,2);const live=await server.readNodes(tree);assert.equal(live[0].name,'PRIVATE_NAME');assert.equal(live[0].props[0].value,'new');
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_scoped_proposals WHERE id=?").get(proposal).n,0);
 const next=await submit('propose','next',2);assert.equal(next.status,200);const nextId=(await next.json()).proposalId;
 beforeBatch=()=>sqlite.prepare("DELETE FROM permission_group_members WHERE group_id=? AND email='guest@example.test'").run(group);
 assert.equal((await review('owner',nextId)).status,409);
 assert.equal(sqlite.prepare("SELECT version FROM trees WHERE id='proposeFixture'").get().version,2);
 assert.equal((await review('owner',nextId,'reject')).status,200);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_scoped_proposals WHERE id=?").get(nextId).n,0);
});

test('whole group access joins direct precedence without exposing group roster or broadening a scoped grant',async()=>{
 const route=await import('../app/api/trees/route.ts');
 const collab=await import('../app/api/tree-collaboration/route.ts');
 const access=await import('../src/infrastructure/cloudflare/tree-access.ts');
 const node={id:'n',parentId:null,kind:'item',name:'Whole private node',description:'Original',color:'#abcdef',image:'',props:[],order:0};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('broadFixture','owner','Whole demo','content',?,'[]',0)").run(JSON.stringify([node]));
 const groups=[
   (await post('owner',{action:'createGroup',name:'First full group'})).body.id,
   (await post('owner',{action:'createGroup',name:'Other full group'})).body.id,
 ];
 for(const [i,g] of groups.entries()){
  assert.equal((await post('owner',{action:'addMember',groupId:g,email:i?'other@example.test':'guest@example.test'})).status,200);
  assert.equal((await post('owner',{action:'setTreeRole',groupId:g,treeId:'broadFixture',role:'read',scopeMode:'whole'})).status,200);
 }
 const getTree=actor=>route.GET(new Request(origin+'/api/trees?id=broadFixture',{headers:{Cookie:accounts[actor]}}));
 assert.equal((await getTree('guest')).status,200);assert.equal((await (await getTree('guest')).json()).collaborationAccess,'read');
 assert.equal((await access.readTreeCollaborators('broadFixture')).length,0);
 assert.equal((await access.readTreeCollaborators('broadFixture',true)).length,2);
 const list=await collab.GET(new Request(origin+'/api/tree-collaboration?treeId=broadFixture',{headers:{Cookie:accounts.guest}}));
 const detail=await list.json();assert.deepEqual(detail.grants,[]);assert.deepEqual(detail.emailGrants,[]);assert.doesNotMatch(JSON.stringify(detail),/other/);
 const put=actor=>route.PUT(new Request(origin+'/api/trees',{method:'PUT',headers:{Origin:origin,'Content-Type':'application/json',Cookie:accounts[actor]},body:JSON.stringify({id:'broadFixture',version:1,nodes:[{...node,description:'Changed by full group'}]})}));
 assert.equal((await put('guest')).status,403);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:groups[0],treeId:'broadFixture',role:'edit',scopeMode:'whole'})).status,200);
 assert.equal((await put('guest')).status,200);
 assert.equal((await (await getTree('guest')).json()).nodes[0].description,'Changed by full group');
 assert.equal((await post('owner',{action:'setFieldRole',groupId:groups[0],treeId:'broadFixture',fieldKey:'builtin:description',role:'none'})).status,200);
 assert.equal((await getTree('guest')).status,404,'one exception makes group scoped; cannot access old raw route');
 const scoped=await (await import('../app/api/permission-tree/route.ts')).GET(new Request(origin+'/api/permission-tree?id=broadFixture',{headers:{Cookie:accounts.guest}}));
 assert.equal(scoped.status,200);assert.doesNotMatch(JSON.stringify(await scoped.json()),/Changed by full group/);
 const fallback=(await post('owner',{action:'createGroup',name:'Independent group'})).body.id;
 assert.equal((await post('owner',{action:'addMember',groupId:fallback,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:fallback,treeId:'broadFixture',role:'read',scopeMode:'whole'})).status,200);
 assert.equal((await (await getTree('guest')).json()).collaborationAccess,'read','independent group access is not revoked by scoped denial');
});

test('whole group task access keeps other group rosters hidden and read-only member cannot mutate assignments',async()=>{
 const tasks=await import('../app/api/task-collaboration/route.ts');
 const node={id:'task',parentId:null,kind:'item',name:'Task',description:'',color:'#abcdef',image:'',props:[],order:0};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('taskFixture','owner','Task demo','tasks',?,'[]',0)").run(JSON.stringify([node]));
 for(const [member,role] of [['guest','edit'],['other','read']]){
  const group=(await post('owner',{action:'createGroup',name:'Task '+member})).body.id;assert.ok(group);
  assert.equal((await post('owner',{action:'addMember',groupId:group,email:member+'@example.test'})).status,200);
  assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'taskFixture',role,scopeMode:'whole'})).status,200);
 }
 const req=(actor,body)=>new Request(origin+'/api/task-collaboration?treeId=taskFixture',{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json',Cookie:accounts[actor]},...(body?{body:JSON.stringify(body)}:{})});
 const guest=await tasks.GET(req('guest'));assert.equal(guest.status,200);const data=await guest.json();
 assert.equal(data.canAssign,true);assert.ok(data.candidates.some(x=>x.id==='guest'));assert.ok(!data.candidates.some(x=>x.id==='other'));
 const other=await tasks.GET(req('other'));assert.equal(other.status,200);const o=await other.json();assert.equal(o.canAssign,false);assert.equal(o.canEditType,false);assert.ok(!o.candidates.some(x=>x.id==='guest'));
 assert.equal((await tasks.POST(req('other',{action:'assign',treeId:'taskFixture',nodeId:'task',assigneeId:'owner',expectedAssigneeId:null}))).status,404);
 assert.equal((await tasks.POST(req('guest',{action:'assign',treeId:'taskFixture',nodeId:'task',assigneeId:'guest',expectedAssigneeId:null}))).status,200);
});

test('operation matrix applies exact operations, denies raw save and rechecks policy during atomic patch',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Matrix'})).body.id;
 const defs=['a','b','c'].map(id=>({id,name:id,type:'text',options:[],children:[]}));
 const node={id:'n',parentId:null,kind:'item',name:'HiddenName',description:'Private',order:1,props:[{id:'a',name:'a',value:'old',children:[]},{id:'b',name:'b',value:'old',children:[]}]};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('matrixFixture','owner','Matrix','content',?,?,0)").run(JSON.stringify([node]),JSON.stringify(defs));
 const base={groupId:group,treeId:'matrixFixture'};
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',...base,role:'edit',scopeMode:'whole'})).status,200);
 const none={read:'none',add:'none',edit:'none',delete:'none'},rd={...none,read:'direct'};
 const spec={action:'setOperationMatrix',...base,scopeMode:'scoped',tree:none,fields:{'custom:a':{...rd,edit:'direct'},'custom:b':{...rd,delete:'propose'},'custom:c':{...rd,add:'direct'}}};
 assert.equal((await post('guest',spec)).status,404);
 assert.equal((await post('owner',spec)).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',...base,role:'edit',scopeMode:'whole'})).status,404,'legacy setter cannot override matrix');
 assert.equal((await post('owner',{action:'setFieldRole',...base,fieldKey:'builtin:name',role:'edit'})).status,404);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM effective_broad_tree_grants WHERE tree_id='matrixFixture'").get().n,0,'no raw write/read authorization');
 const details=await get('owner',group);assert.deepEqual(details.body.trees[0].operations,none);
 assert.equal(details.body.fields.find(x=>x.fieldKey==='custom:b').operations.delete,'propose');
 const scoped=await import('../app/api/permission-tree/route.ts');
 const rq=(method,body)=>new Request(origin+'/api/permission-tree'+(method==='GET'?'?id=matrixFixture':''),{method,headers:{Origin:origin,'Content-Type':'application/json',Cookie:accounts.guest},...(body?{body:JSON.stringify(body)}:{})});
 const projection=await (await scoped.GET(rq('GET'))).json();
 assert.doesNotMatch(JSON.stringify(projection),/HiddenName|Private/);
 const mutate=(field,value,intent='edit',version=1)=>scoped.POST(rq('POST',{id:'matrixFixture',version,intent,patches:[{nodeId:'n',field:'custom:'+field,value}]}));
 assert.equal((await mutate('a','')).status,400,'edit cannot delete');
 assert.equal((await mutate('b','')).status,400,'approval required');
 assert.equal((await mutate('b','changed','propose')).status,400,'delete does not authorize edit');
 assert.equal((await mutate('a','changed')).status,200);
 assert.equal((await mutate('c','new','edit',2)).status,200);
 assert.equal((await mutate('c','changed','edit',3)).status,400,'add does not authorize replacement');
 beforeBatch=()=>sqlite.prepare("UPDATE permission_operation_matrices SET matrix=? WHERE group_id=? AND tree_id='matrixFixture'").run(JSON.stringify({tree:none,fields:{}}),group);
 assert.equal((await mutate('a','race','edit',3)).status,409,'matrix changes are atomic authorization conflicts');
 assert.equal(sqlite.prepare("SELECT version FROM trees WHERE id='matrixFixture'").get().version,3);
 assert.equal((await scoped.GET(rq('GET'))).status,404);
});

test('read consent requests reveal no title/content; owner approves exact policy; revoke and readd cannot reactivate',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Read approvals'})).body.id;
 const base={groupId:group,treeId:'no-access'};
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',...base,role:'none'})).status,200);
 const tree={read:'propose',add:'none',edit:'none',delete:'none'};
 const spec={action:'setOperationMatrix',...base,scopeMode:'whole',tree,fields:{}};
 assert.equal((await post('owner',spec)).status,200);
 const pending=await get('guest',group);
 assert.deepEqual(pending.body.trees,[{treeId:'no-access',name:null,readApprovalRequired:true}]);
 const scoped=await import('../app/api/permission-tree/route.ts');
 const getScoped=()=>scoped.GET(new Request(origin+'/api/permission-tree?id=no-access',{headers:{Cookie:accounts.guest}}));
 assert.equal((await getScoped()).status,404);
 assert.equal((await post('guest',{action:'requestMatrixRead',...base})).status,200);
 assert.equal((await post('other',{action:'approveMatrixRead',...base,userId:'guest'})).status,404);
 assert.equal((await post('guest',{action:'approveMatrixRead',...base,userId:'guest'})).status,404);
 assert.equal((await get('owner',group)).body.readRequests[0].status,'pending');
 assert.equal((await post('owner',{action:'approveMatrixRead',...base,userId:'guest'})).status,200);
 assert.equal((await get('guest',group)).body.trees[0].name,'Hidden tree name');
 assert.equal(sqlite.prepare("SELECT role FROM effective_broad_tree_grants WHERE tree_id='no-access' AND user_id='guest'").get().role,'read');
 assert.equal((await post('owner',{action:'revokeMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await get('guest',group)).body.trees[0].name,null);
 assert.equal((await post('guest',{action:'requestMatrixRead',...base})).status,200);
 assert.equal((await post('owner',{action:'approveMatrixRead',...base,userId:'guest'})).status,200);
 assert.equal((await post('owner',{...spec,tree:{...tree,edit:'direct'}})).status,200);
 assert.equal((await get('guest',group)).body.trees[0].name,null,'new matrix requires fresh consent');
});

test('mixed whole-tree structural patches use exact operation modes; proposals revalidate and approve atomically',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Structure matrix'})).body.id;
 const base={groupId:group,treeId:'structMatrix'};
 const node={id:'n',parentId:null,kind:'item',name:'Existing',description:'',color:'#abcdef',image:'',done:false,order:1,props:[]};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('structMatrix','owner','Structure','content',?,'[]',0)").run(JSON.stringify([node]));
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',...base,role:'none'})).status,200);
 const spec={action:'setOperationMatrix',...base,scopeMode:'whole',tree:{read:'direct',add:'direct',edit:'none',delete:'propose'},fields:{}};
 assert.equal((await post('owner',spec)).status,200);
 const scoped=await import('../app/api/permission-tree/route.ts');
 const proposals=await import('../app/api/permission-proposals/route.ts');
 const rq=(api,method,actor,body,q='')=>new Request(origin+'/api/'+api+q,{method,headers:{Origin:origin,'Content-Type':'application/json',Cookie:accounts[actor]},...(body?{body:JSON.stringify(body)}:{})});
 const send=(structuralPatches,version,intent='edit')=>scoped.POST(rq('permission-tree','POST','guest',{id:'structMatrix',version,intent,structuralPatches}));
 assert.equal((await send([{op:'move',id:'n',parentId:null}],1)).status,400);
 assert.equal((await send([{op:'delete',id:'n'}],1)).status,400);
 const added=await send([{op:'add',id:'n2',parentId:null,kind:'item',name:'New'}],1);
 assert.equal(added.status,200,JSON.stringify(await added.clone().json()));
 const proposed=await send([{op:'delete',id:'n2'}],2,'propose');
 assert.equal(proposed.status,200);
 const proposalId=(await proposed.json()).proposalId;
 assert.ok(proposalId);
 const same=await send([{op:'delete',id:'n2'}],2,'propose');assert.equal(same.status,200);assert.equal((await same.json()).proposalId,proposalId);
 const other=await send([{op:'delete',id:'n'}],2,'propose');assert.equal(other.status,409);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_scoped_proposals WHERE id=?").get(proposalId).n,1);
 const preview=await (await proposals.GET(rq('permission-proposals','GET','owner',undefined,'?id=structMatrix&proposalId='+proposalId))).json();
 assert.deepEqual(preview.structuralPatches,[{op:'delete',id:'n2'}]);
 const approve=(actor)=>proposals.POST(rq('permission-proposals','POST',actor,{id:'structMatrix',proposalId,action:'approve'}));
 assert.equal((await approve('guest')).status,404);
 assert.equal((await approve('owner')).status,200);
 const saved=await server.readAuditedNodes(sqlite.prepare("SELECT * FROM trees WHERE id='structMatrix'").get());
 assert.deepEqual(saved.map(n=>n.id),['n']);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_scoped_proposals WHERE id=?").get(proposalId).n,0);
});

test('matrix property overrides are paginated and retired definitions cannot regain a positive grant',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Retire matrix fields'})).body.id;
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('retireMatrix','owner','Retire','content','[]',?,0)").run(JSON.stringify([{id:'salary',children:[]}]));
 const base={groupId:group,treeId:'retireMatrix'};
 assert.equal((await post('owner',{action:'setTreeRole',...base,role:'none'})).status,200);
 const none={read:'none',add:'none',edit:'none',delete:'none'},rd={...none,read:'direct'};
 assert.equal((await post('owner',{action:'setOperationMatrix',...base,scopeMode:'scoped',tree:none,fields:{'custom:salary':rd}})).status,200);
 const page=await req('GET','owner',null,'?groupId='+group+'&collection=fields&offset=0&limit=1');
 assert.deepEqual(page.body.rows[0].operations,rd);
 const schema=sqlite.prepare("SELECT property_schema FROM trees WHERE id='retireMatrix'").get().property_schema;
 sqlite.prepare("UPDATE trees SET property_schema='[]' WHERE id='retireMatrix'").run();
 sqlite.prepare("UPDATE trees SET property_schema=? WHERE id='retireMatrix'").run(schema);
 assert.equal((await get('owner',group)).body.fields.length,0);
});

test('group permission mutations log atomically once per changed tree, with no roster details',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Permission audit'})).body.id;
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('auditMatrix','owner','Audit','content','[]','[]',0)").run();
 sqlite.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES('owner','account:displayProfile',?,0) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value").run(JSON.stringify({primaryName:'Verified owner',arabicName:'',followLanguage:false}));
 const base={groupId:group,treeId:'auditMatrix'};
 const rows=()=>sqlite.prepare("SELECT kind,actor,summary FROM tree_activity WHERE tree_id='auditMatrix' AND kind='permission'").all();
 const grant={action:'setTreeRole',...base,role:'edit',scopeMode:'whole'};
 assert.equal((await post('owner',grant)).status,200);
 assert.equal((await post('owner',grant)).status,200);
 assert.equal(rows().length,1);
 assert.equal((await post('other',{...grant,role:'read'})).status,404);
 assert.equal(rows().length,1);
 const spec={action:'setOperationMatrix',...base,scopeMode:'whole',tree:{read:'propose',add:'none',edit:'none',delete:'none'},fields:{}};
 assert.equal((await post('owner',spec)).status,200);
 assert.equal((await post('owner',spec)).status,200);
 assert.equal(rows().length,2);
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal(rows().length,3);
 assert.equal((await post('guest',{action:'requestMatrixRead',...base})).status,200);
 assert.equal(rows().length,3,'request alone grants no permission');
 assert.equal((await post('owner',{action:'approveMatrixRead',...base,userId:'guest'})).status,200);
 assert.equal(rows().length,4);
 assert.equal((await post('owner',{action:'revokeMatrixRead',...base,userId:'guest'})).status,200);
 assert.equal(rows().length,5);
 assert.equal((await post('owner',{action:'revokeMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal(rows().length,6);
 assert.equal((await post('owner',{action:'deleteGroup',groupId:group})).status,200);
 assert.equal(rows().length,7,'cascade must not log twice');
 for(const row of rows()){
  assert.deepEqual(JSON.parse(row.actor),{primaryName:'Verified owner'});
  assert.equal(row.summary,null);
  assert.doesNotMatch(JSON.stringify(row),/guest@example|Permission audit|groupId/);
 }
});


test('simplified permission roles faithfully round-trip, and historic mixed/read-gated policies summarize conservatively',()=>{
 return import('../src/domain/permissions/operations.ts').then(({legacyOperations,simplePermissionRole,isSimplePermissionMatrix,operations})=>{
  const modes=['none','propose','direct'];
  for(const role of ['none','read','propose','edit']){
   const matrix=legacyOperations(role);
   assert.equal(simplePermissionRole(matrix),role);assert.equal(isSimplePermissionMatrix(matrix),true);
  }
  for(const read of modes)for(const add of modes)for(const edit of modes)for(const del of modes){
   const matrix={read,add,edit,delete:del},simple=legacyOperations(simplePermissionRole(matrix));
   for(const op of operations)assert.ok(modes.indexOf(simple[op])<=modes.indexOf(matrix[op]),'summary must not expand historic operation '+op);
   assert.equal(isSimplePermissionMatrix(matrix),JSON.stringify(matrix)===JSON.stringify(simple));
  }
 });
});

test('permission tree metadata shows owner display name and authorized tree scope, never another group roster or count',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Permission tree rows'})).body.id;
 const base={groupId:group,treeId:'metaScopeFixture'};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('metaScopeFixture','owner','Visible title','content','[]','[]',0)").run();
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('metaHiddenFixture','owner','Hidden title','content','[]','[]',0)").run();
 sqlite.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES('owner','account:displayProfile',?,0) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value").run(JSON.stringify({primaryName:'Verified owner',arabicName:'Other script',followLanguage:true}));
 for(const actor of ['guest','other'])assert.equal((await post('owner',{action:'addMember',groupId:group,email:actor+'@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',...base,role:'read',scopeMode:'whole'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',groupId:group,treeId:'metaHiddenFixture',role:'none'})).status,200);
 assert.equal((await post('owner',{action:'setOperationMatrix',groupId:group,treeId:'metaHiddenFixture',scopeMode:'whole',tree:{read:'propose',add:'none',edit:'none',delete:'none'},fields:{}})).status,200);
 const ownerIndex=(await get('owner')).body.groups.find(g=>g.id===group);
 assert.equal(ownerIndex.ownerName,'Verified owner');assert.equal(ownerIndex.memberCount,2);
 const guestIndex=(await get('guest')).body.groups.find(g=>g.id===group);
 assert.equal(guestIndex.ownerName,'Verified owner');assert.ok(!Object.hasOwn(guestIndex,'memberCount'));assert.ok(!Object.hasOwn(guestIndex,'ownerProfile'));
 assert.doesNotMatch(JSON.stringify(guestIndex),/Other script|example\.test/);
 const guestPage=(await req('GET','guest',null,'?collection=groups&limit=200')).body.rows.find(g=>g.id===group);
 assert.deepEqual(guestPage,guestIndex);
 const guestDetail=(await get('guest',group)).body;
 assert.equal(guestDetail.group.ownerName,'Verified owner');assert.ok(!Object.hasOwn(guestDetail.group,'memberCount'));
 assert.ok(!Object.hasOwn(guestDetail,'members'));
 const visible=guestDetail.trees.find(t=>t.treeId==='metaScopeFixture');assert.equal(visible.scopeMode,'whole');
 const hidden=guestDetail.trees.find(t=>t.treeId==='metaHiddenFixture');assert.deepEqual(hidden,{treeId:'metaHiddenFixture',name:null,readApprovalRequired:true});
 assert.doesNotMatch(JSON.stringify(guestDetail),/Hidden title|other@example|owner@example|Other script|ownerProfile|memberCount/);
 const page=(await req('GET','guest',null,'?groupId='+group+'&collection=trees&limit=200')).body.rows;
 assert.deepEqual(page,guestDetail.trees);
 const ownerDetail=(await get('owner',group)).body;assert.equal(ownerDetail.group.memberCount,2);assert.equal(ownerDetail.members.length,2);
 // No account address fallback if a profile is absent or malformed.
 sqlite.prepare("UPDATE user_preferences SET value='malformed' WHERE owner='owner' AND key='account:displayProfile'").run();
 assert.equal((await get('guest',group)).body.group.ownerName,'');
 assert.doesNotMatch(JSON.stringify((await get('guest',group)).body),/owner@example/);
});

test('simple scoped edits permit changing, adding and clearing values only, preserve unrelated historic restrictions on save',async()=>{
 const group=(await post('owner',{action:'createGroup',name:'Simple permission'})).body.id;
 const {legacyOperations}=await import('../src/domain/permissions/operations.ts');
 const defs=['a','b','legacy'].map(id=>({id,name:id,type:'text',options:[],children:[]}));
 const node={id:'n',parentId:null,kind:'item',name:'Not shared',description:'Private',order:1,props:[{id:'a',name:'a',value:'old',children:[]},{id:'legacy',name:'legacy',value:'restricted',children:[]}]};
 sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('simplePolicyFixture','owner','Simple Policy','content',?,?,0)").run(JSON.stringify([node]),JSON.stringify(defs));
 const base={groupId:group,treeId:'simplePolicyFixture'};
 assert.equal((await post('owner',{action:'addMember',groupId:group,email:'guest@example.test'})).status,200);
 assert.equal((await post('owner',{action:'setTreeRole',...base,role:'none'})).status,200);
 const legacy={read:'direct',add:'none',edit:'propose',delete:'none'};
 const spec={action:'setOperationMatrix',...base,scopeMode:'scoped',tree:legacyOperations('none'),fields:{'custom:a':legacyOperations('edit'),'custom:b':legacyOperations('propose'),'custom:legacy':legacy}};
 assert.equal((await post('owner',spec)).status,200);
 const scoped=await import('../app/api/permission-tree/route.ts');
 const rq=(method,body)=>new Request(origin+'/api/permission-tree'+(method==='GET'?'?id=simplePolicyFixture':''),{method,headers:{Origin:origin,'Content-Type':'application/json',Cookie:accounts.guest},...(body?{body:JSON.stringify(body)}:{})});
 const mutate=(field,value,intent='edit',version=1)=>scoped.POST(rq('POST',{id:'simplePolicyFixture',version,intent,patches:[{nodeId:'n',field:'custom:'+field,value}]}));
 assert.equal((await mutate('a','')).status,200,'simple edit can clear a value');
 assert.equal((await mutate('a','again','edit',2)).status,200,'simple edit can assign value to empty property');
 assert.equal((await mutate('b','new','edit',3)).status,400,'simple proposal requires owner');
 assert.equal((await mutate('b','new','propose',3)).status,200,'simple proposal can add a value');
 assert.equal((await mutate('legacy','','edit',3)).status,400,'retained old mixed matrix cannot delete');
 assert.equal((await scoped.POST(rq('POST',{id:'simplePolicyFixture',version:3,intent:'edit',structuralPatches:[{op:'add',id:'evil',parentId:null,kind:'item',name:'no'}]}))).status,400,'scoped edit cannot add structure');
 const changed={...spec,fields:{...spec.fields,'custom:a':legacyOperations('read')}};
 assert.equal((await post('owner',changed)).status,200);
 const detail=(await get('owner',group)).body;
 assert.deepEqual(detail.fields.find(f=>f.fieldKey==='custom:legacy').operations,legacy,'unrelated mixed policy remains exact');
 assert.equal((await mutate('legacy','','propose',3)).status,400,'unrelated re-save must not expand old matrix');
 assert.equal((await mutate('a','changed','edit',3)).status,400);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM effective_broad_tree_grants WHERE tree_id='simplePolicyFixture'").get().n,0,'simple scoped edits cannot reach schema or raw tree');
});

test("incoming groups have private folder placement and self-leave revokes only their memberships",async()=>{
 const make=async(actor,body)=>{const r=await post(actor,body);assert.equal(r.status,200);return r.body.id;};
 const foreignFolder=await make('owner',{action:'createFolder',name:'Private owner folder'});
 const guestFolder=await make('guest',{action:'createFolder',name:'My received groups'});
 const otherFolder=await make('other',{action:'createFolder',name:'Other folder'});
 const g=await make('owner',{action:'createGroup',name:'Leave this group',folderId:foreignFolder});
 const g2=await make('owner',{action:'createGroup',name:'Preserve second grant'});
 for(const key of [g,g2]){
  await make('owner',{action:'addMember',groupId:key,email:'guest@example.test'});
  await make('owner',{action:'setTreeRole',groupId:key,treeId:'t',role:'read',scopeMode:'whole'});
 }
 await make('owner',{action:'addMember',groupId:g,email:'other@example.test'});
 // A migrated direct account grant may coexist with a verified email invitation.
 sqlite.prepare("INSERT INTO permission_group_bound_members(group_id,user_id) VALUES(?,'guest')").run(g);
 const place=folderId=>({action:'moveIncomingGroup',groupId:g,folderId});
 assert.equal((await post('owner',place(foreignFolder))).status,404);
 assert.equal((await post('guest',place(foreignFolder))).status,404);
 assert.equal((await post('guest',place(otherFolder))).status,404);
 assert.equal((await post('pending',place(null))).status,404);
 assert.equal((await post('guest',place(guestFolder))).status,200);
 const others=(await get('other')).body.groups.find(x=>x.id===g);
 assert.equal(others.folderId,null);assert.equal(others.placementFolderId,null);
 const mine=(await get('guest')).body.groups.find(x=>x.id===g);
 assert.equal(mine.folderId,null);assert.equal(mine.placementFolderId,guestFolder);
 assert.equal((await get('owner')).body.groups.find(x=>x.id===g).folderId,foreignFolder);
 assert.equal((await post('other',{action:'deleteFolder',folderId:guestFolder})).status,404);
 assert.equal((await post('guest',{action:'leaveGroup',groupId:g,userId:'other'})).status,400);
 assert.equal((await post('owner',{action:'leaveGroup',groupId:g})).status,404);
 const events=()=>sqlite.prepare("SELECT count(*) n FROM tree_activity WHERE tree_id='t' AND kind='permission'").get().n;
 const before=events();
 await make('guest',{action:'leaveGroup',groupId:g});
 assert.equal(events(),before+1);
 assert.equal((await get('guest',g)).status,404);
 assert.equal((await get('other',g)).status,200);
 assert.equal((await get('guest',g2)).status,200);
 assert.equal((await post('guest',{action:'leaveGroup',groupId:g})).status,404);
 assert.equal((await post('guest',place(guestFolder))).status,404);
 await make('guest',{action:'deleteFolder',folderId:guestFolder});
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_group_bound_members WHERE group_id=? AND user_id='guest'").get(g).n,0);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM permission_group_members WHERE group_id=? AND email='guest@example.test'").get(g).n,0);
 // A different old email invitation does not silently rejoin the group.
 await make('owner',{action:'addMember',groupId:g,email:'guest-old@example.test'});
 sqlite.exec("UPDATE users SET email='guest-old@example.test' WHERE id='guest'; UPDATE users SET email_verified=1 WHERE id='guest'");
 assert.equal((await get('guest',g)).status,404);
 // Explicit owner re-grant of that current address clears departure.
 await make('owner',{action:'addMember',groupId:g,email:'guest-old@example.test'});
 assert.equal((await get('guest',g)).status,200);
 assert.equal((await get('guest')).body.groups.find(x=>x.id===g).placementFolderId,null);
 sqlite.exec("UPDATE users SET email='guest@example.test' WHERE id='guest'; UPDATE users SET email_verified=1 WHERE id='guest'");
 await make('owner',{action:'deleteGroup',groupId:g});
 assert.equal((await get('guest',g2)).status,200);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM trees WHERE id='t'").get().n,1);
 await make('owner',{action:'deleteGroup',groupId:g2});
 await make('owner',{action:'deleteFolder',folderId:foreignFolder});
 await make('other',{action:'deleteFolder',folderId:otherFolder});
});

test("recursive permissions folder deletion revokes owned groups and leaves placed incoming groups atomically",async()=>{
 const make=async(actor,body)=>{const r=await post(actor,body);assert.equal(r.status,200);return r.body.id;};
 const root=await make('guest',{action:'createFolder',name:'Mixed root'});
 const nested=await make('guest',{action:'createFolder',name:'Nested',parentId:root});
 const deep=await make('guest',{action:'createFolder',name:'Deep',parentId:nested});
 const own=await make('guest',{action:'createGroup',name:'Owned in nested',folderId:deep});
 const outside=await make('guest',{action:'createGroup',name:'Owned outside'});
 const incoming=await make('owner',{action:'createGroup',name:'Received in folder'});
 const incoming2=await make('owner',{action:'createGroup',name:'Received outside'});
 sqlite.exec("INSERT INTO trees(id,owner,name,type,data,updated) VALUES('guest-owned-tree','guest','Guest-owned','content','[]',0)");
 for(const g of [own,outside]){
  await make('guest',{action:'addMember',groupId:g,email:'other@example.test'});
  await make('guest',{action:'setTreeRole',groupId:g,treeId:'guest-owned-tree',scopeMode:'whole',role:'read'});
 }
 for(const g of [incoming,incoming2]){
  await make('owner',{action:'addMember',groupId:g,email:'guest@example.test'});
  await make('owner',{action:'addMember',groupId:g,email:'other@example.test'});
  await make('owner',{action:'setTreeRole',groupId:g,treeId:'t',scopeMode:'whole',role:'edit'});
 }
 const otherFolder=await make('other',{action:'createFolder',name:'Other viewer folder'});
 await make('other',{action:'moveIncomingGroup',groupId:incoming,folderId:otherFolder});
 await make('guest',{action:'moveIncomingGroup',groupId:incoming,folderId:nested});
 assert.equal((await post('owner',{action:'deleteFolder',folderId:root})).status,404);
 const events=treeId=>sqlite.prepare("SELECT count(*) n FROM tree_activity WHERE tree_id=? AND kind='permission'").get(treeId).n;
 const before=[events('t'),events('guest-owned-tree')];
 await make('guest',{action:'deleteFolder',folderId:root});
 assert.equal(events('t'),before[0]+1);assert.equal(events('guest-owned-tree'),before[1]+1);
 assert.equal((await get('guest')).body.folders.some(x=>[root,nested,deep].includes(x.id)),false);
 assert.equal((await get('guest',own)).status,404);assert.equal((await get('other',own)).status,404);
 assert.equal((await get('other',outside)).status,200);
 assert.equal((await get('guest',incoming)).status,404);
 assert.equal((await get('owner',incoming)).status,200);
 assert.equal((await get('other',incoming)).status,200);
 assert.equal((await get('other')).body.groups.find(x=>x.id===incoming).placementFolderId,otherFolder);
 assert.equal((await get('guest',incoming2)).status,200);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM trees WHERE id IN ('t','guest-owned-tree')").get().n,2);
});
