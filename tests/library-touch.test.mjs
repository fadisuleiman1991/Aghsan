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
const {default:LibraryDragRow}=await import('../src/features/library/components/LibraryDragRow.tsx');
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {libraryNodes}=await import('../src/domain/library/library-movement.ts');
const scroll={scrollTop:100};
const overlays = [];
const makeElement = () => ({
  style: {}, dir: "", setAttribute() {}, querySelectorAll: () => [], removeAttribute() {},
  appendChild() {},
  remove() { const i = overlays.indexOf(this); if (i !== -1) overlays.splice(i, 1); },
});
const ownerDocument = {
  documentElement: {dir:"ltr"}, createElement: makeElement,
  body: {appendChild(element) {overlays.push(element);}},
};
const surface={captured:null, ownerDocument,
 getBoundingClientRect: () => ({width:160,height:28,left:0,top:0}),
 cloneNode: makeElement, setPointerCapture(id){this.captured=id;},
 closest(selector){return selector==='.library'?scroll:null;}};
const {libraryRowPlacement,inspectLibraryRowPlacement}=await import('../src/features/library/library-drop-placement.ts');
const folder={id:'f',name:'Folder',parent:null,sort_order:0};
const tree={id:'t',name:'Tree',folder:null};
const other={id:'u',name:'Other tree',folder:null};
const dropElement={
  closest(){return this;},
  getAttribute(name){return name==='data-library-item'?'folder:f':null;},
  getBoundingClientRect(){return {top:20,height:30};},
};
let hit=dropElement;
globalThis.document={elementFromPoint:()=>hit};
const moved=[], states=[];
const context={
  $tr:x=>x,
  setLibraryDrag:item=>states.push(item),
  finishLibraryDrag:()=>states.push(null),
  setLibraryZone:zone=>states.push(zone),
  performLibraryMove:(...args)=>moved.push(args),
  libraryNodeList:libraryNodes([folder],[tree,other]),
};
let instance;
await act(async()=>{
  instance=create(
    React.createElement(WorkspaceContext.Provider,{value:context},
      React.createElement(LibraryDragRow,{item:{kind:'tree',id:'t'},disabled:false},'Tree icon')),
    {createNodeMock:()=>surface},
  );
});
const handle=()=>instance.root.findByType('div').props;
assert.equal(handle()['data-touch-drag-row'],true);
const point=(x=0,y=0,id=1)=>({
  pointerId:id, clientX:x, clientY:y, pointerType:'touch', isPrimary:true, button:0, currentTarget:surface,
  defaultPrevented:false, preventDefault(){this.defaultPrevented=true;}, stopPropagation(){},
});
const waitForHold=()=>act(async()=>new Promise(resolve=>setTimeout(resolve,470)));
await act(async()=>{
  handle().onPointerDown(point());
  assert.equal(surface.captured,null,"tap and controls are not captured");
  handle().onPointerMove(point(0,35));
  assert.equal(surface.captured,1);
  handle().onPointerUp(point(0,35));
});
await waitForHold();
assert.deepEqual(states,[]);
assert.deepEqual(moved,[]);
assert.equal(scroll.scrollTop,65,'quick vertical swipe scrolls from the grip, with no pickup');
await act(async()=>{handle().onPointerDown(point());const tap=point();handle().onPointerUp(tap);assert.equal(tap.defaultPrevented,false);});
await act(async()=>handle().onPointerDown(point()));
await waitForHold();
assert.equal(handle()['data-touch-row-pickup'],true);
assert.equal(overlays.length, 1, "holding a library row creates the shared carried preview");
assert.match(overlays[0].className, /shared-drag-carry/);
await act(async()=>{
  const move=point(0,35);
  handle().onPointerMove(move);
  assert(move.defaultPrevented);
  assert.match(overlays[0].style.transform, /35px/);
  handle().onPointerUp(point(0,35));
});
assert.deepEqual(moved,[['tree:t',undefined,'folder:f',undefined]]);
assert.equal(overlays.length, 0, 'drop removes the held preview');
assert.equal(handle()['data-touch-row-pickup'],undefined);
await act(async()=>handle().onPointerDown(point()));
await waitForHold();
await act(async()=>{
  handle().onPointerMove(point(0,35));
  hit=null;
  handle().onPointerUp(point(20,90));
});
assert.equal(moved.length,1,'outside release does not use a stale target');
await act(async()=>handle().onPointerDown(point()));
await waitForHold();
await act(async()=>{
  hit=dropElement;
  handle().onPointerMove(point(0,35));
  handle().onLostPointerCapture({...point(0,35),target:surface});
  handle().onPointerUp(point(0,35));
});
assert.equal(moved.length,1,'canceled capture does not move the tree');
assert.equal(overlays.length, 0, 'pointer capture loss removes the preview');
const button={hasAttribute:()=>false};
const optionsEvent={...point(),target:{closest:()=>button}};
await act(async()=>handle().onPointerDown(optionsEvent));
await waitForHold();
assert.equal(handle()['data-touch-row-pickup'],undefined,'row operation buttons never arm dragging');
const titleEvent={...point(),target:{closest:()=>({hasAttribute:name=>name==='data-drag-row-trigger'})}};
await act(async()=>handle().onPointerDown(titleEvent));
await waitForHold();
assert.equal(handle()['data-touch-row-pickup'],true,'the row title also arms pickup');
await act(async()=>handle().onPointerCancel(point()));

assert.equal(libraryRowPlacement(context.libraryNodeList,'tree:t','tree:u',.45).before,'tree:u');
assert.equal(libraryRowPlacement(context.libraryNodeList,'tree:t','tree:u',.55).marker.zone,'after');
assert.equal(libraryRowPlacement(context.libraryNodeList,'tree:t','folder:f',.5).parent,'folder:f');
assert.equal(libraryRowPlacement(context.libraryNodeList,'tree:t','tree:t',.5),null);
await act(async()=>instance.unmount());
console.log('PASS library: pointer capture, first swipe scrolls, deliberate hold moves, center reorders tree rows, cancel and release outside are safe');

const {messages,catalog}=await import('../src/shared/i18n/translations.ts');
const nestedLibrary=libraryNodes([folder,{...folder,id:'nested',parent:'f'}],[tree,other]);
assert.equal(inspectLibraryRowPlacement(nestedLibrary,'folder:f','folder:nested',.5).reason,messages.aFolderCannotBeMovedIntoItself);
assert.equal(inspectLibraryRowPlacement(nestedLibrary,'tree:t','tree:t',.5).reason,messages.dropSamePosition);
for(const key of ['dropActionRejected','dropCategoryOrder','dropSamePosition','dropInterfaceLocation','dropOperationLocation','dropMixedLayoutTypes','dropTaskStageMissing']){
  for(const locale of ['ar','en','de']) assert.ok(catalog[key][locale]?.trim(),key+' / '+locale);
}

const {useLibraryMovement}=await import('../src/features/library/useLibraryMovement.ts');
const nativeRequests = [];
let movement;
const DragHarness=()=>{
  movement=useLibraryMovement({
    trees:[tree,other,{id:'v',name:'Last tree',folder:null}].map(t=>({...t,owner:'user',version:1})),
    folders:[],libraryOrder:{t:0,u:1,v:2},user:{id:'user'},busy:false,
    latestTree:{current:null},setTree(){},setFolderExpanded(){},setError(){},setNotice(){},
    run:async (fn)=>{await fn();return true;},folderRequest:async (data)=>nativeRequests.push(data),
  });
  return null;
};
const createRect=({x=0,y=0,width=160,height=28}={})=>({
  x,y,left:x,top:y,right:x+width,bottom:y+height,width,height,
});
const priorDOMRect=globalThis.DOMRect;
globalThis.DOMRect={fromRect:createRect};
const list={getBoundingClientRect:()=>createRect({height:300}),contains:()=>true};
function nativeRow(id,y) {
  const values = new Map(), props = new Map();
  return {
    ...makeElement(), ownerDocument, cloneNode:makeElement, dataset:{libraryItem:id},
    getClientRects:()=>[1],
    getBoundingClientRect:()=>createRect({y}),
    closest:(selector)=>selector==='.library'?list:null,
    setAttribute:(key,value)=>props.set(key,value),
    removeAttribute:(key)=>props.delete(key),
    style:{setProperty:(key,value)=>values.set(key,value),removeProperty:(key)=>values.delete(key)},
  };
}
const nativeRows=[nativeRow('tree:t',0),nativeRow('tree:u',28),nativeRow('tree:v',56)];
list.querySelectorAll=()=>nativeRows;
const data=new Map(), dragImages=[];
const dataTransfer={setData:(k,v)=>data.set(k,v),getData:k=>data.get(k),setDragImage:(...args)=>dragImages.push(args)};
const drag=(y,target)=>({clientX:20,clientY:y,currentTarget:target,dataTransfer,preventDefault(){},stopPropagation(){}});
const priorAnimationFrame=globalThis.requestAnimationFrame;
globalThis.requestAnimationFrame=(fn)=>{fn();return 1;};
await act(async()=>{instance=create(React.createElement(DragHarness));});
await act(async()=>movement.startLibraryDrag(drag(14,nativeRows[0]),{kind:'tree',id:'t'}));
assert.match(dragImages[0][0].className,/shared-drag-carry/);
await act(async()=>movement.libraryItemDropProps('tree:v').onDragOver(drag(59,nativeRows[2])));
assert.equal(movement.libraryZone.zone,'before');
assert.equal(nativeRows[2].getBoundingClientRect().top,56,'insertion line leaves existing rows in their slots');
assert.equal(nativeRequests.length,0,'preview does not move the saved library');
await act(async()=>movement.libraryItemDropProps('').onDragOver(drag(59,list)));
assert.equal(movement.libraryZone.id,'tree:v','original hit target stays under the insertion line');
await act(async()=>movement.libraryItemDropProps('').onDrop(drag(59,list)));
assert.deepEqual(nativeRequests.map(record=>[record.id,record.before]),[['tree:t','tree:v']]);
assert.equal(nativeRows[2].getBoundingClientRect().top,56,'drop leaves no visual shift');
await act(async()=>instance.unmount());
if (priorDOMRect) globalThis.DOMRect=priorDOMRect; else delete globalThis.DOMRect;
if (priorAnimationFrame) globalThis.requestAnimationFrame=priorAnimationFrame; else delete globalThis.requestAnimationFrame;
