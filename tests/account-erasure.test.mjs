import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){const url=new URL(s+'.ts',c.parentURL);if(existsSync(fileURLToPath(url)))return {url:url.href,shortCircuit:true};}return next(s,c)}});
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+f,'utf8'));
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async run(){if(/^SELECT/i.test(this.sql))return {results:sqlite.prepare(this.sql).all(...this.args),success:true,meta:{changes:0}};const r=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(r.changes)}}}async first(){return sqlite.prepare(this.sql).get(...this.args)||null}async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}}
const DB={prepare(sql){return new Statement(sql)},async batch(ss){sqlite.exec('BEGIN');try{const rows=[];for(const s of ss)rows.push(await s.run());sqlite.exec('COMMIT');return rows}catch(e){console.error('test transaction:',e.message);sqlite.exec('ROLLBACK');throw e}}};
const files=new Map();let failDeletes=false;
const BUCKET={async put(k,v){files.set(k,typeof v==='string'?new TextEncoder().encode(v):new Uint8Array(v))},async get(k){const b=files.get(k);return b?{async text(){return new TextDecoder().decode(b)},async json(){return JSON.parse(new TextDecoder().decode(b))},async arrayBuffer(){return b.slice().buffer}}:null},async delete(keys){if(failDeletes)throw Error('Storage unavailable');for(const k of Array.isArray(keys)?keys:[keys])files.delete(k)},async list({prefix='',cursor}={}){const all=[...files.keys()].filter(k=>k.startsWith(prefix)&&(!cursor||k>cursor)).sort(),keys=all.slice(0,3);return {objects:keys.map(key=>({key})),truncated:all.length>keys.length,cursor:keys.at(-1)}}};
globalThis.__env={DB,BUCKET,AUTH_PEPPER:'test-pepper',ADMIN_EMAIL:'admin@example.test'};
const {hashPassword,session,storeNodes,readNodes}=await import('../src/infrastructure/cloudflare/server.ts');
const backups=await import('../src/application/backups/backups.ts'),route=await import('../app/api/account-erasure/route.ts');
const password='synthetic-deletion-password';const credentials={};
for(const [id,role] of [['admin','admin'],['alice','user'],['bob','user'],['carol','user']]){
 sqlite.prepare('INSERT INTO users(id,email,salt,hash,role,must_change,created,email_verified) VALUES(?,?,?,?,?,0,1,1)').run(id,id+'@example.test','salt',await hashPassword(password,'salt'),role);
 credentials[id]=(await session(id)).split(';')[0];
}
const image=crypto.randomUUID(),other=crypto.randomUUID();for(const [id,owner]of [[image,'alice'],[other,'bob']]){await BUCKET.put(id,new Uint8Array([137,80,78,71,1,2,3]));sqlite.prepare('INSERT INTO media VALUES(?,?,?)').run(id,owner,'image/png')}
const node=(id,media)=>({id,parentId:null,kind:'item',name:id,description:'safe synthetic',image:'/api/media?id='+media,color:'#73dcc5',props:[],order:0});
for(const [id,owner,nodes]of [['alice-tree','alice',[node('a',image)]],['bob-tree','bob',[node('b',other),{...node('shared',image),order:1}]]]){
 const s=await storeNodes(id,nodes);sqlite.prepare('INSERT INTO trees(id,owner,name,type,data,media_refs,updated) VALUES(?,?,?,?,?,?,1)').run(id,owner,id,'content',s.data,s.mediaRefs);
}
sqlite.exec("INSERT INTO user_preferences(owner,key,value,updated) VALUES ('alice','internal:community-contact:bob','{}',1),('bob','internal:community-contact:alice','{}',1),('bob','keep','{}',1); INSERT INTO permission_groups(id,owner_id,name) VALUES ('bg','bob','Bob group'); INSERT INTO permission_group_members(group_id,email) VALUES('bg','alice@example.test'),('bg','carol@example.test'); INSERT INTO account_tokens(token,user_id,purpose,expires) VALUES('test-token','alice','verify',9999999999999); INSERT INTO draft_tree_deletions(owner,tree_id) VALUES('alice','older-alice-tree');");
const point=await backups.createBackup();
const origin='https://test.example';
async function call(actor,method,body){const r=new Request(origin+'/api/account-erasure',{method,headers:{'Content-Type':'application/json',Origin:origin,Cookie:credentials[actor]||''},body:method==='GET'?undefined:JSON.stringify(body)});const out=await route[method](r);return {status:out.status,body:await out.json()};}
assert.equal((await call('admin','POST',{action:'erase',id:'alice',confirmation:'alice'})).status,404,'no destructive action without verified request');
assert.equal((await call('bob','POST',{action:'erase',id:'alice',confirmation:'alice'})).status,403);
assert.equal((await call('alice','POST',{action:'request',password:'incorrect',confirmation:true})).status,403);
assert.equal((await call('alice','POST',{action:'request',password,confirmation:false})).status,400);
assert.equal((await call('alice','POST',{action:'request',password,confirmation:true})).status,200);
assert.ok((await call('alice','GET')).body.requestedAt);
assert.equal((await call('bob','GET')).body.requestedAt,null);
assert.equal((await call('alice','POST',{action:'cancel',password})).status,200);
assert.equal((await call('alice','GET')).body.requestedAt,null);
assert.equal((await call('alice','POST',{action:'request',password,confirmation:true})).status,200);
const admin=await call('admin','GET');assert.deepEqual(admin.body.requests.map(r=>r.id),['alice']);
assert.equal((await call('admin','POST',{action:'erase',id:'alice',confirmation:'bob'})).status,400);
assert.ok(sqlite.prepare("SELECT id FROM trees WHERE id='alice-tree'").get());
sqlite.prepare("INSERT INTO maintenance_locks VALUES('backups','other',?)").run(Date.now()+10000);assert.equal((await call('admin','POST',{action:'erase',id:'alice',confirmation:'alice'})).status,500);assert.ok(sqlite.prepare("SELECT id FROM users WHERE id='alice'").get());assert.equal(sqlite.prepare("SELECT user_id FROM account_erasure_jobs WHERE user_id='alice'").get(),undefined);sqlite.exec("DELETE FROM maintenance_locks WHERE id='backups'");
failDeletes=true;
const erasure=await call('admin','POST',{action:'erase',id:'alice',confirmation:'alice'});assert.equal(erasure.status,200);assert.equal(erasure.body.complete,false);
assert.equal(sqlite.prepare("SELECT id FROM users WHERE id='alice'").get(),undefined);assert.equal(sqlite.prepare("SELECT id FROM trees WHERE id='alice-tree'").get(),undefined);assert.equal(sqlite.prepare("SELECT id FROM tree_chunks WHERE tree_id='alice-tree'").get(),undefined);
assert.equal(sqlite.prepare("SELECT id FROM media WHERE owner='alice'").get(),undefined);assert.equal(sqlite.prepare("SELECT token FROM sessions WHERE user_id='alice'").get(),undefined);assert.equal(sqlite.prepare("SELECT token FROM account_tokens WHERE user_id='alice'").get(),undefined);
assert.ok(sqlite.prepare("SELECT id FROM trees WHERE id='bob-tree'").get());assert.ok(sqlite.prepare("SELECT id FROM permission_groups WHERE id='bg'").get());assert.equal(sqlite.prepare("SELECT email FROM permission_group_members WHERE group_id='bg' AND email='alice@example.test'").get(),undefined);assert.ok(sqlite.prepare("SELECT email FROM permission_group_members WHERE group_id='bg' AND email='carol@example.test'").get());
assert.equal(sqlite.prepare("SELECT key FROM user_preferences WHERE owner='bob' AND key='internal:community-contact:alice'").get(),undefined);assert.ok(sqlite.prepare("SELECT key FROM user_preferences WHERE owner='bob' AND key='keep'").get());
assert.equal((await call('alice','GET')).body.authenticated,false);await assert.rejects(backups.inspectTreeBackup(point.id,'alice-tree'),/Tree erased/);
assert.throws(()=>sqlite.prepare("INSERT INTO media VALUES(?,?,?)").run(crypto.randomUUID(),'alice','image/png'),/erased account/);
assert.throws(()=>sqlite.prepare("INSERT INTO trees(id,owner,name,type,data,updated) VALUES('late','alice','Late','content','[]',1)").run(),/erased account/);
failDeletes=false;assert.equal((await call('admin','POST',{action:'finish',id:'alice'})).body.complete,true);
assert.equal(files.has(image),false);assert.equal(files.has('backups/v1/'+point.id+'/trees/alice-tree.json'),false);assert.equal(files.has('backups/v1/'+point.id+'/media/'+image),false);assert.ok(files.has(other));
const manifest=await backups.getBackup(point.id);assert.deepEqual(manifest.trees.map(t=>t.id),['bob-tree']);assert.deepEqual(manifest.media.map(m=>m.id),[other]);
// Restoring an independent tree may remove an attachment erased by its former
// uploader; it never restores that removed object or deletes the live tree.
const preview=await backups.inspectTreeBackup(point.id,'bob-tree');assert.equal(preview.tree.nodes.find(n=>n.id==='shared').image,'');assert.equal(preview.tree.nodes.find(n=>n.id==='b').image,'/api/media?id='+other);
const restored=await backups.restoreTree(point.id,'bob-tree','bob');assert.ok(restored.id);assert.equal((await readNodes(sqlite.prepare('SELECT * FROM trees WHERE id=?').get(restored.id))).find(n=>n.id==='shared').image,'');assert.ok(sqlite.prepare("SELECT id FROM trees WHERE id='bob-tree'").get());
await backups.createBackup();
assert.equal((await call('admin','POST',{action:'finish',id:'alice'})).body.complete,true,'cleanup idempotent');
assert.equal((await call('admin','POST',{action:'manual',email:'carol@example.test',confirmation:'carol@example.test',identityVerified:false})).status,400);
assert.equal((await call('admin','POST',{action:'manual',email:'carol@example.test',confirmation:'carol@example.test',identityVerified:true})).status,200);
assert.deepEqual((await call('admin','GET')).body.requests.map(r=>r.id),['carol']);assert.ok(sqlite.prepare("SELECT id FROM users WHERE id='carol'").get());
console.log('PASS account erasure: verified request, admin scope, atomic relational removal, protected unrelated data, retryable R2 and backup scrub, tombstone restore guards and verified email path');
