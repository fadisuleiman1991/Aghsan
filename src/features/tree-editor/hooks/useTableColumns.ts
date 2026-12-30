"use client";
import { useSavedState } from "../../preferences/settings-store";
import { useEffect, useState } from "react";
import {
  bulkColumnVisibility,
  bulkColumnPinning,
  columnRegions,
  moveColumn,
  migratePropertyOperationsColumns,
  normalizeColumnWidths,
  updateColumnFormat,
  normalizeColumns,
  toggleColumn,
} from "../table-columns";
import type { CardFieldTextFormat } from "../../../domain/trees/card-faces";
import type { TableColumns } from "../table-columns";
import { isNodeAuditColumn } from "../../../domain/trees/node-audit-columns";
import { isRetiredInterfaceConditionColumn } from "../../app-management/interface-condition-keys";
import { isCapabilityColumn } from "../../app-management/interface-capabilities";
import { nodeCountColumns } from "../../../domain/trees/node-count-columns";
import { libraryDefaultHiddenColumns } from "../../../domain/meta/library-tree-metadata";
import { temporaryLevelColumn } from "../../../domain/trees/presentation-columns";
import { isQuizColumn } from "../../../domain/trees/quiz-columns";

export function useTableColumns(keys: string[], identity: string, required: string[] = [], operations = false) {
  const [mobile, setMobile] = useState(false);
  const treeId = identity.slice(identity.indexOf(":") + 1);
  const [saved, setSaved] = useSavedState<TableColumns | null>(
    "tree:" + treeId + (operations ? ":operationsColumns" : ":columns"),
    null,
    (operations ? "aghsan-operations-columns-v1:" : "aghsan-columns-v1:") + identity,
  );
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const query = matchMedia("(max-width: 760px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  // Retired condition enums cannot be interpreted as the new row-associated
  // categories. Keep other saved order/pinning/widths, replace only their keys.
  const source = treeId==="system-interface" && saved ? {
    ...saved,
    pinned:saved.pinned?.filter(key=>!isRetiredInterfaceConditionColumn(key))??null,
    hidden:(saved.hidden??[]).filter(key=>!isRetiredInterfaceConditionColumn(key)),
    pinnedOrder:(saved.pinnedOrder??[]).filter(key=>!isRetiredInterfaceConditionColumn(key)),
    freeOrder:(saved.freeOrder??[]).filter(key=>!isRetiredInterfaceConditionColumn(key)),
    widths:Object.fromEntries(Object.entries(saved.widths??{}).filter(([key])=>!isRetiredInterfaceConditionColumn(key))),
    formats:Object.fromEntries(Object.entries(saved.formats??{}).filter(([key])=>!isRetiredInterfaceConditionColumn(key))),
  } : saved;
  const state = normalizeColumns(
    operations ? migratePropertyOperationsColumns(source) : source,
    keys,
    keys.filter(
      (key) => isNodeAuditColumn(key) || (treeId === "system-interface" && isCapabilityColumn(key)),
    ),
    [temporaryLevelColumn, "depth", "nodePosition", ...nodeCountColumns,...(!operations && treeId.startsWith("meta_") ? libraryDefaultHiddenColumns(keys, !!saved) : [])],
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
  if (operations && state.pinned === null) state.pinned = [];
  // Hidden columns keep their filter and configured position.
  const allRegions = columnRegions({ ...state, hidden: [] }, keys, mobile);
  const filterOrder = [...allRegions.pinned, ...allRegions.free];
  const persist = (value: TableColumns) => setSaved(value);
  const regions = columnRegions(state, keys, mobile);
  return {
    ...regions,
    pinnedKeys: allRegions.pinned,
    hidden: state.hidden,
    filterOrder,
    required,
    widths: state.widths ?? {},
    formats:state.formats??{},
    setFormat:(key:string,format:CardFieldTextFormat|undefined)=>{if(keys.includes(key))persist(updateColumnFormat(state,key,format));},
    simpleHeader: !!state.simpleHeader,
    fitContent: !!state.fitContent,
    operationsTable: !!state.operationsTable,
    setOperationsTable: (operationsTable: boolean) => persist({ ...state, operationsTable }),
    setSimpleHeader: (simpleHeader: boolean) => persist({ ...state, simpleHeader }),
    setFitContent: (fitContent: boolean) => persist({ ...state, fitContent }),
    setWidths: (widths: Record<string, number>) =>
      persist({ ...state, fitContent: false, widths: normalizeColumnWidths(widths) }),
    resetWidths: () => persist({ ...state, fitContent: false, widths: {} }),

    toggleVisibility: (key: string) => {
      if (!keys.includes(key) || required.includes(key)) return;
      persist({
        ...state,
        hidden: state.hidden.includes(key)
          ? state.hidden.filter((k) => k !== key)
          : [...state.hidden, key],
      });
    },
    setVisibilityFor: (members: readonly string[], visible: boolean) =>
      persist(
        bulkColumnVisibility(
          state,
          members.filter((key) => keys.includes(key)),
          required,
          visible,
        ),
      ),
    setPinningFor: (members: readonly string[], pinned: boolean) =>
      persist(
        bulkColumnPinning(
          state,
          members.filter((key) => keys.includes(key)),
          mobile,
          pinned,
        ),
      ),
    ordered: [...regions.pinned, ...regions.free],
    togglePin: (key: string) => persist(toggleColumn(state, key, keys, mobile)),
    move: (source: string, target: string) =>
      persist(moveColumn(state, source, target, keys, mobile)),
  };
}
