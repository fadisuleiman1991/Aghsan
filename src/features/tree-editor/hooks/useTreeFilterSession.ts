"use client";
import { useState, type SetStateAction } from "react";
import { defaultRule, type FilterRule } from "../../../domain/filtering/filtering";
import type { GlobalFilterOptions } from "../../../domain/filtering/advanced-filter";
import type { TreeSort } from "../fixed-value-order";

type TreeFilterState = {
  search: string;
  searchOptions: GlobalFilterOptions;
  sort: TreeSort | null;
  filters: Record<string, FilterRule>;
};
const emptyState: TreeFilterState = {
  search: "", searchOptions: { ...defaultRule(), field: "all" }, sort: null, filters: {},
};
function resolve<T>(value: SetStateAction<T>, previous: T): T {
  return typeof value === "function" ? (value as (previous: T) => T)(previous) : value;
}

/** Session-only filters: source and projected property trees never share a rule namespace. */
export function useTreeFilterSession(owner?: string | null) {
  const [states, setStates] = useState<Record<string, TreeFilterState>>({});
  const keyFor = (id?: string) => JSON.stringify([owner ?? null, id ?? null]);
  function forTree(id?: string) {
    const key = keyFor(id);
    const state = states[key] ?? emptyState;
    function set<K extends keyof TreeFilterState>(field: K, value: SetStateAction<TreeFilterState[K]>) {
      setStates(previous => {
        const before = previous[key] ?? emptyState;
        return { ...previous, [key]: { ...before, [field]: resolve(value, before[field]) } };
      });
    }
    return {
      ...state,
      setSearch: (value: SetStateAction<string>) => set("search", value),
      setSearchOptions: (value: SetStateAction<GlobalFilterOptions>) => set("searchOptions", value),
      setSort: (value: SetStateAction<TreeSort | null>) => set("sort", value),
      setFilters: (value: SetStateAction<Record<string, FilterRule>>) => set("filters", value),
      clear: () => setStates(previous => {
        const next = { ...previous };
        delete next[key];
        return next;
      }),
    };
  }
  return { forTree, clearAll: () => setStates(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => JSON.parse(key)[0] !== (owner ?? null)))) };
}
export type TreeFilterSession = ReturnType<typeof useTreeFilterSession>;
