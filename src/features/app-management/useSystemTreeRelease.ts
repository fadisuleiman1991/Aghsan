"use client";
import { useEffect, useState } from "react";
import type { SystemTreeKind } from "./system-tree-model";

export function useSystemTreeRelease(kind: SystemTreeKind) {
  const [newCatalog, setNewCatalog] = useState(false);
  useEffect(() => {
    // This view mounts on every open. Compare with the deployed release instead
    // of silently swapping the current tree under unsaved layout changes.
    const request = new AbortController();
    const local = process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID || "development";
    void fetch("/api/release", { cache: "no-store", signal: request.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data: unknown = await response.json();
        const version =
          data && typeof data === "object" && "version" in data ? data.version : undefined;
        if (!request.signal.aborted)
          setNewCatalog(typeof version === "string" && !!version && version !== local);
      })
      .catch(() => {});
    return () => request.abort();
  }, [kind]);
  return newCatalog;
}
