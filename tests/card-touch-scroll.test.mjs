import test from "node:test";
import assert from "node:assert/strict";
import { createElement, useRef } from "react";
import { act, create } from "react-test-renderer";
import {
  scrollCardThenView,
  useCardTouchScroll,
} from "../src/features/tree-editor/hooks/useCardTouchScroll.ts";

const port = (position, maximum) => ({
  scrollTop: position,
  scrollHeight: 100 + maximum,
  clientHeight: 100,
});

test("one touch movement crosses both card edges without losing its remainder", () => {
  const card = port(85, 100);
  const view = port(20, 200);
  assert.equal(scrollCardThenView([card, view], 45), 0);
  assert.deepEqual([card.scrollTop, view.scrollTop], [100, 50]);
  assert.equal(scrollCardThenView([card, view], -120), 0);
  assert.deepEqual([card.scrollTop, view.scrollTop], [0, 30]);
  assert.equal(scrollCardThenView([card, view], -45), -15);
  assert.deepEqual([card.scrollTop, view.scrollTop], [0, 0]);
});

test("vertical handoff occurs on the same held touch; horizontal and pinch stay native", async () => {
  const original = {
    Element: globalThis.Element,
    getComputedStyle: globalThis.getComputedStyle,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  class FakeElement {
    constructor(props = {}) {
      Object.assign(this, props);
    }
    closest(selector) {
      if (selector === "dialog[open]") return this.dialog;
      if (selector === ".canvas-scroll") return this.view;
      if (selector.includes(".grid-card-scroll")) return this;
      return null;
    }
  }
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = (element) => ({ overflowY: element.overflowY ?? "auto" });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const view = new FakeElement(port(15, 200));
  const card = new FakeElement({ ...port(90, 100), parentElement: view, view });
  const listeners = new Map();
  const surface = {
    contains: (target) => target === card,
    addEventListener(name, callback, options) {
      listeners.set(name, { callback, options });
    },
    removeEventListener(name) {
      listeners.delete(name);
    },
  };

  function Probe() {
    useCardTouchScroll(useRef(surface), true);
    return null;
  }

  let component;
  const dispatch = (name, x, y, { count = 1, defaultPrevented = false } = {}) => {
    const event = {
      touches: Array.from({ length: count }, (_, identifier) => ({
        identifier,
        clientX: x,
        clientY: y,
      })),
      target: card,
      cancelable: true,
      defaultPrevented,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    listeners.get(name).callback(event);
    return event.defaultPrevented;
  };
  try {
    await act(async () => {
      component = create(createElement(Probe));
    });
    assert.equal(listeners.get("touchmove").options.passive, false);
    dispatch("touchstart", 120, 200);
    assert.equal(dispatch("touchmove", 120, 170), true);
    assert.deepEqual([card.scrollTop, view.scrollTop], [100, 35]);
    assert.equal(dispatch("touchmove", 121, 145), true);
    assert.deepEqual([card.scrollTop, view.scrollTop], [100, 60]);
    dispatch("touchend", 121, 145, { count: 0 });

    dispatch("touchstart", 120, 200);
    assert.equal(dispatch("touchmove", 80, 198), false);
    assert.equal(dispatch("touchmove", 80, 140), false);
    dispatch("touchstart", 120, 200, { count: 2 });
    assert.equal(dispatch("touchmove", 121, 170, { count: 2 }), false);
    assert.deepEqual([card.scrollTop, view.scrollTop], [100, 60]);
    card.dialog = { tagName:"DIALOG" };
    dispatch("touchstart", 120, 200);
    assert.equal(dispatch("touchmove",120,160),false,"nested PDF scroll stays native");
    assert.deepEqual([card.scrollTop, view.scrollTop], [100, 60]);
    delete card.dialog;
  } finally {
    if (component) await act(async () => component.unmount());
    Object.assign(globalThis, original);
  }
  assert.equal(listeners.size, 0);
});

test("grid pinch enters and leaves one branch without hijacking single touch or controls", async () => {
  const { useCardBranchZoom, pinchDirection, livePinchPose, pinchDestination, pinchProgress, pinchAlphas, livePinchDecision, childBranchPose } = await import("../src/features/tree-editor/hooks/useCardBranchZoom.ts");
  const { gridBranchZoomFrames } = await import("../src/shared/motion/keyframes.ts");
  assert.equal(pinchDirection(60, 75), null);
  assert.equal(pinchDirection(60, 90), "in");
  assert.equal(pinchDirection(80, 45), "out");
  const calls = [], listeners = new Map();
  const branch = { id:"branch", parentId:null }, leaf = { id:"leaf", parentId:"branch" };
  const makeTarget = (id, control=false) => {
    const card = { dataset:{nodeId:id} };
    return { closest: selector => selector.startsWith(".compact-node-card") ? card : control && selector.startsWith("button") ? {} : null };
  };
  const surface = {
    contains: () => true,
    addEventListener(name, fn) { listeners.set(name, fn); },
    removeEventListener(name) { listeners.delete(name); },
  };
  const target = makeTarget("branch");
  const opts = { enabled:true, nodes:[branch,leaf], scope:null,
    enter:node => calls.push(["in",node.id]), leave:node=>calls.push(["out",node.id]) };
  function Probe({scope=null}) { useCardBranchZoom(useRef(surface), {...opts,scope}); return null; }
  const touch = (id,x,target=makeTarget("branch")) => ({identifier:id, clientX:x, clientY:10,target});
  const fire = (name,touches) => {
    const event = { touches, cancelable:true, prevented:false, preventDefault(){this.prevented=true;} };
    listeners.get(name)(event); return event.prevented;
  };
  const prior = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  let component;
  try {
    await act(async()=>{component=create(createElement(Probe));});
    assert.equal(fire("touchstart",[touch(1,10,target)]),false);
    assert.equal(fire("touchmove",[touch(1,50,target)]),false);
    assert.equal(fire("touchstart",[touch(1,10,target),touch(2,70,target)]),true);
    fire("touchmove",[touch(1,0,target),touch(2,100,target)]);
    assert.deepEqual(calls,[],"navigation is committed on release");
    fire("touchend",[touch(1,0,target)]);
    fire("touchend",[]);
    assert.deepEqual(calls,[["in","branch"]]);
    await act(async()=>component.update(createElement(Probe,{scope:"branch"})));
    const leafTarget=makeTarget("leaf");
    fire("touchstart",[touch(1,0,leafTarget),touch(2,100,leafTarget)]);
    fire("touchmove",[touch(1,25,leafTarget),touch(2,75,leafTarget)]);
    fire("touchend",[]);
    assert.deepEqual(calls,[["in","branch"],["out","branch"]]);
    fire("touchstart",[touch(1,0,leafTarget),touch(2,60,leafTarget)]);
    fire("touchmove",[touch(1,0,leafTarget),touch(2,100,leafTarget)]);
    fire("touchend",[]);
    assert.equal(calls.length,2,"a leaf cannot enter a nonexistent branch");
    const pdfTarget = {closest: selector => selector === "dialog[open]" ? {tagName:"DIALOG"} : target.closest(selector)};
    assert.equal(fire("touchstart",[touch(1,0,pdfTarget),touch(2,80,pdfTarget)]),false,"two PDF touches never start grid branch zoom");
    fire("touchmove",[touch(1,0,pdfTarget),touch(2,140,pdfTarget)]);
    fire("touchend",[]);
    assert.equal(calls.length,2);
    const control=makeTarget("branch",true);
    assert.equal(fire("touchstart",[touch(1,0,control),touch(2,80,target)]),false);
    fire("touchcancel",[]);
    fire("touchstart",[touch(1,0,target),touch(2,80,target)]);
    fire("touchmove",[touch(1,0,target),touch(2,120,target)]);
    fire("touchcancel",[]);
    fire("touchend",[]);
    assert.equal(calls.length,2,"cancel does not navigate");
  } finally {
    if(component) await act(async()=>component.unmount());
    globalThis.IS_REACT_ACT_ENVIRONMENT = prior;
  }
  assert.equal(listeners.size,0);
  const card={left:10,top:20,width:100,height:100}, viewport={left:0,top:0,width:400,height:600};
  const frames=gridBranchZoomFrames(card,viewport,true);
  assert.equal(frames[1].transform,"translate(140px, 230px) scale(6)");
  assert.deepEqual(gridBranchZoomFrames(card,viewport,false), [...frames].reverse());
  const origin={clientX:60,clientY:70};
  assert.deepEqual(livePinchPose("in",80,80,origin,origin,card,viewport),{x:0,y:0,scale:1});
  const firstPose=livePinchPose("in",80,90,origin,origin,card,viewport);
  const largerPose=livePinchPose("in",80,120,origin,{clientX:80,clientY:95},card,viewport);
  assert(firstPose.scale>1 && largerPose.scale>firstPose.scale);
  assert(largerPose.x>firstPose.x && largerPose.y>firstPose.y);
  assert(livePinchPose("out",100,80,origin,origin,viewport,viewport).scale<1);
  assert.deepEqual(pinchDestination(card,viewport,"in"),{x:140,y:230,scale:4});
  assert.deepEqual(childBranchPose(card,viewport,0),{x:-140,y:-230,scale:1/6});
  assert.deepEqual(childBranchPose(card,viewport,1),{x:0,y:0,scale:1});
  assert(childBranchPose(card,viewport,.5).scale>1/6);
  assert.deepEqual(pinchAlphas(.25),{incoming:.25,outgoing:.75});
  assert.deepEqual(pinchAlphas(1,"out"),{incoming:1,outgoing:.65});
  assert.equal(livePinchDecision(100,135),null);
  assert.equal(livePinchDecision(100,136),"in");
  assert.equal(livePinchDecision(100,65),null);
  assert.equal(livePinchDecision(100,64),"out");
  assert.equal(pinchProgress("out",100,64),.5);

  // Simulate real movement and DOM overlays, including settling from the
  // final visible transform rather than replaying the old navigation motion.
  const raf=new Map(), transitions=[], events=new Map();let sequence=0;
  const makeElement=(rect={left:0,top:0,width:400,height:600},id)=>({
    style:{},dataset:id?{nodeId:id}:{},attrs:new Map(),children:[],classList:{remove(){}},
    getBoundingClientRect(){return rect;},matches(){return false;},querySelectorAll(){return [];},
    closest(selector){return selector===cardSelectorForTest ? this : null;},
    cloneNode(){return makeElement(rect);},
    setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},
    appendChild(n){this.children.push(n);n.parent=this;},remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);},
    animate(frames,options){let resolve;const animation={finished:new Promise(r=>resolve=r),cancel(){resolve();},finish(){resolve();}};transitions.push({element:this,frames,options,animation});return animation;},
  });
  const cardSelectorForTest=".compact-node-card[data-node-id]";
  const stage=makeElement(),body=makeElement(),cardElement=makeElement(card,"branch"),leafElement=makeElement({left:110,top:120,width:100,height:100},"leaf");
  let shown=[cardElement];
  const window={matchMedia:()=>({matches:false}),requestAnimationFrame(fn){raf.set(++sequence,fn);return sequence;},cancelAnimationFrame(id){raf.delete(id);},addEventListener(){},removeEventListener(){}};
  const doc={documentElement:{dataset:{motion:"on"}},defaultView:window,body,createElement:()=>makeElement(),addEventListener(){},removeEventListener(){}};
  Object.assign(stage,{ownerDocument:doc,contains:()=>true,querySelectorAll:()=>shown,closest:()=>null,
    addEventListener(name,fn){events.set(name,fn);},removeEventListener(name){events.delete(name);}});
  const flush=()=>{const work=[...raf.values()];raf.clear();work.forEach(fn=>fn());};
  const navigation=[], mounts=[];
  function LiveProbe({scope=null}) {useCardBranchZoom(useRef(stage),{...opts,live:true,scope,mountIncoming:request=>mounts.push(request),
    enter(node){navigation.push(["in",node.id]);shown=[leafElement];},leave(node){navigation.push(["out",node.id]);shown=[cardElement];}});return null;}
  const at=(id,x,y,target=cardElement)=>({identifier:id,clientX:x,clientY:y,target});
  const emit=(type,touches)=>{const event={touches,cancelable:true,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};events.get(type)(event);return event;};
  const overlay=()=>body.children[0],plane=()=>overlay()?.children.find(el=>el.attrs.has("data-card-pinch-plane")),
    incoming=()=>overlay()?.children.find(el=>el.attrs.has("data-card-pinch-incoming"));
  const lastPlane=()=>transitions.filter(t=>t.element.attrs.has("data-card-pinch-plane")).at(-1);
  const lastIncoming=()=>transitions.filter(t=>t.element.attrs.has("data-card-pinch-incoming")).at(-1);
  const finish=async()=>{transitions.forEach(t=>t.animation.finish());await Promise.resolve();await Promise.resolve();await Promise.resolve();};
  let instance; globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  try {
    await act(async()=>{instance=create(createElement(LiveProbe));});
    emit("touchstart",[at(1,20,30),at(2,80,30)]);
    emit("touchmove",[at(1,17,30),at(2,83,30)]);
    assert(overlay().attrs.has("data-motion-ghost"));
    assert(cardElement.attrs.has("data-card-pinch-hidden"));
    const subtle=plane().style.transform,subtleAlpha=Number(incoming().style.opacity);
    assert.equal(mounts.at(-1).scope,"branch");
    assert.equal(mounts.at(-1).element,incoming());
    assert(subtleAlpha>0 && subtleAlpha<.5);
    emit("touchmove",[at(1,10,31),at(2,90,35)]);
    assert.notEqual(plane().style.transform,subtle);
    const last=plane().style.transform,lastAlpha=Number(incoming().style.opacity),lastChild= incoming().style.transform;
    assert(lastAlpha>subtleAlpha);assert.equal(Number(plane().style.opacity),1-lastAlpha);
    assert.deepEqual(navigation,[]);
    emit("touchend",[]);
    assert.deepEqual(navigation,[],"sub-threshold gesture reverts");
    assert.equal(lastPlane().frames[0].transform,last);
    assert.equal(lastPlane().frames.at(-1).transform,"translate(0px, 0px) scale(1)");
    assert.equal(lastIncoming().frames[0].transform,lastChild);assert.equal(lastIncoming().frames[0].opacity,lastAlpha);assert.equal(lastIncoming().frames.at(-1).opacity,0);
    await finish();assert.equal(body.children.length,0);assert(!cardElement.attrs.has("data-card-pinch-hidden"));
    emit("touchstart",[at(1,20,30),at(2,80,30)]);
    emit("touchmove",[at(1,0,20),at(2,110,40)]);
    const beforeCommit=plane().style.transform,commitAlpha=Number(incoming().style.opacity),commitChild=incoming().style.transform;
    emit("touchend",[]);
    assert.deepEqual(navigation,[["in","branch"]]);
    assert.equal(stage.attrs.get("data-card-pinch-commit"),"branch");
    flush();flush();
    assert.equal(lastPlane().frames[0].transform,beforeCommit);
    assert.equal(lastIncoming().frames[0].transform,commitChild);assert.equal(lastIncoming().frames.at(-1).transform,"translate(0px, 0px) scale(1)");assert.equal(lastIncoming().frames[0].opacity,commitAlpha);assert.equal(lastIncoming().frames.at(-1).opacity,1);
    assert.equal(lastPlane().frames.at(-1).transform,"translate(140px, 230px) scale(4)");
    assert.equal(lastPlane().frames.length,2,"entry has only the live pose and final transparent parent");
    assert.deepEqual(lastPlane().frames.map(f=>f.opacity),[1-commitAlpha,0],"the parent disappears once without an echo");
    assert.equal(lastPlane().options.duration,lastIncoming().options.duration,"the outgoing parent and incoming children finish together");
    assert(lastPlane().options.duration<=240,"no additional one-second fade delays entry completion");
    await finish();assert.equal(body.children.length,0);
    await act(async()=>instance.update(createElement(LiveProbe,{scope:"branch"})));
    emit("touchstart",[at(1,0,20,leafElement),at(2,100,20,leafElement)]);
    emit("touchmove",[at(1,24,20,leafElement),at(2,76,20,leafElement)]);
    assert.equal(overlay().attrs.get("data-card-pinch-preview"),"out");
    const returnPose=plane().style.transform,returnAlpha=Number(incoming().style.opacity),returnVisible=Number(plane().style.opacity);
    const offCenter=makeElement({left:290,top:425,width:90,height:120},"branch");
    incoming().querySelectorAll=()=>[offCenter];
    assert(returnAlpha>.5);assert.equal(mounts.at(-1).scope,null);
    emit("touchend",[]);assert.deepEqual(navigation,[["in","branch"],["out","branch"]]);
    flush();flush();
    assert.equal(lastPlane().frames[0].transform,returnPose);
    assert.equal(lastIncoming().frames[0].opacity,returnAlpha);assert.equal(lastIncoming().frames.at(-1).opacity,1);
    assert.equal(lastPlane().frames[0].opacity,returnVisible);
    assert(returnVisible>.65);
    const arrival=lastPlane().frames[1];
    assert.equal(arrival.transform,"translate(135px, 185px) scale(0.2)");
    assert.equal(arrival.opacity,returnVisible,"children stay visible until reaching the actual off-center parent");
    assert.equal(lastPlane().frames.at(-1).opacity,0);
    assert.equal(lastPlane().frames.at(-1).transform,"translate(135px, 185px) scale(0.144)");
    assert(arrival.offset>.65&&arrival.offset<.9);
    await finish();assert.equal(body.children.length,0);
    await act(async()=>instance.update(createElement(LiveProbe)));
    emit("touchstart",[at(1,20,30),at(2,80,30)]);
    emit("touchmove",[at(1,0,30),at(2,110,30)]);
    emit("touchstart",[at(1,0,30),at(2,110,30),at(3,130,50)]);
    emit("touchend",[]);assert.equal(navigation.length,2);
    await finish();assert.equal(body.children.length,0);
    emit("touchstart",[at(1,20,30),at(2,80,30)]);
    emit("touchmove",[at(1,0,30),at(2,110,30)]);
    emit("touchcancel",[]);emit("touchend",[]);
    assert.equal(navigation.length,2);await finish();
    doc.documentElement.dataset.motion="off";
    emit("touchstart",[at(1,20,30),at(2,80,30)]);
    emit("touchmove",[at(1,0,30),at(2,110,30)]);
    assert.equal(body.children.length,0,"reduced-motion keeps discrete navigation");
    emit("touchend",[]);assert.equal(navigation.length,3);
  } finally {if(instance)await act(async()=>instance.unmount());globalThis.IS_REACT_ACT_ENVIRONMENT=prior;}
  assert.equal(events.size,0);assert.equal(body.children.length,0);

});
