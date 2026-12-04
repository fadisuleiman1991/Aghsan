"use client";
import { useSavedState } from "../../settings-store";
import { useEffect, useState } from "react";
import {
  columnRegions,
  moveColumn,
  normalizeColumns,
  toggleColumn,
} from "../../lib/table-columns";
import type { TableColumns } from "../../lib/table-columns";

export function useTableColumns(keys: string[], identity: string) {
  const [mobile, setMobile] = useState(false);
  const treeId = identity.slice(identity.indexOf(":") + 1);
  const [saved, setSaved] = useSavedState<TableColumns | null>(
    "tree:" + treeId + ":columns",
    null,
    "aghsan-columns-v1:" + identity,
  );
  useEffect(() => {
    const query = matchMedia("(max-width: 760px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const state = normalizeColumns(saved, keys);
  const persist = (value: TableColumns) => setSaved(value);
  const regions = columnRegions(state, keys, mobile);
  return {
    ...regions,
    hidden: state.hidden,
    toggleVisibility: (key: string) => {
      if (!keys.includes(key)) return;
      persist({
        ...state,
        hidden: state.hidden.includes(key)
          ? state.hidden.filter((k) => k !== key)
          : [...state.hidden, key],
      });
    },
    showAll: () => persist({ ...state, hidden: [] }),
    ordered: [...regions.pinned, ...regions.free],
    togglePin: (key: string) => persist(toggleColumn(state, key, keys, mobile)),
    move: (source: string, target: string) =>
      persist(moveColumn(state, source, target, keys, mobile)),
  };
}
