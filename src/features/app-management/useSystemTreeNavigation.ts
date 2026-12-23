"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import type { SystemTreeKind } from "./system-tree-model";
import type { SystemTreeDestination } from "./system-tree-options";

type Navigate = (action: () => void) => void;

/** Close the transient mobile library drawer before changing advanced workspace.
 * The desktop library collapse preference is separate and stays untouched.
 */
export function openSystemTreeDestination(
  kind: SystemTreeDestination,
  current: SystemTreeKind | null,
  closeSidebar: () => void,
  closeModal: () => void,
  inLibrary: Navigate,
  openMetaTree: () => void,
  setSystemTree: (kind: SystemTreeKind) => void,
  openProperties?: () => void,
) {
  closeSidebar();
  closeModal();
  if (kind === current) return;
  inLibrary(() => {
    if (kind === "library") openMetaTree();
    else if (kind === "properties") openProperties?.();
    else setSystemTree(kind);
  });
}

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
