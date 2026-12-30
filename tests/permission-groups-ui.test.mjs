import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {mockMenuDocument} from './helpers/ui-controls.mjs';
import {translateText} from '../src/shared/i18n/i18n.ts';
import {messages as m} from '../src/shared/i18n/translations.ts';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import {AppPromptContext} from '../src/shared/ui/AppPrompts.tsx';
import PermissionGroupsPanel from '../src/features/collaboration/components/PermissionGroupsPanel.tsx';
import ScopedPermissionTree from '../src/features/collaboration/components/ScopedPermissionTree.tsx';
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement,flush=()=>new Promise(r=>setImmediate(r));
const tree={id:'tree-x',name:'Shared demo',version:4,wholeTreeRole:'none',fields:[],
 propertyDefinitions:[{id:'p',name:'Allowed caption',type:'text',options:[],multiple:false,role:'edit',readOnly:false}],
 nodes:[{id:'n',parentId:null,kind:'item',order:0,props:[{id:'p',name:'Allowed caption',value:'before'}],editableFields:['custom:p']}]};
const button=(root,txt)=>root.findAllByType('button').find(b=>JSON.stringify(b.props.children,(k,v)=>k==='_owner'||k==='_store'?undefined:v)?.includes(txt));
const responses=(obj)=>new Response(JSON.stringify(obj),{status:200,headers:{'Content-Type':'application/json'}});
test('permission tree incoming groups expose no roster or owner controls, scope opens separate projection',async()=>{
 for(const lang of ['ar','de','en']){
  const t=s=>translateText(s,lang),calls=[],original=globalThis.fetch;
  globalThis.fetch=async(path,options)=>{calls.push([String(path),options?.method]);const u=new URL(String(path),'https://local.test');
    if(u.pathname==='/api/permission-groups'&&!u.search)return responses({folders:[],groups:[{id:'g',name:'Shared group',own:0,folderId:null}]});
    if(u.pathname==='/api/permission-groups'&&!u.searchParams.has('treeId'))return responses({group:{id:'g',name:'Shared group',own:0},trees:[{treeId:'tree-x',name:'Shared demo'}]});
    if(u.pathname==='/api/permission-groups')return responses({wholeTreeRole:'none',fields:[{fieldKey:'custom:p',role:'edit'}]});
    if(u.pathname==='/api/permission-tree')return responses(tree);
    throw Error('unexpected path '+path);
  };
  let instance;
  const context={user:{id:'member'},trees:[],tree:null,dirty:false,$tr:t,workspace:async()=>{},requestLeave:fn=>fn(),openTree:()=>assert.fail('raw tree opened'),setModal:()=>{}};
  try{
   await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:context},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true}},h(PermissionGroupsPanel))));await flush();});
   await act(async()=>{button(instance.root,'Shared group').props.onClick();await flush();});
   const body=JSON.stringify(instance.toJSON());
   assert.doesNotMatch(body,new RegExp(t(m.permissionGroupMembers).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
   assert.equal(instance.root.findAllByType('input').length,0,'no member add/owner controls in incoming group');
   await act(async()=>{button(instance.root,'Shared demo').props.onClick();await flush();});
   await act(async()=>{button(instance.root,t(m.desktopOpen)).props.onClick();await flush();});
   assert.ok(instance.root.findByType(ScopedPermissionTree));
   assert.ok(calls.some(([p])=>p.startsWith('/api/permission-tree?')));
   assert.ok(!calls.some(([p])=>p.startsWith('/api/trees?')));
  }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
 }
});
test('scoped editor supports four projections and sends only the selected typed field patch',async()=>{
 const original=globalThis.fetch,calls=[],t=s=>translateText(s,'en');let stored=tree;
 globalThis.fetch=async(path,options)=>{if(options?.method==='POST'){calls.push(JSON.parse(options.body));stored={...tree,version:5,nodes:[{...tree.nodes[0],props:[{id:'p',name:'Allowed caption',value:'after'}]}]};return responses({ok:true,version:5});}return responses(stored);};
 let instance;
 try{
  await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:{$tr:t}},h(ScopedPermissionTree,{treeId:'tree-x'})));await flush();});
  for(const name of [m.table,m.grid,m.slides,m.tree]){await act(async()=>button(instance.root,t(name)).props.onClick());}
  await act(async()=>button(instance.root,t(m.permissionGroupNoName)).props.onClick());
  const edit=instance.root.findAllByType('button').find(b=>b.props['aria-label']===t(m.collaborationEdit)+': Allowed caption');
  assert.ok(edit);await act(async()=>edit.props.onClick());
  const input=instance.root.findByProps({'aria-label':'Allowed caption'});
  await act(async()=>input.props.onChange({target:{value:'after'}}));
  await act(async()=>{button(instance.root,t(m.save)).props.onClick();await flush();});
  assert.deepEqual(calls,[{id:'tree-x',version:4,intent:'edit',patches:[{nodeId:'n',field:'custom:p',value:'after'}]}]);
 }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
});

test('incoming pending tree cannot open or fetch protected content; requests read only by explicit click',async()=>{
 const original=globalThis.fetch,calls=[],t=s=>translateText(s,'en');let pending=false;let instance;
 globalThis.fetch=async(path,options)=>{const u=new URL(String(path),'https://local.test');calls.push([String(path),options?.method,options?.body]);
  if(options?.method==='POST'){pending=true;return responses({ok:true});}
  if(u.pathname==='/api/permission-groups'&&!u.search)return responses({folders:[],groups:[{id:'g',name:'Shared group',own:0,folderId:null}]});
  if(u.pathname==='/api/permission-groups'&&!u.searchParams.has('treeId'))return responses({group:{id:'g',name:'Shared group',own:0},trees:[{treeId:'hidden',name:null,readApprovalRequired:true,...(pending?{readRequestPending:true}:{})}]});
  throw Error('protected fetch: '+path);
 };
 try{
  const context={user:{id:'member'},trees:[],folders:[],tree:null,dirty:false,$tr:t,workspace:async()=>{},requestLeave:f=>f(),openTree:()=>assert.fail('protected tree opened'),setModal:()=>{}};
  await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:context},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true}},h(PermissionGroupsPanel))));await flush();});
  await act(async()=>{button(instance.root,'Shared group').props.onClick();await flush();});
  await act(async()=>{button(instance.root,t(m.permissionOperationProtectedTree)).props.onClick();await flush();});
  assert.ok(!button(instance.root,t(m.desktopOpen)));assert.equal(calls.filter(([_,method])=>method==='POST').length,0);
  await act(async()=>{button(instance.root,t(m.permissionOperationReadRequest)).props.onClick();await flush();});
  assert.deepEqual(calls.filter(([_,method])=>method==='POST').map(x=>JSON.parse(x[2])),[{action:'requestMatrixRead',groupId:'g',treeId:'hidden'}]);
  assert.equal(calls.filter(([p])=>p.includes('treeId=')||p.includes('/api/trees')||p.includes('/api/permission-tree?')).length,0);
 }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
});

test('owner opens separate operation matrix and saves all dimensions through group endpoint',async()=>{
 const t=s=>translateText(s,'en'),original=globalThis.fetch,calls=[];let instance;
 const matrix={read:'direct',add:'none',edit:'propose',delete:'none'};
 const row={treeId:'tree-x',name:'Owned tree',scopeMode:'scoped',operations:matrix};
 const definition={id:'p',name:'Caption',type:'text',options:[],children:[]};
 globalThis.fetch=async(path,options)=>{const u=new URL(String(path),'https://local.test');if(options?.method==='POST'){calls.push(JSON.parse(options.body));return responses({ok:true});}
  if(u.pathname==='/api/permission-groups'&&!u.search)return responses({folders:[],groups:[{id:'g',name:'Own group',own:1,folderId:null}]});
  if(u.pathname==='/api/permission-groups')return responses({group:{id:'g',name:'Own group',own:1},trees:[row],members:[],fields:[],readRequests:[]});
  if(u.pathname==='/api/trees')return responses({id:'tree-x',nodes:[],name:'Owned tree',version:4,propertyDefinitions:[definition]});
  if(u.pathname==='/api/permission-proposals')return responses({rows:[]});
  throw Error('unexpected path '+path);
 };
 try{
  const context={user:{id:'owner'},trees:[],folders:[],tree:null,dirty:false,$tr:t,workspace:async()=>{},requestLeave:f=>f(),openTree:()=>{},setModal:()=>{}};
  await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:context},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true}},h(PermissionGroupsPanel))));await flush();});
  await act(async()=>{button(instance.root,'Own group').props.onClick();await flush();});
  await act(async()=>{button(instance.root,'Owned tree').props.onClick();await flush();});
  const trigger=button(instance.root,t(m.permissionOperationMatrix));assert.ok(trigger&&!trigger.props.disabled);
  await act(async()=>{trigger.props.onClick();await flush();});
  const Dialog=(await import('../src/features/collaboration/components/PermissionOperationMatrixDialog.tsx')).default;
  const open=instance.root.findByType(Dialog);assert.equal(open.props.fields.find(f=>f.key==='custom:p').label,'Caption');
  assert.deepEqual(open.props.treeOperations,matrix);await act(async()=>{await open.props.onSave({action:'setOperationMatrix',groupId:'g',treeId:'tree-x',tree:matrix,fields:{},scopeMode:'scoped'});await flush();});
  assert.deepEqual(calls,[{action:'setOperationMatrix',groupId:'g',treeId:'tree-x',tree:matrix,fields:{},scopeMode:'scoped'}]);
 }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
});

test('permissions is one three-level outline with owner users and scope properties and a separate member editor',async()=>{
 const t=s=>translateText(s,'en'),original=globalThis.fetch,calls=[];let instance;
 const matrix={read:'direct',add:'none',edit:'propose',delete:'none'},rows=[
  {id:'g-own',name:'Own group',own:1,folderId:'f',ownerName:'My display name',memberCount:1},
  {id:'g-other',name:'Incoming group',own:0,folderId:null,ownerName:'Other owner'},
 ];
 let members=[{email:'member@example.test'}];
 globalThis.fetch=async(path,options)=>{const u=new URL(String(path),'https://local.test');calls.push([String(path),options?.method]);
  if(options?.method==='POST'){const body=JSON.parse(options.body);calls.push(body);if(body.action==='revokeMember')members=members.filter(x=>x.email!==body.email);return responses({ok:true});}
  if(u.pathname==='/api/permission-groups'&&!u.search)return responses({folders:[{id:'f',name:'Folder A',parentId:null}],groups:rows.map(g=>g.id==='g-own'?{...g,memberCount:members.length}:g)});
  if(u.pathname==='/api/permission-groups'&&!u.searchParams.has('treeId'))return u.searchParams.get('groupId')==='g-own'
   ?responses({group:rows[0],trees:[{treeId:'tree-x',name:'Own tree',scopeMode:'scoped',operations:matrix}],members,fields:[]})
   :responses({group:rows[1],trees:[{treeId:'tree-other',name:'Incoming tree',scopeMode:'whole'},{treeId:'hidden',name:null,readApprovalRequired:true}],members:[{email:'private-roster@example.test'}]});
  if(u.pathname==='/api/trees')return responses({id:'tree-x',nodes:[],name:'Own tree',version:4,propertyDefinitions:[]});
  if(u.pathname==='/api/permission-proposals')return responses({rows:[]});
  throw Error('unexpected path '+path);
 };
 try{
  const context={user:{id:'owner',email:'owner@example.test'},trees:[],folders:[],tree:null,dirty:false,$tr:t,workspace:async()=>{},requestLeave:f=>f(),openTree:()=>{},setModal:()=>{}};
  await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:context},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true}},h(PermissionGroupsPanel))));await flush();});
  assert.equal(instance.root.findAllByProps({role:'treegrid'}).length,1);
  const levels=()=>instance.root.findAll(n=>n.type==='div'&&n.props['data-permission-level']).map(n=>[n.props['data-permission-level'],n.props['aria-level']]);
  assert.deepEqual(levels(),[['folder',1],['group',2],['group',1]]);
  await act(async()=>{button(instance.root,'Own group').props.onClick();await flush();});
  assert.deepEqual(levels(),[['folder',1],['group',2],['tree',3],['group',1]]);
  const propertyRows=instance.root.findAll(n=>n.type==='div'&&n.props['data-permission-level']);
  assert.match(JSON.stringify(propertyRows[1].findAllByType('bdi').map(x=>x.props.children)),/My display name/);
  assert.match(JSON.stringify(propertyRows[2].findAllByType('button').map(x=>x.props['aria-label'])),/Own tree/);
  assert.match(JSON.stringify(instance.toJSON()),new RegExp(t(m.permissionGroupScoped)));
  assert.doesNotMatch(JSON.stringify(instance.toJSON()),/member@example.test/,'members are inside their separate editor only');
  await act(async()=>{instance.root.findAllByType('button').find(x=>x.props['aria-label']===t(m.permissionGroupUsers)+': Own group').props.onClick();await flush();});
  assert.match(JSON.stringify(instance.toJSON()),/member@example.test/);
  await act(async()=>{instance.root.findAllByType('button').find(x=>x.props['aria-label']===t(m.collaborationRevoke)+' member@example.test').props.onClick();await flush();});
  assert.ok(calls.some(x=>x?.action==='revokeMember'&&x.groupId==='g-own'&&x.email==='member@example.test'));
  await act(async()=>{button(instance.root,t(m.close)).props.onClick();await flush();});
  assert.doesNotMatch(JSON.stringify(instance.toJSON()),/member@example.test/);
  await act(async()=>{button(instance.root,'Incoming group').props.onClick();await flush();});
  assert.deepEqual(levels(),[['folder',1],['group',2],['tree',3],['group',1],['tree',2],['tree',2]]);
  assert.match(JSON.stringify(instance.toJSON()),/Other owner/);
  assert.match(JSON.stringify(instance.toJSON()),new RegExp(t(m.permissionGroupWhole)));
  assert.doesNotMatch(JSON.stringify(instance.toJSON()),/private-roster@example.test/);
  assert.ok(!instance.root.findAllByType('button').some(x=>x.props['aria-label']===t(m.permissionGroupUsers)+': Incoming group'));
  assert.ok(!calls.some(x=>Array.isArray(x)&&x[0].includes('/api/trees')),'opening group rows does not fetch tree contents');
 }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
});

test('my permissions dialog no longer loads or renders redundant incoming and outgoing summaries',async()=>{
 const t=s=>translateText(s,'en'),original=globalThis.fetch,calls=[];let instance;
 const MyPermissionsDialog=(await import('../src/features/collaboration/components/MyPermissionsDialog.tsx')).default;
 globalThis.fetch=async(path)=>{calls.push(String(path));assert.equal(String(path),'/api/permission-groups');return responses({folders:[],groups:[]});};
 try{
  const context={user:{id:'owner'},trees:[],folders:[],tree:null,dirty:false,$tr:t,workspace:async()=>{},requestLeave:f=>f(),openTree:()=>{},setModal:()=>{}};
  await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:context},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true}},h(MyPermissionsDialog))));await flush();});
  assert.deepEqual(calls,['/api/permission-groups']);
  const text=JSON.stringify(instance.toJSON());assert.ok(!text.includes(t(m.collaborationNoIncoming)));assert.ok(!text.includes(t(m.collaborationNoGrants)));
 }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
});

test("asset permission matrix opens directly and closes completely without an intermediate dialog",async()=>{
 const original=globalThis.fetch,calls=[],t=s=>translateText(s,"en");
 const operations={read:"direct",add:"propose",edit:"propose",delete:"propose"};
 let close=0,ui;
 globalThis.fetch=async(path,options)=>{const u=new URL(String(path),"https://local.test");
   if(options?.method==="POST"){calls.push(JSON.parse(options.body));return responses({ok:true});}
   if(u.pathname==="/api/permission-groups"&&!u.search)return responses({folders:[],groups:[{id:"g",name:"Mine",own:1}]});
   if(u.pathname==="/api/permission-groups")return responses({group:{id:"g",name:"Mine",own:1},trees:[{treeId:"tree-x",name:"Owned",scopeMode:"scoped",operations}],members:[],fields:[]});
   if(u.pathname==="/api/trees")return responses({id:"tree-x",owner:"owner",name:"Owned",nodes:[],propertyDefinitions:[]});
   throw Error("Unexpected "+path);
 };
 const Matrix=(await import("../src/features/collaboration/components/PermissionOperationMatrixDialog.tsx")).default;
 const Dialog=(await import("../src/shared/ui/Dialog.tsx")).default;
 const context={user:{id:"owner"},trees:[],folders:[],tree:null,dirty:false,$tr:t,workspace:async()=>{},requestLeave:f=>f(),openTree:()=>{},setModal:()=>{}};
 try{
   await act(async()=>{ui=create(h(WorkspaceContext.Provider,{value:context},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true}},h(PermissionGroupsPanel,{assetMode:true,directMatrix:true,focusGroupId:"g",focusTreeId:"tree-x",onAssetClose:()=>close++}))));await flush();await flush();});
   assert.equal(ui.root.findAllByType(Matrix).length,1);
   assert.equal(ui.root.findAllByType(Dialog).length,1,"only the real permission editor is mounted");
   assert.equal(ui.root.findAllByProps({role:"treegrid"}).length,0,"no intermediate group tree dialog");
   assert.deepEqual(calls,[]);
   await act(async()=>{ui.root.findByType(Matrix).props.onClose();});
   assert.equal(close,1);assert.deepEqual(calls,[]);
   const command={action:"setOperationMatrix",groupId:"g",treeId:"tree-x",scopeMode:"scoped",tree:operations,fields:{}};
   await act(async()=>{await ui.root.findByType(Matrix).props.onSave(command);});
   assert.deepEqual(calls,[command]);
 }finally{if(ui)await act(async()=>ui.unmount());globalThis.fetch=original;}
});
