import {Miniflare} from 'miniflare';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
registerHooks({resolve(specifier,context,next){if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__env',shortCircuit:true};if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const {permissionPolicyUnchangedSql,fieldRulesSql}=await import('../src/domain/permissions/queries.ts');
const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',compatibilityDate:'2025-01-01',d1Databases:{DB:'permission-only-synthetic-test'},host:'127.0.0.1',port:0});
try{
 const db=await mf.getD1Database('DB');
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()){
   for(const stmt of readFileSync('drizzle/'+f,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean)){
     try{await db.prepare(stmt).run();}catch(e){throw Error(f+': '+e.message)}
   }
 }
 for(const id of ['a','b'])await db.prepare("INSERT INTO users(id,email,salt,hash,created,email_verified) VALUES(?,?,?,?,0,1)").bind(id,id+'@example.test','salt','hash').run();
 await db.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('t','a','Demo','content','[]',?,0)").bind(JSON.stringify([{id:'test',children:[]}])).run();
 await db.prepare("INSERT INTO permission_groups(id,owner_id,name) VALUES('g','a','Group')").run();
 await db.prepare("INSERT INTO permission_group_members(group_id,email) VALUES('g','b@example.test')").run();
 await db.prepare("INSERT INTO permission_group_trees(group_id,tree_id,whole_role,scope_mode) VALUES('g','t','edit','whole')").run();
 await db.prepare("INSERT INTO permission_group_fields(group_id,tree_id,field_key,role) VALUES('g','t','custom:test','none')").run();
 assert.equal((await db.prepare("SELECT scope_mode FROM permission_scoped_grants WHERE tree_id='t' AND user_id='b'").first()).scope_mode,'scoped');
 await db.prepare("UPDATE trees SET property_schema='[]' WHERE id='t'").run();
 assert.equal((await db.prepare("SELECT count(*) n FROM permission_group_fields").first()).n,0);
 assert.equal((await db.prepare("SELECT scope_mode FROM permission_scoped_grants WHERE tree_id='t' AND user_id='b'").first()).scope_mode,'scoped');
 assert.equal((await db.prepare("SELECT count(*) n FROM effective_tree_grants").first()).n,0);
 const fingerprint=JSON.stringify((await db.prepare(fieldRulesSql).bind('t','b').all()).results);
 const guarded=()=>db.prepare(`UPDATE trees SET version=version+1 WHERE id=?1 AND ${permissionPolicyUnchangedSql('?1','?2','?3')}`).bind('t','b',fingerprint).run();
 assert.equal((await guarded()).meta.changes,1);
 await db.prepare("INSERT INTO permission_group_fields(group_id,tree_id,field_key,role) VALUES('g','t','builtin:name','read')").run();
 assert.equal((await guarded()).meta.changes,0);
 await db.prepare("DELETE FROM permission_group_fields WHERE group_id='g' AND tree_id='t'").run();
 assert.equal((await guarded()).meta.changes,1);
 await db.prepare("DELETE FROM permission_group_members WHERE group_id='g' AND email='b@example.test'").run();
 assert.equal((await guarded()).meta.changes,0);
 // Actual authenticated HTTP routes backed by the isolated Miniflare D1.
 globalThis.__env={DB:db,AUTH_PEPPER:'permission-smoke-only'};
 const server=await import('../src/infrastructure/cloudflare/server.ts');
 const {termsVersion}=await import("../src/shared/accounts/moderation.ts");
 await db.prepare("INSERT INTO accepted_terms(user_id,version,accepted_at) SELECT id,?,0 FROM users").bind(termsVersion).run();
 const edit=await import('../app/api/permission-tree/route.ts');
 const proposals=await import('../app/api/permission-proposals/route.ts');
 const sessionA=(await server.session('a')).split(';')[0],sessionB=(await server.session('b')).split(';')[0];
 const node={id:'n',parentId:null,kind:'item',name:'private',description:'private',image:'',color:'#abcdef',order:0,props:[{id:'p',name:'Caption',value:'before',children:[]}]};
 const defs=[{id:'p',name:'Caption',type:'text',options:[],children:[]}];
 await db.prepare("INSERT INTO trees(id,owner,name,type,data,property_schema,updated) VALUES('t2','a','Demo2','content',?,?,0)").bind(JSON.stringify([node]),JSON.stringify(defs)).run();
 await db.prepare("INSERT INTO permission_group_members(group_id,email) VALUES('g','b@example.test')").run();
 await db.prepare("INSERT INTO permission_group_trees(group_id,tree_id,whole_role,scope_mode) VALUES('g','t2','none','scoped')").run();
 await db.prepare("INSERT INTO permission_group_fields(group_id,tree_id,field_key,role) VALUES('g','t2','custom:p','edit')").run();
 const req=(path,body,cookie)=>new Request('https://permission-test.example'+path,{method:'POST',headers:{Origin:'https://permission-test.example','Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
 // The new add-node attachment must be atomic, owner-only and insert-only.
 const groupApi=await import('../app/api/permission-groups/route.ts');
 const folderResponse=await groupApi.POST(req('/api/permission-groups',{action:'createFolder',name:'QA Folder'},sessionA));
 assert.equal(folderResponse.status,200,await folderResponse.clone().text());
 const folderId=(await folderResponse.json()).id;
 const groupResponse=await groupApi.POST(req('/api/permission-groups',{action:'createGroup',name:'QA Group',folderId},sessionA));
 assert.equal(groupResponse.status,200,await groupResponse.clone().text());
 const groupId=(await groupResponse.json()).id;
 const attach={action:'attachTree',groupId,treeId:'t2'};
 assert.equal((await groupApi.POST(req('/api/permission-groups',attach,sessionB))).status,404);
 const attached=await groupApi.POST(req('/api/permission-groups',attach,sessionA));
 assert.equal(attached.status,200,await attached.clone().text());
 assert.equal((await groupApi.POST(req('/api/permission-groups',{action:'setTreeRole',groupId,treeId:'t2',role:'edit',scopeMode:'whole'},sessionA))).status,200);
 assert.equal((await groupApi.POST(req('/api/permission-groups',attach,sessionA))).status,404);
 assert.equal((await db.prepare("SELECT whole_role FROM permission_group_trees WHERE group_id=? AND tree_id='t2'").bind(groupId).first()).whole_role,'edit');
 // The viewer's folder and departure are independent of owner folders
 // and preserve the original grant from g on the same tree.
 const guestFolderResponse=await groupApi.POST(req('/api/permission-groups',{action:'createFolder',name:'Received'},sessionB));
 assert.equal(guestFolderResponse.status,200,await guestFolderResponse.clone().text());
 const guestFolder=(await guestFolderResponse.json()).id;
 const invite={action:'addMember',groupId,email:'b@example.test'};
 assert.equal((await groupApi.POST(req('/api/permission-groups',invite,sessionA))).status,200);
 const move={action:'moveIncomingGroup',groupId,folderId:guestFolder};
 assert.equal((await groupApi.POST(req('/api/permission-groups',{...move,folderId},sessionB))).status,404);
 assert.equal((await groupApi.POST(req('/api/permission-groups',move,sessionB))).status,200);
 assert.equal((await db.prepare("SELECT folder_id FROM permission_incoming_placements WHERE group_id=? AND user_id='b'").bind(groupId).first()).folder_id,guestFolder);
 assert.equal((await groupApi.POST(req('/api/permission-groups',{action:'leaveGroup',groupId},sessionB))).status,200);
 assert.equal(await db.prepare("SELECT 1 FROM permission_active_members WHERE group_id=? AND user_id='b'").bind(groupId).first(),null);
 assert.equal((await db.prepare("SELECT count(*) n FROM permission_scoped_grants WHERE group_id='g' AND tree_id='t2' AND user_id='b'").first()).n,1);
 assert.equal((await groupApi.POST(req('/api/permission-groups',{action:'deleteFolder',folderId:guestFolder},sessionB))).status,200);
 assert.equal((await groupApi.POST(req('/api/permission-groups',invite,sessionA))).status,200);
 assert.ok(await db.prepare("SELECT 1 FROM permission_active_members WHERE group_id=? AND user_id='b'").bind(groupId).first());
 // D1 must execute the descendant folder trigger during a cascading delete.
 const recursiveFolderResponse=await groupApi.POST(req('/api/permission-groups',{action:'createFolder',name:'Root receive'},sessionB));
 const recursiveFolder=(await recursiveFolderResponse.json()).id;
 const childFolderResponse=await groupApi.POST(req('/api/permission-groups',{action:'createFolder',name:'Child receive',parentId:recursiveFolder},sessionB));
 const childFolder=(await childFolderResponse.json()).id;
 assert.equal((await groupApi.POST(req('/api/permission-groups',{...move,folderId:childFolder},sessionB))).status,200);
 assert.equal((await groupApi.POST(req('/api/permission-groups',{action:'deleteFolder',folderId:recursiveFolder},sessionB))).status,200);
 assert.equal(await db.prepare("SELECT 1 FROM permission_active_members WHERE group_id=? AND user_id='b'").bind(groupId).first(),null);
 assert.ok(await db.prepare("SELECT id FROM permission_groups WHERE id=?").bind(groupId).first());

 assert.equal((await groupApi.POST(req('/api/permission-groups',{action:'deleteGroup',groupId},sessionA))).status,200);
 assert.equal((await groupApi.POST(req('/api/permission-groups',{action:'deleteFolder',folderId},sessionA))).status,200);
 const patches=[{nodeId:'n',field:'custom:p',value:'direct'}];
 const result=await edit.POST(req('/api/permission-tree',{id:'t2',version:1,intent:'edit',patches},sessionB));
 assert.equal(result.status,200,await result.clone().text());
 const row=await db.prepare("SELECT * FROM trees WHERE id='t2'").first();assert.equal(row.version,2);
 assert.equal((await server.readNodes(row))[0].props[0].value,'direct');
 await db.prepare("UPDATE permission_group_fields SET role='propose' WHERE group_id='g' AND tree_id='t2' AND field_key='custom:p'").run();
 patches[0].value='proposal';
 const proposed=await edit.POST(req('/api/permission-tree',{id:'t2',version:2,intent:'propose',patches},sessionB));assert.equal(proposed.status,200,await proposed.clone().text());
 const proposalId=(await proposed.json()).proposalId;assert.ok(proposalId);
 const approved=await proposals.POST(req('/api/permission-proposals',{id:'t2',proposalId,action:'approve'},sessionA));assert.equal(approved.status,200,await approved.clone().text());
 const after=await db.prepare("SELECT * FROM trees WHERE id='t2'").first();assert.equal(after.version,3);assert.equal((await server.readNodes(after))[0].props[0].value,'proposal');
 assert.equal((await db.prepare("SELECT count(*) n FROM permission_scoped_proposals WHERE id=?").bind(proposalId).first()).n,0);

 const trees=await import('../app/api/trees/route.ts');
 const workspace=await import('../app/api/workspace/route.ts');
 const list=async cookie=>{
   const result=await workspace.GET(new Request('https://permission-test.example/api/workspace',{headers:{Cookie:cookie}}));
   assert.equal(result.status,200);
   return (await result.json()).trees;
 };
 const get=(id,cookie)=>trees.GET(new Request('https://permission-test.example/api/trees?id='+id,{headers:{Cookie:cookie}}));
 const remove=(id,cookie)=>trees.DELETE(new Request('https://permission-test.example/api/trees',{method:'DELETE',headers:{Origin:'https://permission-test.example','Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({id})}));
 const task={...node,id:'task',name:'Synthetic imported task',status:'todo'};
 // A regular blank tree and a task tree imported through server validation/creation
 // each get a save-activity row. D1 counts cascading activity deletion, too.
 for(const body of [{name:'Blank',type:'content',nodes:[]},{name:'Synthetic import',type:'tasks',nodes:[task],propertyDefinitions:defs}]){
   const validation=await trees.POST(req('/api/trees',{action:'validateImport',...body},sessionA));
   assert.equal(validation.status,200,await validation.clone().text());
   const created=await trees.POST(req('/api/trees',body,sessionA));
   assert.equal(created.status,201,await created.clone().text());
   const {id}=await created.json();
   assert.ok((await list(sessionA)).some(x=>x.id===id&&x.owner==='a'));
   assert.ok(!(await list(sessionB)).some(x=>x.id===id));
   const reading=await get(id,sessionA);
   assert.equal(reading.status,200,await reading.clone().text());
   assert.equal((await reading.json()).collaborationAccess,'owner');
   assert.equal((await get(id,sessionB)).status,404);
   assert.equal((await remove(id,sessionB)).status,403);
   // Owner deletion succeeds despite cascading child rows.
   const deleted=await remove(id,sessionA);
   assert.equal(deleted.status,200,await deleted.clone().text());
   assert.equal((await deleted.json()).ok,true);
   const receipt=await db.prepare("SELECT tree_id FROM draft_tree_deletions WHERE owner='a' AND tree_id=?").bind(id).first();
   assert.equal(receipt.tree_id,id);
   assert.equal((await get(id,sessionA)).status,404);
   assert.ok(!(await list(sessionA)).some(x=>x.id===id));
   // Stale client's retry is idempotent for that owner alone.
   assert.equal((await remove(id,sessionA)).status,200);
   assert.equal((await remove(id,sessionB)).status,403);
 }
 assert.equal((await remove('never-existed',sessionA)).status,403);
 console.log('D1 smoke passed, all migrations; scoped access, owner create/import/read/delete and receipt-guarded replay (synthetic only)');
}finally{await mf.dispose();}
