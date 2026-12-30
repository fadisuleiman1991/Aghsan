import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){const url=new URL(s+'.ts',c.parentURL);if(existsSync(fileURLToPath(url)))return {url:url.href,shortCircuit:true};}return next(s,c)}});
const sqlite=new DatabaseSync(':memory:');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+f,'utf8'));
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async run(){if(/^SELECT/i.test(this.sql))return {results:sqlite.prepare(this.sql).all(...this.args),success:true,meta:{changes:0}};const r=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(r.changes)}}}async first(){return sqlite.prepare(this.sql).get(...this.args)||null}async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}}
const DB={prepare(sql){return new Statement(sql)},async batch(ss){sqlite.exec('BEGIN');try{const rows=[];for(const s of ss)rows.push(await s.run());sqlite.exec('COMMIT');return rows}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const files=new Map();let failWrites=false;
const BUCKET={async put(k,v){if(failWrites)throw Error('Storage unavailable');files.set(k,typeof v==='string'?new TextEncoder().encode(v):new Uint8Array(v))},async get(k){const b=files.get(k);if(!b)return null;return {async text(){return new TextDecoder().decode(b)},async json(){return JSON.parse(new TextDecoder().decode(b))},async arrayBuffer(){return b.slice().buffer}}},async delete(keys){for(const k of Array.isArray(keys)?keys:[keys])files.delete(k)},async list({prefix='',cursor}={}){const all=[...files.keys()].filter(k=>k.startsWith(prefix)).sort(),start=cursor?all.findIndex(k=>k>cursor):0;const keys=all.slice(start<0?all.length:start,(start<0?all.length:start)+3);const more=keys.length>0&&keys.at(-1)!==all.at(-1);return {objects:keys.map(key=>({key})),truncated:more,cursor:more?keys.at(-1):undefined}}};
globalThis.__env={DB,BUCKET,AUTH_PEPPER:'test-pepper',ADMIN_EMAIL:'admin@example.test'};
const {storeNodes,readNodes,readTreeNodeAudit,session}=await import('../src/infrastructure/cloudflare/server.ts');
const backups=await import('../src/application/backups/backups.ts'),route=await import('../app/api/backups/route.ts'),mcp=await import('../app/mcp/route.ts');
sqlite.exec("INSERT INTO users(id,email,salt,hash,role,must_change,created,email_verified) VALUES ('admin','admin@example.test','salt','hash','admin',0,1,1);INSERT INTO users(id,email,salt,hash,role,must_change,created,email_verified) VALUES ('owner','owner@example.test','salt','hash','user',0,1,1)");
const image=crypto.randomUUID();await BUCKET.put(image,new Uint8Array([137,80,78,71,1,2,3]));sqlite.prepare('INSERT INTO media VALUES (?,?,?)').run(image,'owner','image/png');
const node={id:'root',parentId:null,kind:'category',name:'شجرة النسخ',description:'UTF-8 geprüft',image:'/api/media?id='+image,color:'#73dcc5',props:[{id:'p',name:'خاصية',value:'Wert',children:[]}],order:0};
const stored=await storeNodes('tree-1',[{...node,_audit:{createdAt:100,createdBy:{primaryName:'Backup fixture'}}}]);
sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,media_refs,updated) VALUES ('tree-1','owner','Original','content',?,?,1)").run(stored.data,stored.mediaRefs);
sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,updated) VALUES ('legacy','owner','Inline','content',?,1)").run(JSON.stringify([{...node,id:'inline',image:''}]));
sqlite.prepare("UPDATE trees SET color='#123456',archived=1 WHERE id='tree-1'").run();
sqlite.prepare("INSERT INTO shared_tree_placements(owner,tree_id,folder) VALUES (?,?,NULL)").run("admin","tree-1");
const orphanMedia=crypto.randomUUID();
await BUCKET.put(orphanMedia,'orphan-private-fixture');
sqlite.prepare('INSERT INTO media VALUES (?,?,?)').run(orphanMedia,'owner','image/png');
const privateRows=[
  ['internal:community-contact:admin','private-chat-fixture'],
  ['internal:community-photo','private-avatar-fixture'],
  ['internal:recovery-request','private-recovery-fixture'],
  ['account:displayProfile','private-profile-fixture'],
];
for(const [key,value] of privateRows)sqlite.prepare('INSERT INTO user_preferences VALUES (?,?,?,?)').run('owner',key,JSON.stringify(value),1);
const point=await backups.createBackup();
assert.equal(point.version,2);assert.equal(point.trees.length,2);assert.equal(point.media.length,1);
assert.deepEqual(Object.keys(point).sort(),['created','format','id','media','trees','version']);
assert.equal((await backups.listBackups()).length,1);
assert.deepEqual(Object.keys(backups.backupSummary(point)).sort(),['created','id','media','trees']);
assert.equal(files.has('backups/v1/'+point.id+'/media/'+orphanMedia),false);
const decoder=new TextDecoder();
const written=[...files].filter(([key])=>key.startsWith('backups/v1/'+point.id+'/'));
for(const [key,value] of written){
  if(!key.endsWith('.json'))continue;
  const json=decoder.decode(value);
  for(const secret of ['owner@example.test','admin@example.test','"salt"','"hash"','"owner"','user_preferences',...privateRows.flat()])
    assert.equal(json.includes(secret),false,secret+' leaked in '+key);
}
assert.equal(sqlite.prepare('SELECT count(*) AS n FROM user_preferences WHERE owner=?').get('owner').n,privateRows.length);
const preview=await backups.inspectTreeBackup(point.id,'tree-1');assert.equal(preview.tree.nodes[0].name,node.name);
const result=await backups.restoreTree(point.id,'tree-1','admin');const restored=sqlite.prepare('SELECT * FROM trees WHERE id=?').get(result.id);assert.equal(restored.color,'#123456');assert.equal(restored.archived,1);assert.equal(restored.owner,'admin');assert.equal(restored.visibility,'private');assert.equal(restored.folder,null);const nodes=await readNodes(restored);assert.equal(nodes[0].description,node.description);assert.notEqual(nodes[0].image,node.image);const newImage=nodes[0].image.split('=')[1];assert.deepEqual(files.get(newImage),files.get(image));assert.equal(sqlite.prepare('SELECT owner FROM media WHERE id=?').get(newImage).owner,'admin');assert.equal(sqlite.prepare("SELECT name FROM trees WHERE id='tree-1'").get().name,'Original');
// A v1 recovery point still restores; none of its old account data is returned or mutated.
const legacyId=crypto.randomUUID(),oldPrefix='backups/v1/'+legacyId+'/';
const treeEntry=point.trees.find(t=>t.id==='tree-1'),imageEntry=point.media[0];
const legacyTree={...JSON.parse(decoder.decode(files.get(treeEntry.file))),owner:'owner',visibility:'public',folder:'legacy-folder'};
const v1TreeJson=JSON.stringify(legacyTree);
const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v1TreeJson)))].map(n=>n.toString(16).padStart(2,'0')).join('');
const legacyManifest={format:'aghsan-backup',version:1,id:legacyId,created:Date.now(),
  trees:[{...treeEntry,owner:'owner',file:oldPrefix+'trees/tree-1.json',sha256:digest}],
  media:[{...imageEntry,owner:'owner',file:oldPrefix+'media/'+imageEntry.id}],
  metadata:{users:[{email:'legacy-account@example.test',salt:'old-salt',hash:'old-hash'}],preferences:privateRows},
};
await BUCKET.put(oldPrefix+'manifest.json',JSON.stringify(legacyManifest));
await BUCKET.put(oldPrefix+'trees/tree-1.json',v1TreeJson);
await BUCKET.put(legacyManifest.media[0].file,files.get(imageEntry.file));
assert.ok((await backups.listBackups()).some(point=>point.id===legacyId));
const historical=await backups.inspectTreeBackup(legacyId,'tree-1');
assert.equal(historical.manifest.version,1);
assert.equal('metadata' in historical.manifest,false);
assert.equal('owner' in historical.manifest.trees[0],false);
assert.equal('visibility' in historical.tree,false);
const oldRestored=await backups.restoreTree(legacyId,'tree-1','admin');
assert.deepEqual({...sqlite.prepare('SELECT owner,visibility,folder FROM trees WHERE id=?').get(oldRestored.id)},{owner:'admin',visibility:'private',folder:null});
assert.equal(decoder.decode(files.get(oldPrefix+'manifest.json')),JSON.stringify(legacyManifest));
const path=point.trees[0].file,original=files.get(path);await BUCKET.put(path,'[]');await assert.rejects(backups.inspectTreeBackup(point.id,point.trees[0].id),/checksum/);files.set(path,original);
const old=Date.now()-3*86400000;
sqlite.prepare('UPDATE tree_chunks SET created=?').run(old);
for(const [id,created]of [['orphan-old',old],['orphan-new',Date.now()]])sqlite.prepare('INSERT INTO tree_chunks VALUES (?,?,?,?,?,?)').run(id,'absent',id,0,'[]',created);
const cleanup=await backups.maintenance();assert.equal(cleanup.removedChunks,1);assert.ok(sqlite.prepare("SELECT id FROM tree_chunks WHERE id='orphan-new'").get());assert.ok(sqlite.prepare("SELECT id FROM tree_chunks WHERE tree_id='tree-1'").get());assert.equal((await readNodes(sqlite.prepare("SELECT * FROM trees WHERE id='tree-1'").get()))[0].name,node.name);assert.deepEqual((await readTreeNodeAudit(sqlite.prepare("SELECT * FROM trees WHERE id='tree-1'").get()))[node.id],{createdAt:100,createdBy:{primaryName:'Backup fixture'}});
sqlite.prepare('INSERT INTO tree_chunks VALUES (?,?,?,?,?,?)').run('failure-orphan','absent','failure-orphan',0,'[]',old);failWrites=true;await assert.rejects(backups.maintenance(),/Storage unavailable/);failWrites=false;assert.ok(sqlite.prepare("SELECT id FROM tree_chunks WHERE id='failure-orphan'").get());assert.equal(sqlite.prepare('SELECT count(*) AS n FROM maintenance_locks').get().n,0);
// Recovery-point retention uses paginated R2 listing; keeps both minimum count and recent points.
for(let i=0;i<17;i++){const id=crypto.randomUUID();await BUCKET.put('backups/v1/'+id+'/manifest.json',JSON.stringify({...point,version:i%2?1:2,id,created:Date.now()-(30+i)*86400000,trees:[],media:[]}));await BUCKET.put('backups/v1/'+id+'/obsolete','old');}
const retained=await backups.maintenance();assert.ok(retained.removedBackups>0);const remaining=await backups.listBackups();assert.equal(remaining.length,14);assert.ok(remaining.some(b=>b.id===point.id));
sqlite.prepare("INSERT INTO maintenance_locks VALUES ('backups','other',?)").run(Date.now()+10000);await assert.rejects(backups.createBackup(),/already running/);sqlite.exec('DELETE FROM maintenance_locks');
const adminCookie=(await session('admin')).split(';')[0],ownerCookie=(await session('owner')).split(';')[0];
async function call(method,cookie,body){const r=new Request('https://test.example/api/backups',{method,headers:{'Content-Type':'application/json',Origin:'https://test.example',Cookie:cookie||''},body:method==='GET'?undefined:JSON.stringify(body)});return route[method](r)}
assert.equal((await call('GET','')).status,403);assert.equal((await call('POST',ownerCookie,{action:'create'})).status,403);assert.equal((await call('GET',adminCookie)).status,200);assert.equal((await call('POST',adminCookie,{action:'restore',backupId:point.id,treeId:'tree-1'})).status,400);
const external=new Request('https://test.example/api/backups',{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/json',Cookie:adminCookie},body:JSON.stringify({action:'create'})});assert.equal((await route.POST(external)).status,400);
const rpc=(email,id)=>mcp.POST(new Request('https://test.example/mcp',{method:'POST',headers:{'Content-Type':'application/json',...(email?{'oai-authenticated-user-email':email,'oai-authenticated-user-id':id}: {})},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'backup_status',arguments:{}}})}));
assert.equal((await rpc()).status,403);assert.equal((await rpc('other@example.test','other')).status,403);const status=await (await rpc('admin@example.test','verified-owner')).json();assert.ok(JSON.parse(status.result.content[0].text).backups.length);assert.equal(JSON.stringify(status).includes('owner@example.test'),false);
console.log('PASS backups: private tree-only snapshots of referenced media, v1 compatibility, legacy/chunk data, verified UTF-8 restore as private copy, image remapping, checksum rejection, active/recent chunk protection, failed-backup cleanup prevention, paginated retention, lease locking, admin and origin checks, owner-only MCP');
