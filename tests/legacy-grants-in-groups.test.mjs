import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(resolved))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const migrate=(db,end)=>{for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')&&Number(x.slice(0,4))<=end).sort())db.exec(readFileSync('drizzle/'+f,'utf8'));};
const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');migrate(db,29);
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async run(){return {meta:{changes:Number(db.prepare(this.sql).run(...this.args).changes)}}}async first(){return db.prepare(this.sql).get(...this.args)||null}async all(){return {results:db.prepare(this.sql).all(...this.args)}}}
globalThis.__env={DB:{prepare(sql){return new Statement(sql)},async batch(statements){db.exec('BEGIN');try{const results=[];for(const stmt of statements)results.push(await stmt.run());db.exec('COMMIT');return results;}catch(e){db.exec('ROLLBACK');throw e;}}},AUTH_PEPPER:'permission-test-pepper'};
const server=await import('../src/infrastructure/cloudflare/server.ts');
const route=await import('../app/api/permission-groups/route.ts');
const direct=await import('../src/application/http/tree-collaboration.ts');
const users={};
for(const [id,verified] of [['owner',1],['guest',1],['unverified',0],['other',1],['pendingEmail',0]]){
 db.prepare("INSERT INTO users(id,email,salt,hash,created,email_verified) VALUES(?,?,?,?,0,?)").run(id,id.toLowerCase()+'@example.test','salt','hash',verified);
 users[id]=(await server.session(id)).split(';')[0];
}
db.exec(`INSERT INTO trees(id,owner,name,type,data,updated) VALUES('t','owner','Demo','content','[]',0);
INSERT INTO tree_grants VALUES('t','guest','read',1),('t','unverified','propose',2);
INSERT INTO tree_email_grants VALUES('t','guest@example.test','edit',3),('t','pendingemail@example.test','read',4),('t','vega@example.test','read',5);`);
const roles=()=>db.prepare('SELECT * FROM effective_broad_tree_grants ORDER BY tree_id,user_id').all().map(row=>({...row}));
const before=roles();
db.exec('BEGIN');
db.exec(readFileSync('drizzle/0030_legacy_grants_in_groups.sql','utf8'));
db.exec('COMMIT');
// Verify the historical migration first, then exercise the current routes on the current schema.
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')&&Number(x.slice(0,4))>30).sort())db.exec(readFileSync('drizzle/'+f,'utf8'));
const {termsVersion}=await import("../src/shared/accounts/moderation.ts"); db.prepare("INSERT INTO accepted_terms(user_id,version,accepted_at) SELECT id,?,0 FROM users").run(termsVersion);
const origin='https://local.example.test';
const request=(method,actor,path,data)=>new Request(origin+path,{method,headers:{'Content-Type':'application/json',Origin:origin,Cookie:users[actor]},body:method==='GET'?undefined:JSON.stringify(data)});
const groups=async(actor,id)=>{const r=await route.GET(request('GET',actor,'/api/permission-groups'+(id?'?groupId='+id:'')));return {status:r.status,body:await r.json()}};
const groupPost=async(actor,data)=>{const r=await route.POST(request('POST',actor,'/api/permission-groups',data));return {status:r.status,body:await r.json()}};
const migrated=(subject)=>db.prepare('SELECT group_id FROM permission_legacy_origin WHERE subject=?').get(subject).group_id;
test('exact old effective roles retained, pending and unverified invitations retain dynamic semantics',()=>{
 assert.deepEqual(roles(),before);
 assert.equal(roles().some(r=>r.user_id==='pendingEmail'),false);
 assert.equal(roles().find(r=>r.user_id==='guest').role,'read');
 assert.equal(roles().find(r=>r.user_id==='unverified').role,'propose');
 db.exec("UPDATE users SET email_verified=1 WHERE id='pendingEmail'");
 assert.equal(roles().find(r=>r.user_id==='pendingEmail').role,'read');
 db.exec("UPDATE users SET email='new@example.test' WHERE id='unverified'");
 assert.equal(roles().find(r=>r.user_id==='unverified').role,'propose');
 assert.equal(db.prepare("SELECT email_verified FROM users WHERE id='unverified'").get().email_verified,0);
 assert.equal(db.prepare("SELECT role FROM tree_email_grants WHERE email='vega@example.test'").get().role,'read');
 assert.throws(()=>db.exec("INSERT INTO tree_grants VALUES('t','other','edit',1)"));
});
test('changing a migrated bound group to a scoped matrix cannot revive old broad grants or email fallback',()=>{
 const group=migrated('guest');
 db.prepare("INSERT INTO permission_operation_matrices(group_id,tree_id,scope_mode,matrix) VALUES (?,'t','scoped',?)").run(group,JSON.stringify({tree:{read:'none',add:'none',edit:'none',delete:'none'},fields:{}}));
 assert.equal(roles().some(r=>r.user_id==='guest'),false);
 db.prepare("DELETE FROM permission_operation_matrices WHERE group_id=? AND tree_id='t'").run(group);
 assert.equal(roles().find(r=>r.user_id==='guest').role,'read');
});
test('authenticated group management preserves account matching and hides other members/private emails',async()=>{
 const group=migrated('unverified');
 const own=await groups('owner',group); assert.equal(own.status,200);
 const alias=own.body.members[0].email;
 assert.match(alias,/@account\.invalid$/);
 assert.doesNotMatch(JSON.stringify(own.body),/new@example\.test/);
 const guest=await groups('unverified',group);assert.equal(guest.status,200);
 assert.equal(guest.body.members,undefined);
 assert.equal((await groups('other',group)).status,404);
 assert.equal((await groupPost('other',{action:'revokeMember',groupId:group,email:alias})).status,404);
 const res=await direct.PUT(request('PUT','owner','/api/tree-collaboration',{treeId:'t',email:'other@example.test',role:'edit'}));
 assert.equal(res.status,405);
 assert.equal((await groupPost('owner',{action:'revokeMember',groupId:group,email:alias})).status,200);
 assert.equal(roles().some(r=>r.user_id==='unverified'),false);
 assert.equal((await groupPost('owner',{action:'deleteGroup',groupId:migrated('guest')})).status,200);
 assert.equal(roles().find(r=>r.user_id==='guest').role,'edit');
});
test('protected historical grant fails atomically rather than partially migrating',()=>{
 const fixture=new DatabaseSync(':memory:');fixture.exec('PRAGMA foreign_keys=ON');migrate(fixture,29);
 fixture.exec("INSERT INTO users(id,email,salt,hash,created) VALUES('owner','owner@example.test','s','h',0),('guest','guest@example.test','s','h',0); INSERT INTO trees(id,owner,name,type,data,updated) VALUES('system-code','owner','Code','content','[]',0); INSERT INTO tree_grants VALUES('system-code','guest','read',1)");
 fixture.exec('BEGIN');
 assert.throws(()=>fixture.exec(readFileSync('drizzle/0030_legacy_grants_in_groups.sql','utf8')),/protected permission tree/);
 fixture.exec('ROLLBACK');
 assert.equal(fixture.prepare('SELECT count(*) n FROM tree_grants').get().n,1);
 assert.equal(fixture.prepare('SELECT count(*) n FROM permission_groups').get().n,0);
 fixture.close();
});
