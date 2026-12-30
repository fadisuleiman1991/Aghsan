import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {mockMenuDocument} from './helpers/ui-controls.mjs';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import NodeLevelsDialog from '../src/features/tree-editor/components/tree-settings/NodeLevelsDialog.tsx';
import NodeRelationsDialog from '../src/features/tree-editor/components/tree-settings/NodeRelationsDialog.tsx';
import TaskStageFormatControl from '../src/features/tree-editor/components/tasks/TaskStageFormatControl.tsx';
import {TransientSettings,useSettings} from '../src/features/preferences/settings-store.tsx';
import {interfaceProfileKey} from '../src/shared/preferences/interface-profiles.ts';
import {messages} from '../src/shared/i18n/translations.ts';
import {translateText} from '../src/shared/i18n/i18n.ts';
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement;
const baseTree={id:'t',name:'Tree',type:'content',nodes:[],propertyDefinitions:[]};
const context=(tree,patch={})=>({...patch,tree,canEdit:true,busy:false,$tr:s=>translateText(s,'en'),closeModal(){}});
const inputNamed=(ui,name)=>ui.root.findAllByType('input').find(i=>i.props.value===name);
const submitButton=ui=>ui.root.findAllByType('button').find(b=>b.props.type==='submit');
const alert=ui=>ui.root.findAllByProps({role:'alert'}).filter(x=>x.type==='p');
const form=ui=>ui.root.findByType('form');
const preventDefault=()=>{};
async function mount(Component,value,props={}){let ui;await act(async()=>{ui=create(h(WorkspaceContext.Provider,{value},h(Component,props)));});return ui;}
test('level and relation dialogs reject newly repeated names immediately and keep legacy IDs',async()=>{
 for(const [Component,field,commit,rows,expected] of [
  [NodeLevelsDialog,'nodeLevels','commitNodeLevels',[{id:'category',label:'Grouping'},{id:'item',label:'Object'}],messages.duplicateNamedEntry],
  [NodeRelationsDialog,'relationTypes','commitRelationTypes',[{id:'first',label:'Grouping'},{id:'second',label:'Object'}],messages.duplicateRelationType],
 ]){
  let saved;const tree={...baseTree,[field]:rows};
  const ui=await mount(Component,context(tree,{[commit]:value=>{saved=value;return true;}}));
  await act(async()=>inputNamed(ui,'Object').props.onChange({target:{value:' grouping '}}));
  assert.equal(submitButton(ui).props.disabled,true);
  assert(alert(ui).some(p=>p.children.includes(translateText(expected,'en'))));
  assert.equal(inputNamed(ui,' grouping ').props['aria-invalid'],true);
  await act(async()=>form(ui).props.onSubmit({preventDefault}));
  assert.equal(saved,undefined);
  await act(async()=>inputNamed(ui,' grouping ').props.onChange({target:{value:'Unique'}}));
  assert.equal(submitButton(ui).props.disabled,false);
  await act(async()=>form(ui).props.onSubmit({preventDefault}));
  assert.deepEqual(saved.map(r=>r.id),rows.map(r=>r.id));
  await act(async()=>ui.unmount());
  // An old ambiguous list remains editable without silently renaming IDs.
  saved=undefined;const legacy=await mount(Component,context({...tree,[field]:rows.map(r=>({...r,label:'Legacy'}))},{[commit]:value=>{saved=value;return true;}}));
  assert.equal(submitButton(legacy).props.disabled,false);
  await act(async()=>form(legacy).props.onSubmit({preventDefault}));
  assert.deepEqual(saved.map(r=>[r.id,r.label]),rows.map(r=>[r.id,'Legacy']));
  await act(async()=>legacy.unmount());
 }
});
test('relation label translation child blocks adding a duplicate localized label until repaired',async()=>{
 const rows=[{id:'first',label:'Grouping',localizedName:{source:'Grouping',variants:{de:'Gruppe'}}},{id:'second',label:'Object'}];
 let saved;const ui=await mount(NodeRelationsDialog,context({...baseTree,relationTypes:rows},{commitRelationTypes:value=>{saved=value;return true;}}));
 try {
  await act(async()=>ui.root.findAllByType('button').find(b=>b.props.className?.includes('data-translation-picker')).props.onClick());
  const group=()=>ui.root.findByProps({className:'data-translation-form'});
  const toggle=group().findAllByType('button').find(b=>b.findAllByType('bdi').some(span=>span.props.lang==='de'));
  if(!toggle.props['aria-expanded'])await act(async()=>toggle.props.onClick());
  const germanInputs=()=>group().findAllByType('input').filter(i=>i.props.lang==='de');
  assert.equal(germanInputs().length,2);
  const apply=()=>group().findAllByType('button').find(b=>b.props.className==='button primary');
  await act(async()=>germanInputs()[1].props.onChange({target:{value:' GRUPPE '}}));
  assert.equal(apply().props.disabled,true);assert(group().findAllByProps({role:'alert'}).length);
  await act(async()=>apply().props.onClick());assert.equal(saved,undefined);
  await act(async()=>germanInputs()[1].props.onChange({target:{value:'Objekt'}}));
  assert.equal(apply().props.disabled,false);await act(async()=>apply().props.onClick());
  await act(async()=>form(ui).props.onSubmit({preventDefault}));
  assert.equal(saved[1].localizedName.variants.de,'Objekt');assert.equal(saved[1].id,'second');
 }finally{await act(async()=>ui.unmount());}
});
test('task stage format refuses a duplicate custom or built-in display name without modifying stage IDs',async()=>{
 const priorWindow=globalThis.window;
 const media=Object.assign(new EventTarget(),{matches:false});
 globalThis.window=Object.assign(new EventTarget(),{matchMedia:()=>media});
 let saved,ui;
 const extraId='stage-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
 const config={labels:{todo:'Backlog'},before:[],after:[{id:extraId,name:'Review'}]};
 const value=context({...baseTree,type:'tasks',taskStages:config},{commitTaskStages:c=>{saved=c;return true;},taskBoardLayout:'columns',gridColumns:1,autoGridColumns:2,setGridColumns(){},setTaskBoardLayout(){}});
 function Gate(){const settings=useSettings();const [ready,setReady]=React.useState(false);React.useEffect(()=>{settings.set(interfaceProfileKey,{active:'simple',shown:{simple:[],advanced:[]}});setReady(true);},[]);return ready?h(WorkspaceContext.Provider,{value},h(TaskStageFormatControl,{dialogOnly:true})):null;}
 try{
  await act(async()=>{ui=create(h(TransientSettings,{owner:'test'},h(Gate)));});
  await act(async()=>inputNamed(ui,'Review').props.onChange({target:{value:' BACKLOG '}}));
  assert.equal(submitButton(ui).props.disabled,true);assert(alert(ui).some(p=>p.children.includes(translateText(messages.duplicateNamedEntry,'en'))));
  await act(async()=>form(ui).props.onSubmit({preventDefault}));assert.equal(saved,undefined);
  await act(async()=>inputNamed(ui,' BACKLOG ').props.onChange({target:{value:'Quality check'}}));
  assert.equal(submitButton(ui).props.disabled,false);await act(async()=>form(ui).props.onSubmit({preventDefault}));
  assert.equal(saved.after[0].id,extraId);assert.equal(saved.after[0].name,'Quality check');
 }finally{if(ui)await act(async()=>ui.unmount());if(priorWindow)globalThis.window=priorWindow;else delete globalThis.window;}
});
