"use client";
import { useEffect, useRef, useState, type RefObject } from "react";

import { transientBackStep } from "../../../shared/navigation/transientBackStep";

type Mode = "native" | "viewport" | null;
const historyKeys = {
  markerKey: "__aghsanWorkspaceFullscreen",
  baseKey: "__aghsanWorkspaceFullscreenBase",
};

export function useViewFullscreen(
  surface: RefObject<HTMLElement | null>,
  presentation: "browser" | "app" = "browser",
) {
  const [fullscreen, setFullscreen] = useState<Mode>(null);
  const mode = useRef<Mode>(null);
  const intended = useRef(false);
  const pending = useRef(false);
  const exiting = useRef(false);
  const history = useRef<ReturnType<typeof transientBackStep> | null>(null);
  function setMode(next: Mode) {
    mode.current = next;
    setFullscreen(next);
  }
  function leave(releaseHistory = true) {
    intended.current = false;
    if (exiting.current) return;
    if (
      typeof document !== "undefined" &&
      document.fullscreenElement &&
      document.fullscreenElement === surface.current
    ) {
      exiting.current = true;
      void document
        .exitFullscreen()
        .then(() => {
          setMode(null);
          if (releaseHistory) history.current?.leave();
        })
        .catch(() => {
          if (document.fullscreenElement && document.fullscreenElement === surface.current) {
            // On denial, the browser is still fullscreen. Keep the control and
            // its same-route entry available instead of changing pages.
            intended.current = true;
            setMode("native");
          }
        })
        .finally(() => {
          exiting.current = false;
        });
      return;
    }
    setMode(null);
    if (releaseHistory) history.current?.leave();
  }
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.location &&
      typeof window.history?.pushState === "function" &&
      typeof window.history?.back === "function"
    ) {
      history.current = transientBackStep(window, historyKeys, () => leave(false));
      return () => {
        intended.current = false;
        history.current?.dispose();
        history.current = null;
      };
    }
  }, []);
  useEffect(() => {
    function syncFullscreen() {
      if (surface.current && document.fullscreenElement === surface.current) {
        if (intended.current) setMode("native");
        else void document.exitFullscreen().catch(() => {});
      } else if (mode.current === "native") {
        intended.current = false;
        setMode(null);
        // Browser Escape may already be carrying out same-route Back.
        // Let popstate consume our marker before requesting any traversal.
        timer = setTimeout(() => {
          if (!intended.current) history.current?.leave();
        }, 0);
      }
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, [surface]);
  async function toggleFullscreen() {
    const target = surface.current;
    if (!target || pending.current || exiting.current) return;
    if (mode.current || document.fullscreenElement === target) {
      leave();
      return;
    }
    if (history.current && !history.current.enter()) return;
    intended.current = true;
    if (presentation === "app" || !document.fullscreenEnabled || !target.requestFullscreen) {
      setMode("viewport");
      return;
    }
    pending.current = true;
    try {
      await target.requestFullscreen();
      if (intended.current && surface.current === target && document.fullscreenElement === target)
        setMode("native");
      else if (document.fullscreenElement === target) await document.exitFullscreen();
      else if (intended.current) leave();
    } catch {
      if (intended.current && surface.current === target) setMode("viewport");
    } finally {
      pending.current = false;
    }
  }
  return { fullscreen, toggleFullscreen, exitFullscreen: () => leave() };
}
