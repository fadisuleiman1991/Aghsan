"use client";
import type { Dispatch, SetStateAction } from "react";
import { useSavedState } from "../../preferences/settings-store";
import type { TreeSort } from "../fixed-value-order";
import {
  cycleColumnSort,
  moveSortPriority,
  retainSortColumns,
  setColumnValueOrder,
  treeSortColumns,
  toggleSimpleColumnSort,
} from "../sort-priority";

/** The table remembers value order per tree; the current view owns the active sort. */
export function useTableSorting(
  treeId: string | undefined,
  sort: TreeSort | null,
  setSort: Dispatch<SetStateAction<TreeSort | null>>,
) {
  const [orders, saveOrders] = useSavedState<Record<string, string[]>>(
    "tree:" + (treeId ?? "none") + ":value-sort-orders",
    {},
  );
  const columns = treeSortColumns(sort);

  function sortForColumn(key: string, supportsValueOrder: boolean) {
    const criterion = columns.find((column) => column.key === key);
    const activeOrder = criterion?.valueOrder;
    const rememberedOrder =
      supportsValueOrder && Object.hasOwn(orders ?? {}, key) ? orders[key] : undefined;
    const ariaSort =
      columns[0]?.key === key
        ? activeOrder
          ? "other"
          : criterion?.dir === 1
            ? "ascending"
            : "descending"
        : "none";
    const valueOrder = supportsValueOrder
      ? {
          values: activeOrder ?? rememberedOrder,
          active: !!activeOrder,
          onApply(values: string[]) {
            saveOrders((old) => ({ ...old, [key]: values }));
            setSort((current) => setColumnValueOrder(current, key, values));
          },
          onReset() {
            saveOrders((old) => {
              const next = { ...old };
              delete next[key];
              return next;
            });
            setSort((current) => setColumnValueOrder(current, key));
          },
        }
      : undefined;

    return {
      criterion,
      priority: columns.findIndex((column) => column.key === key),
      ariaSort,
      valueOrder,
      simpleCycle: () => setSort(current => toggleSimpleColumnSort(current, key)),
      cycle: () => setSort((current) => cycleColumnSort(current, key, rememberedOrder)),
      cancel: () => setSort(current=>retainSortColumns(current, candidate=>candidate!==key)),
      reorder: (index: number) => setSort((current) => moveSortPriority(current, key, index)),
    } as const;
  }

  return { sortForColumn, pinnedCount: columns.length };
}
