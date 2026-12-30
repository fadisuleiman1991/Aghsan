import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({resolve(specifier,context,next){
  if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};
  if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){
    const resolved=new URL(specifier+'.ts',context.parentURL);
    if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};
  }
  return next(specifier,context);
}});
const sqlite=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
// Unrelated route fixtures represent users who have already accepted the current conduct terms.
const {termsVersion:fixtureTermsVersion}=await import("../src/shared/accounts/moderation.ts");
sqlite.exec(`CREATE TRIGGER test_fixture_accept_terms AFTER INSERT ON users BEGIN INSERT OR IGNORE INTO accepted_terms(user_id,version,accepted_at) VALUES (NEW.id,'${fixtureTermsVersion}',0); END`);
let failDelete=false;
class Statement{
  constructor(sql,args=[]){this.sql=sql;this.args=args}
  bind(...args){return new Statement(this.sql,args)}
  async run(){
    if(/^SELECT/i.test(this.sql))return {results:sqlite.prepare(this.sql).all(...this.args),success:true,meta:{changes:0}};
    if(failDelete&&/^DELETE FROM trees/i.test(this.sql))throw Error('interrupted delete');
    const r=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(r.changes)}};
  }
  async first(){return sqlite.prepare(this.sql).get(...this.args)||null}
  async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}
}
const DB={prepare(sql){return new Statement(sql)},async batch(statements){
  sqlite.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e}
}};
globalThis.__env={DB,AUTH_PEPPER:'draft-lifecycle-test'};
const server=await import('../src/infrastructure/cloudflare/server.ts');
const trees=await import('../app/api/trees/route.ts');
const space=await import('../app/api/workspace/route.ts');
const meta=await import('../app/api/meta/route.ts');
const {readDraftStatuses,unknownDraftStatuses}=await import('../src/infrastructure/browser/draft-lifecycle.ts');
const base='https://local.example.test';
const account=(id,mustChange=0)=>sqlite.prepare('INSERT INTO users(id,email,salt,hash,role,must_change,created) VALUES (?,?,?,?,?,?,0)').run(id,id+'@test.example','s','h','user',mustChange);
for(const id of ['owner','other'])account(id);
account('locked',1);
const owner=(await server.session('owner')).split(';')[0], other=(await server.session('other')).split(';')[0], locked=(await server.session('locked')).split(';')[0];
async function request(module,method,body,cookie='',query=''){
  const r=await module[method](new Request(base+'/api/test'+query,{method,headers:{'Content-Type':'application/json','Origin':base,...(cookie?{Cookie:cookie}:{})},body:method==='GET'?undefined:JSON.stringify(body)}));
  return {status:r.status,body:await r.json()};
}
const create=async(name,cookie=owner,folder=null)=>{
  const r=await request(trees,'POST',{name,type:'content',nodes:[],folder},cookie);
  assert.equal(r.status,201,JSON.stringify(r.body));return r.body.id;
};
const folder=async(name,parent=null)=>{
  const revision=(await request(space,'GET',null,owner)).body.folderRevision;
  const r=await request(space,'POST',{action:'folder',name,parent,libraryVersion:revision},owner);
  assert.equal(r.status,200,JSON.stringify(r.body));return r.body.id;
};
const archive=async(kind,id,archived)=>{
  const revision=(await request(space,'GET',null,owner)).body.folderRevision;
  const r=await request(space,'POST',{action:'archiveLibraryItem',kind,id,archived,libraryVersion:revision},owner);
  assert.equal(r.status,200,JSON.stringify(r.body));
};
async function statuses(ids,cookie=owner,typeIds=[]){
  const r=await request(space,'POST',{action:'draftLifecycle',treeIds:ids,typeIds},cookie);
  assert.equal(r.status,200,JSON.stringify(r.body));return r.body;
}
const mapRows=rows=>Object.fromEntries(rows.map(({id,state})=>[id,state]));

test('draft lifecycle distinguishes reversible tree and ancestor-folder archive from deletion',async()=>{
  const outer=await folder('Outer'), inner=await folder('Inner',outer), child=await create('Nested',owner,inner), direct=await create('Direct');
  await archive('folder',outer,true);await archive('tree',direct,true);
  const prior=await statuses([child,direct]);assert.deepEqual(mapRows(prior.trees),{[child]:'archived',[direct]:'archived'});
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM draft_tree_deletions').get().n,0,'archive must never produce deletion receipts');
  await archive('tree',direct,false);await archive('folder',outer,false);
  assert.deepEqual(mapRows((await statuses([child,direct])).trees),{[child]:'active',[direct]:'active'});
  assert.equal((await request(trees,'GET',null,owner,'?id='+child)).status,200);
});

test('only successful owner hard deletion records durable receipts, including meta-tree changes',async()=>{
  const victim=await create('Victim'), foreign=await create('Foreign',other), secondary=await create('Meta victim');
  const check=async(id,state)=>assert.equal((await statuses([id])).trees[0].state,state);
  assert.equal((await request(trees,'DELETE',{id:victim},other)).status,403);await check(victim,'active');
  failDelete=true;try{assert.notEqual((await request(trees,'DELETE',{id:victim},owner)).status,200)}finally{failDelete=false}
  await check(victim,'active');assert.equal(sqlite.prepare('SELECT count(*) AS n FROM draft_tree_deletions').get().n,0);
  assert.equal((await request(trees,'DELETE',{id:victim},owner)).status,200);await check(victim,'deleted');
  assert.equal((await statuses([victim],other)).trees[0].state,'unavailable');
  assert.equal((await statuses([foreign])).trees[0].state,'unavailable');
  const snapshot=(await request(meta,'GET',null,owner)).body;
  const malformed={...snapshot,metaSnapshot:'stale',nodes:snapshot.nodes.filter(n=>n.id!=='tree:'+secondary)};
  assert.equal((await request(meta,'PUT',malformed,owner)).status,409);await check(secondary,'active');
  const deletion={...snapshot,nodes:snapshot.nodes.filter(n=>n.id!=='tree:'+secondary)};
  failDelete=true;try{assert.notEqual((await request(meta,'PUT',deletion,owner)).status,200)}finally{failDelete=false}
  await check(secondary,'active');
  assert.equal((await request(meta,'PUT',deletion,owner)).status,200);await check(secondary,'deleted');
  assert.equal((await request(space,'POST',{action:'draftLifecycle',treeIds:[victim],typeIds:[]},locked)).status,401);
  assert.equal((await request(space,'POST',{action:'draftLifecycle',treeIds:[victim],typeIds:[]})).status,401);
  assert.equal((await request(space,'POST',{action:'draftLifecycle',treeIds:Array.from({length:51},(_,i)=>'id'+i),typeIds:[]},owner)).status,400);
  assert.equal((await request(space,'POST',{action:'draftLifecycle',treeIds:[1],typeIds:[]},owner)).status,400);
  assert.equal((await statuses(['legacy-or-never-existing'])).trees[0].state,'unavailable');
  assert.deepEqual(sqlite.prepare('SELECT owner,tree_id FROM draft_tree_deletions ORDER BY tree_id').all().map(row=>({...row})),[victim,secondary].sort().map(tree_id=>({owner:'owner',tree_id})));
});

const draft=(treeId,owner='owner')=>({key:owner+':'+treeId,owner,treeId,updated:1,baseVersion:1,tree:{id:treeId,owner,name:treeId,nodes:[],version:1}});
test('draft status requests are bounded and strictly owner-scoped; projections use their source',async()=>{
  const items=[draft('live'),draft('property_tree_live'),draft('missing'),draft('meta_owner'),draft('property_tree_meta_owner'),draft('property_tree_system-property-schema'),draft('property_tree_type_schema_custom'),draft('secret','other')];
  for(let i=0;i<55;i++)items.push(draft('tree'+i));
  const pages=[];
  const result=await readDraftStatuses('owner',items,async request=>{
    pages.push(request);assert(request.treeIds.length+request.typeIds.length<=50);
    return {owner:'owner',trees:request.treeIds.map(id=>({id,state:id==='live'?'archived':'unavailable'})),types:request.typeIds.map(id=>({id,state:'active'}))};
  });
  assert.equal(pages.length,2);assert.equal(pages.flatMap(p=>p.treeIds).filter(id=>id==='live').length,1);
  assert.equal(result.get('live'),'archived');assert.equal(result.get('property_tree_live'),'archived');
  assert.equal(result.get('meta_owner'),'active');assert.equal(result.get('property_tree_meta_owner'),'active');assert.equal(result.get('property_tree_system-property-schema'),'active');assert.equal(result.get('property_tree_type_schema_custom'),'active');
  assert.equal(result.get('secret'),undefined);assert.equal(unknownDraftStatuses('owner',items).get('missing'),'unavailable');
  await assert.rejects(readDraftStatuses('owner',[draft('live')],async()=>({owner:'other',trees:[{id:'live',state:'deleted'}],types:[]})));
  await assert.rejects(readDraftStatuses('owner',[draft('live')],async()=>({owner:'owner',trees:[{id:'unexpected',state:'deleted'}],types:[]})));
  await assert.rejects(readDraftStatuses('owner',[draft('live')],async()=>({owner:'owner',trees:[],types:[]})));
  await assert.rejects(readDraftStatuses('owner',[draft('live')],async()=>{throw Error('offline')}));
});
