import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {mockMenuDocument,optionsOf} from './helpers/ui-controls.mjs';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import {AppPromptContext} from '../src/shared/ui/AppPrompts.tsx';
import {messages as m} from '../src/shared/i18n/translations.ts';
import {translateText} from '../src/shared/i18n/i18n.ts';
import FieldMenu from '../src/shared/ui/FieldMenu.tsx';
import {selectionTree} from '../src/shared/ui/selection-tree.ts';
import {libraryTreeChoices} from '../src/features/library/tree-choice.ts';
import PermissionGroupsPanel from '../src/features/collaboration/components/PermissionGroupsPanel.tsx';
import ImportDestination from '../src/features/import/components/ImportDestination.tsx';
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement,flush=()=>new Promise(r=>setImmediate(r));
const selected=nodes=>nodes.flatMap(node=>[...(node.field?[node.field.key]:[]),...selected(node.children)]);
const button=(root,txt)=>root.findAllByType('button').find(b=>JSON.stringify(b.props.children,(k,v)=>k==='_owner'||k==='_store'?undefined:v)?.includes(txt));
const response=obj=>new Response(JSON.stringify(obj),{status:200,headers:{'Content-Type':'application/json'}});
const folder=(id,parent,name,owner='owner')=>({id,parent,name,owner,sort_order:0,color:'#123456'});
const tree=(id,folder,name,owner='owner',archived=0)=>({id,folder,name,owner,archived,type:'content',visibility:'private'});

test('selection template preserves labels and IDs, prunes empty branches and safely handles cycles',()=>{
 const rows=selectionTree([
  {key:'root',parent:null,name:'A / B'},
  {key:'empty',parent:null,name:'Should not display'},
  {key:'leaf',parent:'root',name:'A / B',value:'actual-id'},
  {key:'x',parent:'y',name:'X',value:'x'},
  {key:'y',parent:'x',name:'Y',value:'y'},
  {key:'orphan',parent:'missing',name:'Orphan',value:'o'}
 ]);
 assert.equal(rows[0].name,'A / B');
 assert.equal(rows[0].children[0].name,'A / B');
 assert.deepEqual(selected(rows).sort(),['actual-id','o','x','y']);
 assert.ok(!JSON.stringify(rows).includes('Should not display'));
});
test('library tree template uses actual folders and language labels, not guessed path separators',()=>{
 const folders=[folder('a',null,'المكتبة'),folder('b','a','فرع'),folder('empty',null,'فارغ')];
 const rows=libraryTreeChoices([tree('p','b','بيانات'),tree('q','a','بيانات')],folders,'ar');
 assert.equal(rows.length,1); assert.equal(rows[0].name,'المكتبة');
 assert.equal(rows[0].children[0].name,'فرع');
 assert.deepEqual(selected(rows),['p','q']);
});
test('permissions group entry offers only eligible owned trees in their real folder hierarchy',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async(path)=>{const u=new URL(String(path),'https://local.test');
  if(u.pathname==='/api/permission-groups'&&!u.search)return response({folders:[],groups:[{id:'g',name:'Own group',own:1,folderId:null}]});
  if(u.pathname==='/api/permission-groups')return response({group:{id:'g',name:'Own group',own:1},members:[],trees:[{treeId:'attached',name:'Attached'}],fields:[]});
  throw Error('unexpected path '+path);
 };
 let ui;
 const context={user:{id:'owner'},trees:[tree('eligible','b','Eligible'),tree('root',null,'At root'),tree('attached','a','Attached'),tree('other','foreign','Other','different'),tree('archived','unused','Archived','owner',1),tree('system-code','unused','Code')],folders:[folder('a',null,'Outer'),folder('b','a','Inner'),folder('unused',null,'Unused'),folder('foreign',null,'Foreign','different')],tree:null,dirty:false,$tr:s=>translateText(s,'en'),workspace:async()=>{},requestLeave:fn=>fn(),openTree:()=>{},setModal:()=>{}};
 try {
  await act(async()=>{ui=create(h(WorkspaceContext.Provider,{value:context},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true}},h(PermissionGroupsPanel))));await flush();});
  await act(async()=>{button(ui.root,'Own group').props.onClick();await flush();});
  const menu=ui.root.findAllByType(FieldMenu).find(x=>x.props['aria-label']===context.$tr(m.permissionGroupAddTree));
  assert.deepEqual(optionsOf(menu),['','eligible','root']);
  assert.deepEqual(selected(menu.props.optionTree),['eligible','root']);
  assert.equal(menu.props.optionTree[0].children[0].children[0].field.key,'eligible');
  assert.ok(!JSON.stringify(menu.props.optionTree).match(/Unused|Foreign/));
  await act(async()=>{menu.props.onValueChange('eligible');});
  assert.equal(menu.props.value,'eligible');
 } finally {if(ui)await act(async()=>ui.unmount());globalThis.fetch=original;}
});
test('actual import destination uses same branch scaffold and keeps category-only restrictions',async()=>{
 const rows=[{id:'parent',parentId:null,name:'Parent',kind:'category',order:0},{id:'child',parentId:'parent',name:'Child',kind:'category',order:0},{id:'item',parentId:'child',name:'Item',kind:'item',order:0}];
 let ui,parent='',position=-1;
 const context={$tr:x=>x,tree:{name:'Tree',nodes:rows},importFlow:{importTarget:'current',importMode:'add',setImportMode(){},importParent:'',setImportParent(x){parent=x;},importPosition:0,setImportPosition(x){position=x;},importNodes:[{id:'new',parentId:null,kind:'category'}]}};
 try{
  await act(async()=>{ui=create(h(WorkspaceContext.Provider,{value:context},h(ImportDestination)));});
  const menu=ui.root.findAllByType(FieldMenu)[1];
  assert.deepEqual(optionsOf(menu),['','parent','child','item']);
  assert.equal(menu.props.optionTree[0].children[0].children[0].field.key,'item');
  const option=React.Children.toArray(menu.props.children).flatMap(x=>React.isValidElement(x)&&x.type==='option'?[x]:[]).find(x=>x.props.value==='item');
  assert.ok(option?.props.disabled);
  await act(async()=>menu.props.onValueChange('child'));
  assert.equal(parent,'child'); assert.equal(position,1);
 } finally {if(ui)await act(async()=>ui.unmount());}
});

test('hierarchical menu aligns root trees and folders using the same radio-mark and label slots',async()=>{
 const {DropdownMenu}=await import('radix-ui');
 const {PropertyFieldBranches}=await import('../src/shared/ui/PropertyFieldBranches.tsx');
 const rows=libraryTreeChoices([tree('nested','b','Nested'),tree('root',null,'Root tree')],
   [folder('a',null,'Root folder'),folder('b','a','Nested folder')],'en');
 // The folder and the unfiled tree are genuine siblings, regardless of type.
 assert.equal(rows.length,2);
 const [rootFolder,rootTree]=rows;
 assert.equal(rootFolder.name,'Root folder');assert.equal(rootTree.field.key,'root');
 assert.equal(rootFolder.children[0].children[0].field.key,'nested');
 let ui;
 try {
  await act(async()=>{ui=create(h(FieldMenu,{value:'root',optionTree:rows},
   h('option',{value:'root'},'Root tree'),h('option',{value:'nested'},'Nested')));});
  const content=ui.root.findByType(DropdownMenu.Content).props.children;
  const branches=React.Children.toArray(content.props.children).find(child=>child.type===PropertyFieldBranches);
  assert.ok(branches,'actual FieldMenu uses the shared branch scaffold');
  const folderRow=branches.props.renderCategory(rootFolder);
  const treeRow=branches.props.render(rootTree.field,rootTree.name);
  // Category labels are nonselectable but follow identical logical alignment:
  // one disclosure slot (in PropertyFieldBranches) and then one radio-mark slot.
  assert.equal(folderRow.type,'strong');assert.equal(treeRow.type,DropdownMenu.RadioItem);
  assert.ok(folderRow.props.className.split(' ').includes(treeRow.props.className));
  const [folderMark,folderLabel]=React.Children.toArray(folderRow.props.children);
  const [treeMark,treeLabel]=React.Children.toArray(treeRow.props.children);
  assert.equal(folderMark.props.className,treeMark.props.className);
  assert.equal(folderMark.props['aria-hidden'],'true');
  assert.equal(folderLabel.type,treeLabel.type,'same non-stretching caption element also in RTL');
  assert.equal(folderLabel.props.dir,treeLabel.props.dir,'same bidirectional caption behavior');
  assert.equal(folderLabel.props.children,rootFolder.name);
  assert.equal(treeLabel.props.children,rootTree.name);
 } finally {if(ui)await act(async()=>ui.unmount());}
});
