"use client";
import { useEffect, useRef, type ReactNode } from "react";
import type { StudioAction, StudioFace } from "../../../../domain/trees/card-faces";

const doubleWindow = 300;
const maxTapDuration = 480;

/** Studio actions use one gesture owner, independent of the card's ordinary
 * click/drag handlers. Delay a single tap only long enough to disambiguate it. */
export default function StudioSurface({ settings, label, title = label, action, children, interactiveMedia = false }: {
  settings: StudioFace; label: string; title?: string; interactiveMedia?: boolean; action: (action: StudioAction) => void; children: ReactNode;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const latest = useRef({ settings, action });
  latest.current = { settings, action };
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number; time: number } | null>(null);
  const press = useRef<{ id: number; x: number; y: number; started: number } | null>(null);
  const suppress = useRef(false);
  const touchClick = useRef(false);
  const touchListener = useRef<((event:TouchEvent)=>void)|null>(null);
  const clearPress = () => {
    if (touchListener.current && typeof document !== "undefined") document.removeEventListener("touchstart",touchListener.current,true);
    touchListener.current=null;press.current=null;
  };
  const clearTap = () => { if (pending.current) clearTimeout(pending.current.timer); pending.current = null; };
  const run = (gesture: keyof StudioFace["actions"]) => latest.current.action(latest.current.settings.actions[gesture]);
  const cancel = () => { clearPress(); clearTap(); suppress.current = true; };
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
  useEffect(() => {
    const card = surface.current?.closest(".node-card");
    card?.addEventListener("aghsan-node-drag-start", cancel);
    card?.addEventListener("dragstart", cancel);
    return () => {
      card?.removeEventListener("aghsan-node-drag-start", cancel);
      card?.removeEventListener("dragstart", cancel);
      clearPress(); clearTap();
    };
  }, []);
  const showTitle = settings.enabled && settings.showTitle === true && !!title.trim();
  return <div ref={surface} className={"studio-card-surface" + (interactiveMedia ? " studio-video-surface" : "") + (showTitle ? " studio-titled" : "")}
    role={interactiveMedia ? undefined : "button"} tabIndex={interactiveMedia ? undefined : 0} aria-label={interactiveMedia ? undefined : label}
    onPointerDown={(event) => {
      if (!event.isPrimary) { cancel(); return; }
      if (event.button !== 0) return;
      clearPress();
      suppress.current = false;
      touchClick.current = false;
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, started: Date.now() };
      if (event.pointerType === "touch" && typeof document !== "undefined") {
        touchListener.current=(touch:TouchEvent)=>{if(touch.touches.length>1)cancel();};
        document.addEventListener("touchstart",touchListener.current,{capture:true, passive:true});
      }
    }}
    onPointerMove={(event) => {
      const current = press.current;
      if (current?.id === event.pointerId && Math.hypot(event.clientX - current.x, event.clientY - current.y) >= 8) cancel();
    }}
    onPointerUp={event => {
      const current = press.current;
      clearPress();
      if (current && Date.now() - current.started >= maxTapDuration) {
        clearTap(); suppress.current = true;
      }
      // Touch clicks may be delayed or synthesized differently by a WebView.
      // Pair the actual releases instead; ignore their compatibility clicks.
      if (event.pointerType === "touch" || event.pointerType === "pen") {
        touchClick.current = true;
        if (current?.id === event.pointerId && !suppress.current) registerTap(event);
      }
    }} onPointerCancel={cancel} onPointerLeave={clearPress}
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
      if (!event.repeat) { clearTap(); run(event.ctrlKey || event.metaKey ? "double" : "tap"); }
    }}>
    {showTitle && <bdi className="studio-media-title">{title}</bdi>}
    {children}
  </div>;
}
