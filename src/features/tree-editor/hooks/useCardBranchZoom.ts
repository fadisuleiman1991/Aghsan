"use client";
import { useEffect, useRef, type RefObject } from "react";
import type { Node } from "../../../domain/trees/model";
import type { Rect } from "../../../shared/motion/keyframes";

type Point = Pick<Touch, "clientX" | "clientY">;
export function pinchDirection(initial: number, current: number): "in" | "out" | null {
  if (initial < 16 || Math.abs(current - initial) < 24) return null;
  if (current / initial >= 1.24) return "in";
  if (current / initial <= 0.76) return "out";
  return null;
}
const distance = (a: Point, b: Point) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const midpoint = (a: Point, b: Point): Point => ({clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});
const center = (r: Rect) => ({x:r.left+r.width/2,y:r.top+r.height/2});
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max,n));
type ZoomPose = {x:number;y:number;scale:number};
type Direction = "in"|"out";
const identity: ZoomPose = {x:0,y:0,scale:1};

export function pinchProgress(direction:Direction,start:number,current:number):number {
  if(start<16)return 0;
  const change=direction==="in"?current-start:start-current;
  return clamp(change/(direction==="in"?Math.max(48,start*.72):start*.72),0,1);
}
export function pinchAlphas(progress:number,direction:Direction="in") {
  const incoming=clamp(progress,0,1);
  return {incoming,outgoing:1-incoming*(direction==="out"?.35:1)};
}
export function livePinchDecision(start:number,current:number):Direction|null {
  const direction=current>=start?"in":"out";
  return pinchProgress(direction,start,current)>=.5?direction:null;
}

/** The threshold decides navigation, not whether the user sees movement.
 * Progress is a reversible function of both fingers, independent of direction or RTL. */
export function livePinchPose(direction: Direction, start: number, current: number, startCenter: Point, now: Point, base: Rect, viewport: Rect): ZoomPose {
  const progress = pinchProgress(direction,start,current);
  const a = center(base), v = center(viewport);
  const cover = Math.max(1,Math.min(viewport.width/Math.max(1,base.width),viewport.height/Math.max(1,base.height)));
  const scale = direction === "in" ? 1+(cover-1)*progress : 1-0.32*progress;
  // Follow the moving midpoint, then converge on the workspace as the card grows.
  const dx = (now.clientX-startCenter.clientX)*(1-progress);
  const dy = (now.clientY-startCenter.clientY)*(1-progress);
  return direction === "in"
    ? {x:(v.x-a.x)*progress+dx,y:(v.y-a.y)*progress+dy,scale}
    : {x:(now.clientX-a.x)*progress+dx,y:(now.clientY-a.y)*progress+dy,scale};
}
export function pinchDestination(base:Rect,target:Rect,direction:Direction):ZoomPose {
  const a=center(base), b=center(target);
  const scale=direction==="in"
    ? Math.max(1,Math.min(target.width/Math.max(1,base.width),target.height/Math.max(1,base.height)))
    : Math.min(1,target.width/Math.max(1,base.width),target.height/Math.max(1,base.height));
  return {x:b.x-a.x,y:b.y-a.y,scale};
}
/** The children initially fit inside the parent card and grow into the
 * actual workspace, without changing their relative position or aspect ratio. */
export function childBranchPose(parent:Rect,viewport:Rect,progress:number):ZoomPose {
  const hidden=pinchDestination(viewport,parent,"out"), p=clamp(progress,0,1);
  if(p===1)return identity;
  return {x:hidden.x*(1-p),y:hidden.y*(1-p),scale:hidden.scale+(1-hidden.scale)*p};
}
const transform=(pose:ZoomPose)=>`translate(${pose.x}px, ${pose.y}px) scale(${pose.scale})`;
const interactive = "button,a,input,select,textarea,label,summary,[contenteditable],[role=button],video,audio,iframe";
const cardSelector = ".compact-node-card[data-node-id]";
const visible = (a:Rect,b:Rect)=>a.width>0&&a.height>0&&a.left<b.left+b.width&&a.left+a.width>b.left&&a.top<b.top+b.height&&a.top+a.height>b.top;
const motionAllowed = (stage:HTMLElement) => {
  const doc=stage.ownerDocument;
  return !!doc && doc.documentElement.dataset.motion !== "off" &&
    !doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
};

function cloneCard(source:HTMLElement, rect:Rect, base:Rect, plane:HTMLElement) {
  const clone=source.cloneNode(true) as HTMLElement;
  const sourceNodes=[source,...source.querySelectorAll<HTMLElement>("*")];
  const clones=[clone,...clone.querySelectorAll<HTMLElement>("*")];
  // A visual copy is never interactive and must not create active media or duplicate IDs.
  clones.forEach((element,i)=>{
    for (const attr of ["id","name","autofocus","data-node-id","data-motion-key","data-drop-zone","data-drop-edge","aria-modal","role","contenteditable"]) element.removeAttribute(attr);
    if (element.matches("iframe,video,audio")) {
      element.removeAttribute("src");
      element.removeAttribute("srcdoc");
      element.removeAttribute("autoplay");
      element.querySelectorAll("source").forEach(s=>s.removeAttribute("src"));
      element.setAttribute("preload","none");
    }
    element.removeAttribute("tabindex");
  });
  clone.classList.remove("motion-dragging","motion-ghost");
  Object.assign(clone.style,{
    position:"absolute",inset:"auto",left:rect.left-base.left+"px",top:rect.top-base.top+"px",
    width:rect.width+"px",height:rect.height+"px",inlineSize:rect.width+"px",blockSize:rect.height+"px",
    minBlockSize:"0",maxBlockSize:"none",margin:"0",transform:"none",opacity:"1",
    pointerEvents:"none",
  });
  plane.appendChild(clone);
  clones.forEach((element,i)=>{
    const original=sourceNodes[i];
    if (original) { element.scrollTop=original.scrollTop; element.scrollLeft=original.scrollLeft; }
  });
}

type IncomingMount=(request:{element:HTMLElement;scope:string|null;direction:Direction;target:string|null;scrollTop:number}|null)=>void;
function createPinchPreview(stage:HTMLElement,card:HTMLElement|null,direction:Direction,targetScope:string|null,targetId:string|null,mount?:IncomingMount) {
  const doc=stage.ownerDocument;
  if (!motionAllowed(stage) || !doc?.defaultView) return null;
  const viewport=stage.getBoundingClientRect();
  const candidate=direction==="in" ? card?.getBoundingClientRect() : viewport;
  if (!candidate || !visible(candidate,viewport)) return null;
  const base:Rect=candidate;
  // Keep the live layout and scroll position unchanged. Copy only visible cards.
  const cards=Array.from(stage.querySelectorAll<HTMLElement>(cardSelector)).filter(c=>visible(c.getBoundingClientRect(),viewport)).slice(0,80);
  if(direction==="in"&&card&&!cards.includes(card))cards.push(card);
  if (!cards.length) return null;
  const holder=doc.createElement("div"), plane=doc.createElement("div"), incoming=doc.createElement("div");
  const surroundings=direction==="in" ? doc.createElement("div") : null;
  holder.setAttribute("data-motion-ghost","");
  holder.setAttribute("data-card-pinch-preview",direction);
  holder.setAttribute("aria-hidden","true");holder.inert=true;
  holder.className="motion-collapse-exit-clip card-pinch-preview";
  Object.assign(holder.style,{position:"fixed",left:viewport.left+"px",top:viewport.top+"px",
    width:viewport.width+"px",height:viewport.height+"px",overflow:"hidden",pointerEvents:"none"});
  plane.className="grid-view card-pinch-plane";
  plane.setAttribute("data-card-pinch-plane","");
  Object.assign(plane.style,{position:"absolute",display:"block",left:base.left-viewport.left+"px",
    top:base.top-viewport.top+"px",width:base.width+"px",height:base.height+"px",
    margin:"0",padding:"0",transformOrigin:"center center",willChange:"transform, opacity",overflow:direction==="out"?"hidden":"visible",pointerEvents:"none"});
  incoming.className="canvas-scroll card-pinch-incoming";
  incoming.setAttribute("data-card-pinch-incoming","");
  Object.assign(incoming.style,{position:"absolute",inset:"0",overflow:"hidden",margin:"0",opacity:"0",transformOrigin:"center center",willChange:"transform, opacity",pointerEvents:"none"});
  holder.appendChild(incoming);
  if(surroundings){
    surroundings.className="grid-view card-pinch-surroundings";
    Object.assign(surroundings.style,{position:"absolute",display:"block",inset:"0",margin:"0",padding:"0",opacity:"1",pointerEvents:"none"});
    holder.appendChild(surroundings);
  }
  holder.appendChild(plane);
  const host=stage.closest<HTMLElement>("[data-workspace-fullscreen]") || doc.fullscreenElement || doc.body;
  host.appendChild(holder);
  cards.forEach(source=>cloneCard(source,source.getBoundingClientRect(),surroundings&&source!==card?viewport:base,surroundings&&source!==card?surroundings:plane));
  if(mount)stage.setAttribute("data-card-pinch-cover","");
  mount?.({element:incoming,scope:targetScope,direction,target:targetId,scrollTop:stage.scrollTop});
  // Hide only the copied originals (not their layout or event targets).
  cards.forEach(source=>source.setAttribute("data-card-pinch-hidden",""));
  let pose=identity, incomingPose=direction==="in"?childBranchPose(base,viewport,0):identity, progress=0, animations:Animation[]=[], disposed=false, settling=false;
  function paint(next:ZoomPose,p:number){
    pose=next;progress=p;
    const alpha=pinchAlphas(p,direction);
    plane.style.transform=transform(next);plane.style.opacity=String(alpha.outgoing);
    incomingPose=direction==="in"?childBranchPose(base,viewport,p):identity;
    incoming.style.transform=transform(incomingPose);
    incoming.style.opacity=String(alpha.incoming);
    if(surroundings)surroundings.style.opacity=String(alpha.outgoing);
  }
  function showOriginals() { cards.forEach(source=>source.removeAttribute("data-card-pinch-hidden")); }
  function dispose() {
    if (disposed) return;
    disposed=true;animations.forEach(animation=>animation.cancel());showOriginals();stage.removeAttribute("data-card-pinch-cover");mount?.(null);holder.remove();
  }
  return {
    direction, base, viewport,
    targetRect(id:string) {return Array.from(incoming.querySelectorAll<HTMLElement>(cardSelector)).find(c=>c.dataset.nodeId===id)?.getBoundingClientRect();},
    update(next:ZoomPose,p:number) {paint(next,p);},
    showOriginals,
    dispose,
    settle(target:ZoomPose, fade:boolean, done:()=>void) {
      if(disposed)return done();
      if(settling)return;
      settling=true;
      if(!plane.animate||!motionAllowed(stage)){dispose();done();return;}
      const from=pinchAlphas(progress,direction),to=pinchAlphas(fade?1:0);
      const duration=Math.max(80,Math.round(240*(fade?1-progress:progress)));
      const timing:KeyframeAnimationOptions={duration,easing:"cubic-bezier(.2,.7,.2,1)",fill:"forwards"};
      const startFrame={transform:transform(pose),opacity:from.outgoing};
      const finalFrame={transform:transform(target),opacity:to.outgoing};
      // The parent arrives at its aspect-preserving fitted workspace size.
      // Only a completed entry gets the requested half-opacity echo; never
      // on cancellation/return. The children remain fully visible.
      const pulse=fade&&direction==="in";
      const returnFlight=fade&&direction==="out";
      const travelDuration=Math.max(280,Math.min(390,Math.round(240+Math.hypot(target.x-pose.x,target.y-pose.y)*.3)));
      const flightDuration=travelDuration+110;
      const echoFade=1000;
      const fullDuration=duration+echoFade;
      const planeFrames=pulse?[
        {...startFrame,offset:0,easing:"cubic-bezier(.2,.7,.2,1)"},
        {...finalFrame,offset:duration/fullDuration},
        // Two keyframes at the same offset deliberately make the reappearance
        // instantaneous, then fade continuously for exactly one second.
        {...finalFrame,opacity:.5,offset:duration/fullDuration,easing:"ease-out"},
        {...finalFrame,offset:1}
      ]:returnFlight?[
        {...startFrame,offset:0,easing:"cubic-bezier(.25,.55,.3,1)"},
        {...finalFrame,opacity:from.outgoing,offset:travelDuration/flightDuration,easing:"ease-in"},
        {transform:transform({...target,scale:target.scale*.72}),opacity:0,offset:1}
      ]:[startFrame,finalFrame];
      const incomingTarget=direction==="in"?childBranchPose(base,viewport,fade?1:0):identity;
      animations=[
        plane.animate(planeFrames,pulse||returnFlight?{duration:pulse?fullDuration:flightDuration,fill:"forwards",easing:"linear"}:timing),
        incoming.animate([{transform:transform(incomingPose),opacity:from.incoming},{transform:transform(incomingTarget),opacity:to.incoming}],timing),
        ...(surroundings?[surroundings.animate([{opacity:from.outgoing},{opacity:to.outgoing}],timing)]:[])
      ];
      void Promise.allSettled(animations.map(a=>a.finished)).then(()=>{dispose();done();});
    },
  };
}

type Options = {
  enabled: boolean;
  live?: boolean;
  mountIncoming?:IncomingMount;
  nodes: readonly Node[];
  scope: string | null;
  enter: (node: Node) => void;
  leave: (node: Node) => void;
};
type Gesture = {
  ids:number[]; initial:number; current:number; branch:string|null; scope:string|null;
  initialCenter:Point; center:Point; card:HTMLElement|null;
};

/** Own only a deliberate two-finger gesture in a hierarchical card view.
 * Grid previews track movement without changing data until the first release.
 * Slides retain their existing discrete gesture and keyboard/mouse actions. */
export function useCardBranchZoom(surface: RefObject<HTMLElement | null>, options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const checkScope=useRef<()=>void>(()=>{});
  useEffect(() => {
    const canvas=surface.current;
    if (!canvas || !options.enabled) return;
    let gesture:Gesture|null=null;
    let preview:ReturnType<typeof createPinchPreview>=null;
    let blocked=false, owned=false, suppressUntil=0, settleFrame=0;
    const doc=canvas.ownerDocument;
    const win=doc?.defaultView;
    function clearPreview() {
      if (settleFrame) win?.cancelAnimationFrame(settleFrame);
      settleFrame=0;preview?.dispose();preview=null;
      canvas?.removeAttribute?.("data-card-pinch-commit");
    }
    function revert(smooth=true) {
      if (gesture && latest.current.live) suppressUntil=Date.now()+400;
      gesture=null;
      if (!preview) return;
      if (!smooth) {clearPreview();return;}
      const old=preview;
      old.settle(identity,false,()=>{if(preview===old)preview=null;});
    }
    function cardOf(touch: Touch) {
      const target=touch.target as Element|null;
      if (!target?.closest || !canvas?.contains(target) ||
        (target.closest(interactive) && !target.closest(".media-image-preview-trigger,.studio-card-surface"))) return undefined;
      const card=target.closest<HTMLElement>(cardSelector);
      return card && canvas?.contains(card) ? card : null;
    }
    function start(event:TouchEvent) {
      if (event.touches.length<2) {gesture=null;blocked=false;owned=false;suppressUntil=0;clearPreview();return;}
      if (event.touches.length!==2 || blocked) {
        if (owned && event.cancelable) event.preventDefault();
        revert();blocked=true;return;
      }
      clearPreview();
      const [a,b]=Array.from(event.touches);
      const first=cardOf(a),second=cardOf(b);
      if (first===undefined||second===undefined) {blocked=true;return;}
      const branch=first?.dataset.nodeId && first.dataset.nodeId===second?.dataset.nodeId ? first.dataset.nodeId : null;
      const {nodes,scope}=latest.current;
      const target=branch ? nodes.find(node=>node.id===branch&&!node.shortcutTo) : undefined;
      const eligible=target&&nodes.some(node=>node.parentId===target.id);
      if (!eligible&&!scope) return;
      const initial=distance(a,b);
      if(initial<16)return;
      const point=midpoint(a,b);
      owned=true;gesture={ids:[a.identifier,b.identifier],initial,current:initial,branch:eligible?branch:null,scope,card:eligible?first??null:null,initialCenter:point,center:point};
      if(event.cancelable)event.preventDefault();
    }
    function move(event:TouchEvent) {
      if(!gesture){if(owned&&latest.current.live&&event.cancelable)event.preventDefault();return;}
      const s=gesture,touches=Array.from(event.touches),a=touches.find(t=>t.identifier===s.ids[0]),b=touches.find(t=>t.identifier===s.ids[1]);
      if(touches.length!==2||!a||!b||latest.current.scope!==s.scope) {if(event.cancelable)event.preventDefault();revert();blocked=true;return;}
      s.current=distance(a,b);s.center=midpoint(a,b);
      if(event.cancelable)event.preventDefault();
      if(!latest.current.live)return;
      const direction=s.current>s.initial+1 && s.branch ? "in" : s.current<s.initial-1 && s.scope ? "out" : null;
      if(!direction){if(preview){preview.dispose();preview=null;}return;}
      if(preview?.direction!==direction){
        preview?.dispose();
        const targetNode=latest.current.nodes.find(n=>n.id===(direction==="in"?s.branch:s.scope));
        preview=createPinchPreview(canvas!,s.card,direction,direction==="in"?s.branch:targetNode?.parentId??null,targetNode?.id??null,latest.current.mountIncoming);
      }
      if(preview)preview.update(livePinchPose(direction,s.initial,s.current,s.initialCenter,s.center,preview.base,preview.viewport),pinchProgress(direction,s.initial,s.current));
    }
    function commitVisual(direction:Direction,node:Node,action:()=>void) {
      if(!preview || preview.direction!==direction) {clearPreview();action();return;}
      const old=preview, expected=direction==="in"?node.id:node.parentId;
      canvas?.setAttribute("data-card-pinch-commit",expected??"");
      action();
      // React's following layout pass reveals the parent card on return.
      // Settle from the exact last touch geometry, not from an identity frame.
      const visibleTarget=direction==="in"?old.viewport:old.targetRect(node.id);
      const settle=()=>{
        if(preview!==old)return;
        old.showOriginals();
        const target=visibleTarget ??
          Array.from(canvas!.querySelectorAll<HTMLElement>(cardSelector)).find(c=>c.dataset.nodeId===node.id)?.getBoundingClientRect();
        const v=old.viewport;
        const dest=target&&visible(target,v)?target:old.base;
        old.settle(pinchDestination(old.base,dest,direction),true,()=>{if(preview===old){preview=null;canvas?.removeAttribute("data-card-pinch-commit");}});
      };
      if(visibleTarget)settle();
      else if(win) settleFrame=win.requestAnimationFrame(()=>{settleFrame=win.requestAnimationFrame(()=>{settleFrame=0;settle();});});
      else settle();
    }
    function end(event:TouchEvent) {
      const state=gesture;gesture=null;
      if(owned&&latest.current.live&&event.cancelable)event.preventDefault();
      if(!event.touches.length){blocked=false;owned=false;}
      if(!state)return;
      blocked=event.touches.length>0;
      if(event.cancelable)event.preventDefault();
      if(latest.current.live)suppressUntil=Date.now()+400;
      const {nodes,scope,enter,leave}=latest.current;
      if(scope!==state.scope){revert(false);return;}
      const direction=latest.current.live?livePinchDecision(state.initial,state.current):pinchDirection(state.initial,state.current);
      if(direction==="in"&&state.branch){
        const node=nodes.find(n=>n.id===state.branch&&!n.shortcutTo);
        if(node&&nodes.some(n=>n.parentId===node.id)){commitVisual(direction,node,()=>enter(node));return;}
      }else if(direction==="out"&&scope){
        const node=nodes.find(n=>n.id===scope);
        if(node){commitVisual(direction,node,()=>leave(node));return;}
      }
      revert();
    }
    function cancel() {if(gesture&&latest.current.live)suppressUntil=Date.now()+400;revert();blocked=false;owned=false;}
    function interrupt(){if(gesture)cancel();else clearPreview();}
    function click(event:Event) {
      if(latest.current.live&&(gesture||Date.now()<suppressUntil)){event.preventDefault();event.stopImmediatePropagation();}
    }
    function pointer(event:PointerEvent){if(event.pointerType==="mouse"){suppressUntil=0;if(!gesture)clearPreview();}}
    function additionalTouch(event:TouchEvent){if(gesture&&event.touches.length>2){revert();blocked=true;if(event.cancelable)event.preventDefault();}}
    checkScope.current=()=>{if(gesture&&gesture.scope!==latest.current.scope)interrupt();};
    const listenerOptions={capture:true,passive:false};
    canvas.addEventListener("touchstart",start,listenerOptions);
    canvas.addEventListener("touchmove",move,listenerOptions);
    canvas.addEventListener("touchend",end,listenerOptions);
    canvas.addEventListener("touchcancel",cancel,true);
    if(options.live){
      canvas.addEventListener("click",click,true);
      canvas.addEventListener("dblclick",click,true);
      canvas.addEventListener("pointerdown",pointer,true);
      win?.addEventListener("blur",interrupt);win?.addEventListener("resize",interrupt);
      doc?.addEventListener("visibilitychange",interrupt);
      doc?.addEventListener("touchstart",additionalTouch,listenerOptions);
    }
    return ()=>{
      canvas.removeEventListener("touchstart",start,true);canvas.removeEventListener("touchmove",move,true);
      canvas.removeEventListener("touchend",end,true);canvas.removeEventListener("touchcancel",cancel,true);
      if(options.live){
        canvas.removeEventListener("click",click,true);canvas.removeEventListener("dblclick",click,true);
        canvas.removeEventListener("pointerdown",pointer,true);
        win?.removeEventListener("blur",interrupt);win?.removeEventListener("resize",interrupt);
        doc?.removeEventListener("visibilitychange",interrupt);
        doc?.removeEventListener("touchstart",additionalTouch,true);
      }
      checkScope.current=()=>{};clearPreview();
    };
  },[surface,options.enabled,options.live]);
  useEffect(()=>checkScope.current(),[options.scope]);
}
