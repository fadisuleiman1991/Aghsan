"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { replaceTreeAddress, validTreeAddressId } from "./tree-address";
import { propertySourceId } from "../../domain/properties/property-tree";
import { metaTreeId } from "../../domain/meta/meta-tree";

export type TreeVisitLocation = {
  view: "tree" | "table" | "grid" | "slides";
  scope: string | null;
  selected?: string | null;
  slide: number;
  expanded?: string[];
};
// Browser history is presentation-only and bounded; no tree data or search text.
export function treeVisitLocation(value: unknown): TreeVisitLocation {
  const p = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const id = (v: unknown) => typeof v === "string" && v.length <= 256 ? v : null;
  return {
    view: p.view === "table" || p.view === "grid" || p.view === "slides" ? p.view : "tree",
    scope: id(p.scope),
    selected: p.selected === undefined ? undefined : id(p.selected),
    slide: typeof p.slide === "number" && Number.isSafeInteger(p.slide) && p.slide >= 0 ? p.slide : 0,
    ...(Array.isArray(p.expanded) && p.expanded.length <= 256 ? {expanded: p.expanded.map(id).filter((v): v is string => !!v)} : {}),
  };
}
function samePlace(a?: TreeVisitLocation,b?: TreeVisitLocation) {
  return a?.view === b?.view && a?.scope === b?.scope && (a?.selected ?? null) === (b?.selected ?? null) && a?.slide === b?.slide;
}
type Visit = { session: string; index: number; id: string; location?: TreeVisitLocation };
type Candidate = {id:string; location?:TreeVisitLocation; push:boolean};
type Result = "opened" | "unavailable" | "error" | "cancelled";
const visitKey = "__aghsanTreeVisit";
let sequence = 0;
const sessionId = () => Date.now() + ":" + ++sequence;
const transient = (state: any) => !!(state?.__aghsanMobileSidebar || state?.__aghsanWorkspaceFullscreen || state?.__aghsanPropertyWorkspace);
// Private generated destinations use history state only, never shareable URLs.
const ordinary = (id: string | null): id is string => validTreeAddressId(id) && !id.startsWith("system-");

export function useWorkspaceTreeLink({
  treeId,
  ready,
  viewerId,
  openLinkedTree,
  openHistoryTree,
  location,
  restoreLocation,
}: {
  treeId: string | null;
  ready: boolean;
  viewerId: string | null;
  openLinkedTree: (id: string) => Promise<"opened" | "unavailable" | "error">;
  openHistoryTree?: (id: string, location?:TreeVisitLocation) => Promise<Result>;
  location?: TreeVisitLocation;
  restoreLocation?: (id:string, location:TreeVisitLocation) => void;
}) {
  const incoming = useRef<string | null | undefined>(undefined);
  const desired = useRef<string | null | undefined>(undefined);
  const hadTree = useRef(false);
  const attemptedViewer = useRef<string | null | undefined>(undefined);
  const [unavailable, setUnavailable] = useState(false);
  const session = useRef(sessionId());
  const current = useRef<Visit | null>(null);
  const pending = useRef<Visit | null>(null);
  const deferred = useRef(false);
  const deferredVisits = useRef<Candidate[]>([]);
  const explicit = useRef<string | null>(null);
  const maxIndex = useRef(0);
  const [revision, revise] = useState(0);
  function markLocation(id:string) { explicit.current=id; revise(n=>n+1); }
  const previousViewer = useRef(viewerId);
  const latest = useRef({ ready, viewerId, openHistoryTree, location, restoreLocation });
  latest.current = { ready, viewerId, openHistoryTree, location, restoreLocation };

  function eligible(id: string | null): id is string {
    return ordinary(id) || (!!latest.current.viewerId && !!id && (id === metaTreeId(latest.current.viewerId) ||
      /^system-(interface|operations|tests|code|permissions|users)$/.test(id) ||
      (!!propertySourceId(id) && /^[a-zA-Z0-9_-]{1,256}$/.test(id))));
  }
  function address(url: URL, id: string) {
    if (ordinary(id)) url.searchParams.set("tree", id);
    else url.searchParams.delete("tree");
  }
  function marker(): Visit | null {
    const value = window.history.state?.[visitKey];
    return value?.session === session.current && eligible(value.id) &&
      Number.isSafeInteger(value.index) && value.index >= 0 ? value : null;
  }
  function record(id: string, push: boolean, location?:TreeVisitLocation) {
    const next = { session: session.current, index: push && current.current ? current.current.index + 1 : current.current?.index ?? 0, id, ...(location ? {location} : {}) };
    const state = { ...window.history.state, [visitKey]: next };
    const url = new URL(window.location.href);
    address(url, id);
    try {
      if (push && typeof window.history.pushState === "function") window.history.pushState(state, "", url);
      else window.history.replaceState(state, "", url);
      current.current = next;
      if(push) maxIndex.current=next.index;
    } catch { replaceTreeAddress(window, ordinary(id) ? id : null); }
  }
  function sync() {
    if (desired.current === undefined || !window.history || !window.location?.href) return;
    const id = desired.current;
    const intended = explicit.current === id;
    explicit.current = null;
    const loc = latest.current.location;
    const temporary = transient(window.history.state);
    if (temporary) deferred.current = true;
    else if (deferred.current) {
      deferred.current = false;
      for(const visit of deferredVisits.current) record(visit.id,visit.push,visit.location);
      deferredVisits.current=[];
    }
    if (!eligible(id) || !latest.current.openHistoryTree) {
      if(!temporary) replaceTreeAddress(window, ordinary(id) ? id : null);
      return;
    }
    if (pending.current) return;
    const before = deferredVisits.current.at(-1) ?? current.current;
    const push = !!before && (before.id !== id || intended && !samePlace(before.location,loc));
    if(before?.id === id && JSON.stringify(before.location)===JSON.stringify(loc)) return;
    if (temporary) {
      const visits=deferredVisits.current;
      if (!push && visits.at(-1)?.id===id) visits[visits.length-1]={id,location:loc,push:visits[visits.length-1].push};
      else visits.push({id,location:loc,push});
    } else record(id,push,loc);
  }
  function restore(visit: Visit) {
    const actual = marker();
    if (actual && actual.index !== visit.index && typeof window.history.go === "function") {
      try { window.history.go(visit.index - actual.index); return; } catch { /* read-only embed */ }
    }
    if (!transient(window.history.state)) {
      try {
        const url = new URL(window.location.href);
        address(url, visit.id);
        window.history.replaceState({ ...window.history.state, [visitKey]: visit }, "", url);
      } catch { /* read-only embed */ }
    }
  }
  useEffect(() => {
    function onPop() {
      if (!window.history || transient(window.history.state)) return;
      if (deferred.current) { sync(); return; }
      const target = marker(), old = current.current;
      if (pending.current) return;
      if (!old || !target || !eligible(desired.current ?? null) || !latest.current.openHistoryTree) { sync(); return; }
      if (target.index === old.index) { sync(); return; }
      if (!latest.current.ready) { restore(old); return; }
      pending.current = target;
      const owner = latest.current.viewerId;
      void latest.current.openHistoryTree(target.id,target.location).then(result => {
        if (pending.current !== target || owner !== latest.current.viewerId) return;
        pending.current = null;
        if (result === "opened") {
          current.current = target;
          desired.current = target.id;
          if(target.location) latest.current.restoreLocation?.(target.id,target.location);
          restore(target);
        } else if(result === "unavailable" && typeof window.history.go === "function" &&
          ((target.index < old.index && target.index > 0) || (target.index > old.index && target.index < maxIndex.current))) {
          // Skip revoked/deleted trees without falling outside this session.
          window.history.go(target.index < old.index ? -1 : 1);
        } else {
          current.current = old;
          desired.current = old.id;
          restore(old);
        }
      }, () => {
        if (pending.current !== target) return;
        pending.current = null;
        current.current = old;
        desired.current = old.id;
        restore(old);
      });
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    if (previousViewer.current !== viewerId) {
      previousViewer.current = viewerId;
      session.current = sessionId();
      current.current = null;
      pending.current = null;
      explicit.current=null;deferredVisits.current=[];deferred.current=false;maxIndex.current=0;
    }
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
  }, [treeId, viewerId, JSON.stringify(location), revision]);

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
    session.current = sessionId();
    current.current = null;
    pending.current = null;
    explicit.current=null;deferredVisits.current=[];deferred.current=false;maxIndex.current=0;
    setUnavailable(false);
    sync();
  }
  return { unavailable, clear, markLocation };
}
