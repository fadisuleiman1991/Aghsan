"use client";
import { useMemo } from "react";
import type { Tree } from "../../../domain/trees/model";
import { useSavedState, useSettings } from "../../preferences/settings-store";

const none: string[] = [];

/** Store only IDs in the signed-in user's preferences, never in the shared tree. */
export function useNodeFavorites(tree: Tree | null, viewerId: string | null) {
  const settings = useSettings();
  const ready = settings.ready && settings.owner === viewerId;
  const [values, setValues] = useSavedState<string[]>(
    "tree:" + (tree?.id || "none") + ":favorites",
    none,
  );
  const ids = useMemo(
    () => new Set(ready && Array.isArray(values) ? values : none),
    [ready, values],
  );
  return {
    ready: ready && !!tree,
    ids,
    setMany(ids: ReadonlySet<string>, favorite: boolean) {
      if (!ready || !tree) return false;
      const keys = tree.nodes.filter((node) => ids.has(node.id)).map((node) => node.id);
      if (!keys.length) return false;
      setValues((stored) => {
        const next = new Set(Array.isArray(stored) ? stored : none);
        for (const id of keys) {
          if (favorite) next.add(id);
          else next.delete(id);
        }
        return [...next];
      });
      return true;
    },
    toggle(id: string) {
      if (!ready || !tree?.nodes.some((n) => n.id === id)) return;
      setValues((stored) => {
        const next = new Set(Array.isArray(stored) ? stored : none);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return [...next];
      });
    },
  };
}
