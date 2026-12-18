"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

type Navigate = (action: () => void) => void;

export function useSystemTreeNavigation(
  dirty: boolean,
  navigationGuard?: RefObject<Navigate | null>,
) {
  const [leave, setLeave] = useState(false);
  const pendingNavigation = useRef<(() => void) | null>(null);
  const leaveFor = useCallback(
    (action: () => void) => {
      if (!dirty) {
        action();
        return;
      }
      pendingNavigation.current = action;
      setLeave(true);
    },
    [dirty],
  );
  function cancelNavigation() {
    pendingNavigation.current = null;
    setLeave(false);
  }
  function finishNavigation() {
    const action = pendingNavigation.current;
    cancelNavigation();
    action?.();
  }
  useEffect(() => {
    if (!navigationGuard) return;
    navigationGuard.current = leaveFor;
    return () => {
      navigationGuard.current = null;
    };
  }, [navigationGuard, leaveFor]);
  return { leave, leaveFor, cancelNavigation, finishNavigation };
}
