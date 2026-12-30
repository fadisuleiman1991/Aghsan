import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {defaultRule} from '../src/domain/filtering/filtering.ts';
import MultiSelectFilter from '../src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx';
import Dialog from '../src/shared/ui/Dialog.tsx';
import {mockMenuDocument} from './helpers/ui-controls.mjs';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
mockMenuDocument();

const h=React.createElement;
const nativeDialog=()=>({
 open:false,
 showModal(){this.open=true;},
 close(){this.open=false;},
 contains(){return false;},querySelector(){return null;},
 getBoundingClientRect(){return {x:30,y:30,right:270,bottom:400};},
});
const press=(currentTarget,target=currentTarget,clientX=5,clientY=5)=>({
 currentTarget,target,clientX,clientY,
 defaultPrevented:false,stopped:false,
 preventDefault(){this.defaultPrevented=true;},
 stopPropagation(){this.stopped=true;},
});

async function testDismiss(mode){
 const picker=nativeDialog(),parent=nativeDialog();
 let rule,parentClosed=0,ui;
 const Probe=()=>{
   const [r,setRule]=React.useState(defaultRule('selectText'));rule=r;
   const control=h(MultiSelectFilter,{rule:r,options:['Open','Closed'],label:'States',allowOther:true,onChange:setRule});
   return mode==='standalone'?control:h(Dialog,{open:true,title:'Filter options',onCloseRequest:()=>parentClosed++},h('label',{},'States',control));
 };
 await act(()=>{ui=create(h(Probe),{createNodeMock:e=>e.type==='dialog'?e.props.className.includes('multi-filter-dialog')?picker:parent:null});});
 const trigger=()=>ui.root.findByProps({className:'multi-filter-button'});
 const dialog=()=>ui.root.findAllByType('dialog').find(d=>d.props.className.includes('multi-filter-dialog'));
 const choice=v=>ui.root.findByProps({'data-filter-choice-value':v}).findByType('input');
 const click=async(target=picker,x=5,y=5)=>{
   const event=press(picker,target,x,y);
   await act(()=>dialog().props.onClick(event));
   // Native label click activation occurs after the event. Reproduce the
   // checkbox modal reopening if that default action is not prevented.
   if(mode!=='standalone'&&target===picker&&!event.defaultPrevented)
     await act(()=>trigger().props.onClick());
   return event;
 };
 assert.equal(picker.open,false);
 await act(()=>trigger().props.onClick()); assert.equal(picker.open,true);
 await act(()=>choice('Open').props.onChange());
 await act(()=>choice('Closed').props.onChange());
 assert.deepEqual(rule.values,['Open','Closed']);
 const inside=await click({},100,100);
 assert.equal(inside.defaultPrevented,false,'normal choice interaction is untouched');
 assert.equal(picker.open,true);
 await click(picker,100,100); assert.equal(picker.open,true,'panel padding is not backdrop');
 const outside=await click(); assert(outside.defaultPrevented);assert(outside.stopped);
 assert.equal(picker.open,false);assert.deepEqual(rule.values,['Open','Closed']);
 assert.equal(parentClosed,0);
 if(mode!=='standalone')assert.equal(parent.open,true);
 await act(()=>trigger().props.onClick());assert.equal(picker.open,true);
 assert(choice('Open').props.checked&&choice('Closed').props.checked);
 await act(()=>dialog().findByProps({className:'icon-button dialog-close'}).props.onClick());
 assert.equal(picker.open,false);assert.deepEqual(rule.values,['Open','Closed']);
 await act(()=>ui.unmount());
}
test('multi-select: standalone backdrop dismisses without reopening',()=>testDismiss('standalone'));
test('multi-select: nested backdrop dismisses without reopening or closing parent',()=>testDismiss('inside a filter-options label'));
