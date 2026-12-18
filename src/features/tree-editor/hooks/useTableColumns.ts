"use client";
import { useSavedState } from "../../preferences/settings-store";
import { useEffect, useState } from "react";
import {
  columnRegions,
  moveColumn,
  normalizeColumnWidths,
  normalizeColumns,
  toggleColumn,
} from "../table-columns";
import type { TableColumns } from "../table-columns";
import { isNodeAuditColumn } from "../../../domain/trees/node-audit-columns";
import { isCapabilityColumn } from "../../app-management/interface-capabilities";
import { isQuizColumn } from "../../../domain/trees/quiz-columns";

export function useTableColumns(keys: string[], identity: string, required: string[] = []) {
  const [mobile, setMobile] = useState(false);
  const treeId = identity.slice(identity.indexOf(":") + 1);
  const [saved, setSaved] = useSavedState<TableColumns | null>(
    "tree:" + treeId + ":columns",
    null,
    "aghsan-columns-v1:" + identity,
  );
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const query = matchMedia("(max-width: 760px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const state = normalizeColumns(
    saved,
    keys,
    keys.filter(
      (key) => isNodeAuditColumn(key) || (treeId === "system-interface" && isCapabilityColumn(key)),
    ),
  );
  // Older quiz layouts pre-populated hidden fields. Show them on first use
  // of the new layout, then honor any visibility choices the user saves.
  if (!state.quizVisibilityVersion && keys.some(isQuizColumn)) {
    state.hidden = state.hidden.filter((key) => !isQuizColumn(key));
    state.quizVisibilityVersion = 1;
  }
  // Show the unified enum in the interface tree; replace the retired capability columns.
  if (treeId === "system-interface" && !(saved?.freeOrder ?? []).some(isCapabilityColumn))
    state.hidden = state.hidden.filter((key) => !isCapabilityColumn(key));
  state.hidden = state.hidden.filter((key) => !required.includes(key));
  // Hidden columns keep their filter and configured position.
  const allRegions = columnRegions({ ...state, hidden: [] }, keys, mobile);
  const filterOrder = [...allRegions.pinned, ...allRegions.free];
  const persist = (value: TableColumns) => setSaved(value);
  const regions = columnRegions(state, keys, mobile);
  return {
    ...regions,
    hidden: state.hidden,
    filterOrder,
    required,
    widths: state.widths ?? {},
    setWidths: (widths: Record<string, number>) =>
      persist({ ...state, widths: normalizeColumnWidths(widths) }),
    resetWidths: () => persist({ ...state, widths: {} }),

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
