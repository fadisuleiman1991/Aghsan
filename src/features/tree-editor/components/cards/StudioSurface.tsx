"use client";
import { useEffect, useRef, type ReactNode } from "react";
import type { StudioAction, StudioFace } from "../../../../domain/trees/card-faces";

const doubleWindow = 300;
const holdDelay = 480;

/** Studio actions use one gesture owner, independent of the card's ordinary
 * click/drag handlers. Delay a single tap only long enough to disambiguate it. */
export default function StudioSurface({ settings, label, action, children }: {
  settings: StudioFace; label: string; action: (action: StudioAction) => void; children: ReactNode;
}) {
  const latest = useRef({ settings, action });
  latest.current = { settings, action };
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number; time: number } | null>(null);
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppress = useRef(false);
  const touchClick = useRef(false);
  const touchListener = useRef<((event:TouchEvent)=>void)|null>(null);
  const clearHold = () => {
    if (hold.current !== null) clearTimeout(hold.current);
    if (touchListener.current && typeof document !== "undefined") document.removeEventListener("touchstart",touchListener.current,true);
    touchListener.current=null;hold.current=null;press.current=null;
  };
  const clearTap = () => { if (pending.current) clearTimeout(pending.current.timer); pending.current = null; };
  const run = (gesture: keyof StudioFace["actions"]) => latest.current.action(latest.current.settings.actions[gesture]);
  const cancel = () => { clearHold(); clearTap(); suppress.current = true; };
  const registerTap = (point: { clientX: number; clientY: number; timeStamp: number }) => {
    const previous = pending.current;
    if (previous && point.timeStamp - previous.time <= doubleWindow &&
      Math.hypot(point.clientX - previous.x, point.clientY - previous.y) <= 24) {
      clearTap(); run("double"); return;
    }
    if (previous) { clearTap(); run("tap"); }
    pending.current = {
      x: point.clientX, y: point.clientY, time: point.timeStamp,
      timer: setTimeout(() => { pending.current = null; run("tap"); }, doubleWindow),
    };
  };
  useEffect(() => () => { clearHold(); clearTap(); }, []);
  return <div className="studio-card-surface" role="button" tabIndex={0} aria-label={label}
    onPointerDown={(event) => {
      if (!event.isPrimary) { cancel(); return; }
      if (event.button !== 0) return;
      clearHold();
      suppress.current = false;
      touchClick.current = false;
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      if (event.pointerType === "touch" && typeof document !== "undefined") {
        touchListener.current=(touch:TouchEvent)=>{if(touch.touches.length>1)cancel();};
        document.addEventListener("touchstart",touchListener.current,{capture:true, passive:true});
      }
      hold.current = setTimeout(() => {
        if (!press.current) return;
        clearHold(); clearTap(); suppress.current = true; run("hold");
      }, holdDelay);
    }}
    onPointerMove={(event) => {
      const current = press.current;
      if (current?.id === event.pointerId && Math.hypot(event.clientX - current.x, event.clientY - current.y) >= 8) cancel();
    }}
    onPointerUp={event => {
      const current = press.current;
      clearHold();
      // Touch clicks may be delayed or synthesized differently by a WebView.
      // Pair the actual releases instead; ignore their compatibility clicks.
      if (event.pointerType === "touch" || event.pointerType === "pen") {
        touchClick.current = true;
        if (current?.id === event.pointerId && !suppress.current) registerTap(event);
      }
    }} onPointerCancel={cancel} onPointerLeave={clearHold}
    onTouchStart={event => { if (event.touches.length > 1) cancel(); }}
    onContextMenu={event => event.preventDefault()}
    onClick={event => {
      event.stopPropagation();
      if (touchClick.current) return;
      if (suppress.current) { suppress.current = false; return; }
      if (event.detail === 0) { clearTap(); run("tap"); return; }
      registerTap(event);
    }}
    onDoubleClick={event => { event.stopPropagation(); event.preventDefault(); }}
    onKeyDown={event => {
      if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
      event.stopPropagation(); event.preventDefault();
      if (!event.repeat) { clearTap(); run(event.shiftKey ? "hold" : event.ctrlKey || event.metaKey ? "double" : "tap"); }
    }}>
    {children}
  </div>;
}
