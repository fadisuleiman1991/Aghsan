"use client";
import { useEffect, useRef, useState } from "react";
import { transientBackStep } from "../../shared/navigation/transientBackStep";

/** Property workspaces are transient even though they fill the whole screen.
 * Back goes through the same save/draft/discard decision as the header arrow. */
export function usePropertyBack(active: boolean, onBack: () => void) {
  const step = useRef<ReturnType<typeof transientBackStep> | null>(null);
  const latest = useRef({ active, onBack });
  latest.current = { active, onBack };
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (typeof window === "undefined" || !window.location ||
        typeof window.history?.pushState !== "function" ||
        typeof window.history?.back !== "function") return;
    const history = transientBackStep(window,{
      markerKey:"__aghsanPropertyWorkspace",
      baseKey:"__aghsanPropertyWorkspaceBase",
    },()=>{
      if (latest.current.active) latest.current.onBack();
      // A canceled/dirty return, or return to an earlier property tree,
      // needs another Back step. Reconcile only after React renders.
      refresh(n=>n+1);
    });
    step.current = history;
    const reconcile = () => refresh(n=>n+1);
    window.addEventListener("popstate",reconcile);
    return () => {
      window.removeEventListener("popstate",reconcile);
      history.dispose();
      step.current=null;
    };
  },[]);
  useEffect(() => {
    if (!step.current) return;
    const state=window.history.state;
    // The drawer/fullscreen owns the top entry. Let it retire first.
    if (state?.__aghsanMobileSidebar || state?.__aghsanWorkspaceFullscreen) return;
    if (active) step.current.enter();
    else step.current.leave();
  },[active,revision]);
}
