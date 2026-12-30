import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import { compile as compileCardStyle } from 'sass';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
// This renderer has no browser DOM for portals/positioning. Keep the actual
// choice wiring mounted and exercise popover positioning separately in preview.
registerHooks({resolve(specifier, context, next) {
  if (specifier === 'radix-ui' && context.parentURL?.endsWith('/BranchMovement.tsx'))
    return next('data:text/javascript,' + encodeURIComponent(
      'export const Popover = {Root: p => p.children, Trigger: p => p.children, Portal: p => p.children, Content: p => p.children};'));
  return next(specifier, context);
}});
// Install the BranchMovement portal stub before importing any toolbar or
// export renderer: the latter also shares TreeOutline and its interactions.
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const mockMatchMedia = () => ({ matches:false, addEventListener(){}, removeEventListener(){} });
globalThis.window = { matchMedia: mockMatchMedia, addEventListener(){}, removeEventListener(){} };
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
const {default:CanvasActions}=await import('../src/features/tree-editor/components/toolbar/CanvasActions.tsx');
const node=(id,parentId=null)=>({id,parentId,name:id,kind:'item',color:'#abcdef',image:'',description:'',props:[],order:0});
const nodes=[node('root'),node('closed','root'),node('deep','closed')];
let selected=new Set();const base={owned:true,multiIds:new Set(),tree:{nodes},levelNodes:[nodes[0]],outlineRows:[{node:nodes[0]}],displayLimit:200,slide:0,visibleRows:[{node:nodes[0]}],expanded:new Set(),$tr:x=>x,setMultiIds:fn=>{selected=typeof fn==='function'?fn(selected):fn}};
for(const view of ['tree','table','grid','slides']){
 await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...base,view}},React.createElement(CanvasActions)))});
 await act(async()=>instance.root.findByProps({'aria-label':'تحديد الكل'}).props.onChange());assert.deepEqual([...selected].sort(),['root']);await act(async()=>instance.unmount());selected=new Set();
}
for (const view of ['grid','slides','tree','table']) {
 const context = {...base, view, scope:'closed', setScope:id=>{selected=id}, setSelected(){}};
 await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:context},React.createElement(CanvasActions)))});
 const buttons = instance.root.findAllByProps({'aria-label':'المستوى السابق'});
 const slot = instance.root.findByProps({className:'canvas-selection-actions'}).findAllByType('button').filter(button=>button.props['data-level-action']);
 assert.equal(slot.length,1,'each view has exactly one level-action slot');
 assert.equal(slot[0].props['data-level-action'],view==='grid'||view==='slides'?'parent':'expand');

 assert.equal(buttons.length,Number(view==='grid'||view==='slides'));
 if (buttons.length) {
  assert.equal(buttons[0].props.disabled,false);
  await act(async()=>buttons[0].props.onClick());
  assert.equal(selected,'root','normal toolbar ascends exactly one level');
 }
 await act(async()=>instance.unmount());
}
console.log('PASS select all: collapsed descendants stay unselected in every view');
// The very same toolbar owns bulk expansion in both representations and
// their filtered/shortcut projections. Mixed open groups must close first.
for(const view of ['tree','table']) for(const fullscreen of [false,true]) {
 for(const mode of ['ordinary','filtered','shortcuts']) {
  let expanded=new Set(['root']);
  let next;
  const branchSet=new Set(['root','closed']);
  const draw=(open)=>React.createElement(WorkspaceContext.Provider,{value:{
    ...base,view,expanded:open,
    flatShortcutView:mode==='shortcuts',groupedShortcutView:mode==='shortcuts',
    shortcutGroupParents:branchSet,closedShortcutGroups:new Set([...branchSet].filter(id=>!open.has(id))),
    projectedFilteredHierarchy:mode==='filtered',filterBranchIds:branchSet,filterExpanded:open,
    setExpanded:value=>{next=value},
    showAllShortcutGroups:value=>{next=value?new Set(branchSet):new Set()},
    setFilteredBranchesOpen:value=>{next=value?new Set(branchSet):new Set()},
  }},React.createElement(CanvasActions,{fullscreen}));
  await act(async()=>{instance=create(draw(expanded))});
  const btn=()=>instance.root.findByProps({'data-level-action':'expand'});
  assert.equal(btn().props['aria-label'],'إغلاق الكل',mode+' mixed branches close first');
  assert.equal(btn().props['aria-expanded'],true);
  await act(async()=>btn().props.onClick());assert.equal(next.size,0);
  expanded=next;
  await act(async()=>instance.update(draw(expanded)));
  assert.equal(btn().props['aria-label'],'فتح الكل');
  assert.equal(btn().props['aria-expanded'],false);
  await act(async()=>btn().props.onClick());assert.deepEqual([...next],[...branchSet]);
  await act(async()=>instance.update(draw(next)));
  assert.equal(btn().props['aria-label'],'إغلاق الكل');
  await act(async()=>btn().props.onClick());assert.equal(next.size,0);
  await act(async()=>instance.unmount());
 }
}
console.log('PASS mixed branch expansion: collapse first in tree/table, normal/fullscreen, filtered/shortcut projections');

const {default:CardActionFooter}=await import('../src/features/tree-editor/components/cards/CardActionFooter.tsx');
const {default:NodeOperations}=await import('../src/features/tree-editor/components/node-actions/NodeOperations.tsx');
const {useDialogNavigation}=await import('../src/workspace/hooks/useDialogNavigation.ts');
const {hiddenCardShortcuts}=await import('../src/features/tree-editor/card-action-fit.ts');
const sizes=new Map([['branches',66],['level',28],['info',28],['favorite',28],['bulk',28]]);
for (const [width, hidden] of [[221,[]],[220,['branches']],[150,['branches','info']],[118,['branches','info','favorite']],[86,['branches','info','favorite','bulk']],[56,['branches','info','favorite','bulk','level']]]) {
  assert.deepEqual([...hiddenCardShortcuts(width,28,3,sizes)],hidden);
}
for (const view of ['grid','slides']) {
  let detail,favorite;
  const item=nodes[1];
  function Harness(){
    const dialogs=useDialogNavigation();
    const ctx = {...base,...dialogs,view,tree:{id:'test',nodes},selected:'root',owned:false,multiIds:new Set(),
      favoritesReady:true,toggleFavoriteForNode(id){favorite=id},
      openCardOperations(id,data){dialogs.openCardOperations(id,{...data,hidden:new Set(['info','favorite'])})}};
    return React.createElement(WorkspaceContext.Provider,{value:ctx},React.createElement(React.Fragment,null,
      React.createElement(CardActionFooter,{node:item,name:item.name,branchCount:1,onShowDetails:node=>{detail=node.id;}}),
      React.createElement(NodeOperations)));
  }
  await act(async()=>{instance=create(React.createElement(Harness))});
  const footer = instance.root.findByProps({ className: 'card-footer node-buttons card-action-footer' });
  assert.deepEqual(footer.findAllByType('button').map(button => button.props['data-card-shortcut']),
    ['info', 'favorite', 'level', undefined], 'branch entry follows the star while the menu stays last');
  const click=()=>instance.root.findByProps({className:'icon-button card-action-menu'}).props.onClick({stopPropagation(){}});
  await act(async()=>click());
  const dialog=instance.root.findByType('dialog');
  assert.ok(dialog.findByProps({className:'card-operations-branch-count'}));
  const options=dialog.findAllByProps({className:'action-button '});
  assert.equal(options.length,5,'shortcuts share the same first operations menu');
  await act(async()=>options[0].props.onClick());
  assert.equal(detail,item.id);
  assert.equal(instance.root.findAllByType('dialog').length,0);
  await act(async()=>click());
  await act(async()=>instance.root.findByType('dialog').findAllByProps({className:'action-button '})[1].props.onClick());
  assert.equal(favorite,item.id);
  await act(async()=>instance.unmount());
}
const {default:BranchMovement}=await import('../src/features/tree-editor/components/node-actions/BranchMovement.tsx');
const commands=[];const moveContext={...base,owned:true,tree:{nodes},movementNode:'root',setMovementNode(){},previewBranchMove:()=>({destination:[],adjusted:0}),performBranchMove:(id,mode,dry)=>{if(!dry)commands.push(mode);return true}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:moveContext},React.createElement(BranchMovement,{id:'root'})))});
assert.equal(instance.root.findAllByProps({className:'action-button '}).length,2);
await act(async()=>instance.root.findAllByProps({className:'action-button '})[0].props.onClick());assert.equal(commands.at(-1),'indent');
await act(async()=>instance.root.findAllByProps({className:'action-button '})[1].props.onClick());assert.equal(commands.at(-1),'outdentMerge');
assert.equal(instance.root.findAllByType('input').length,1);
assert.equal(instance.root.findAllByType('small').length,0);
await act(async()=>instance.root.findByType('input').props.onChange({target:{checked:false}}));
await act(async()=>instance.root.findAllByProps({className:'action-button '})[0].props.onClick());assert.equal(commands.at(-1),'indentOnly');
await act(async()=>instance.root.findAllByProps({className:'action-button '})[1].props.onClick());assert.equal(commands.at(-1),'outdent');
const normalTrigger=instance.root.findAll(node=>node.props.className==='icon-button branch-movement-trigger'&&node.props.type==='button')[0];
const normalIcon=normalTrigger.props.children.type,normalLabel=normalTrigger.props['aria-label'];
await act(async()=>instance.unmount());
const dialogMoves=[],rowMenuChanges=[];
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...moveContext,movementNode:null,setMovementNode:id=>rowMenuChanges.push(id),performBranchMove:(id,mode,dry)=>{if(!dry)dialogMoves.push([id,mode]);return true}}},React.createElement(BranchMovement,{id:'root',labeled:true})));});
const dialogPopup=()=>instance.root.findAll(node=>typeof node.props.onOpenChange==='function'&&typeof node.props.open==='boolean')[0];
assert.ok(dialogPopup());assert.equal(dialogPopup().props.open,false);
assert.ok(instance.root.findAll(node=>node.props.className==='button branch-movement-trigger'&&node.props.type==='button').length>0);
await act(()=>dialogPopup().props.onOpenChange(true));
assert.equal(dialogPopup().props.open,true);
await act(()=>instance.root.findByType('input').props.onChange({target:{checked:false}}));
await act(()=>instance.root.findAllByProps({className:'action-button '})[1].props.onClick());
assert.deepEqual(dialogMoves,[['root','outdent']]);assert.equal(dialogPopup().props.open,false);assert.deepEqual(rowMenuChanges,[],'dialog does not leave a row popover open');
await act(()=>instance.unmount());
// The very same labeled control is used by Folder Operations.
const libraryDialogMoves=[];
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...moveContext,libraryMovement:null,user:{id:'u'},folders:[{id:'p',parent:null,name:'Parent',color:'#000000',sort_order:0},{id:'f',parent:'p',name:'Folder',color:'#000000',sort_order:0}],trees:[],libraryOrder:{},performLibraryMove:(id,mode)=>{libraryDialogMoves.push([id,mode]);return Promise.resolve(true)}}},React.createElement(BranchMovement,{id:'folder:f',library:true,labeled:true})));});
const libraryDialogPopup=()=>instance.root.findAll(node=>typeof node.props.onOpenChange==='function'&&typeof node.props.open==='boolean')[0];
await act(()=>libraryDialogPopup().props.onOpenChange(true));
await act(()=>instance.root.findByType('input').props.onChange({target:{checked:false}}));
const folderOutdent=instance.root.findAllByProps({className:'action-button '})[1];assert.equal(folderOutdent.props.disabled,false);
await act(async()=>folderOutdent.props.onClick());assert.deepEqual(libraryDialogMoves,[['folder:f','outdent']]);assert.equal(libraryDialogPopup().props.open,false);
await act(()=>instance.unmount());
const restrictedCommands=[];
const restrictedContext={...moveContext,owned:false,canEdit:false,performBranchMove:()=>{throw Error('generic move forbidden')}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:restrictedContext},React.createElement(BranchMovement,{id:'root',restricted:{
 open:true,busy:false,onOpenChange:()=>{},available:mode=>mode==='outdent',perform:mode=>restrictedCommands.push(mode)
}})))});
const restrictedTrigger=instance.root.findAll(node=>node.props.className==='icon-button branch-movement-trigger'&&node.props.type==='button')[0];
assert.equal(restrictedTrigger.props.children.type,normalIcon,'restricted movement uses the same normal tree icon');
assert.equal(restrictedTrigger.props['aria-label'],normalLabel);
assert.equal(restrictedTrigger.props.disabled,false);
assert.equal(instance.root.findAllByType('input').length,0,'no unsupported adaptation in restricted tree');
const restrictedChoices=instance.root.findAllByProps({className:'action-button '});
assert.equal(restrictedChoices[0].props.disabled,true);
assert.equal(restrictedChoices[1].props.disabled,false);
await act(async()=>restrictedChoices[0].props.onClick());assert.deepEqual(restrictedCommands,[]);
await act(async()=>restrictedChoices[1].props.onClick());assert.deepEqual(restrictedCommands,['outdent']);
await act(async()=>instance.unmount());
console.log('PASS direct movement: adaptation option with no explanatory display, restricted permission movement shares exact trigger and only allowed choices');
const {default:SlidesView}=await import('../src/features/tree-editor/components/cards/SlidesView.tsx');
const intervals=new Map();globalThis.setInterval=fn=>{intervals.set(++sequence,fn);return sequence};globalThis.clearInterval=id=>intervals.delete(id);
let slide=0;const drag={current:'root'};
const slideContext={...base,owned:false,tree:{id:'test',nodes},view:'slides',levelNodes:nodes,slide:0,setSlide:fn=>{slide=fn(slide)},drag,startNodeDrag(id){drag.current=id},finishNodeDrag(){drag.current=null},setNodeDropTarget(){},cardFace:'image',activeType:{semantics:'content'},selected:null};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:slideContext},React.createElement(SlidesView)))});
const arrow=instance.root.findByProps({'data-slide-direction':1});await act(async()=>arrow.props.onDragOver({preventDefault(){},stopPropagation(){}}));
assert.equal(intervals.size,1);await act(async()=>[...intervals.values()][0]());assert.equal(slide,1);assert.equal(drag.current,'root');
await act(async()=>[...intervals.values()][0]());assert.equal(slide,2);await act(async()=>[...intervals.values()][0]());assert.equal(slide,2,'last slide is bounded');
await act(async()=>arrow.props.onDragLeave());assert.equal(intervals.size,0);
await act(async()=>instance.unmount());
console.log('PASS slide drag navigation: hover advances without changing the source, stops on leave and respects bounds');

// The app controls fullscreen for Escape and never asks the browser to own it.
const {default:TreeFullscreen}=await import('../src/features/tree-editor/components/TreeFullscreen.tsx');
const slidesHost = instance => instance.root.findByProps({className: 'tree-workspace'});
const slideDeck = context => React.createElement(WorkspaceContext.Provider,{value:context},
  React.createElement(TreeFullscreen,null,control=>React.createElement(React.Fragment,null,control,React.createElement(SlidesView))));
const deckOptions={createNodeMock:element=>element.props.className==='tree-workspace'?fullscreenTarget:null};
const fullscreenToggle = instance => instance.root.findByProps({className: 'icon-button workspace-fullscreen-toggle'});
const emitFullscreen = () => {for (const fn of listeners.get('fullscreenchange') || []) fn();};
let nativeFullScreenRequests = 0;
const fullscreenTarget = {async requestFullscreen(){nativeFullScreenRequests++;document.fullscreenElement=this;emitFullscreen();}};
document.fullscreenEnabled = true;
document.fullscreenElement = null;
document.exitFullscreen = async () => {document.fullscreenElement=null;emitFullscreen();};
await act(async()=>{instance=create(slideDeck(slideContext),deckOptions);});
const enterLabel = fullscreenToggle(instance).props['aria-label'];
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(nativeFullScreenRequests,0);
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],'viewport');
assert.notEqual(fullscreenToggle(instance).props['aria-label'],enterLabel);
assert.equal(instance.root.findAllByProps({className:'toast workspace-fullscreen-toast'}).length,0,'Entering fullscreen shows no exit hint');
let dismissed=[];
await act(async()=>instance.update(slideDeck({...slideContext,notice:'Saved notice',setError:v=>dismissed.push(['error',v]),setNotice:v=>dismissed.push(['notice',v])})));
const noticeToast=instance.root.findByProps({className:'toast workspace-fullscreen-toast'});
assert.equal(noticeToast.props['data-motion-content'],'Saved notice','Real notices still appear in fullscreen');
await act(async()=>noticeToast.findByType('button').props.onClick());
assert.deepEqual(dismissed,[['error',''],['notice','']]);
await act(async()=>instance.update(slideDeck(slideContext)));
const exitKey = (selectorMatch = null) => ({key:'Escape',currentTarget:{ownerDocument:{querySelector:()=>selectorMatch}},preventDefault(){},stopPropagation(){}});
await act(async()=>slidesHost(instance).props.onKeyDown(exitKey({})));
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],'viewport','modal/menu owns Escape first');
await act(async()=>slidesHost(instance).props.onKeyDown(exitKey()));
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],undefined);
await act(async()=>instance.unmount());
assert.equal(listeners.get('fullscreenchange').size,0);
console.log('PASS app fullscreen: no exit hint, real notices retained, browser ownership avoided, modal-first Escape and cleanup');

// Opening a leaf does not replace the Slides controls with a generic empty view.
const {messages}=await import('../src/shared/i18n/translations.ts');
const slideCommands=[];
const branchContext={...slideContext,owned:true,scope:'deep',setScope:id=>slideCommands.push(['scope',id]),setSelected:id=>slideCommands.push(['select',id]),addNode:id=>slideCommands.push(['add',id])};
document.fullscreenEnabled=false;
await act(async()=>{instance=create(slideDeck({...branchContext,scope:'closed',levelNodes:[nodes[2]]}),deckOptions);});
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],'viewport');
await act(async()=>instance.update(slideDeck({...branchContext,levelNodes:[]})));
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],'viewport','entering an empty branch preserves fullscreen and its exit');
const emptyCard=instance.root.findByProps({className:'node-card slide-empty-card'});
const emptyFooter=emptyCard.findByProps({className:'card-footer ui-fixed-region'});
for(const label of [messages.openDescendants,messages.viewItemDetails,messages.addNodeToFavorites,messages.nodeOperations])
 assert.equal(emptyFooter.findByProps({'aria-label':label}).props.disabled,true);
const navigation=instance.root.findByProps({className:'slide-controls ui-fixed-region'});
for(const label of [messages.previousItem,messages.nextItem])
 assert.equal(navigation.findByProps({'aria-label':label}).props.disabled,true);
assert.notEqual(fullscreenToggle(instance).props.disabled,true);
await act(async()=>instance.root.findByProps({className:'workspace-fullscreen-context'}).findByProps({'aria-label':messages.previousLevel}).props.onClick());
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],undefined);
assert.notEqual(fullscreenToggle(instance).props.disabled,true);
assert.equal(navigation.findAllByProps({'aria-label':messages.previousLevel}).length,0,'avoid a duplicate in the slide footer');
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
globalThis.window=Object.assign(historyHost,{matchMedia:mockMatchMedia});
document.fullscreenEnabled=false;
const onSlide=()=>instance.root.findAllByType('article').find(node=>node.props['data-node-id'])?.props['data-node-id'];
const twoUp={...slideContext,slide:1,setSlide(){throw Error('fullscreen back must not change slide')}};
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
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],undefined);
assert.equal(onSlide(),'closed');
assert.deepEqual(historyHost.history.state,historyHost.base);
await act(async()=>{historyHost.history.forward();historyHost.flush()});
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],undefined);
assert.deepEqual(historyHost.history.state,historyHost.base,'forward clears the stale marker, without reopening fullscreen');
await act(async()=>{historyHost.history.back();historyHost.flush()});
for (let i=0;i<3;i++) {
  await act(async()=>fullscreenToggle(instance).props.onClick());
  assert.equal(historyHost.index,2);
  assert.equal(historyHost.length,3,'repeated cycles do not accumulate active history entries');
  await act(async()=>fullscreenToggle(instance).props.onClick());
  assert.equal(historyHost.queued,1);
  await act(async()=>fullscreenToggle(instance).props.onClick());
  assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],undefined,'rapid reentry waits for pending history traversal');
  await act(async()=>historyHost.flush());
  assert.equal(historyHost.index,1);
}
document.fullscreenEnabled=true;
await act(async()=>fullscreenToggle(instance).props.onClick());
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],'viewport');
await act(async()=>{historyHost.history.back();historyHost.flush()});
assert.equal(historyHost.queued,0,'hardware back does not navigate twice');
assert.equal(document.fullscreenElement,null);
assert.equal(onSlide(),'closed');
document.fullscreenEnabled=false;
await act(async()=>fullscreenToggle(instance).props.onClick());
await act(async()=>instance.update(slideDeck({...branchContext,levelNodes:[]})));
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],'viewport');
await act(async()=>{historyHost.history.back();historyHost.flush()});
assert.equal(instance.root.findByProps({className:'node-card slide-empty-card'}).props.className,'node-card slide-empty-card');
assert.equal(historyHost.index,1);
await act(async()=>instance.update(slideDeck(twoUp)));
await act(async()=>fullscreenToggle(instance).props.onClick());
const fullscreenBar = instance.root.findByProps({ className: 'workspace-fullscreen-toolbar' });
const fullscreenTabs = fullscreenBar.findByProps({ className: 'view-tabs' }).findAllByType('button');
assert.equal(fullscreenTabs.length, 4, 'four view buttons stay available within the fullscreen surface');
assert.deepEqual(fullscreenBar.children.map(child=>child.props.className),
  ['workspace-fullscreen-context','workspace-tools-separator view-tools-separator',undefined,undefined,
    'workspace-tools-separator view-tools-separator workspace-fullscreen-exit-separator','icon-button workspace-fullscreen-toggle']);
assert.equal(fullscreenBar.findAllByProps({className:'icon-button general-info-button'}).length,0);
assert.equal(fullscreenBar.findAllByProps({className:'icon-button tree-operations-action'}).length,0);
assert.equal(fullscreenBar.findByProps({className:'icon-button fullscreen-more-actions-trigger'}).props['aria-label'],messages.fullscreenMoreActions);
const levelControls = fullscreenBar.findByProps({className:'workspace-fullscreen-context'});
assert.equal(levelControls.findByProps({'aria-label':messages.previousLevel}).props.disabled,true);
const contextControls = levelControls.findByProps({className:'canvas-selection-actions'}).children;
assert.equal(contextControls.length, 3, 'card toolbar retains selection, level and formatting without expression editing');
assert.equal(levelControls.findAllByType('button').at(-1).props['aria-label'],messages.formatSlideView);
assert.equal(levelControls.findAllByProps({'data-direct-entry-toggle':''}).length,0);
assert.equal(levelControls.findAllByProps({'data-card-expression-toggle':''}).length,0);

assert.deepEqual(fullscreenTabs.map(button => button.props['aria-pressed']), [false, false, false, true]);
let switchedTo = null;
await act(async()=>instance.update(slideDeck({...twoUp,setView:view=>{switchedTo=view;}})));
await act(async()=>instance.root.findByProps({ className: 'workspace-fullscreen-toolbar' })
  .findByProps({ className: 'view-tabs' }).findAllByType('button')[2].props.onClick());
assert.equal(switchedTo,'grid','fullscreen grid tab uses the normal workspace view switch');
await act(async()=>instance.update(slideDeck({...twoUp,view:'grid'})));
assert.equal(slidesHost(instance).props['data-workspace-fullscreen'],'viewport','switching views keeps the workspace fullscreen');
assert.equal(historyHost.queued,0);
await act(async()=>fullscreenToggle(instance).props.onClick());
await act(async()=>historyHost.flush());
assert.equal(historyHost.index,1);
await act(async()=>instance.unmount());
assert.equal(historyHost.events.get('popstate').size,0);
delete globalThis.window;
console.log('PASS fullscreen Back: same route and card, no extra traversal, rapid re-entry, empty branches and normal exit');

// Native touch listeners cover the whole frame, including nested scrolling bodies.
const {useSlideSwipe}=await import('../src/features/tree-editor/hooks/useSlideSwipe.ts');
class TouchSurface {
 constructor(){this.listeners=new Map();this.captures=0;}
 addEventListener(type,fn,options){this.listeners.set(type,[...(this.listeners.get(type)??[]),{fn,options}]);}
 removeEventListener(type,fn){
   const remaining=(this.listeners.get(type)??[]).filter(listener=>listener.fn!==fn);
   if(remaining.length) this.listeners.set(type,remaining);
   else this.listeners.delete(type);
 }
 fire(type,event){for(const {fn} of this.listeners.get(type)??[]) fn(event);}
 setPointerCapture(){this.captures++;}
 hasPointerCapture(){return false;}
 releasePointerCapture(){}
 dispatchEvent(){}
}
const surface=new TouchSurface();let suppress,enabled=true,rtl=true;
function SwipeProbe(){const frame=React.useRef(surface);suppress=useSlideSwipe(frame,enabled,rtl,3,fn=>slide=fn(slide),drag);return null;}
await act(async()=>{instance=create(React.createElement(SwipeProbe))});
assert.equal(surface.listeners.get('touchmove')[0].options.passive,false,'horizontal body gestures can prevent native scrolling');assert.equal(surface.listeners.get('touchmove')[0].options.capture,true,'nested content cannot swallow the gesture');
const bodyTarget={closest:()=>null};
let prevented=0;
function touch(dx,dy,time=0,target=bodyTarget){const point={identifier:1,clientX:100+dx,clientY:100+dy};return {touches:[point],changedTouches:[point],timeStamp:time,target,cancelable:true,preventDefault(){prevented++}};}
async function swipeBody(dx,dy,time=150,target=bodyTarget){await act(async()=>{surface.fire('touchstart',touch(0,0,0,target));surface.fire('touchmove',touch(dx,dy,time,target));surface.fire('touchend',touch(dx,dy,time,target))});}
drag.current=null;slide=1;await swipeBody(19,2);assert.equal(slide,2,'short swipe works on body content');assert(prevented>0);let flipBlocked=false;suppress({preventDefault(){flipBlocked=true},stopPropagation(){}});assert(flipBlocked,'body swipe never also flips the card');
slide=1;await swipeBody(11,1,25);assert.equal(slide,2,'quick small flick works');
slide=1;prevented=0;await swipeBody(2,30);assert.equal(slide,1);assert.equal(prevented,0,'vertical content scrolling stays native');
await swipeBody(7,1);assert.equal(slide,1,'touch jitter does not navigate');
await swipeBody(22,1,150,{closest:()=>({})});assert.equal(slide,1,'interactive controls do not swipe');
// Simulate actual DOM selector matching for the button wrapping an ordinary image.
const imageTarget={closest(selector){
 if(selector.includes('button:not(.card-face-indicator)')&&!selector.includes(':not(.media-image-preview-trigger)'))return {tagName:'BUTTON'};
 return null;
}};
slide=1;prevented=0;await swipeBody(48,3,200,imageTarget);
assert.equal(slide,2,'swipe beginning on the clickable image advances');
assert(prevented>0,'only horizontal movement claims the image gesture');
let imageClickBlocked=false;suppress({target:imageTarget,currentTarget:surface,preventDefault(){imageClickBlocked=true},stopPropagation(){}});
assert(imageClickBlocked,'the compatibility click cannot open the image dialog');
slide=1;prevented=0;await swipeBody(0,0,100,imageTarget);
let tapBlocked=false;suppress({target:imageTarget,currentTarget:surface,preventDefault(){tapBlocked=true},stopPropagation(){}});
assert.equal(slide,1,'a tap stays on the same slide');assert(!tapBlocked,'a tap may open the image dialog');
await swipeBody(2,50,200,imageTarget);assert.equal(slide,1,'vertical swipes over images scroll');assert.equal(prevented,0);
const videoTarget={closest(selector){return selector.split(',').includes('video')?{tagName:'VIDEO'}:null}};
await swipeBody(48,2,200,videoTarget);assert.equal(slide,1,'native video seek gestures remain independent');
await act(async()=>{surface.fire('touchstart',touch(0,0,0,imageTarget));surface.fire('touchmove',{...touch(48,1,150,imageTarget),defaultPrevented:true});surface.fire('touchend',touch(48,1,150,imageTarget))});
assert.equal(slide,1,'another gesture owner can claim the move');

const modalTarget={closest:selector=>selector==='dialog[open]'?{tagName:'DIALOG'}:null};
prevented=0;await swipeBody(40,1,150,modalTarget);assert.equal(slide,1,'a PDF swipe never changes its underlying slide');assert.equal(prevented,0,'the dialog gets native scrolling');
await act(async()=>{surface.fire('touchstart',touch(0,0));surface.fire('touchcancel',touch(25,1));surface.fire('touchend',touch(25,1))});assert.equal(slide,1,'cancelled touch cannot navigate');
rtl=false;await act(async()=>instance.update(React.createElement(SwipeProbe)));await swipeBody(-20,1);assert.equal(slide,2,'LTR direction is independent from shared cards');
await act(async()=>instance.unmount());assert.equal(surface.listeners.size,0,'native listeners removed on unmount');
enabled=false;await act(async()=>{instance=create(React.createElement(SwipeProbe))});assert.equal(surface.listeners.size,0,'no gallery listeners outside slides');await act(async()=>instance.unmount());

// Reproduce browser pointercancel while the native touch continues: pickup must survive.
const {default:NodeDragHandle}=await import('../src/features/tree-editor/components/outline/NodeDragHandle.tsx');
let moves=0,drops=0;document.dispatchEvent=()=>true;
function fireDocument(type,event){for(const fn of [...(listeners.get(type)||[])])fn(event);}
const targetNode={dataset:{nodeId:'closed'},getAttribute:()=>'closed',getBoundingClientRect:()=>({top:100,bottom:200,left:0,right:200,width:200,height:100}),closest(){return this}};
let hit=null;document.elementFromPoint=()=>hit;
const downSurface={pointerType:'touch',pointerId:1,clientX:100,clientY:100,target:bodyTarget};
function nativeTouch(dx=0,dy=0){const e=touch(dx,dy);e.currentTarget=document;e.stopped=false;e.stopPropagation=()=>{e.stopped=true};return e;}
for(const view of ['grid','slides','table']){
 const holdSurface=new TouchSurface();drag.current=null;
 const holdContext={...slideContext,owned:true,view,trackNodeDrag(){moves++},finishNodeDrag(){drag.current=null},canvasRef:{current:{contains:el=>el===targetNode||el===holdSurface,querySelectorAll:()=>hit?[hit]:[]}},drop(e,n,zone){assert.equal(e.currentTarget,holdSurface,'native document events must pass a canvas surface to the drop guard');assert.equal(n.id,'closed');assert.equal(zone,'inside');drops++;drag.current=null;}};
 await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:holdContext},React.createElement(NodeDragHandle,{id:'root',activation:'hold'},'Title')),{createNodeMock:()=>holdSurface})});
 const handle=instance.root.findByType('div');const down={...downSurface,currentTarget:holdSurface};
 await act(async()=>{holdSurface.fire('touchstart',{...nativeTouch(),target:modalTarget});});await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));assert.equal(drag.current,null,'holding a PDF canvas never initiates a card/row drag in '+view);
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
assert.equal(drops,3,'pickup completes a drop for card and table grips');assert.equal(moves,3);
assert.equal(listeners.get('touchmove').size,0);assert.equal(listeners.get('touchend').size,0);
console.log('PASS pickup lifecycle: scroll vs hold, pointercancel during continuing touch, visible pickup, move and guarded drop in grid/slides, touchcancel and cleanup');
// A table swipe must remain native in both axes; a stationary hold still drags the row.
const {default:TableDragRow}=await import("../src/features/tree-editor/components/table/TableDragRow.tsx");
const rowSurface=new TouchSurface();
rowSurface.closest=()=>null;
function previewElement(tag) {
  return {tag,children:[],style:{},attributes:{},removed:false,appendChild(child){this.children.push(child);},
    setAttribute(key,value){this.attributes[key]=value;},removeAttribute(key){delete this.attributes[key];},
    remove(){this.removed=true;},classList:{remove(){}},querySelectorAll(){return [];}};
}
const previewBody=previewElement('body');
rowSurface.ownerDocument={createElement:previewElement,body:previewBody,documentElement:{dir:'rtl'}};
rowSurface.getBoundingClientRect=()=>({left:35,top:82,width:320,height:36});
rowSurface.cells=[44,126,150].map(width=>({getBoundingClientRect:()=>({width})}));
rowSurface.cloneNode=deep=>{assert.equal(deep,true);return {...previewElement('tr'),cells:rowSurface.cells.map(()=>previewElement('td'))};};
const lastPreview=()=>previewBody.children.at(-1);

let tableDrop=null;drag.current=null;
const rowContext={...slideContext,owned:true,view:'table',trackNodeDrag(){},finishNodeDrag(){drag.current=null},
  canvasRef:{current:{contains:el=>el===hit||el===rowSurface,querySelectorAll:()=>hit?[hit]:[]}},
  drop(e,n,zone){assert.equal(e.currentTarget,rowSurface);tableDrop=[drag.current,n.id,zone];drag.current=null;}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:rowContext},React.createElement(TableDragRow,{nodeId:'root',enabled:true},React.createElement('td',null,'ordinary cell'))),{createNodeMock:()=>rowSurface});});
const liveRow=()=>instance.root.findByType('tr').props;
assert.equal(liveRow()['data-touch-drag-row'],true);
for(const [dx,dy] of [[45,0],[0,45],[35,28]]){
  prevented=0;
  await act(async()=>{rowSurface.fire('touchstart',nativeTouch());fireDocument('touchmove',nativeTouch(dx,dy));fireDocument('touchend',nativeTouch(dx,dy));});
  assert.equal(prevented,0,'quick horizontal, vertical and diagonal swipes cannot prevent native scrolling');
  assert.equal(listeners.get('touchmove').size,0,'release native scrolling after the first quick movement');
  assert.equal(drag.current,null);
  assert.equal(previewBody.children.length,0,'native scrolling creates no drag preview');
}
let controlStart=nativeTouch();
controlStart.target={closest:()=>({hasAttribute:()=>false})};
await act(async()=>rowSurface.fire('touchstart',controlStart));
assert.equal(listeners.get('touchmove').size,0,'a table control never arms a row drag');
await act(async()=>rowSurface.fire('touchstart',nativeTouch()));
await act(async()=>new Promise(resolve=>setTimeout(resolve,470)));
assert.equal(drag.current,'root');
assert.equal(liveRow()['data-touch-row-pickup'],true);
const heldPreview=lastPreview();
assert.equal(heldPreview.attributes['aria-hidden'],'true');
assert.equal(heldPreview.inert,true);
assert.equal(heldPreview.dir,'rtl');
assert.equal(heldPreview.style.width,'320px');
const previewRow=heldPreview.children[0].children[0].children[0];
assert.deepEqual(previewRow.cells.map(cell=>cell.style.width),['44px','126px','150px'],'all cells copied at their original widths');
hit={...targetNode,dataset:{nodeId:'closed'}};
prevented=0;
await act(async()=>fireDocument('touchmove',nativeTouch(0,45)));
assert.equal(heldPreview.style.transform.replace(/\s/g,''),'translate3d(35px,127px,0)','the full row follows the grip');
await act(async()=>fireDocument('touchend',nativeTouch(0,45)));
assert(heldPreview.removed,'the preview is cleaned up when released');
assert(prevented>0,'only the held gesture suppresses native scrolling');
assert.deepEqual(tableDrop,['root','closed','inside']);
hit=null;
assert.equal(drag.current,null);
let dragImage;
await act(async()=>liveRow().onDragStart({currentTarget:rowSurface,clientX:100,clientY:100,
  dataTransfer:{setDragImage:(...args)=>{dragImage=args;}}}));
assert.deepEqual(dragImage,[lastPreview(),65,18],'native dragging receives the full row image and original offset');
frame();
assert(lastPreview().removed,'temporary desktop drag image is cleaned up');
await act(async()=>{rowSurface.fire('touchstart',nativeTouch());});
await act(async()=>new Promise(resolve=>setTimeout(resolve,470)));
assert(!lastPreview().removed);
await act(async()=>instance.unmount());
assert(lastPreview().removed,'leaving the table cleans up a held row image');
console.log('PASS native table swipes and full-row drag previews for mouse and touch');

const compactStyle=readFileSync(new URL('../src/shared/styles/compact.scss',import.meta.url),'utf8');
const tableStyle = readFileSync(new URL('../src/features/tree-editor/styles/table-tools.css', import.meta.url), 'utf8');
const tableTouchRule=tableStyle.match(/tr\[data-touch-drag-row\] > td \{([^}]+)\}/)?.[1];
assert(tableTouchRule&&!tableTouchRule.includes('touch-action'),'table cells must not opt out of native pan');
assert(!/not\(tr\)\s*,\s*tr\[data-touch-drag-row\]/.test(compactStyle),'never share the manual-sidebar pan rule with table cells');
const cardStyle = compileCardStyle(fileURLToPath(new URL('../src/features/tree-editor/styles/node-card.scss', import.meta.url)), { charset: false }).css;
assert.match(cardStyle,/^\.node-card \{[^}]*user-select: none;/s);
assert.match(cardStyle,/^\.node-card :is\(input, textarea, \[contenteditable="?true"?\]\) \{[^}]*user-select: text;/m);
// Whole-card desktop dragging remains available; touching disables native HTML pickup.
const {default:NodeCard}=await import('../src/features/tree-editor/components/cards/NodeCard.tsx');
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
assert(fullCardSurface.listeners.get('touchstart').some(listener=>listener.options.capture && listener.options.passive),'whole-card pickup captures before nested media handlers while leaving scrolling native');
const imageTouch=()=>{
 const e=nativeTouch();
 // A normal photo preview is a button, but its class exempts it from
 // the card-specific exclusion selector. Ordinary controls still match.
 e.target={closest:selector=>selector.includes("button:not(.media-image-preview-trigger)")?null:{}};
 return e;
};
const controlTouch=()=>{const e=nativeTouch(); e.target={closest:()=>({})}; return e;};
await act(async()=>fullCardSurface.fire('touchstart',controlTouch()));
await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));
assert.equal(drag.current,null,'holding an operation button or actual input never starts drag');
await act(async()=>{fullCardSurface.fire('touchstart',imageTouch());fireDocument('touchend',imageTouch())});
assert.equal(drag.current,null,'short photo tap never starts drag');
let shortClickBlocked=false;
await act(async()=>instance.root.findByType('article').props.onClickCapture({preventDefault(){shortClickBlocked=true},stopPropagation(){}}));
assert.equal(shortClickBlocked,false,'short photo tap retains opening action');
await act(async()=>fullCardSurface.fire('touchstart',imageTouch()));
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
assert.equal(slideSurface.listeners.get('touchstart')?.length,2,'slides attach scrolling and whole-card pickup');
await act(async()=>{slideSurface.fire('touchstart',nativeTouch());fireDocument('touchmove',nativeTouch(35,0));fireDocument('touchend',nativeTouch(35,0))});
assert.equal(drag.current,null,'quick slide swipe stays a swipe, not drag');
await act(async()=>slideSurface.fire('touchstart',nativeTouch()));
await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));
assert.equal(drag.current,'root','holding a slide intentionally picks up the card');
await act(async()=>fireDocument('touchend',nativeTouch()));assert.equal(drag.current,null);
await act(async()=>instance.unmount());
console.log('PASS slides allow deliberate holds while quick swipes remain navigation');
// Studio must keep the actual NodeCard pickup wiring even though the usual
// header isn't rendered. A touch on the media face uses the card as its host.
const {defaultCardFaces,defaultStudioFace,cardFacesPreferenceKey}=await import('../src/domain/trees/card-faces.ts');
const oldStorage=globalThis.localStorage;
const studioSettings={...defaultCardFaces,studio:{front:{...defaultStudioFace,enabled:true}}};
globalThis.localStorage={getItem:key=>key===cardFacesPreferenceKey('test')?JSON.stringify(studioSettings):null};
try {
 for(const mode of ['grid','slides']){
  const studioHost=new TouchSurface(),studioChild=new TouchSurface();
  studioChild.closest=()=>studioHost;
  drag.current=null;
  await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...fullCardContext,view:mode}},React.createElement(NodeCard,{node:nodes[0]})),{createNodeMock:element=>element.type==='article'?studioHost:studioChild})});
  const card=instance.root.findByType('article');
  assert.equal(card.props['data-card-studio-active'],true);
  assert.equal(card.props.draggable,true,'native desktop drag stays enabled in Studio');
  assert(instance.root.findAllByProps({className:'studio-card-surface'}).length);
  assert(!instance.root.findAllByProps({className:'card-preview-header'}).length,'Studio remains media-only');
  await act(async()=>studioHost.fire('touchstart',nativeTouch()));
  await act(async()=>new Promise(resolve=>setTimeout(resolve,370)));
  assert.equal(drag.current,'root','Studio grid and slides pickup wherever held');
  await act(async()=>fireDocument('touchend',nativeTouch()));
  assert.equal(drag.current,null);
  await act(async()=>instance.unmount());
 }
} finally {globalThis.localStorage=oldStorage;}
console.log('PASS Studio NodeCard retains pickup and mouse drag without card chrome; slides retain swipe');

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
const {default:GridView}=await import('../src/features/tree-editor/components/cards/GridView.tsx');
const gridBase={...slideContext,view:'grid',displayLimit:50,drag:{current:'root'}};
const gridRender=target=>React.createElement(WorkspaceContext.Provider,{value:{...gridBase,nodeDropTarget:target}},React.createElement(GridView));
await act(async()=>{instance=create(gridRender({id:'closed',zone:'after'}))});
assert.equal(instance.root.findAllByType('article').find(n=>n.props['data-node-id']==='deep').props['data-drop-edge'],'before');
await act(async()=>instance.update(gridRender(null)));
assert(instance.root.findAllByType('article').every(n=>!n.props['data-drop-edge']&&!n.props['data-drop-zone']),'both insertion edges clear after drop');
await act(async()=>instance.unmount());
console.log('PASS grid neighbour insertion marker clears with the drop target');

const {useMobileSidebar}=await import('../src/workspace/hooks/useMobileSidebar.ts');
const drawerHost=historyProbe();
globalThis.window=drawerHost;
let drawer;
function SidebarProbe(){drawer=useMobileSidebar();return null}
await act(async()=>{instance=create(React.createElement(SidebarProbe))});
const drawerPage=drawerHost.location.href;
assert.equal(drawer[0],false);
await act(async()=>drawer[1](true));
assert.equal(drawer[0],true);
assert.equal(drawerHost.index,2);
assert.equal(drawerHost.location.href,drawerPage);
assert.deepEqual(drawerHost.history.state.other,{keep:42});
await act(async()=>{drawerHost.history.back();drawerHost.flush()});
assert.equal(drawer[0],false,'the WebView Back step closes the drawer');
assert.equal(drawerHost.index,1,'Back stays on the current page');
assert.equal(drawerHost.queued,0,'closing after Back must not navigate twice');
assert.deepEqual(drawerHost.history.state,drawerHost.base);
await act(async()=>{drawerHost.history.forward();drawerHost.flush()});
assert.equal(drawer[0],false,'Forward does not reopen a transient drawer');
assert.deepEqual(drawerHost.history.state,drawerHost.base);
await act(async()=>{drawerHost.history.back();drawerHost.flush()});
for (let i=0;i<3;i++) {
  await act(async()=>drawer[1](true));
  assert.equal(drawerHost.index,2);
  assert.equal(drawerHost.length,3,'reopening must not add another active Back step');
  await act(async()=>{drawer[1](false);drawerHost.flush()});
  assert.equal(drawerHost.index,1,'close button removes its temporary Back step');
}
await act(async()=>{drawerHost.history.back();drawerHost.flush()});
assert.equal(drawerHost.index,0,'with no open drawer, Back retains its normal behavior');
await act(async()=>instance.unmount());
assert.equal(drawerHost.events.get('popstate').size,0);
console.log('PASS mobile sidebar hardware Back: stays on the route, no extra navigation, repeated close/reopen and listener cleanup');
const {usePropertyBack}=await import('../src/workspace/hooks/usePropertyBack.ts');
const propertyHost=historyProbe();
globalThis.window=propertyHost;
let propsOpen=false, backRequests=0, allowReturn=false, setPropsOpen;
function PropertyBackProbe(){const [open,setOpen]=React.useState(false);propsOpen=open;setPropsOpen=setOpen;
  usePropertyBack(open,()=>{backRequests++;if(allowReturn)setOpen(false)});return null;}
await act(async()=>{instance=create(React.createElement(PropertyBackProbe));});
await act(async()=>setPropsOpen(true));
assert.equal(propertyHost.index,2);
await act(async()=>{propertyHost.history.back();propertyHost.flush()});
assert.equal(backRequests,1);assert(propsOpen);assert.equal(propertyHost.index,2,'canceled return reinstates the Back step');
allowReturn=true;
await act(async()=>{propertyHost.history.back();propertyHost.flush()});
assert.equal(backRequests,2);assert(!propsOpen);assert.equal(propertyHost.index,1);assert.equal(propertyHost.queued,0);
await act(async()=>setPropsOpen(true));
await act(async()=>setPropsOpen(false));
await act(async()=>propertyHost.flush());
assert.equal(backRequests,2);assert.equal(propertyHost.index,1);
await act(async()=>instance.unmount());
assert.equal(propertyHost.events.get('popstate').size,0);
console.log('PASS property workspace Back: same-route return, canceled save decision, header return, no extra traversal');


const {default:ColumnResizeHandle}=await import('../src/features/tree-editor/components/table/ColumnResizeHandle.tsx');
const widthsPreviewed=[], widthsSaved=[];
const handleTarget={focus(){}, setPointerCapture(id){ assert.equal(id, 12); }};
const pointer = (clientX, overrides={}) => ({
  clientX, pointerId:12, isPrimary:true, button:0, currentTarget:handleTarget,
  preventDefault(){}, stopPropagation(){}, ...overrides,
});
await act(async()=>{instance=create(React.createElement(ColumnResizeHandle,{
  label:'Column width',direction:'rtl',width:180,
  onPreview:width=>widthsPreviewed.push(width),onCommit:width=>widthsSaved.push(width),
}))});
const separator=instance.root.findByType('span').props;
await act(async()=>separator.onPointerDown(pointer(300)));
await act(async()=>separator.onPointerMove(pointer(298)));
assert.deepEqual(widthsPreviewed,[]);
await act(async()=>separator.onPointerMove(pointer(275)));
assert.deepEqual(widthsPreviewed,[205]);
await act(async()=>separator.onPointerUp(pointer(275)));
assert.deepEqual(widthsSaved,[205]);
assert.equal(widthsPreviewed.at(-1), undefined);
await act(async()=>separator.onPointerDown(pointer(300)));
await act(async()=>separator.onPointerMove(pointer(350)));
await act(async()=>separator.onPointerCancel(pointer(350)));
assert.deepEqual(widthsSaved,[205],'cancel restores the prior width');
await act(async()=>separator.onKeyDown({key:'ArrowRight',shiftKey:true,preventDefault(){},stopPropagation(){}}));
assert.deepEqual(widthsSaved,[205,140],'RTL keyboard resize follows physical separator direction');
await act(async()=>instance.unmount());

const { resolveVerticalDrop } = await import('../src/features/tree-editor/drop-zone.ts');
const { dropSelectedBranches } = await import('../src/domain/trees/bulk-branches.ts');
const { children } = await import('../src/domain/trees/model.ts');
const deepChain = Array.from({length: 10}, (_, i) => node('level-' + (i + 1), i ? 'level-' + i : null));
const dragged = node('dragged');
const afterBranch = {...node('next-root'), order: 2};
const complex = [{...dragged, order: 0}, ...deepChain.map((entry, i) => i ? entry : {...entry, order: 1}), afterBranch];
const orderedRows = complex.map(n => n.id);
const dragging = new Set([dragged.id]);
for (const [upper, lower, parentId] of [['level-8', 'level-9', 'level-8'], ['level-10', 'next-root', null]]) {
  const upperHit = resolveVerticalDrop({id: upper, zone:'after'}, orderedRows);
  const lowerHit = resolveVerticalDrop({id: lower, zone:'before'}, orderedRows);
  assert.deepEqual(upperHit, lowerHit, 'both edges of a gap align to the lower row');
  const moved = dropSelectedBranches(complex, dragging, complex.find(n => n.id === upperHit.targetId), upperHit.zone);
  assert.equal(moved.find(n => n.id === dragged.id).parentId, parentId);
  const siblings = children(moved, parentId).map(n => n.id);
  assert.equal(siblings.indexOf(dragged.id) + 1, siblings.indexOf(lower));
}
const lastGap = resolveVerticalDrop({id: 'level-10', zone: 'after'}, orderedRows.slice(0,-1));
assert.equal(lastGap.marker.root, true);
assert.equal(lastGap.targetId, null);
assert.equal(children(dropSelectedBranches(complex.slice(0,-1), dragging, null, lastGap.zone), null).at(-1).id, dragged.id);
const inside = resolveVerticalDrop({id:'level-10', zone:'inside'}, orderedRows);
assert.equal(dropSelectedBranches(complex, dragging, deepChain.at(-1), inside.zone).find(n => n.id === dragged.id).parentId, 'level-10');
console.log('PASS vertical drop destinations: both edges share the lower row, final deep gap is root, and middle is nested');
const {useBranchMovement}=await import('../src/features/tree-editor/movement/useBranchMovement.ts');
const visible=complex.map(entry=>({node:entry,depth:deepChain.indexOf(entry)}));
let movement, committed, opened = new Set();
function MovementProbe({view, activeRows=visible, testNodes=complex, flatShortcutView=false, owned=true, favoritesOnly=false, treeExtras={}}) {
  movement=useBranchMovement({tree:{id:'qa-deep',type:'content',nodes:testNodes,...treeExtras},owned,
    favoritesOnly,flatShortcutView,view,visibleRows:activeRows,outlineRows:activeRows,displayLimit:200,expanded:new Set(),
    commit:next=>{committed=next;return true},setExpanded(fn){opened=fn(opened)},setScope(){},setSelected(){},
    setError:error=>{throw new Error(error)}});
  return null;
}
for(const view of ['tree','table']) {
  committed=null;
  await act(async()=>{instance=create(React.createElement(MovementProbe,{view}))});
  const target={getBoundingClientRect:()=>({top:0,left:0,width:400,height:40})};
  movement.canvasRef.current={contains:el=>el===target,getBoundingClientRect:()=>({top:0,left:0,right:400,bottom:400,height:400})};
  const event={clientX:200,clientY:36,currentTarget:target,preventDefault(){},stopPropagation(){}};
  await act(async()=>movement.startNodeDrag('dragged'));
  await act(async()=>movement.nodeDragOver(event, deepChain[7]));
  assert.deepEqual(movement.nodeDropTarget,{id:'level-9',zone:'before'},view+' highlights the lower row');
  await act(async()=>movement.drop(event,deepChain[7]));
  assert.equal(committed.find(n=>n.id==='dragged').parentId,'level-8');
  assert.equal(children(committed,'level-8')[0].id,'dragged');
  await act(async()=>instance.unmount());
}
console.log('PASS tree and table: native hover marker and committed move use the same gap resolution');
// The real movement hook must respect row-only selection in every display.
for(const view of ["tree","table","grid","slides"]) {
  const original={...node("original"),kind:"category"};
  const hidden=node("hidden","original");
  const alias={...node("alias"),shortcutTo:"original"};
  await act(async()=>{instance=create(React.createElement(MovementProbe,{view,testNodes:[original,hidden,alias],flatShortcutView:true}))});
  await act(async()=>movement.toggleMulti("original"));
  assert.deepEqual([...movement.multiIds],["original"]);
  await act(async()=>movement.toggleMulti("alias"));
  assert.deepEqual([...movement.multiIds],["original","alias"]);
  await act(async()=>movement.toggleMulti("original"));
  assert.deepEqual([...movement.multiIds],["alias"]);
  await act(async()=>instance.unmount());
}
console.log("PASS shortcut projections select visible original and alias IDs individually in all four views");

// A pre-drop insertion line leaves neighboring rows in their original slots.
const priorRect=globalThis.DOMRect;
const makeRect=({x,y,width,height})=>({x,y,left:x,top:y,width,height,right:x+width,bottom:y+height});
globalThis.DOMRect={fromRect:makeRect};
const gapNodes=[node('source'), {...node('left'),order:1}, {...node('right'),order:2}];
const gapRows=gapNodes.map((entry,i)=>{
  const attrs=new Map(), properties=new Map();
  const element={attrs,dataset:{nodeId:entry.id}, ownerDocument:{
    documentElement:{dir:'ltr'},
  },
  style:{setProperty:(name,v)=>properties.set(name,v),removeProperty:(name)=>properties.delete(name)},
  setAttribute:(name,v)=>attrs.set(name,v),removeAttribute:(name)=>attrs.delete(name),
  getBoundingClientRect:()=>makeRect({x:0,y:i*40,width:400,height:40})};
  return element;
});
await act(async()=>{instance=create(React.createElement(MovementProbe,{view:'table',testNodes:gapNodes,
  activeRows:gapNodes.map(node=>({node,depth:0}))}));});
movement.canvasRef.current={contains:el=>gapRows.includes(el),querySelectorAll:()=>gapRows,
  getBoundingClientRect:()=>makeRect({x:0,y:0,width:400,height:300})};
const gapPoint={clientX:200,clientY:82,currentTarget:gapRows[2],preventDefault(){},stopPropagation(){}};
await act(async()=>movement.startNodeDrag('source'));
await act(async()=>movement.nodeDragOver(gapPoint,gapNodes[2]));
assert.equal(movement.nodeDropTarget.id,'right');
assert.equal(movement.nodeDropTarget.zone,'before');
assert.equal(gapRows[2].getBoundingClientRect().top,80);
await act(async()=>movement.nodeDragOver(gapPoint,gapNodes[1]));
assert.equal(movement.nodeDropTarget.id,'right','target row retains its original intended slot');
await act(async()=>movement.drop(gapPoint,gapNodes[1]));
assert.deepEqual(children(committed,null).map(node=>node.id),['left','source','right']);
assert.equal(movement.nodeDropTarget,null);
await act(async()=>instance.unmount());
if(priorRect) globalThis.DOMRect=priorRect; else delete globalThis.DOMRect;
console.log('PASS hierarchy drop: line marks the original slot without displacement; drop updates order');


const depths = orderedRows.map(id => id.startsWith('level-') ? Number(id.split('-')[1])-1 : 0);
const upperOutdent=resolveVerticalDrop({id:'level-10',zone:'after'},orderedRows,depths);
const lowerOutdent=resolveVerticalDrop({id:'next-root',zone:'before'},orderedRows,depths);
assert.equal(upperOutdent.targetId,'level-10');
assert.deepEqual(upperOutdent.alternate,{id:'next-root',zone:'before'});
assert.equal(lowerOutdent.targetId,'next-root');
assert.deepEqual(lowerOutdent.alternate,{id:'level-10',zone:'after'});
const upperResult=dropSelectedBranches(complex,dragging,deepChain.at(-1),upperOutdent.zone);
assert.equal(upperResult.find(n=>n.id===dragged.id).parentId,'level-9');
const lowerResult=dropSelectedBranches(complex,dragging,afterBranch,lowerOutdent.zone);
assert.equal(lowerResult.find(n=>n.id===dragged.id).parentId,null);
console.log('PASS outdent boundary: bottom of the deep row stays deep, top of the next row inserts at its shallower level');
const actualRows=complex.map((entry,i)=>({node:entry,depth:depths[i]}));
for (const view of ['tree','table']) {
  await act(async()=>{instance=create(React.createElement(MovementProbe,{view,activeRows:actualRows}))});
  const target={getBoundingClientRect:()=>({top:0,left:0,width:400,height:40})};
  movement.canvasRef.current={contains:el=>el===target,getBoundingClientRect:()=>({top:0,left:0,right:400,bottom:400,height:400})};
  const hit = clientY=>({clientX:200,clientY,currentTarget:target,preventDefault(){},stopPropagation(){}});
  await act(async()=>movement.startNodeDrag('dragged'));
  await act(async()=>movement.nodeDragOver(hit(36),deepChain.at(-1)));
  assert.deepEqual(movement.nodeDropTarget,{id:'level-10',zone:'after',alternate:{id:'next-root',zone:'before'}});
  await act(async()=>movement.nodeDragOver(hit(3),afterBranch));
  assert.deepEqual(movement.nodeDropTarget,{id:'next-root',zone:'before',alternate:{id:'level-10',zone:'after'}});
  await act(async()=>movement.drop(hit(3),afterBranch));
  assert.deepEqual(children(committed,null).map(n=>n.id),['level-1','dragged','next-root']);
  await act(async()=>instance.unmount());
}
console.log('PASS outdent UI shows and switches both valid guides in the tree and table');

const {messages:dropMessages}=await import('../src/shared/i18n/translations.ts');
const forbiddenNodes = [{...node("category"),kind:"category"},node("ordinary"),node("source")];
const forbiddenRows = forbiddenNodes.map(node=>({node,depth:0}));
function canvasTargets() {
  const target={getBoundingClientRect:()=>({top:0,left:0,width:400,height:40})};
  movement.canvasRef.current={contains:el=>el===target,getBoundingClientRect:()=>({top:0,left:0,right:400,bottom:400,height:400})};
  return (clientY,clientX=200)=>({clientX,clientY,currentTarget:target,preventDefault(){},stopPropagation(){}});
}
for(const view of ["tree","table","grid"]) {
  committed=null;
  await act(async()=>{instance=create(React.createElement(MovementProbe,{view,activeRows:forbiddenRows,testNodes:forbiddenNodes}))});
  const pointer=canvasTargets();
  const item=forbiddenNodes[2], category=forbiddenNodes[0], ordinary=forbiddenNodes[1];
  await act(async()=>movement.startNodeDrag(item.id));
  const before=pointer(4,4);
  await act(async()=>movement.nodeDragOver(before,category));
  assert.deepEqual(movement.nodeDropTarget,{id:category.id,zone:"before",invalid:true,reason:dropMessages.dropCategoryOrder});
  await act(async()=>movement.drop(before,category));
  assert.equal(committed,null,view+" must not silently sort the dragged item elsewhere");
  assert.equal(movement.nodeDropTarget,null);
  await act(async()=>movement.startNodeDrag(category.id));
  const center=pointer(20);
  await act(async()=>movement.nodeDragOver(center,ordinary));
  assert.deepEqual(movement.nodeDropTarget,{id:ordinary.id,zone:"inside",invalid:true,reason:dropMessages.aCategoryCannotBePlacedUnderAn});
  await act(async()=>movement.drop(center,ordinary));
  assert.equal(committed,null,view+" must not rehome an invalid child drop");
  await act(async()=>instance.unmount());
}
const withAlias=[node("original"),{...node("alias"),shortcutTo:"original"},node("other")];
await act(async()=>{instance=create(React.createElement(MovementProbe,{
  view:"tree", activeRows:withAlias.map(node=>({node,depth:0})), testNodes:withAlias,
}))});
committed=null;
await act(async()=>movement.startNodeDrag("other"));
await act(async()=>movement.setNodeDropTarget({id:"alias",zone:"inside"}));
assert.equal(movement.nodeDropTarget.reason,dropMessages.nodeShortcutNoChildren);
await act(async()=>movement.setNodeDropTarget({id:"other",zone:"inside"}));
assert.equal(movement.nodeDropTarget.reason,dropMessages.aNodeCannotBeMovedIntoItself);
await act(async()=>movement.setNodeDropTarget({id:"missing",zone:"inside"}));
assert.equal(movement.nodeDropTarget.reason,dropMessages.nodeNotFound);
await act(async()=>movement.finishNodeDrag());
assert.equal(movement.nodeDropTarget,null);
assert.equal(committed,null);
await act(async()=>instance.unmount());
const {DRAG_BRANCH_HOVER_MS}=await import('../src/features/tree-editor/movement/useDragBranchHover.ts');
const linger=()=>new Promise(resolve=>setTimeout(resolve,DRAG_BRANCH_HOVER_MS+35));
for(const view of ["tree","table"]) {
  opened=new Set();
  await act(async()=>{instance=create(React.createElement(MovementProbe,{view}))});
  await act(async()=>movement.startNodeDrag('dragged'));
  const parent=deepChain[0].id;
  const center=()=>movement.setNodeDropTarget({id:parent,zone:'inside'});
  await act(async()=>{center(); await linger()});
  assert(opened.has(parent),view+" opens after a dwell");
  await act(async()=>{center();center(); await linger()});
  assert(opened.has(parent),"while stationary, the same visit cannot close it");
  await act(async()=>{movement.setNodeDropTarget(null);center();await linger()});
  assert(!opened.has(parent),"a second visit closes it");
  await act(async()=>{movement.setNodeDropTarget(null);center();movement.finishNodeDrag();await linger()});
  assert(!opened.has(parent),"ending the drag cancels the pending toggle");
  await act(async()=>instance.unmount());
}
console.log("PASS blocked destinations never commit; deliberate hover opens and closes once per visit");
// The real hook must not reuse a cached valid/invalid target after tree
// edits, changes to selection/levels/relations, or revoked edit permission.
const cacheNodes=[node("cache-root"),node("cache-destination"),node("cache-other")];
const cacheRows=cacheNodes.map(node=>({node,depth:0}));
const cacheProps={view:"table",testNodes:cacheNodes,activeRows:cacheRows};
await act(async()=>{instance=create(React.createElement(MovementProbe,cacheProps))});
await act(async()=>movement.startNodeDrag("cache-root"));
const cachedHit={id:"cache-destination",zone:"inside"};
await act(async()=>movement.setNodeDropTarget(cachedHit));
assert.equal(movement.nodeDropTarget.invalid,undefined);
const aliasCache=cacheNodes.map(n=>n.id===cachedHit.id?{...n,shortcutTo:"cache-other"}:n);
await act(async()=>instance.update(React.createElement(MovementProbe,{...cacheProps,testNodes:aliasCache})));
assert.equal(movement.nodeDropTarget,null,"changed source clears the old marker before another pointer event");
await act(async()=>movement.setNodeDropTarget(cachedHit));
assert.equal(movement.nodeDropTarget.reason,dropMessages.nodeShortcutNoChildren);
await act(async()=>instance.update(React.createElement(MovementProbe,cacheProps)));
await act(async()=>movement.setNodeDropTarget(cachedHit));
assert.equal(movement.nodeDropTarget.invalid,undefined);
await act(async()=>instance.update(React.createElement(MovementProbe,{...cacheProps,view:"grid"})));
assert.equal(movement.drag.current,"cache-root","switching representations preserves the captured drag");
assert.equal(movement.nodeDropTarget,null,"view switch clears the old placement");
await act(async()=>movement.setNodeDropTarget(cachedHit));
assert.equal(movement.nodeDropTarget.invalid,undefined);
await act(async()=>instance.update(React.createElement(MovementProbe,{...cacheProps,owned:false})));
assert.equal(movement.drag.current,null);assert.equal(movement.nodeDropTarget,null);
committed=null;const release=canvasTargets();
await act(async()=>movement.drop(release(20),cacheNodes[1],"inside"));
assert.equal(committed,null,"revoking permission prevents a previously valid cached drop");
await act(async()=>instance.update(React.createElement(MovementProbe,cacheProps)));
await act(async()=>movement.startNodeDrag("cache-root"));
await act(async()=>movement.setNodeDropTarget(cachedHit));
await act(async()=>movement.startNodeDrag("cache-destination"));
await act(async()=>movement.setNodeDropTarget(cachedHit));
assert.equal(movement.nodeDropTarget.reason,dropMessages.aNodeCannotBeMovedIntoItself,"new drag invalidates old selection");
await act(async()=>movement.finishNodeDrag());
await act(async()=>instance.unmount());

const levelCacheNodes=[{...node("level-src"),kind:"category"},{...node("level-dest"),kind:"category",levelId:"sub"}];
const levelCacheProps={view:"table",testNodes:levelCacheNodes,activeRows:levelCacheNodes.map(node=>({node,depth:0}))};
await act(async()=>{instance=create(React.createElement(MovementProbe,levelCacheProps))});
await act(async()=>movement.startNodeDrag("level-src"));
const levelHit={id:"level-dest",zone:"inside"};
await act(async()=>movement.setNodeDropTarget(levelHit));
assert.equal(movement.nodeDropTarget.invalid,undefined);
await act(async()=>instance.update(React.createElement(MovementProbe,{...levelCacheProps,treeExtras:{nodeLevels:[{id:"category"},{id:"sub",label:"Sub"},{id:"item"}]}})));
await act(async()=>movement.setNodeDropTarget(levelHit));
assert.equal(movement.nodeDropTarget.reason,dropMessages.invalidParentLevel,"schema changes invalidate a cached valid target");
await act(async()=>movement.finishNodeDrag());
await act(async()=>instance.unmount());

const relationCacheNodes=[{...node("rel-parent"),kind:"category",allowedChildRelationTypeIds:["member"]},{...node("rel-dest"),kind:"category",allowedChildRelationTypeIds:[]},{...node("rel-src","rel-parent"),relationTypeId:"member"}];
const relationCacheProps={view:"table",testNodes:relationCacheNodes,activeRows:relationCacheNodes.map(node=>({node,depth:node.parentId?1:0}))};
await act(async()=>{instance=create(React.createElement(MovementProbe,relationCacheProps))});
await act(async()=>movement.startNodeDrag("rel-src"));
const relationHit={id:"rel-dest",zone:"inside"};
await act(async()=>movement.setNodeDropTarget(relationHit));
assert.equal(movement.nodeDropTarget.invalid,undefined);
await act(async()=>instance.update(React.createElement(MovementProbe,{...relationCacheProps,treeExtras:{relationTypes:[{id:"member",label:"Member"}]}})));
await act(async()=>movement.setNodeDropTarget(relationHit));
assert.equal(movement.nodeDropTarget.reason,dropMessages.parentRejectsRelation,"relationship definitions invalidate cached targets");
await act(async()=>movement.finishNodeDrag());
await act(async()=>instance.unmount());

// Verify true large-tree performance structurally, not with timing assertions:
// after validating the source once, hovering many positions must not read
// an unrelated node's expensive properties; committing still must read them.
const {createBranchDropPlan}=await import('../src/features/tree-editor/movement/branch-drop-plan.ts');
for(const size of [2240,12000]){
  let unrelatedReads=0;
  const big=Array.from({length:size},(_,i)=>({...node("perf-"+i,i%40===0?null:"perf-"+(i-i%40)),kind:i%40===0?"category":"item",order:i}));
  Object.defineProperty(big.at(-1),"props",{get(){unrelatedReads++;return [];},enumerable:true});
  const largePlan=createBranchDropPlan({id:"large",type:"content",nodes:big},new Set(["perf-1"]));
  assert.equal(largePlan.preview(big[42],"before"),true);
  assert(unrelatedReads>0,"source is fully validated before fast previews");
  const validatedReads=unrelatedReads;
  for(let i=43;i<80;i++) {
    assert.equal(largePlan.preview(big[i],"before"),true);
    assert.equal(largePlan.preview(big[i],"before"),true);
  }
  assert.equal(unrelatedReads,validatedReads,"validating every hover must not traverse unrelated properties");
  const result=largePlan.apply(big[45],"before");
  assert(unrelatedReads>validatedReads,"actual drop still performs full validation");
  assert.equal(result.find(n=>n.id==="perf-1").parentId,"perf-40");
  assert.equal(big[1].parentId,"perf-0","previews and apply do not mutate the source");
}

// Compare condensed preview to fully validated materialization across mixed
// siblings, multiple/disjoint/overlapping selections, aliases, levels and
// relation restrictions, including invalid source trees that a drop repairs.
const outcome=callback=>{try{return {changed:callback()}}catch(error){return {error:error.message}}};
const levels=[{id:"super",label:"Super"},{id:"category"},{id:"item"},{id:"detail",label:"Detail"}];
const relationTypes=[{id:"member",label:"Member"}];
const scenarios=[
  {nodes:[{...node("c"),kind:"category"},node("i"),{...node("cc","c"),kind:"category"},node("ci","c"),node("di","i"),node("j"),{...node("alias"),shortcutTo:"j"}]},
  {nodes:[{...node("c"),kind:"category",preserveSiblingOrder:true,order:1},{...node("i"),order:0},{...node("j"),order:2},{...node("child","i"),order:1}]},
  {nodes:[{...node("a"),kind:"category",levelId:"super"},{...node("b"),kind:"category",levelId:"category"},node("i","b"),{...node("detail","i"),levelId:"detail"}],nodeLevels:levels},
  {nodes:[{...node("a"),kind:"category",allowedChildRelationTypeIds:["member"]},{...node("b"),kind:"category",allowedChildRelationTypeIds:[]},{...node("i","a"),relationTypeId:"member"},node("j")],relationTypes},
  {nodes:[{...node("a"),kind:"category",allowedChildRelationTypeIds:[]},{...node("b"),kind:"category",allowedChildRelationTypeIds:["member"]},{...node("i","a"),relationTypeId:"member"}],relationTypes},
  {nodes:[node("item"),{...node("bad","item"),kind:"category"},{...node("good"),kind:"category"}]},
  {id:"meta_owner",nodes:[{...node("folder:a"),kind:"category"},{...node("folder:b"),kind:"category"},node("tree:a","folder:a"),node("tree:b","folder:b")]},
];
for(const scenario of scenarios) {
  const tree={id:"parity",type:"content",...scenario};
  for(let a=0;a<tree.nodes.length;a++) for(let b=a;b<tree.nodes.length;b++){
    const selected=new Set([tree.nodes[a].id,tree.nodes[b].id]);
    const plan=createBranchDropPlan(tree,selected);
    for(const target of [null,...tree.nodes]) for(const zone of ["before","inside","after"]){
      const full=outcome(()=>plan.apply(target,zone)!==tree.nodes);
      assert.deepEqual(outcome(()=>plan.preview(target,zone)),full,JSON.stringify({selected:[...selected],target:target?.id,zone}));
    }
  }
}
console.log("PASS large-tree hover: compact markers, full drop validation, source and permission invalidation, mixed order/levels/relations preview parity");


// An intentional hold can start on the title or any non-interactive cell
// of an Interface Tree row. Quick swipes must not spend that gesture.
const {useInterfaceLayoutEditor}=await import('../src/features/app-management/useInterfaceLayoutEditor.ts');
const {useTouchPickup}=await import('../src/shared/ui/hooks/useTouchPickup.ts');
const interfaceCanvas=new TouchSurface();
interfaceCanvas.getBoundingClientRect=()=>({left:0,right:300,top:0,bottom:400,height:400});
interfaceCanvas.ownerDocument=document;
interfaceCanvas.contains=()=>true;
interfaceCanvas.scrollBy=()=>{};
const row=(id,top)=>({dataset:{nodeId:id},getBoundingClientRect:()=>({left:0,width:300,top,height:32}),closest:()=>hit,matches:()=>false});
const movedTargets=[];
let editor;
function InterfaceDragProbe(){
  editor=useInterfaceLayoutEditor(true,'compact');
  useTouchPickup(editor.dragContext.canvasRef,true,'',{
    ...editor.touchDrag,
    end(point){editor.touchDrag.end(point,id=>movedTargets.push(id));},
  },editor.suppressClick,{allowStart:editor.allowTouchDrag,holdMs:30});
  return React.createElement('div',{ref:editor.dragContext.canvasRef});
}
await act(async()=>{instance=create(React.createElement(InterfaceDragProbe),{createNodeMock:()=>interfaceCanvas});});
const rowStart=(id,control=false)=>{
  const e=nativeTouch();
  e.target={closest:selector=>selector.startsWith('.outline-row')?row(id,85):control?{}:null};
  return e;
};
await act(async()=>interfaceCanvas.fire('touchstart',rowStart('utility-favorites',true)));
assert.equal(listeners.get('touchmove').size,0,'row controls never arm Interface Tree drag');
await act(async()=>{
  interfaceCanvas.fire('touchstart',rowStart('utility-favorites'));
  prevented=0;
  fireDocument('touchmove',nativeTouch(30,0));
  assert.equal(prevented,0,'a quick swipe stays native');
});
await act(async()=>new Promise(resolve=>setTimeout(resolve,45)));
assert.equal(editor.dragContext.drag.current,null,'quick swipe cancels the hold');
await act(async()=>{
  editor.dragContext.toggleMulti('utility-favorites');
  editor.dragContext.toggleMulti('utility-translation');
});
await act(async()=>interfaceCanvas.fire('touchstart',rowStart('utility-favorites')));
await act(async()=>new Promise(resolve=>setTimeout(resolve,45)));
assert.equal(editor.dragContext.drag.current,'utility-favorites');
hit=row('group-secondary-utilities',130);
await act(async()=>fireDocument('touchmove',nativeTouch(0,45)));
assert.equal(editor.dragContext.nodeDropTarget?.invalid,false);
await act(async()=>fireDocument('touchend',nativeTouch(0,45)));
assert.equal(editor.dragContext.drag.current,null);
assert.deepEqual(movedTargets,['group-secondary-utilities']);
assert.equal(editor.dirty,true,'drop is staged and is not saved automatically');
assert.equal(editor.canUndo,true);
assert.equal(editor.canRedo,false);
await act(async()=>editor.undo());
assert.equal(editor.dirty,false,'undo returns to the saved layout');
assert.equal(editor.canRedo,true);
await act(async()=>editor.redo());
assert.equal(editor.dirty,true,'redo replays the staged edit');
assert.equal(editor.canUndo,true);
assert.equal(editor.canRedo,false);
await act(async()=>editor.toggleVisibility('header-help'));
assert.equal(editor.layout.hiddenHeader.includes('help'),true);
await act(async()=>editor.undo());
assert.equal(editor.layout.hiddenHeader.includes('help'),false,'undo affects only the most recent operation');
assert.equal(editor.dirty,true,'prior staged move still needs saving');
await act(async()=>instance.unmount());
hit=null;
console.log('PASS full-row Interface Tree touch pickup: swipe scrolls, hold moves checked utilities, changes staged');
