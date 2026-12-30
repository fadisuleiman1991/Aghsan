"use client";
import {useEffect, type RefObject} from "react";
import {isForeignDialogTarget} from "../../../shared/ui/dialog-event-boundary";

type Point = Pick<Touch,"clientX"|"clientY">;
const distance=(a:Point,b:Point)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
const midpoint=(a:Point,b:Point)=>({clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});
export function tablePinchScale(initialScale:number,initialDistance:number,currentDistance:number) {
  if(initialDistance<12||!Number.isFinite(currentDistance))return initialScale;
  return Math.max(.1, Math.min(1, initialScale*currentDistance/initialDistance));
}
/** Logical table widths must never include temporary presentation zoom. */
export function tablePresentationScale(table:Element|null|undefined) {
  return Number((table as HTMLElement|null)?.dataset?.tableZoom)||1;
}

/** Keep zoom on the actual table only; CSS zoom scales layout and fonts,
 * unlike a transform that would leave the scroll region and sticky cells behind.
 * Pointer/touch updates never set React state or change saved column sizes. */
export function useTablePinchZoom(ref:RefObject<HTMLTableElement|null>,enabled:boolean,treeId?:string) {
  useEffect(()=>{
    const table=ref.current,wrap=table?.parentElement,doc=table?.ownerDocument;
    if(!enabled||!table||!wrap||!doc?.defaultView)return;
    const win=doc.defaultView;
    const scroll=wrap.closest<HTMLElement>(".canvas-scroll")??wrap;
    // At 10% even a very small tree can occupy only a few pixels.
    // Keep the entire table viewport available to pinch back to 100%.
    scroll.dataset.tablePinchSurface="true";
    let scale=1,frame=0,suppressUntil=0,ownedTouch=false,primary:{id:number;target:EventTarget|null}|null=null;
    let pinch:{ids:number[];distance:number;scale:number;center:Point}|null=null;
    let pending:{scale:number;center:Point}|null=null;
    const paint=()=>{
      frame=0;if(!pending)return;
      const next=pending;pending=null;
      const rect=table.getBoundingClientRect();
      const rtl=win.getComputedStyle(table).direction==="rtl";
      const dx=next.center.clientX-(rtl?rect.right:rect.left);
      const dy=next.center.clientY-rect.top;
      const change=next.scale/scale-1;
      scale=next.scale;
      table.dataset.tableZoom=String(scale);
      table.style.zoom=String(scale);
      scroll.scrollLeft+=dx*change;
      scroll.scrollTop+=dy*change;
    };
    const pointerDown=(e:PointerEvent)=>{
      if(e.pointerType!=="touch"||isForeignDialogTarget(e.target,scroll))return;
      if(e.isPrimary){primary={id:e.pointerId,target:e.target};suppressUntil=0;}
      else if(primary){
        // Cancel a resize/header grip armed by the first finger before it
        // can commit on pointerup. Row touch pickup cancels on second touch.
        primary.target?.dispatchEvent(new win.PointerEvent("pointercancel",{pointerId:primary.id,pointerType:"touch",isPrimary:true,bubbles:true}));
      }
    };
    const cancelPointer=(e:PointerEvent)=>{if(primary?.id===e.pointerId)primary=null;};
    const start=(e:TouchEvent)=>{
      if(e.touches.length<2)return;
      if(e.touches.length!==2){pinch=null;if(ownedTouch&&e.cancelable)e.preventDefault();return;}
      const [a,b]=Array.from(e.touches);
      if(!scroll.contains(a.target as Node)||!scroll.contains(b.target as Node)||
        isForeignDialogTarget(a.target,scroll)||isForeignDialogTarget(b.target,scroll))return;
      ownedTouch=true;
      pinch={ids:[a.identifier,b.identifier],distance:distance(a,b),scale,center:midpoint(a,b)};
      suppressUntil=win.performance.now()+700;
      if(e.cancelable)e.preventDefault();
    };
    const move=(e:TouchEvent)=>{
      if(!ownedTouch)return;
      if(e.cancelable)e.preventDefault();
      if(!pinch)return;
      const touches=Array.from(e.touches);
      const a=touches.find(t=>t.identifier===pinch!.ids[0]),b=touches.find(t=>t.identifier===pinch!.ids[1]);
      if(!a||!b)return;
      if(e.cancelable)e.preventDefault();
      pending={scale:tablePinchScale(pinch.scale,pinch.distance,distance(a,b)),center:pinch.center};
      if(!frame)frame=win.requestAnimationFrame(paint);
      suppressUntil=win.performance.now()+700;
    };
    const end=(e:TouchEvent)=>{
      if(!ownedTouch)return;
      if(e.cancelable)e.preventDefault();
      if(e.touches.length<2){
        if(frame){win.cancelAnimationFrame(frame);frame=0;paint();}
        pinch=null;suppressUntil=win.performance.now()+700;
        if(e.touches.length===0)ownedTouch=false;
      }
    };
    const click=(e:MouseEvent)=>{
      if(e.detail!==0&&win.performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}
    };
    scroll.addEventListener("pointerdown",pointerDown,true);
    scroll.addEventListener("pointerup",cancelPointer,true);
    scroll.addEventListener("pointercancel",cancelPointer,true);
    scroll.addEventListener("touchstart",start,{capture:true,passive:false});
    doc.addEventListener("touchmove",move,{capture:true,passive:false});
    doc.addEventListener("touchend",end,{capture:true,passive:false});
    doc.addEventListener("touchcancel",end,{capture:true,passive:false});
    scroll.addEventListener("click",click,true);
    return ()=>{
      if(frame)win.cancelAnimationFrame(frame);
      scroll.removeEventListener("pointerdown",pointerDown,true);
      scroll.removeEventListener("pointerup",cancelPointer,true);
      scroll.removeEventListener("pointercancel",cancelPointer,true);
      scroll.removeEventListener("touchstart",start,true);
      doc.removeEventListener("touchmove",move,true);
      doc.removeEventListener("touchend",end,true);
      doc.removeEventListener("touchcancel",end,true);
      scroll.removeEventListener("click",click,true);
      delete scroll.dataset.tablePinchSurface;
      table.style.removeProperty("zoom");delete table.dataset.tableZoom;
    };
  },[ref,enabled,treeId]);
}
