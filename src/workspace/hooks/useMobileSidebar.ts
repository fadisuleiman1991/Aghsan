"use client";
import { useEffect, useRef, useState, type SetStateAction } from "react";
import { transientBackStep } from "../../shared/navigation/transientBackStep";
import { desktopWorkspaceMediaQuery } from "./useDesktopWorkspace";

export function useMobileSidebar() {
  const [sidebar, setOpen] = useState(false);
  const isOpen = useRef(false);
  const backStep = useRef<ReturnType<typeof transientBackStep> | null>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !window.location ||
      typeof window.history?.pushState !== "function" ||
      typeof window.history?.back !== "function"
    )
      return;
    const step = transientBackStep(
      window,
      {
        markerKey: "__aghsanMobileSidebar",
        baseKey: "__aghsanMobileSidebarBase",
      },
      () => {
        isOpen.current = false;
        setOpen(false);
      },
    );
    backStep.current = step;
    const desktop = window.matchMedia?.(desktopWorkspaceMediaQuery);
    function resetOnDesktop(event: MediaQueryListEvent) {
      if (!event.matches || !isOpen.current) return;
      isOpen.current = false;
      setOpen(false);
      step.leave();
    }
    desktop?.addEventListener?.("change", resetOnDesktop);
    return () => {
      desktop?.removeEventListener?.("change", resetOnDesktop);
      step.dispose();
      backStep.current = null;
    };
  }, []);

  function setSidebar(value: SetStateAction<boolean>) {
    const next = typeof value === "function" ? value(isOpen.current) : value;
    if (next === isOpen.current) return;
    if (next && backStep.current && !backStep.current.enter()) return;
    isOpen.current = next;
    setOpen(next);
    if (!next) backStep.current?.leave();
  }
  return [sidebar, setSidebar] as const;
}
