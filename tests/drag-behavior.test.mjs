import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const listeners=new Map();
globalThis.document={addEventListener:(name,fn)=>{const set=listeners.get(name)||new Set();set.add(fn);listeners.set(name,set)},removeEventListener:(name,fn)=>listeners.get(name)?.delete(fn)};
const frames=new Map();let sequence=0;
globalThis.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence};globalThis.cancelAnimationFrame=id=>frames.delete(id);
const {useCanvasDrag}=await import('../src/features/tree-editor/hooks/useCanvasDrag.ts');
let hook,outside=0,totalScroll=0;const source={current:'source'};
function Probe(){hook=useCanvasDrag(source,()=>outside++);return null}
let instance;await act(async()=>{instance=create(React.createElement(Probe))});
hook.canvasRef.current={getBoundingClientRect:()=>({left:0,right:300,top:0,bottom:300,height:300}),scrollBy:({top})=>{totalScroll+=top}};
function frame(){const [id,fn]=[...frames][0];frames.delete(id);fn()}
hook.trackNodeDrag({clientX:100,clientY:295});frame();assert(totalScroll>0);const initial=totalScroll;frame();assert(totalScroll>initial,'stationary pointer continues scrolling');
hook.trackNodeDrag({clientX:100,clientY:20});frame();assert(totalScroll<initial*2,'top edge scrolls upward');
hook.trackNodeDrag({clientX:400,clientY:290});assert.equal(outside,1);assert.equal(frames.size,0,'leaving canvas stops scroll');
hook.trackNodeDrag({clientX:100,clientY:295});hook.stopDragScroll();assert.equal(frames.size,0);
await act(async()=>instance.unmount());assert.equal(listeners.get('dragover').size,0);
console.log('PASS workspace drag scroll: both edges, stationary dragging, cancel and outside-boundary cleanup');
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:CanvasActions}=await import('../src/features/tree-editor/components/CanvasActions.tsx');
const node=(id,parentId=null)=>({id,parentId,name:id,kind:'item',color:'#abcdef',image:'',description:'',props:[],order:0});
const nodes=[node('root'),node('closed','root'),node('deep','closed')];
let selected=new Set();const base={owned:true,multiIds:new Set(),tree:{nodes},levelNodes:[nodes[0]],outlineRows:[{node:nodes[0]}],displayLimit:200,slide:0,visibleRows:[{node:nodes[0]}],expanded:new Set(),$tr:x=>x,setMultiIds:fn=>{selected=typeof fn==='function'?fn(selected):fn}};
for(const view of ['tree','table','grid','slides']){
 await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...base,view}},React.createElement(CanvasActions)))});
 await act(async()=>instance.root.findByProps({'aria-label':'تحديد الكل'}).props.onChange());assert.deepEqual([...selected].sort(),['root']);await act(async()=>instance.unmount());selected=new Set();
}
console.log('PASS select all: collapsed descendants stay unselected in every view');
const {default:BranchMovement}=await import('../src/features/tree-editor/components/BranchMovement.tsx');
const commands=[];const moveContext={...base,owned:true,tree:{nodes},movementNode:'root',setMovementNode(){},performBranchMove:(id,mode,dry)=>{if(!dry)commands.push(mode);return true}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:moveContext},React.createElement(BranchMovement,{id:'root'})))});
assert.equal(instance.root.findAllByProps({className:'action-button '}).length,2);
await act(async()=>instance.root.findAllByProps({className:'action-button '})[0].props.onClick());assert.equal(commands.at(-1),'indent');
await act(async()=>instance.root.findAllByProps({className:'action-button '})[1].props.onClick());assert.equal(commands.at(-1),'outdentMerge');
await act(async()=>instance.root.findByType('input').props.onChange({target:{checked:false}}));
await act(async()=>instance.root.findAllByProps({className:'action-button '})[0].props.onClick());assert.equal(commands.at(-1),'indentOnly');
await act(async()=>instance.root.findAllByProps({className:'action-button '})[1].props.onClick());assert.equal(commands.at(-1),'outdent');await act(async()=>instance.unmount());
console.log('PASS simplified movement dialog: exactly two actions mapped to the adaptation checkbox');
const {default:SlidesView}=await import('../src/features/tree-editor/components/SlidesView.tsx');
const intervals=new Map();globalThis.setInterval=fn=>{intervals.set(++sequence,fn);return sequence};globalThis.clearInterval=id=>intervals.delete(id);
let slide=0;const drag={current:'root'};
const slideContext={...base,owned:false,tree:{id:'test',nodes},view:'slides',levelNodes:nodes,slide:0,setSlide:fn=>{slide=fn(slide)},drag,setNodeDropTarget(){},cardFace:'image',activeType:{semantics:'content'},selected:null};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:slideContext},React.createElement(SlidesView)))});
const arrow=instance.root.findByProps({'data-slide-direction':1});await act(async()=>arrow.props.onDragOver({preventDefault(){},stopPropagation(){}}));
assert.equal(intervals.size,1);await act(async()=>[...intervals.values()][0]());assert.equal(slide,1);assert.equal(drag.current,'root');
await act(async()=>[...intervals.values()][0]());assert.equal(slide,2);await act(async()=>[...intervals.values()][0]());assert.equal(slide,2,'last slide is bounded');
await act(async()=>arrow.props.onDragLeave());assert.equal(intervals.size,0);
await act(async()=>instance.unmount());
console.log('PASS slide drag navigation: hover advances without changing the source, stops on leave and respects bounds');

// The same button exits native full screen and the mobile/embedded fallback.
const slidesHost = instance => instance.root.findByProps({className: 'slides'});
const fullscreenToggle = instance => instance.root.findByProps({className: 'icon-button slide-fullscreen-toggle'});
const emitFullscreen = () => {for (const fn of listeners.get('fullscreenchange') || []) fn();};
let nativeFullScreenRequests = 0;
const fullscreenTarget = {async requestFullscreen(){nativeFullScreenRequests++;document.fullscreenElement=this;emitFullscreen();}};
document.fullscreenEnabled = true;
document.fullscreenElement = null;
document.exitFullscreen = async () => {document.fullscreenElement=null;emitFullscreen();};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:slideContext},React.createElement(SlidesView)),{createNodeMock:element=>element.props.className==='slides'?fullscreenTarget:null});});
const enterLabel = fullscreenToggle(instance).props['aria-label'];
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(nativeFullScreenRequests,1);
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],'native');
assert.notEqual(fullscreenToggle(instance).props['aria-label'],enterLabel);
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],undefined);
await act(async()=>fullscreenToggle(instance).props.onClick());
await act(async()=>document.exitFullscreen());
assert.equal(fullscreenToggle(instance).props['aria-label'],enterLabel,'browser Escape restores the enter button');
document.fullscreenEnabled = false;
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],'viewport');
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],undefined);
document.fullscreenEnabled = true;
fullscreenTarget.requestFullscreen=async()=>{throw new Error('Fullscreen not allowed by embed');};
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],'viewport');
await act(async()=>slidesHost(instance).props.onKeyDown({key:'Escape',preventDefault(){},stopPropagation(){}}));
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],undefined);
await act(async()=>instance.unmount());
assert.equal(listeners.get('fullscreenchange').size,0);
console.log('PASS fullscreen: toggle in and out, browser exit, embedded fallback, Escape, and listener cleanup');


// Opening a leaf does not replace the Slides controls with a generic empty view.
const {messages}=await import('../src/shared/i18n/translations.ts');
const slideCommands=[];
const branchContext={...slideContext,owned:true,scope:'deep',setScope:id=>slideCommands.push(['scope',id]),setSelected:id=>slideCommands.push(['select',id]),addNode:id=>slideCommands.push(['add',id])};
const slideDeck = context => React.createElement(WorkspaceContext.Provider,{value:context},React.createElement(SlidesView));
document.fullscreenEnabled=false;
await act(async()=>{instance=create(slideDeck({...branchContext,scope:'closed',levelNodes:[nodes[2]]}),{createNodeMock:element=>element.props.className==='slides'?fullscreenTarget:null});});
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],'viewport');
await act(async()=>instance.update(slideDeck({...branchContext,levelNodes:[]})));
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],'viewport','entering an empty branch preserves fullscreen and its exit');
const emptyCard=instance.root.findByProps({className:'node-card slide-empty-card'});
const emptyFooter=emptyCard.findByProps({className:'card-footer ui-fixed-region'});
for(const label of [messages.openDescendants,messages.viewItemDetails,messages.addNodeToFavorites,messages.nodeOperations])
 assert.equal(emptyFooter.findByProps({'aria-label':label}).props.disabled,true);
const navigation=instance.root.findByProps({className:'slide-controls ui-fixed-region'});
for(const label of [messages.previousItem,messages.nextItem])
 assert.equal(navigation.findByProps({'aria-label':label}).props.disabled,true);
assert.equal(fullscreenToggle(instance).props.disabled,false);
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],undefined);
assert.equal(fullscreenToggle(instance).props.disabled,true);
await act(async()=>navigation.findByProps({'aria-label':messages.previousLevel}).props.onClick());
await act(async()=>emptyFooter.findAllByType('button').find(button=>button.props.className==='button').props.onClick());
assert.deepEqual(slideCommands,[['scope','closed'],['select','deep'],['add','deep']]);
await act(async()=>instance.update(slideDeck({...branchContext,owned:false,levelNodes:[]})));
assert(!instance.root.findAllByType('button').some(button=>button.props.className==='button'),'read-only viewers cannot add a card');
await act(async()=>instance.unmount());
console.log('PASS empty slide: fixed operation and navigation controls, valid parent/add, and fullscreen exit');

// The native wrapper's web.goBack() and browser Back traverse one same-route entry.
function historyProbe() {
  const events=new Map(), queued=[];
  const base={__router:'state',other:{keep:42}};
  const entries=[{url:'https://previous.example.test/',state:{otherPage:true}},{url:'https://local.example.test/aghsan',state:base}];
  let index=1;
  const host={
    get location(){return {href:entries[index].url}},
    addEventListener(type,fn){if(!events.has(type))events.set(type,new Set());events.get(type).add(fn)},
    removeEventListener(type,fn){events.get(type)?.delete(fn)},
    history:{
      get state(){return entries[index].state},
      pushState(state,_,url){entries.splice(++index,entries.length-index,{state,url})},
      replaceState(state){entries[index].state=state},
      back(){queued.push(-1)},
      forward(){queued.push(1)},
    },
    flush(){const delta=queued.shift();if(delta===undefined)return;index+=delta;assert(index>=0&&index<entries.length);for(const cb of events.get('popstate')||[])cb({state:entries[index].state});},
    get index(){return index}, get length(){return entries.length}, get queued(){return queued.length},
    base, events,
  };
  return host;
}
const historyHost=historyProbe();
globalThis.window=historyHost;
document.fullscreenEnabled=false;
const onSlide=()=>instance.root.findAllByType('article').find(node=>node.props['data-node-id'])?.props['data-node-id'];
const twoUp={...slideContext,slide:1,setSlide(){throw Error('fullscreen back must not change slide')}};
const deckOptions={createNodeMock:element=>element.props.className==='slides'?fullscreenTarget:null};
await act(async()=>{instance=create(slideDeck(twoUp),deckOptions);});
const page=historyHost.location.href;
assert.equal(onSlide(),'closed');
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(historyHost.index,2);
assert.equal(historyHost.location.href,page);
assert.deepEqual(historyHost.history.state.other,{keep:42});
await act(async()=>{historyHost.history.back();historyHost.flush()});
assert.equal(historyHost.index,1);
assert.equal(historyHost.queued,0);
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],undefined);
assert.equal(onSlide(),'closed');
assert.deepEqual(historyHost.history.state,historyHost.base);
await act(async()=>{historyHost.history.forward();historyHost.flush()});
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],undefined);
assert.deepEqual(historyHost.history.state,historyHost.base,'forward clears the stale marker, without reopening fullscreen');
await act(async()=>{historyHost.history.back();historyHost.flush()});
for (let i=0;i<3;i++) {
  await act(async()=>fullscreenToggle(instance).props.onClick());
  assert.equal(historyHost.index,2);
  assert.equal(historyHost.length,3,'repeated cycles do not accumulate active history entries');
  await act(async()=>fullscreenToggle(instance).props.onClick());
  assert.equal(historyHost.queued,1);
  await act(async()=>fullscreenToggle(instance).props.onClick());
  assert.equal(slidesHost(instance).props['data-slide-fullscreen'],undefined,'rapid reentry waits for pending history traversal');
  await act(async()=>historyHost.flush());
  assert.equal(historyHost.index,1);
}
document.fullscreenEnabled=true;
fullscreenTarget.requestFullscreen=async function(){document.fullscreenElement=this;emitFullscreen()};
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],'native');
await act(async()=>{historyHost.history.back();historyHost.flush()});
assert.equal(historyHost.queued,0,'native hardware back must not navigate twice');
assert.equal(document.fullscreenElement,null);
assert.equal(onSlide(),'closed');
await act(async()=>fullscreenToggle(instance).props.onClick());
await act(async()=>{
  // The browser can emit fullscreenchange just before popstate on one Back.
  historyHost.history.back();
  await document.exitFullscreen();
  historyHost.flush();
  await new Promise(resolve=>setTimeout(resolve,10));
});
assert.equal(historyHost.queued,0);
assert.equal(historyHost.index,1,'racing fullscreenchange cannot leave the page');
await act(async()=>fullscreenToggle(instance).props.onClick());
await act(async()=>{
  await document.exitFullscreen();
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(historyHost.queued,1,'fullscreenchange alone still removes its marker');
  historyHost.flush();
});
document.fullscreenEnabled=false;
await act(async()=>fullscreenToggle(instance).props.onClick());
await act(async()=>instance.update(slideDeck({...branchContext,levelNodes:[]})));
assert.equal(slidesHost(instance).props['data-slide-fullscreen'],'viewport');
await act(async()=>{historyHost.history.back();historyHost.flush()});
assert.equal(instance.root.findByProps({className:'node-card slide-empty-card'}).props.className,'node-card slide-empty-card');
assert.equal(historyHost.index,1);
await act(async()=>instance.update(slideDeck(twoUp)));
await act(async()=>fullscreenToggle(instance).props.onClick());
await act(async()=>instance.update(slideDeck({...twoUp,view:'grid'})));
assert.equal(historyHost.queued,1,'leaving Slides removes only its history entry');
await act(async()=>historyHost.flush());
assert.equal(historyHost.index,1);
await act(async()=>instance.unmount());
assert.equal(historyHost.events.get('popstate').size,0);
delete globalThis.window;
console.log('PASS fullscreen Back: same route and card, native and fallback, no extra traversal, rapid re-entry, empty branches and normal exit');

// Native touch listeners cover the whole frame, including nested scrolling bodies.
const {useSlideSwipe}=await import('../src/features/tree-editor/hooks/useSlideSwipe.ts');
class TouchSurface {
 constructor(){this.listeners=new Map();this.captures=0;}
 addEventListener(type,fn,options){this.listeners.set(type,{fn,options});}
 removeEventListener(type){this.listeners.delete(type);}
 fire(type,event){this.listeners.get(type)?.fn(event);}
 setPointerCapture(){this.captures++;}
 hasPointerCapture(){return false;}
 releasePointerCapture(){}
 dispatchEvent(){}
}
const surface=new TouchSurface();let suppress,enabled=true,rtl=true;
function SwipeProbe(){const frame=React.useRef(surface);suppress=useSlideSwipe(frame,enabled,rtl,3,fn=>slide=fn(slide),drag);return null;}
await act(async()=>{instance=create(React.createElement(SwipeProbe))});
assert.equal(surface.listeners.get('touchmove').options.passive,false,'horizontal body gestures can prevent native scrolling');assert.equal(surface.listeners.get('touchmove').options.capture,true,'nested content cannot swallow the gesture');
const bodyTarget={closest:()=>null};
let prevented=0;
function touch(dx,dy,time=0,target=bodyTarget){const point={identifier:1,clientX:100+dx,clientY:100+dy};return {touches:[point],changedTouches:[point],timeStamp:time,target,cancelable:true,preventDefault(){prevented++}};}
async function swipeBody(dx,dy,time=150,target=bodyTarget){await act(async()=>{surface.fire('touchstart',touch(0,0,0,target));surface.fire('touchmove',touch(dx,dy,time,target));surface.fire('touchend',touch(dx,dy,time,target))});}
drag.current=null;slide=1;await swipeBody(19,2);assert.equal(slide,2,'short swipe works on body content');assert(prevented>0);let flipBlocked=false;suppress({preventDefault(){flipBlocked=true},stopPropagation(){}});assert(flipBlocked,'body swipe never also flips the card');
slide=1;await swipeBody(11,1,25);assert.equal(slide,2,'quick small flick works');
slide=1;prevented=0;await swipeBody(2,30);assert.equal(slide,1);assert.equal(prevented,0,'vertical content scrolling stays native');
await swipeBody(7,1);assert.equal(slide,1,'touch jitter does not navigate');
await swipeBody(22,1,150,{closest:()=>({})});assert.equal(slide,1,'interactive controls do not swipe');
await act(async()=>{surface.fire('touchstart',touch(0,0));surface.fire('touchcancel',touch(25,1));surface.fire('touchend',touch(25,1))});assert.equal(slide,1,'cancelled touch cannot navigate');
rtl=false;await act(async()=>instance.update(React.createElement(SwipeProbe)));await swipeBody(-20,1);assert.equal(slide,2,'LTR direction is independent from shared cards');
await act(async()=>instance.unmount());assert.equal(surface.listeners.size,0,'native listeners removed on unmount');
enabled=false;await act(async()=>{instance=create(React.createElement(SwipeProbe))});assert.equal(surface.listeners.size,0,'no gallery listeners outside slides');await act(async()=>instance.unmount());

// Reproduce browser pointercancel while the native touch continues: pickup must survive.
const {default:NodeDragHandle}=await import('../src/features/tree-editor/components/NodeDragHandle.tsx');
let moves=0,drops=0;document.dispatchEvent=()=>true;
function fireDocument(type,event){for(const fn of [...(listeners.get(type)||[])])fn(event);}
const targetNode={getAttribute:()=>'closed',getBoundingClientRect:()=>({top:100,height:100}),closest(){return this}};
let hit=null;document.elementFromPoint=()=>hit;
const downSurface={pointerType:'touch',pointerId:1,clientX:100,clientY:100,target:bodyTarget};
function nativeTouch(dx=0,dy=0){const e=touch(dx,dy);e.currentTarget=document;e.stopped=false;e.stopPropagation=()=>{e.stopped=true};return e;}
for(const view of ['grid','slides']){
 const holdSurface=new TouchSurface();drag.current=null;
 const holdContext={...slideContext,owned:true,view,trackNodeDrag(){moves++},finishNodeDrag(){drag.current=null},canvasRef:{current:{contains:el=>el===targetNode||el===holdSurface}},drop(e,n,zone){assert.equal(e.currentTarget,holdSurface,'native document events must pass a canvas surface to the drop guard');assert.equal(n.id,'closed');assert.equal(zone,'inside');drops++;drag.current=null;}};
 await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:holdContext},React.createElement(NodeDragHandle,{id:'root',activation:'hold'},'Title')),{createNodeMock:()=>holdSurface})});
 const handle=instance.root.findByType('div');const down={...downSurface,currentTarget:holdSurface};
 await act(async()=>{handle.props.onPointerDown(down);holdSurface.fire('touchstart',nativeTouch());fireDocument('touchmove',nativeTouch(2,25));});
 await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));assert.equal(drag.current,null,'quick scrolling cancels pending pickup in '+view);assert.equal(holdSurface.captures,0);
 await act(async()=>{handle.props.onPointerDown(down);holdSurface.fire('touchstart',nativeTouch());handle.props.onPointerCancel();});
 await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));
 assert.equal(drag.current,'root','pointercancel must not kill continuing touch pickup in '+view);assert(handle.props.className.includes('touch-pickup-active'),'held state is visible');
 hit=targetNode;const move=nativeTouch(4,45);await act(async()=>fireDocument('touchmove',move));assert(move.stopped,'active pickup prevents the slide/body gesture from running');
 const end=nativeTouch(4,45);await act(async()=>fireDocument('touchend',end));assert(end.stopped);assert.equal(drag.current,null);assert(!handle.props.className.includes('touch-pickup-active'));
 hit=null;
 await act(async()=>{holdSurface.fire('touchstart',nativeTouch())});await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));assert.equal(drag.current,'root');await act(async()=>fireDocument('touchcancel',nativeTouch()));assert.equal(drag.current,null,'actual touchcancel releases the source');
 await act(async()=>instance.unmount());assert.equal(holdSurface.listeners.size,0);
}
assert.equal(drops,2,'pickup completes a real drop callback in both card views');assert.equal(moves,2);
assert.equal(listeners.get('touchmove').size,0);assert.equal(listeners.get('touchend').size,0);
console.log('PASS pickup lifecycle: scroll vs hold, pointercancel during continuing touch, visible pickup, move and guarded drop in grid/slides, touchcancel and cleanup');
// Whole-card desktop dragging remains available; touching disables native HTML pickup.
const {default:NodeCard}=await import('../src/features/tree-editor/components/NodeCard.tsx');
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...slideContext,owned:true,view:'grid'}},React.createElement(NodeCard,{node:nodes[0]})))});
const article=instance.root.findByType('article');assert.equal(article.props.draggable,true);await act(async()=>article.props.onPointerDownCapture({pointerType:'touch'}));assert.equal(article.props.draggable,false);await act(async()=>article.props.onPointerDownCapture({pointerType:'mouse'}));assert.equal(article.props.draggable,true);await act(async()=>instance.unmount());
console.log('PASS desktop/touch separation: full-card mouse drag retained, native touch HTML drag disabled');

const {useCardFlip}=await import('../src/features/tree-editor/hooks/useCardFlip.ts');
let flipState,cardKey='first';
globalThis.document.documentElement={dataset:{motion:'off'}};
function FlipProbe(){flipState=useCardFlip(false,cardKey,true);return null}
await act(async()=>{instance=create(React.createElement(FlipProbe))});
await act(async()=>flipState.flip());assert.equal(flipState.back,true);
cardKey='second';await act(async()=>instance.update(React.createElement(FlipProbe)));
assert.equal(flipState.back,false,'the next card keeps its own front face');
await act(async()=>flipState.flip());assert.equal(flipState.back,true);
cardKey='first';await act(async()=>instance.update(React.createElement(FlipProbe)));
assert.equal(flipState.back,true,'returning restores only this card’s selected back face');
cardKey='third';await act(async()=>instance.update(React.createElement(FlipProbe)));
assert.equal(flipState.back,false,'a third card is unaffected by flips on earlier cards');
await act(async()=>instance.unmount());
console.log('PASS slide face remains stable across navigation and return');
// The card body, outside the heading, owns the same native hold lifecycle.
const fullCardSurface=new TouchSurface();drag.current=null;
const fullCardContext={...slideContext,owned:true,view:'grid',finishNodeDrag(){drag.current=null},trackNodeDrag(){},canvasRef:{current:{contains:()=>true}}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:fullCardContext},React.createElement(NodeCard,{node:nodes[0]})),{createNodeMock:element=>element.type==='article'?fullCardSurface:new TouchSurface()})});
await act(async()=>fullCardSurface.fire('touchstart',nativeTouch()));
await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));
assert.equal(drag.current,'root','holding the card body picks up the card');
await act(async()=>fireDocument('touchend',nativeTouch()));assert.equal(drag.current,null);
let cardClickBlocked=false;await act(async()=>instance.root.findByType('article').props.onClickCapture({preventDefault(){cardClickBlocked=true},stopPropagation(){}}));
assert(cardClickBlocked,'pickup release must not flip the card');
await act(async()=>{fullCardSurface.fire('touchstart',nativeTouch());fireDocument('touchmove',nativeTouch(0,30))});
cardClickBlocked=false;await act(async()=>instance.root.findByType('article').props.onClickCapture({preventDefault(){cardClickBlocked=true},stopPropagation(){}}));
assert(cardClickBlocked,'scrolling the body must not flip the card');
await act(async()=>instance.unmount());
console.log('PASS whole-card pickup and scroll click suppression');

const slideSurface=new TouchSurface();drag.current=null;
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...fullCardContext,view:'slides'}},React.createElement(NodeCard,{node:nodes[0]})),{createNodeMock:element=>element.type==='article'?slideSurface:new TouchSurface()})});
assert(!slideSurface.listeners.has('touchstart'),'slides never attach the card pickup listener');
await act(async()=>slideSurface.fire('touchstart',nativeTouch()));
await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));
assert.equal(drag.current,null,'holding a slide cannot pick up the card');
await act(async()=>instance.unmount());
console.log('PASS slides exclude touch pickup while grid keeps whole-card holds');
const {dropZone}=await import('../src/features/tree-editor/drop-zone.ts');
const cardRect={left:100,top:50,width:200,height:100};
assert.equal(dropZone({clientX:110,clientY:100},cardRect,true,false),'before');
assert.equal(dropZone({clientX:290,clientY:100},cardRect,true,false),'after');
assert.equal(dropZone({clientX:110,clientY:100},cardRect,true,true),'after');
assert.equal(dropZone({clientX:290,clientY:100},cardRect,true,true),'before');
assert.equal(dropZone({clientX:200,clientY:51},cardRect,true,true),'inside','grid center inserts into the card regardless of vertical edge');
assert.equal(dropZone({clientX:200,clientY:51},cardRect,false,true),'before','outline keeps vertical ordering');
document.documentElement.dataset.motion='on';let globalBack=false,globalFlip;
function GlobalFlipProbe(){globalFlip=useCardFlip(globalBack,'same-node',true);return null}
await act(async()=>{instance=create(React.createElement(GlobalFlipProbe))});
globalBack=true;await act(async()=>instance.update(React.createElement(GlobalFlipProbe)));
assert.equal(globalFlip.phase,'out');assert.equal(globalFlip.back,false,'global toggle keeps old face through outgoing animation');
await act(async()=>globalFlip.complete());assert.equal(globalFlip.phase,'in');assert.equal(globalFlip.back,true);
await act(async()=>globalFlip.complete());assert.equal(globalFlip.phase,'idle');
globalBack=false;await act(async()=>instance.update(React.createElement(GlobalFlipProbe)));assert.equal(globalFlip.phase,'out');
await act(async()=>instance.unmount());
console.log('PASS grid horizontal drop zones in both directions and animated global card flip');
const {default:GridView}=await import('../src/features/tree-editor/components/GridView.tsx');
const gridBase={...slideContext,view:'grid',displayLimit:50,drag:{current:'root'}};
const gridRender=target=>React.createElement(WorkspaceContext.Provider,{value:{...gridBase,nodeDropTarget:target}},React.createElement(GridView));
await act(async()=>{instance=create(gridRender({id:'closed',zone:'after'}))});
assert.equal(instance.root.findAllByType('article').find(n=>n.props['data-node-id']==='deep').props['data-drop-edge'],'before');
await act(async()=>instance.update(gridRender(null)));
assert(instance.root.findAllByType('article').every(n=>!n.props['data-drop-edge']&&!n.props['data-drop-zone']),'both insertion edges clear after drop');
await act(async()=>instance.unmount());
console.log('PASS grid neighbour insertion marker clears with the drop target');
