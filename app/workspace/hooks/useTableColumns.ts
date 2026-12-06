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
import { isQuizColumn } from "../../lib/quiz-columns";

export function useTableColumns(keys: string[], identity: string, required: string[] = []) {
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
  // Older quiz layouts pre-populated hidden fields. Show them on first use
  // of the new layout, then honor any visibility choices the user saves.
  if (!state.quizVisibilityVersion && keys.some(isQuizColumn)) {
    state.hidden = state.hidden.filter((key) => !isQuizColumn(key));
    state.quizVisibilityVersion = 1;
  }
  state.hidden = state.hidden.filter((key) => !required.includes(key));
  const persist = (value: TableColumns) => setSaved(value);
  const regions = columnRegions(state, keys, mobile);
  return {
    ...regions,
    hidden: state.hidden,
    toggleVisibility: (key: string) => {
      if (!keys.includes(key) || required.includes(key)) return;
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
