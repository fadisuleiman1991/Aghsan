"use client";
import { useEffect, useRef, useState, type RefObject } from "react";

type Mode = "native" | "viewport" | null;
const markerKey = "__aghsanSlideFullscreen";
const baseKey = "__aghsanSlideFullscreenBase";
let sequence = 0;

type Marker = { token: string; url: string; wrapped: boolean };

function markerOf(state: unknown): Marker | null {
  if (!state || typeof state !== "object" || !Object.hasOwn(state, markerKey)) return null;
  const marker = (state as Record<string, unknown>)[markerKey] as Partial<Marker> | null;
  return marker && typeof marker.token === "string" && typeof marker.url === "string" &&
    typeof marker.wrapped === "boolean" ? marker as Marker : null;
}

function removeMarker(state: Record<string, unknown>, marker: Marker) {
  if (marker.wrapped) return state[baseKey];
  const { [markerKey]: _, ...base } = state;
  return base;
}

/** One transient same-route back step while fullscreen is active. */
export function slideFullscreenHistory(host: Window, onBack: () => void) {
  let owned: Marker | null = null;
  let clearing = false;
  let fallback: ReturnType<typeof setTimeout> | null = null;
  const url = () => host.location.href;
  const isOwned = (marker: Marker | null) =>
    !!marker && marker.url === url() && markerOf(host.history.state)?.token === marker.token;
  const clearWait = () => {
    clearing = false;
    if (fallback !== null) clearTimeout(fallback);
    fallback = null;
  };
  function scrubStale() {
    const marker = markerOf(host.history.state);
    if (!marker || marker.url !== url()) return;
    try {
      host.history.replaceState(removeMarker(host.history.state, marker), "");
    } catch { /* History is not writable in some embeds. */ }
  }
  function handlePop() {
    if (clearing) {
      clearWait();
      return;
    }
    if (owned && !isOwned(owned)) {
      owned = null;
      onBack();
    }
    if (!owned) scrubStale();
  }
  host.addEventListener("popstate", handlePop);
  const orphan = markerOf(host.history.state);
  if (orphan && orphan.url === url()) {
    // Reloading a fullscreen entry does not restore fullscreen. Strip the
    // marker before traversal so a synchronous remount cannot retire it twice.
    scrubStale();
    if (!isOwned(orphan)) requestBack(orphan);
  }
  function enter() {
    if (clearing) return false;
    if (isOwned(owned)) return true;
    owned = null;
    const state = host.history.state;
    const plain = state !== null && typeof state === "object" &&
      Object.getPrototypeOf(state) === Object.prototype;
    const marker: Marker = {
      token: Date.now() + ":" + ++sequence,
      url: url(),
      wrapped: !plain,
    };
    try {
      const next = plain ? { ...state } : { [baseKey]: state };
      Object.defineProperty(next, markerKey, { value: marker, enumerable: true });
      // This synchronous call is made from the fullscreen button gesture.
      host.history.pushState(next, "", marker.url);
      owned = marker;
    } catch { /* Native fullscreen still works without the history API. */ }
    return true;
  }
  function requestBack(marker: Marker) {
    clearing = true;
    // Back is asynchronous. Do not start a second fullscreen entry until it
    // resolves; a failed traversal only scrubs our marker, not someone else's.
    fallback = setTimeout(() => {
      if (isOwned(marker)) scrubStale();
      clearWait();
    }, 750);
    try {
      host.history.back();
    } catch {
      if (isOwned(marker)) scrubStale();
      clearWait();
    }
  }
  function leave() {
    if (clearing || !owned) return;
    const marker = owned;
    owned = null;
    if (isOwned(marker)) requestBack(marker);
  }
  return {
    enter,
    leave,
    dispose() {
      leave();
      host.removeEventListener("popstate", handlePop);
      clearWait();
    },
  };
}

export function useSlideFullscreen(slides: RefObject<HTMLDivElement | null>, active: boolean) {
  const [fullscreen, setFullscreen] = useState<Mode>(null);
  const mode = useRef<Mode>(null);
  const intended = useRef(false);
  const pending = useRef(false);
  const exiting = useRef(false);
  const history = useRef<ReturnType<typeof slideFullscreenHistory> | null>(null);
  function setMode(next: Mode) {
    mode.current = next;
    setFullscreen(next);
  }
  function leave(releaseHistory = true) {
    intended.current = false;
    if (exiting.current) return;
    if (typeof document !== "undefined" && document.fullscreenElement &&
        document.fullscreenElement === slides.current) {
      exiting.current = true;
      void document.exitFullscreen().then(() => {
        setMode(null);
        if (releaseHistory) history.current?.leave();
      }).catch(() => {
        if (document.fullscreenElement && document.fullscreenElement === slides.current) {
          // On denial, the browser is still fullscreen. Keep the control and
          // its same-route entry available instead of changing pages.
          intended.current = true;
          setMode("native");
        }
      }).finally(() => { exiting.current = false; });
      return;
    }
    setMode(null);
    if (releaseHistory) history.current?.leave();
  }
  useEffect(() => {
    if (typeof window !== "undefined" && window.location &&
        typeof window.history?.pushState === "function" &&
        typeof window.history?.back === "function") {
      history.current = slideFullscreenHistory(window, () => leave(false));
      return () => {
        history.current?.dispose();
        history.current = null;
      };
    }
  }, []);
  useEffect(() => {
    if (!active) {
      leave();
      return;
    }
    function syncFullscreen() {
      if (slides.current && document.fullscreenElement === slides.current) {
        if (intended.current) setMode("native");
        else void document.exitFullscreen().catch(() => {});
      } else if (mode.current === "native") {
        intended.current = false;
        setMode(null);
        // Browser Escape may already be carrying out same-route Back.
        // Let popstate consume our marker before requesting any traversal.
        timer = setTimeout(() => { if (!intended.current) history.current?.leave(); }, 0);
      }
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, [active, slides]);
  async function toggleFullscreen() {
    const target = slides.current;
    if (!target || pending.current || exiting.current) return;
    if (mode.current || document.fullscreenElement === target) {
      leave();
      return;
    }
    if (history.current && !history.current.enter()) return;
    intended.current = true;
    if (!document.fullscreenEnabled || !target.requestFullscreen) {
      setMode("viewport");
      return;
    }
    pending.current = true;
    try {
      await target.requestFullscreen();
      if (intended.current && slides.current === target && document.fullscreenElement === target)
        setMode("native");
      else if (document.fullscreenElement === target)
        await document.exitFullscreen();
      else if (intended.current) leave();
    } catch {
      if (intended.current && slides.current === target) setMode("viewport");
    } finally {
      pending.current = false;
    }
  }
  return { fullscreen, toggleFullscreen, exitFullscreen: () => leave() };
}
