import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {mockMenuDocument} from './helpers/ui-controls.mjs';
import {translateText} from '../src/shared/i18n/i18n.ts';
import {messages as m} from '../src/shared/i18n/translations.ts';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import ScopedStructureControls,{visibleStructureBranch,visibleStructureParents,visibleStructureDeletion} from '../src/features/collaboration/components/ScopedStructureControls.tsx';
import ScopedPermissionTree from '../src/features/collaboration/components/ScopedPermissionTree.tsx';
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement,flush=()=>new Promise(r=>setImmediate(r)),t=s=>translateText(s,'en');
const nodes=[
 {id:'root',parentId:null,kind:'category',order:0,name:'Root',props:[],editableFields:[]},
 {id:'child',parentId:'root',kind:'item',order:0,name:'Child',props:[],editableFields:[]},
 {id:'other',parentId:null,kind:'category',order:1,name:'Other',props:[],editableFields:[]}
];
const ops=(overrides={})=>({read:'direct',add:'none',edit:'none',delete:'none',...overrides});
const button=(root,txt)=>root.findAllByType('button').find(b=>JSON.stringify(b.props.children,(k,v)=>k==='_owner'||k==='_store'?undefined:v)?.includes(txt));
test('parent and deletion helpers include only visible nodes, reject implicit descendants and cycles',()=>{
 assert.deepEqual(visibleStructureBranch(nodes,'root').map(n=>n.id),['root','child']);
 assert.deepEqual(visibleStructureParents(nodes,'category','root').map(n=>n.id),['other']);
 assert.equal(visibleStructureDeletion(nodes,'root',new Set(['root'])),null);
 assert.equal(visibleStructureDeletion(nodes,'root',new Set(['root','child','other'])),null);
 assert.deepEqual(visibleStructureDeletion(nodes,'root',new Set(['root','child'])),[{op:'delete',id:'root'},{op:'delete',id:'child'}]);
});
const response=obj=>new Response(JSON.stringify(obj),{status:200,headers:{'Content-Type':'application/json'}});
test('member deletion UI needs explicit every-descendant check, submits exact proposal endpoint',async()=>{
 const original=globalThis.fetch,calls=[],tree={id:'tree-x',name:'Shared demo',version:4,wholeTreeRole:'none',fields:[],propertyDefinitions:[],nodes,structuralOperations:ops({delete:'propose'})};
 globalThis.fetch=async(path,options)=>{if(options?.method==='POST'){calls.push([String(path),JSON.parse(options.body)]);return response({proposed:true,version:4});}return response(tree);};
 let instance;
 try{
  await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:{$tr:t}},h(ScopedPermissionTree,{treeId:'tree-x'})));await flush();});
  assert.equal(button(instance.root,t(m.confirmDeleteSelected)),undefined);
  await act(async()=>button(instance.root,'Root').props.onClick());
  assert.equal(button(instance.root,t(m.addNode)),undefined);
  assert.equal(button(instance.root,t(m.moveNode)),undefined);
  await act(async()=>button(instance.root,t(m.confirmDeleteSelected)).props.onClick());
  const checkboxes=()=>instance.root.findAllByType('input').filter(i=>i.props.type==='checkbox');
  assert.equal(checkboxes().length,2);
  assert.equal(button(instance.root,t(m.collaborationSubmit)).props.disabled,true);
  await act(async()=>checkboxes()[0].props.onChange({target:{checked:true}}));
  assert.equal(button(instance.root,t(m.collaborationSubmit)).props.disabled,true);
  await act(async()=>checkboxes()[1].props.onChange({target:{checked:true}}));
  assert.equal(button(instance.root,t(m.collaborationSubmit)).props.disabled,false);
  await act(async()=>{button(instance.root,t(m.collaborationSubmit)).props.onClick();await flush();});
  assert.deepEqual(calls,[['/api/permission-tree',{id:'tree-x',version:4,intent:'propose',structuralPatches:[{op:'delete',id:'root'},{op:'delete',id:'child'}]}]]);
 }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
});
test('add-only control sends minimal direct add without a full tree body; no read means no actions',async()=>{
 let instance;const calls=[];
 const make=(permissions)=>h(WorkspaceContext.Provider,{value:{$tr:t}},h(ScopedStructureControls,{nodes,selected:null,operations:permissions,disabled:false,onSubmit:async(...a)=>calls.push(a)}));
 try{
  await act(async()=>{instance=create(make(ops({read:'none',add:'direct'})));});
  assert.equal(instance.toJSON(),null);
  await act(async()=>instance.update(make(ops({add:'direct'}))));
  assert.ok(button(instance.root,t(m.addNode)));
  assert.equal(button(instance.root,t(m.moveNode)),undefined);
  await act(async()=>button(instance.root,t(m.addNode)).props.onClick());
  const input=instance.root.findByProps({'aria-label':t(m.name)});
  await act(async()=>input.props.onChange({target:{value:'New node'}}));
  await act(async()=>{button(instance.root,t(m.save)).props.onClick();await flush();});
  assert.equal(calls.length,1);const [patches,intent]=calls[0];
  assert.equal(intent,'edit');assert.equal(patches.length,1);
  assert.match(patches[0].id,/^[a-f0-9-]{36}$/);
  assert.deepEqual({...patches[0],id:'generated'},{op:'add',id:'generated',kind:'item',name:'New node',parentId:null});
 }finally{if(instance)await act(async()=>instance.unmount());}
});
test('matrix field changes derive exact add/edit/delete intent from canonical values',async()=>{
 const {scopedFieldSubmission}=await import('../src/features/collaboration/components/ScopedPermissionTree.tsx');
 const field={key:'custom:p',label:'P',type:'text',role:'edit',operations:ops({add:'direct',edit:'propose'})};
 const base={...nodes[1],editableFields:['custom:p'],props:[{id:'p',value:'old'}]};
 assert.equal(scopedFieldSubmission(base,field,'', [field]),null,'delete not granted');
 assert.deepEqual(scopedFieldSubmission(base,field,'replacement',[field]),{value:'replacement',intent:'propose'});
 assert.deepEqual(scopedFieldSubmission({...base,props:[]},field,'new',[field]),{value:'new',intent:'edit'});
 const multi={...field,multiple:true,operations:ops({add:'direct',edit:'propose',delete:'none'})};
 const mb={...base,props:[{id:'p',value:'old',values:['old']}]};
 assert.deepEqual(scopedFieldSubmission(mb,multi,['new','extra',' '],[multi]),{value:['new','extra'],intent:'propose'});
 assert.equal(scopedFieldSubmission(mb,multi,[' '],[multi]),null);
 assert.deepEqual(scopedFieldSubmission(mb,multi,['old','extra',' '],[multi]),{value:['old','extra'],intent:'edit'});
 assert.equal(scopedFieldSubmission(mb,multi,['old',' '],[multi]),null,'canonical no-op');
});
test('linked task operations require the mode of every known affected field',async()=>{
 const {scopedFieldSubmission}=await import('../src/features/collaboration/components/ScopedPermissionTree.tsx');
 const done={key:'builtin:done',label:'Done',type:'boolean',role:'edit',operations:ops({edit:'direct'})};
 const status={key:'builtin:status',label:'Status',type:'status',role:'edit',operations:ops({edit:'propose'})};
 const stage={key:'builtin:taskStageId',label:'Stage',type:'stage',role:'edit',operations:ops({delete:'none'})};
 const n={...nodes[1],status:'inProgress',done:false,taskStageId:'stage-x',editableFields:[done.key,status.key,stage.key]};
 assert.equal(scopedFieldSubmission(n,done,true,[done,status,stage]),null);
 assert.deepEqual(scopedFieldSubmission(n,done,true,[done,status,{...stage,operations:ops({delete:'direct'})}]),{value:true,intent:'propose'});
 assert.equal(scopedFieldSubmission(n,status,'done',[done,status,stage]),null);
 assert.deepEqual(scopedFieldSubmission(n,status,'done',[done,status,{...stage,operations:ops({delete:'direct'})}]),{value:'done',intent:'propose'});
});
test('matrix member field workflow blocks denied delete, proposes edits, then performs independent direct structural add',async()=>{
 const original=globalThis.fetch,calls=[],matrixTree={id:'tree-x',name:'Shared demo',version:4,wholeTreeRole:'none',fields:[],
  propertyDefinitions:[{id:'p',name:'Allowed caption',type:'text',options:[],multiple:false,role:'edit',readOnly:false,operations:ops({add:'direct',edit:'propose'})}],
  nodes:[{...nodes[1],parentId:null,props:[{id:'p',name:'Allowed caption',value:'before'}],editableFields:['custom:p']}],structuralOperations:ops({add:'direct'})};
 globalThis.fetch=async(path,options)=>{if(options?.method==='POST'){calls.push(JSON.parse(options.body));return response(calls.at(-1).intent==='propose'?{proposed:true,version:4}:{ok:true,version:5});}return response(matrixTree);};
 let instance;
 try{
  await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:{$tr:t}},h(ScopedPermissionTree,{treeId:'tree-x'})));await flush();});
  await act(async()=>button(instance.root,'Child').props.onClick());
  const edit=instance.root.findAllByType('button').find(b=>b.props['aria-label']===t(m.collaborationEdit)+': Allowed caption');
  await act(async()=>edit.props.onClick());
  assert.equal(button(instance.root,t(m.addNode)).props.disabled,true);
  const input=()=>instance.root.findByProps({'aria-label':'Allowed caption'});
  await act(async()=>input().props.onChange({target:{value:''}}));
  assert.equal(button(instance.root,t(m.save)).props.disabled,true);
  assert.equal(calls.length,0);
  await act(async()=>input().props.onChange({target:{value:'after'}}));
  assert.equal(button(instance.root,t(m.collaborationSubmit)).props.disabled,false);
  await act(async()=>{button(instance.root,t(m.collaborationSubmit)).props.onClick();await flush();});
  assert.deepEqual(calls,[{id:'tree-x',version:4,intent:'propose',patches:[{nodeId:'child',field:'custom:p',value:'after'}]}]);
  await act(async()=>button(instance.root,t(m.addNode)).props.onClick());
  await act(async()=>instance.root.findByProps({'aria-label':t(m.name)}).props.onChange({target:{value:'Nested'}}));
  await act(async()=>{button(instance.root,t(m.save)).props.onClick();await flush();});
  assert.equal(calls.length,2);
  assert.deepEqual({...calls[1],structuralPatches:[{...calls[1].structuralPatches[0],id:'id'}]},{
    id:'tree-x',version:4,intent:'edit',structuralPatches:[{op:'add',id:'id',parentId:'child',kind:'item',name:'Nested'}]
  });
 }finally{if(instance)await act(async()=>instance.unmount());globalThis.fetch=original;}
});
