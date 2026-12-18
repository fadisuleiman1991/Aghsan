"use client";
import { useEffect, useRef } from "react";

export const DRAG_BRANCH_HOVER_MS = 850;

/** Toggle at most once per visit; leaving the center re-arms the branch. */
export function useDragBranchHover(
  treeId: string | undefined,
  view: string,
  toggle: (id: string) => void,
) {
  const candidate = useRef<string | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callback = useRef(toggle);
  callback.current = toggle;

  function visit(id: string | null) {
    if (candidate.current === id) return;
    if (timeout.current !== null) clearTimeout(timeout.current);
    timeout.current = null;
    candidate.current = id;
    if (id)
      timeout.current = setTimeout(() => {
        timeout.current = null;
        if (candidate.current === id) callback.current(id);
      }, DRAG_BRANCH_HOVER_MS);
  }

  useEffect(() => () => visit(null), [treeId, view]);
  return visit;
}
