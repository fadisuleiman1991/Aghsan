import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
const {navigationMotion,movementFrames,installMotion,motionDisabled,beforeBranchDisclosure,afterBranchDisclosure}=await import('../src/shared/motion/motion.ts');
const base={tree:'t',scope:'',depth:0,view:'grid',slide:0};
assert.equal(navigationMotion(base,{...base,scope:'child',depth:1},true).kind,'enter');
assert(navigationMotion(base,{...base,scope:'child',depth:1},true).x<0);
assert(navigationMotion({...base,scope:'child',depth:1},base,true).x>0);
assert(navigationMotion(base,{...base,scope:'child',depth:1},false).x>0);
assert.equal(navigationMotion(base,{...base,view:'slides'},true).kind,'view');
assert.equal(navigationMotion({...base,view:'slides'},{...base,view:'slides',slide:1},true).kind,'slide');
assert.equal(navigationMotion({...base,view:'grid'},{...base,view:'grid',slide:1},true),null);
assert.equal(navigationMotion(base,{...base,tree:'other'},true).kind,'tree');assert.equal(navigationMotion(base,{...base},true),null);
assert.equal(movementFrames(-60,10)[0].transform,'translate(-60px, 10px)');
const animations=[],frames=new Map();let sequence=0,observe;
globalThis.innerWidth=800;globalThis.innerHeight=600;globalThis.NodeFilter={SHOW_ELEMENT:1};
globalThis.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence};globalThis.cancelAnimationFrame=id=>frames.delete(id);
globalThis.MutationObserver=class{constructor(fn){observe=fn}observe(){}disconnect(){this.disconnected=true}};
class Element {
 constructor(key,left=0,top=0,item=true){this.dataset=key?{motionKey:key}:{};this.rect={left,top,width:100,height:30};this.tagName='DIV';this.style={};this.children=[];this.childNodes=[];this.listeners=new Map();this.attributes=new Map();this.item=item;const classes=new Set();this.classList={add:(...values)=>values.forEach(v=>classes.add(v)),remove:v=>classes.delete(v),contains:v=>classes.has(v)};}
 getBoundingClientRect(){const r=this.rect;return {...r,right:r.left+r.width,bottom:r.top+r.height}}
 matches(selector){return (this.item&&selector.includes('[data-motion-item]'))||(this.tagName==='DIALOG'&&selector.includes('dialog'))}
 closest(selector){return selector.includes('[data-motion-ghost]')&&this.ghost?this:null}
 querySelectorAll(){return this.children}
 querySelector(){return null}
 getAttribute(key){return this.attributes.get(key)??null;}
 setAttribute(key,value){this.attributes.set(key,value);if(key==='data-motion-ghost')this.ghost=true}
 removeAttribute(key){this.attributes.delete(key);if(key==='data-motion-key')delete this.dataset.motionKey}
 cloneNode(){return new Element(this.dataset.motionKey,this.rect.left,this.rect.top,this.item)}
 animate(keyframes,options){let resolve;const animation={finished:new Promise(r=>resolve=r),cancel(){this.cancelled=true;resolve()},finish(){resolve()}};animations.push({element:this,keyframes,options,animation});return animation}
 appendChild(child){this.children.push(child);child.parent=this}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this)}
 contains(el){return this===el||this.children.includes(el)}
 addEventListener(type,fn){const set=this.listeners.get(type)||new Set();set.add(fn);this.listeners.set(type,set)}
 removeEventListener(type,fn){this.listeners.get(type)?.delete(fn)}
}
const body=new Element(),docEvents=new Element();
globalThis.document={documentElement:{dataset:{motion:'on'},dir:'rtl'},body,createTreeWalker:()=>({nextNode:()=>null}),createElement:()=>new Element(),querySelector:()=>null,addEventListener:(...args)=>docEvents.addEventListener(...args),removeEventListener:(...args)=>docEvents.removeEventListener(...args)};
globalThis.matchMedia=()=>({matches:false});
assert.equal(motionDisabled(),false);document.documentElement.dataset.motion='off';assert.equal(motionDisabled(),true);document.documentElement.dataset.motion='on';
globalThis.matchMedia=()=>({matches:true});assert.equal(motionDisabled(),true);globalThis.matchMedia=()=>({matches:false});
const root=new Element(),a=new Element('a',20,30);let visible=[a];
root.dataset={motionTree:'t',motionView:'grid',motionScope:'',motionDepth:'0',motionSlide:'0'};
root.querySelectorAll=selector=>selector.startsWith('dialog[open]')?visible.filter(e=>e===stage):selector==='.motion-dragging'?[]:visible;
const stage=new Element('stage',0,0,false);stage.rect={left:0,top:0,width:400,height:300};
root.querySelector=selector=>selector==='.canvas-scroll'&&visible.includes(stage)?stage:null;
function refresh(){observe([{target:root}]);for(const [id,fn] of [...frames]){frames.delete(id);fn()}}
const cleanup=installMotion(root);
a.rect.left=80;refresh();assert(animations.some(x=>x.element===a&&x.keyframes[0].transform==='translate(-60px, 0px)'));
for(const fn of root.listeners.get('click'))fn();assert(animations[0].animation.cancelled,'interaction snapshots cancel running layout transforms before measuring');
const b=new Element('b',20,80);for(const fn of root.listeners.get('click'))fn();visible=[a,b];refresh();assert(animations.some(x=>x.element===b&&x.keyframes[0].opacity===0));
visible=[a];refresh();assert.equal(body.children.length,1,'removed item has a temporary inert exit ghost');assert(body.children[0].attributes.has('inert'));assert.equal(body.children[0].attributes.get('aria-hidden'),'true');
for(const entry of animations)entry.animation.finish();await Promise.resolve();assert.equal(body.children.length,0,'exit ghost is removed when animation finishes');
const parent=new Element('node:t:p',20,30),child=new Element('node:t:c',20,60);child.dataset.motionParent='p';visible=[parent,child];refresh();for(const entry of animations)entry.animation.finish();await Promise.resolve();
for(const fn of root.listeners.get('click'))fn();visible=[parent];refresh();assert.equal(body.children.length,0,'collapsing a branch never creates a floating clone over surviving rows');
visible=[stage,a];root.dataset.motionScope='child';root.dataset.motionDepth='1';refresh();assert(animations.some(x=>x.element===stage&&x.keyframes[0].transform.includes('scale(0.98)')));
const count=animations.length;document.documentElement.dataset.motion='off';a.rect.top=140;refresh();assert.equal(animations.length,count,'disabled animations do not animate layout changes');
// Rows below the viewport and beyond the old 80-item budget must participate in FLIP.
document.documentElement.dataset.motion='on';root.dataset.motionView='tree';root.dataset.motionScope='';root.dataset.motionDepth='0';
const lowerRows=Array.from({length:220},(_,i)=>new Element('node:t:row'+i,20,650+i*32));
visible=lowerRows;refresh();
for(const fn of root.listeners.get('click'))fn();
for(const row of lowerRows)row.rect.top-=500;
refresh();
assert(animations.some(x=>x.element===lowerRows[0]&&x.keyframes[0].transform==='translate(0px, 500px)'),'row entering viewport moves with the rows above');
assert(animations.some(x=>x.element===lowerRows[200]&&x.keyframes[0].transform==='translate(0px, 500px)'),'offscreen row beyond old budget participates in the same movement');
const folderDialog=new Element('dialog:workspace',20,30);
folderDialog.tagName='DIALOG';
folderDialog.dataset.motionContent='New tree';
visible=[folderDialog];
Object.assign(root.dataset,{motionModal:'tree',motionDialogDepth:'0'});
refresh();
Object.assign(root.dataset,{motionModal:'folderFromTree',motionDialogDepth:'1'});
folderDialog.dataset.motionContent='New folder';
refresh();
assert.equal(animations.at(-1).element,folderDialog);
assert.match(animations.at(-1).keyframes[0].transform,/scale\(0.94\)/);
Object.assign(root.dataset,{motionModal:'folderParent',motionDialogDepth:'2'});
refresh(); // An identically titled child still opens with the full-dialog transition.
assert.match(animations.at(-1).keyframes[0].transform,/scale\(0.94\)/);
Object.assign(root.dataset,{motionModal:'folderFromTree',motionDialogDepth:'1'});
refresh();
assert.match(animations.at(-1).keyframes[0].transform,/scale\(1.02\)/);
// Branch disclosure commits after the controller's scroll correction, before the next
// animation frame, and unrelated DOM mutations must not cut off the transition.
const neighbor = new Element("node:t:neighbor", 20, 100);
const anchor = new Element("node:t:branch-anchor", 20, 150);
visible = [neighbor, anchor];
refresh();
for (const fn of root.listeners.get(beforeBranchDisclosure)) fn();
neighbor.rect.top = 330;
for (const fn of root.listeners.get(afterBranchDisclosure)) fn();
const transition = animations.at(-1);
assert.equal(transition.element, neighbor);
assert.equal(transition.keyframes[0].transform, "translate(0px, -230px)");
assert.equal(transition.options.duration, 280);
refresh();
assert(!transition.animation.cancelled, "unrelated render does not snap adjacent rows to the end");
transition.animation.finish();
await Promise.resolve();
await Promise.resolve();
cleanup();assert.equal(frames.size,0);assert.equal(root.listeners.get('click').size,0);assert.equal(docEvents.listeners.get('drop').size,0);
console.log('PASS motion: RTL/LTR entry and return, tree/view/slide transitions, FLIP reorder, entry and inert exit presence, ghost cleanup, reduced-motion/off guards and listener cleanup');

const {validPreferenceKey}=await import('../src/shared/preferences/preference-keys.ts');assert(validPreferenceKey('account:motion'));assert(!validPreferenceKey('account:permissions'));

const {slideFrames,collapseFrames,branchFrames}=await import('../src/shared/motion/motion.ts');
for(const direction of [-1,1]){const frames=slideFrames(320,direction);assert.equal(frames.incoming[0].transform,`translateX(${320*direction}px)`);assert.equal(frames.outgoing[1].transform,`translateX(${-320*direction}px)`);}
assert.equal(collapseFrames(-120).at(-1).transform,'translateY(-120px)');

const branchRect = {left:20,top:30,width:200,height:100};
const childRect = {left:240,top:210,width:200,height:100};
const reveal = branchFrames(childRect, branchRect, true);
const collapse = branchFrames(childRect, branchRect, false);
assert.deepEqual(reveal, [...collapse].reverse(), "returning mirrors the entry motion");
assert.equal(reveal[0].transform, "translate(-220px, -180px) scale(0.58)", "the child emerges from the actual parent");
assert.equal(reveal.at(-1).transform, "translate(0px, 0px) scale(1)");

const navRoot = new Element(), navStage = new Element("stage",0,0,false);
Object.assign(navStage.rect, {width:700,height:560});
navRoot.dataset = {motionTree:"branch-test", motionView:"grid", motionScope:"", motionDepth:"0"};
navRoot.querySelector = selector => selector === ".canvas-scroll" ? navStage : null;
navRoot.appendChild(navStage);
const branch = new Element("node:branch-test:branch",20,30);
branch.classList.add("compact-node-card");
const kid = new Element("node:branch-test:kid",240,210);
kid.classList.add("compact-node-card");
for (const el of [branch, kid]) {
  const priorClosest = el.closest.bind(el);
  el.closest = selector => selector.startsWith(".canvas-scroll") ? navStage : priorClosest(selector);
}
navStage.appendChild(branch);
navRoot.querySelectorAll = () => [navStage,...navStage.children];
const stopBranchMotion = installMotion(navRoot);
navStage.setAttribute("data-card-pinch-commit","branch");
navStage.children=[];navStage.appendChild(kid);
Object.assign(navRoot.dataset,{motionScope:"branch",motionDepth:"1"});
const beforePinch=animations.length;refresh();
assert.equal(animations.length,beforePinch,"the gesture owns the transition, no duplicate automatic animation");
assert.equal(navStage.getAttribute("data-card-pinch-commit"),null);
navStage.setAttribute("data-card-pinch-commit","");
navStage.children=[];navStage.appendChild(branch);
Object.assign(navRoot.dataset,{motionScope:"",motionDepth:"0"});
refresh();
assert.equal(animations.length,beforePinch);

navStage.children = [];
navStage.appendChild(kid);
Object.assign(navRoot.dataset,{motionScope:"branch",motionDepth:"1"});
refresh();
assert(animations.some(x=>x.element===kid && x.keyframes[0].transform==="translate(-220px, -180px) scale(0.58)"));
for (const entry of animations) entry.animation.finish();
await new Promise(setImmediate);
navStage.children = [];
navStage.appendChild(branch);
Object.assign(navRoot.dataset,{motionScope:"",motionDepth:"0"});
refresh();
assert.equal(body.children.length,1,"outgoing children collapse in a clipped overlay");
const ghost = body.children[0].children[0];
assert(ghost.attributes.has("inert"));
assert(animations.some(x=>x.element===ghost && x.keyframes.at(-1).transform==="translate(-220px, -180px) scale(0.58)"));
for (const entry of animations) entry.animation.finish();
await new Promise(setImmediate);
assert.equal(body.children.length,0,"return animation removes its temporary overlay");
stopBranchMotion();

const {default:NodeActions} = await import('../src/features/tree-editor/components/node-actions/NodeActions.tsx');
const {WorkspaceContext} = await import('../src/workspace/context.tsx');
const {messages} = await import('../src/shared/i18n/translations.ts');
const {renderToStaticMarkup} = await import('react-dom/server');
for (const view of ["tree", "table", "grid", "slides"]) {
  const html = renderToStaticMarkup(React.createElement(WorkspaceContext.Provider, {value: {view, $tr: value => value}},
    React.createElement(NodeActions, {node: {id:"branch", name:"Branch"}, onShowDetails() {}})));
  const cardView = view === "grid" || view === "slides";
  assert.equal(html.includes(messages.enterTheNextLevel), cardView);
  assert.equal(html.includes(messages.viewItemDetails), cardView);
  assert(html.includes(messages.nodeOperations), "operations remain available in every view");
  assert.doesNotMatch(html, /branch-movement-trigger/, "movement has no duplicate in the general node actions");
}
console.log("PASS branch transitions: centered expansion and reverse collapse, inert overlay cleanup, and actions per view");
