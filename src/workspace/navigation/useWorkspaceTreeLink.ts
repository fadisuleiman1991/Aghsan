"use client";
import { useEffect, useRef, useState } from "react";
import { replaceTreeAddress, validTreeAddressId } from "./tree-address";

export function useWorkspaceTreeLink({
  treeId,
  ready,
  viewerId,
  openLinkedTree,
}: {
  treeId: string | null;
  ready: boolean;
  viewerId: string | null;
  openLinkedTree: (id: string) => Promise<"opened" | "unavailable" | "error">;
}) {
  const incoming = useRef<string | null | undefined>(undefined);
  const desired = useRef<string | null | undefined>(undefined);
  const hadTree = useRef(false);
  const attemptedViewer = useRef<string | null | undefined>(undefined);
  const [unavailable, setUnavailable] = useState(false);

  function sync() {
    if (desired.current !== undefined) replaceTreeAddress(window, desired.current);
  }
  useEffect(() => {
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useEffect(() => {
    if (treeId) {
      hadTree.current = true;
      incoming.current = null;
      desired.current = treeId;
      setUnavailable(false);
      sync();
    } else if (hadTree.current) {
      hadTree.current = false;
      desired.current = null;
      sync();
    }
  }, [treeId]);

  useEffect(() => {
    if (!ready || treeId || !window.location?.href) return;
    if (incoming.current === undefined) {
      const candidate = new URL(window.location.href).searchParams.get("tree");
      if (candidate !== null && !validTreeAddressId(candidate)) {
        incoming.current = null;
        setUnavailable(true);
      } else {
        incoming.current = candidate;
      }
    }
    const id = incoming.current;
    if (!id || attemptedViewer.current === viewerId) return;
    attemptedViewer.current = viewerId;
    void openLinkedTree(id).then((result) => {
      if (incoming.current === id && attemptedViewer.current === viewerId)
        setUnavailable(result === "unavailable");
    });
  }, [ready, viewerId, treeId, openLinkedTree]);

  function clear() {
    incoming.current = null;
    desired.current = null;
    setUnavailable(false);
    sync();
  }
  return { unavailable, clear };
}
