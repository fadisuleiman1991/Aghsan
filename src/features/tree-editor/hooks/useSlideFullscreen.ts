"use client";
import { useEffect, useRef, useState, type RefObject } from "react";

import { transientBackStep } from "../../../shared/navigation/transientBackStep";

type Mode = "native" | "viewport" | null;
function slideFullscreenHistory(host: Window, onBack: () => void) {
  return transientBackStep(host, {
    markerKey: "__aghsanSlideFullscreen",
    baseKey: "__aghsanSlideFullscreenBase",
  }, onBack);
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
