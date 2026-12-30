import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {mockMenuDocument} from './helpers/ui-controls.mjs';
import {translateText} from '../src/shared/i18n/i18n.ts';
import {messages as m} from '../src/shared/i18n/translations.ts';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import PermissionOperationMatrixDialog from '../src/features/collaboration/components/PermissionOperationMatrixDialog.tsx';
import FieldMenu from '../src/shared/ui/FieldMenu.tsx';
import ActionButton from '../src/shared/ui/ActionButton.tsx';
mockMenuDocument();globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement,flush=()=>new Promise(r=>setImmediate(r));
const none={read:'none',add:'none',edit:'none',delete:'none'},read={...none,read:'direct'},propose={read:'direct',add:'propose',edit:'propose',delete:'propose'},direct={read:'direct',add:'direct',edit:'direct',delete:'direct'};
const mixed={read:'direct',add:'none',edit:'propose',delete:'none'},readApproval={...none,read:'propose'};
const base={groupId:'g',treeId:'tree',treeName:'Demo',scopeMode:'scoped',treeOperations:propose,fields:[{key:'builtin:name',label:m.name},{key:'custom:x',label:'Custom X',operations:none}]};
const pick=(instance,label)=>instance.root.findAllByType(FieldMenu).find(x=>x.props['aria-label']===label);
const button=(instance,label)=>instance.root.findAllByType(ActionButton).find(x=>x.props.children===label||x.props['aria-label']===label);
const roleButton=(instance,key,role)=>instance.root.findByProps({'data-permission-field':key}).findAllByType('button').find(x=>x.props['data-permission-role']===role);
const defaultButton=(instance,role)=>instance.root.findByProps({'data-permission-default':''}).findAllByType('button').find(x=>x.props['data-permission-role']===role);
const selectedRole=(instance,key)=>['none','read','propose','edit'].find(role=>roleButton(instance,key,role).props['aria-pressed']===true);
const mount=async(lang,props)=>{let instance;const t=s=>translateText(s,lang);await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:{$tr:t}},h(PermissionOperationMatrixDialog,{...base,...props})));});return {instance,t}};
const edit=async(instance,label,v)=>act(async()=>pick(instance,label).props.onValueChange(v));
const click=async(btn)=>act(async()=>btn.props.onClick());
const save=async(instance,t)=>act(async()=>{button(instance,t(m.save)).props.onClick();await flush()});
test('shared property permission rows offer only read and two edit modes plus no access in AR/DE/EN; explicit Save preserves inheritance',async()=>{
 for(const lang of ['ar','de','en']){
  const commands=[];let closed=0;const {instance,t}=await mount(lang,{onSave:async c=>commands.push(c),onClose:()=>closed++});
  try{
   assert.equal(instance.root.findAllByType(FieldMenu).length,1,'only scope uses a dropdown, permission controls are icons');
   assert.equal(instance.root.findAllByType('table').length,0);
   // The default, grouped and leaf rows use the same trailing role grid:
   // four role buttons and a real or placeholder inheritance track.
   for(const row of instance.root.findAllByProps({className:"permission-role-actions"})){
    assert.equal(row.findAllByProps({className:"permission-role-buttons"}).length,1);
    assert.deepEqual(row.findAllByType("button").filter(b=>b.props["data-permission-role"]).map(b=>b.props["data-permission-role"]),["none","read","propose","edit"]);
    assert.equal(row.findAllByProps({className:"permission-role-placeholder"}).length+row.findAllByProps({className:"card-format-button permission-role-inherit"}).length,1);
   }
   const css=readFileSync(new URL("../src/features/collaboration/styles/permissions.css",import.meta.url),"utf8");
   assert.match(css,/permission-role-row,\.permission-role-category\)\{display:grid;grid-template-columns:minmax\(0,1fr\) max-content/);
   assert.match(css,/permission-role-actions\{display:grid;grid-template-columns:max-content 30px;justify-content:end;justify-self:end/);
   assert.match(css,/permission-role-buttons\{display:grid;grid-template-columns:repeat\(4,30px\)/);
   assert.match(css,/data-permission-default\][^{]*\{[^}]*padding-inline-end:0/);

   assert.equal(selectedRole(instance,'builtin:name'),'propose');assert.equal(selectedRole(instance,'custom:x'),'none');
   assert.equal(roleButton(instance,'builtin:name','edit').props['aria-label'],`${t(m.name)}: ${t(m.permissionSimpleEditDirect)}`);
   await click(defaultButton(instance,'read'));
   assert.equal(selectedRole(instance,'builtin:name'),'read');assert.equal(selectedRole(instance,'custom:x'),'none');
   await click(roleButton(instance,'builtin:name','edit'));
   await click(defaultButton(instance,'propose'));
   assert.equal(selectedRole(instance,'builtin:name'),'edit');
   const reset=instance.root.findByProps({'data-permission-field':'custom:x'}).findAllByType('button').find(x=>x.props['aria-label']===`Custom X: ${t(m.permissionGroupInherit)}`);
   await click(reset);assert.equal(selectedRole(instance,'custom:x'),'propose');
   assert.deepEqual(commands,[]);await save(instance,t);
   assert.deepEqual(commands,[{action:'setOperationMatrix',groupId:'g',treeId:'tree',scopeMode:'scoped',tree:propose,fields:{'builtin:name':direct}}]);assert.equal(closed,1);
  }finally{await act(async()=>instance.unmount());}
 }
});
test('whole mode disables row controls and omits overrides; switching back before save preserves draft',async()=>{
 const commands=[];const {instance,t}=await mount('en',{onSave:async c=>commands.push(c),onClose:()=>{}});
 try{
  await edit(instance,t(m.permissionOperationScope),'whole');
  assert.equal(instance.root.findAllByProps({'data-permission-field':'custom:x'}).length,0,'whole access does not render redundant field rows');
  await edit(instance,t(m.permissionOperationScope),'scoped');assert.equal(selectedRole(instance,'custom:x'),'none');
  await edit(instance,t(m.permissionOperationScope),'whole');await save(instance,t);
  assert.deepEqual(commands,[{action:'setOperationMatrix',groupId:'g',treeId:'tree',scopeMode:'whole',tree:propose,fields:{}}]);
 }finally{await act(async()=>instance.unmount());}
});
test('failed Save leaves dialog open with draft; Cancel does not submit',async()=>{
 let calls=0,closed=0;const {instance,t}=await mount('en',{onSave:async()=>{calls++;throw Error('rejected')},onClose:()=>closed++});
 try{
  await click(roleButton(instance,'builtin:name','edit'));await save(instance,t);
  assert.equal(closed,0);assert.equal(calls,1);assert.equal(instance.root.findByProps({role:'alert'}).props.children,t(m.permissionOperationSaveError));
  assert.equal(selectedRole(instance,'builtin:name'),'edit');await click(button(instance,t(m.cancel)));assert.equal(closed,1);assert.equal(calls,1);
 }finally{await act(async()=>instance.unmount());}
});
test('mixed legacy matrices do not show false permissions or change on opening, unchanged Save, or unrelated property edits',async()=>{
 const commands=[];let closed=0;const fields=[{key:'builtin:name',label:m.name,operations:mixed},{key:'custom:x',label:'Custom X',operations:readApproval},{key:'custom:y',label:'Custom Y'}];
 const first=await mount('en',{fields,onSave:async c=>commands.push(c),onClose:()=>closed++});
 try{
  assert.equal(selectedRole(first.instance,'builtin:name'),undefined);assert.equal(selectedRole(first.instance,'custom:x'),undefined);
  assert.match(JSON.stringify(first.instance.toJSON()),new RegExp(first.t(m.permissionSimpleLegacyHint).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  await save(first.instance,first.t);assert.equal(commands.length,0);assert.equal(closed,1);
 }finally{await act(async()=>first.instance.unmount());}
 const {instance,t}=await mount('en',{fields,onSave:async c=>commands.push(c),onClose:()=>closed++});
 try{
  await click(roleButton(instance,'custom:y','read'));
  assert.match(JSON.stringify(instance.toJSON()),/Saving changes resets previous read requests/);
  await save(instance,t);
  assert.deepEqual(commands[0].fields,{'builtin:name':mixed,'custom:x':readApproval,'custom:y':read});
 }finally{await act(async()=>instance.unmount());}
});
test('mixed inherited policy cannot become whole-tree grant without explicit simple role; selecting one intentionally normalizes',async()=>{
 const commands=[];let closed=0;const {instance,t}=await mount('en',{treeOperations:mixed,onSave:async c=>commands.push(c),onClose:()=>closed++});
 try{
  await edit(instance,t(m.permissionOperationScope),'whole');assert.equal(button(instance,t(m.save)).props.disabled,true);
  await click(defaultButton(instance,'read'));assert.equal(button(instance,t(m.save)).props.disabled,false);
  await save(instance,t);assert.equal(closed,1);assert.deepEqual(commands,[{action:'setOperationMatrix',groupId:'g',treeId:'tree',scopeMode:'whole',tree:read,fields:{}}]);
 }finally{await act(async()=>instance.unmount());}
});
test('property settings groups use the real schema ancestry and bulk role icons affect only value descendants',async()=>{
 const commands=[];const definitions=[{id:'heading',name:'Heading',type:'heading',options:[],children:[{id:'x',name:'Child',type:'text',options:[],children:[]}]}];
 const fields=[{key:'builtin:name',label:m.name},{key:'custom:heading',label:'Heading'},{key:'custom:x',label:'Heading / Child'}];
 const {instance,t}=await mount('en',{fields,definitions,onSave:async c=>commands.push(c),onClose:()=>{}});
 try{
  assert.equal(instance.root.findAllByProps({'data-permission-field':'custom:heading'}).length,0);
  const child=instance.root.findByProps({'data-permission-field':'custom:x'});
  assert.ok(child.findAllByType('bdi').some(x=>x.props.children==='Child'));
  const heading=instance.root.findAllByType('button').find(x=>x.props['aria-label']==='Heading: Read');assert.ok(heading);
  await click(heading);assert.equal(selectedRole(instance,'custom:x'),'read');assert.equal(selectedRole(instance,'builtin:name'),'propose');
  await save(instance,t);assert.deepEqual(commands[0].fields,{'custom:x':read});
 }finally{await act(async()=>instance.unmount());}
});

import {PermissionMatrixOwnerRequests,PermissionMatrixMemberRequest} from '../src/features/collaboration/components/PermissionMatrixReadRequests.tsx';
const mountRead=async(lang,Component,props)=>{let instance;const t=s=>translateText(s,lang);await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:{$tr:t}},h(Component,props)));});return {instance,t}};
test('member read request reveals no protected identity or content; sends only group and tree IDs, denies duplicate click',async()=>{
 const commands=[];const {instance,t}=await mountRead('ar',PermissionMatrixMemberRequest,{groupId:'g',tree:{treeId:'hidden-opaque-id',name:null,readApprovalRequired:true},onAction:async c=>commands.push(c)});
 try{
  const btn=instance.root.findByType(ActionButton);assert.equal(btn.props.disabled,false);assert.doesNotMatch(JSON.stringify(instance.toJSON()),/hidden-opaque-id/);
  await act(async()=>{btn.props.onClick();btn.props.onClick();await flush()});
  assert.deepEqual(commands,[{action:'requestMatrixRead',groupId:'g',treeId:'hidden-opaque-id'}]);assert.equal(instance.root.findByType(ActionButton).props.disabled,true);assert.match(JSON.stringify(instance.toJSON()),new RegExp(t(m.permissionOperationReadRequested)));
 }finally{await act(async()=>instance.unmount());}
});
test('owner sees filtered requests, approves pending and revokes approved explicitly',async()=>{
 const requests=[{treeId:'a',userId:'pending',email:'p@example.test',status:'pending',requestedAt:1},{treeId:'a',userId:'approved',email:'a@example.test',status:'approved',requestedAt:1},{treeId:'hidden',userId:'other',email:'other@example.test',status:'pending',requestedAt:1}],commands=[];
 const {instance,t}=await mountRead('de',PermissionMatrixOwnerRequests,{groupId:'g',treeId:'a',requests,onAction:async c=>commands.push(c)});
 try{
  assert.doesNotMatch(JSON.stringify(instance.toJSON()),/other@example.test/);
  for(const [email,label] of [['p@example.test',m.permissionOperationReadApprove],['a@example.test',m.permissionOperationReadRevoke]]){
   const btn=button(instance,`${email}: ${t(label)}`);assert.ok(btn);await act(async()=>{btn.props.onClick();await flush()});
  }
  assert.deepEqual(commands,[{action:'approveMatrixRead',groupId:'g',treeId:'a',userId:'pending'},{action:'revokeMatrixRead',groupId:'g',treeId:'a',userId:'approved'}]);
 }finally{await act(async()=>instance.unmount());}
});
