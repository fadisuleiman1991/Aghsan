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
const meta=await import('../app/api/meta/route.ts');
const {readMetaTree}=await import('../src/application/meta-tree-service.ts');
const base='https://local.example.test';
async function request(module,method,body,cookie='',query=''){const req=new Request(base+'/api/test'+query,{method,headers:{'Content-Type':'application/json','Origin':base,...(cookie?{Cookie:cookie}:{})},body:method==='GET'?undefined:JSON.stringify(body)});const r=await module[method](req);return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
let r=await request(auth,'POST',{action:'register',email:'meta-owner@example.test',password:'meta-owner-test-password'});
assert.equal(r.status,200);const owner=r.cookie;
r=await request(auth,'POST',{action:'register',email:'other-owner@example.test',password:'other-owner-test-password'});
assert.equal(r.status,200);const other=r.cookie;
r=await request(auth,'GET',null,owner);const ownerId=r.body.user.id;
r=await request(auth,'GET',null,other);const otherId=r.body.user.id;
r=await request(meta,'GET',null);assert.equal(r.status,401);
r=await request(meta,'GET',null,owner);assert.equal(r.status,200);assert.equal(r.body.visibility,'private');assert.equal(r.body.owner,ownerId);const rootId=r.body.id;
r=await request(trees,'DELETE',{id:rootId},owner);assert.equal(r.status,403);
r=await request(trees,'PUT',{id:rootId,action:'requestPublic'},owner);assert.equal(r.status,403);
r=await request(trees,'GET',null,other,'?id='+rootId);assert.equal(r.status,404);
r=await request(space,'POST',{action:'folder',name:'Original folder'},owner);const folder=r.body.id;
const content=[{id:'content',parentId:null,kind:'item',name:'Content preserved',color:'#123456',image:'',description:'Original text',props:[],order:0}];
r=await request(trees,'POST',{name:'Original tree',type:'content',nodes:content,folder},owner);const treeId=r.body.id;
r=await request(trees,'POST',{name:'Other private',type:'content',nodes:[]},other);const otherTree=r.body.id;
r=await request(meta,'GET',null,other,'?owner='+ownerId);assert.equal(r.body.owner,otherId);assert(!r.body.nodes.some(n=>n.id==='tree:'+treeId));
r=await request(meta,'GET',null,owner);let draft=r.body;
assert.deepEqual(draft.nodes.map(n=>n.id).sort(),['folder:'+folder,'tree:'+treeId].sort());
// Editing a local snapshot does not touch real rows.
draft.nodes.find(n=>n.kind==='category').name='Renamed folder';
draft.nodes.find(n=>n.kind==='item').name='Renamed tree';
draft.nodes.find(n=>n.kind==='item').parentId=null;
assert.equal(sqlite.prepare('SELECT name FROM trees WHERE id=?').get(treeId).name,'Original tree');
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,200,JSON.stringify(r.body));
assert.equal(sqlite.prepare('SELECT name FROM folders WHERE id=?').get(folder).name,'Renamed folder');
assert.equal(sqlite.prepare('SELECT folder FROM trees WHERE id=?').get(treeId).folder,null);
r=await request(trees,'GET',null,owner,'?id='+treeId);assert.deepEqual(r.body.nodes,content.map(n=>({...n,done:false})));assert.equal(r.body.name,'Renamed tree');
assert.equal(r.body.color,null,'unchanged default colors stay inherited');
// Advanced Management uses the same translations as the library, including removal.
r=await request(meta,'GET',null,owner);
const localizedDraft=r.body;
localizedDraft.nodes.find(n=>n.kind==='category').dataTranslations=[{source:'Renamed folder',values:{de:'Ordner'}}];
localizedDraft.nodes.find(n=>n.kind==='item').dataTranslations=[{source:'Renamed tree',values:{de:'Baum'}}];
r=await request(meta,'PUT',localizedDraft,owner);assert.equal(r.status,200,JSON.stringify(r.body));
assert.equal(r.body.nodes.find(n=>n.kind==='item').dataTranslations[0].values.de,'Baum');
let library=await request(space,'GET',null,owner);
assert.equal(library.body.trees.find(t=>t.id===treeId).localizedName.variants.de,'Baum');
assert.equal(library.body.folders.find(f=>f.id===folder).localizedName.variants.de,'Ordner');
const removeDraft=r.body;
removeDraft.nodes.find(n=>n.kind==='category').dataTranslations=[];
r=await request(meta,'PUT',removeDraft,owner);assert.equal(r.status,200,JSON.stringify(r.body));
library=await request(space,'GET',null,owner);
assert.equal(library.body.folders.find(f=>f.id===folder).localizedName,undefined);
assert.equal(library.body.trees.find(t=>t.id===treeId).localizedName.variants.de,'Baum');
// Stale saves cannot overwrite a newer library.
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,409);
r=await request(meta,'GET',null,owner);draft=r.body;
const newFolder={id:'new-folder',parentId:null,kind:'category',name:'New folder',color:'#abcdef',image:'',description:'Private note',props:[],order:1};
const copy={...draft.nodes.find(n=>n.kind==='item'),id:'copy',parentId:'new-folder',name:'Copied tree'};
draft.nodes.push(newFolder,copy);
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,200,JSON.stringify(r.body));
const copied=r.body.nodes.find(n=>n.name==='Copied tree'),newFolderId=r.body.nodes.find(n=>n.name==='New folder').id;
r=await request(trees,'GET',null,owner,'?id='+copied.id.slice(5));assert.equal(r.body.visibility,'private');assert.equal(r.body.nodes[0].name,'Content preserved');assert.equal(r.body.folder,newFolderId.slice(7));
// A real tree cannot parent library nodes and an existing resource cannot change kind.
r=await request(meta,'GET',null,owner);draft=r.body;
let invalid=structuredClone(draft);invalid.nodes.find(n=>n.id===newFolderId).parentId='tree:'+treeId;
r=await request(meta,'PUT',invalid,owner);assert.equal(r.status,400);
invalid=structuredClone(draft);invalid.nodes.find(n=>n.id==='tree:'+treeId).kind='category';
r=await request(meta,'PUT',invalid,owner);assert.equal(r.status,400);
invalid=structuredClone(draft);invalid.nodes.push({...copy,id:'forged',metaSource:'tree:'+otherTree,parentId:null});
r=await request(meta,'PUT',invalid,owner);assert.equal(r.status,400);
r=await request(meta,'PUT',draft,other);assert.equal(r.status,409);
// Concurrent creation or content save invalidates the snapshot, even without folder revision changes.
r=await request(trees,'POST',{name:'Concurrent',type:'content',nodes:[]},owner);assert.equal(r.status,201);
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,409);
r=await request(meta,'GET',null,owner);draft=r.body;
const originalBatch=DB.batch;let injected=false;
DB.batch=async function(statements){
 if(!injected && statements[0].sql.startsWith('UPDATE library_state')){
  injected=true;sqlite.prepare('UPDATE trees SET version=version+1 WHERE id=?').run(treeId);
 }
 return originalBatch.call(this,statements);
};
const beforeName=sqlite.prepare('SELECT name FROM trees WHERE id=?').get(treeId).name;
draft.nodes.find(n=>n.id==='tree:'+treeId).name='Should not save';
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,409);assert(injected);assert.equal(sqlite.prepare('SELECT name FROM trees WHERE id=?').get(treeId).name,beforeName);
DB.batch=originalBatch;
// Removing a folder subtree deletes its represented trees only when saved.
r=await request(meta,'GET',null,owner);draft=r.body;
draft.nodes=draft.nodes.filter(n=>n.id!==newFolderId && n.parentId!==newFolderId);
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,200,JSON.stringify(r.body));
assert(!sqlite.prepare('SELECT id FROM trees WHERE id=?').get(copied.id.slice(5)));
assert(sqlite.prepare('SELECT id FROM trees WHERE id=?').get(otherTree));
r=await request(space,'GET',null,owner);assert(!r.body.trees.some(t=>t.id===rootId));
r=await request(meta,'GET',null,owner);assert.equal(r.status,200);assert.equal(r.body.id,rootId);
console.log('PASS meta tree: owner isolation, protected virtual root, staged edits, atomic saves and conflict guards, rename/move/create/copy/delete with actual tree content preserved');

// Meta fields update real type and visibility without bypassing publication approval.
r=await request(meta,'GET',null,owner);draft=r.body;
let target=draft.nodes.find(n=>n.id==='tree:'+treeId);target.metaType='tasks';target.metaVisibility='public';
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,200,JSON.stringify(r.body));
let actual=sqlite.prepare('SELECT type,visibility,pending FROM trees WHERE id=?').get(treeId);
assert.equal(actual.type,'tasks');assert.equal(actual.visibility,'private');assert.equal(actual.pending,1);
assert.equal(r.body.nodes.find(n=>n.id==='tree:'+treeId).metaVisibility,'requestPublic');
r=await request(meta,'GET',null,owner);draft=r.body;
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT pending FROM trees WHERE id=?').get(treeId).pending,1,'unrelated save preserves pending requests');
r=await request(meta,'GET',null,owner);draft=r.body;draft.nodes.find(n=>n.id==='tree:'+treeId).metaVisibility='private';
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,200);assert.equal(sqlite.prepare('SELECT pending FROM trees WHERE id=?').get(treeId).pending,0);
r=await request(meta,'GET',null,owner);draft=r.body;draft.propertyDefinitions=[{id:'p',name:'Custom',type:'text',children:[]}];
r=await request(meta,'PUT',draft,owner);assert.equal(r.status,400,'custom schemas cannot be saved in meta');
console.log('PASS real meta fields: type, private visibility, approval-required publication and schema restrictions');
