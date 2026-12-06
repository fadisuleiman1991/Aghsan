import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import React from 'react';
import { create, act } from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({
  resolve(s,c,next) {
    if(s.startsWith('.') && !/\.[a-z]+$/i.test(s))
      for(const ext of ['.tsx','.ts']) {
        const url=new URL(s+ext,c.parentURL);
        if(existsSync(fileURLToPath(url))) return {url:url.href,shortCircuit:true};
      }
    return next(s,c);
  },
  load(url,c,next) {
    if(url.startsWith('file:') && /\.tsx?$/.test(url) && !url.includes('node_modules')) {
      const file=fileURLToPath(url);
      return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{
        fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX},
      }).outputText,shortCircuit:true};
    }
    return next(url,c);
  },
});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {default:LibraryDragHandle}=await import('../src/features/library/components/LibraryDragHandle.tsx');
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {libraryNodes}=await import('../src/domain/library/library-movement.ts');
class Surface extends EventTarget {}
const surface=new Surface();
const folder={id:'f',name:'Folder',parent:null,sort_order:0};
const tree={id:'t',name:'Tree',folder:null};
const dropElement={
  closest(){return this;},
  getAttribute(name){return name==='data-library-item'?'folder:f':null;},
  getBoundingClientRect(){return {top:20,height:30};},
};
let hit=dropElement;
globalThis.document=Object.assign(new Surface(),{elementFromPoint:()=>hit});
const moved=[], states=[];
const context={
  $tr:x=>x,
  setLibraryDrag:item=>states.push(item),
  finishLibraryDrag:()=>states.push(null),
  setLibraryZone:zone=>states.push(zone),
  performLibraryMove:(...args)=>moved.push(args),
  libraryNodeList:libraryNodes([folder],[tree]),
};
let instance;
await act(async()=>{
  instance=create(
    React.createElement(WorkspaceContext.Provider,{value:context},
      React.createElement(LibraryDragHandle,{item:{kind:'tree',id:'t'},disabled:false},'Tree icon')),
    {createNodeMock:()=>surface},
  );
});
const event=(type,x=0,y=0,id=1)=>{
  const e=new Event(type,{cancelable:true});
  const t={identifier:id,clientX:x,clientY:y};
  Object.defineProperties(e,{touches:{value:[t]},changedTouches:{value:[t]}});
  return e;
};
const waitForHold=()=>act(async()=>new Promise(resolve=>setTimeout(resolve,470)));
await act(async()=>{
  surface.dispatchEvent(event('touchstart'));
  const swipe=event('touchmove',0,35);
  document.dispatchEvent(swipe);
  assert.equal(swipe.defaultPrevented,false,'a swipe on the icon must retain native scrolling');
  document.dispatchEvent(event('touchend',0,35));
});
await waitForHold();
assert.deepEqual(states,[]);
assert.deepEqual(moved,[]);
const touchTap = event('touchend');
await act(async()=>{surface.dispatchEvent(event('touchstart'));document.dispatchEvent(touchTap)});
assert.equal(touchTap.defaultPrevented,false,'a quick tap can still open the tree');
await act(async()=>surface.dispatchEvent(event('touchstart')));
await waitForHold();
assert.equal(instance.root.findByType('span').props['data-library-pickup'],true);
await act(async()=>{
  const move=event('touchmove',0,35);
  document.dispatchEvent(move);
  assert.equal(move.defaultPrevented,true,'a held gesture moves the item, not the sidebar');
  document.dispatchEvent(event('touchend',0,35));
});
assert.deepEqual(moved,[['tree:t',undefined,'folder:f',undefined]]);
assert.equal(instance.root.findByType('span').props['data-library-pickup'],undefined);
await act(async()=>surface.dispatchEvent(event('touchstart')));
await waitForHold();
await act(async()=>{
  document.dispatchEvent(event('touchmove',0,35));
  hit=null;
  document.dispatchEvent(event('touchend',20,90));
});
assert.equal(moved.length,1,'releasing outside the target does not move into a stale folder');
await act(async()=>surface.dispatchEvent(event('touchstart')));
await waitForHold();
await act(async()=>{
  hit=dropElement;
  document.dispatchEvent(event('touchmove',0,35));
  document.dispatchEvent(event('touchcancel',0,35));
  document.dispatchEvent(event('touchend',0,35));
});
assert.equal(moved.length,1,'canceled touch does not move the tree');
await act(async()=>instance.unmount());
console.log('PASS library touch: native tap/swipe, deliberate hold to move, release-point validation and cancellation');
