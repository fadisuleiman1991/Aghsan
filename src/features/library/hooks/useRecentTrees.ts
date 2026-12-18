"use client";
import { useEffect, useRef, useState } from "react";
import { normalizeRecentTreeIds, recordRecentTree } from "../recent-trees";

const none: string[] = [];

/** Only identifiers for successfully opened ordinary trees, scoped to this device and account. */
export function useRecentTrees(viewer: string | null, treeId: string | null) {
  const key = "aghsan-recent-trees:" + (viewer ?? "guest");
  const [recents, setRecents] = useState<{ key: string; ids: string[] }>();
  const last = useRef<typeof recents>(undefined);
  useEffect(() => {
    let ids = last.current?.key === key ? last.current.ids : none;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) ids = normalizeRecentTreeIds(JSON.parse(raw));
    } catch {
      /* use the current session on a device with unavailable storage */
    }
    if (treeId) {
      ids = recordRecentTree(ids, treeId);
      try {
        localStorage.setItem(key, JSON.stringify(ids));
      } catch {}
    }
    const next = { key, ids };
    last.current = next;
    setRecents(next);
  }, [key, treeId]);
  return recents?.key === key ? recents.ids : none;
}
