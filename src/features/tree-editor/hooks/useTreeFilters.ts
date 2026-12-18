"use client";
import type { TreeSort } from "../fixed-value-order";
import { retainSortColumns } from "../sort-priority";
import { useMemo, useState } from "react";
import {
  defaultRule,
  filterActive,
  matchesColumnFilters,
  type FilterRule,
} from "../../../domain/filtering/filtering";
import {
  compileLogicFilter,
  type GlobalFilterOptions,
} from "../../../domain/filtering/advanced-filter";
import { logicErrorText } from "../logic-filter-presentation";
import type { PropertyDefinition } from "../../../domain/properties/tree-properties";
import type { PresentationField } from "../../../domain/trees/presentation-columns";
import { nodeIndex, type Node, type Tree } from "../../../domain/trees/model";
import { migrateCapabilityFilters } from "../../app-management/interface-capabilities";
import { compileTreeColumnFilter, searchValuesMatch } from "../tree-search";

type FilterContext = {
  tree: Tree | null;
  keys: readonly string[];
  columnOrder: readonly string[];
  label: (key: string) => string;
  fieldInfo: (key: string) => PresentationField;
  appliesTo: (node: Node, key: string) => boolean;
  filterValue: (node: Node, key: string) => string;
  cell: (node: Node, key: string) => string;
  searchValues: (node: Node) => string[];
  propertyDefinitionsById: ReadonlyMap<string, PropertyDefinition>;
  definitions: readonly PropertyDefinition[];
  language: string;
  dataDictionary?: Readonly<Record<string, string>>;
  $tr: (message: string) => string;
  relationLabels: ReadonlyMap<string, string>;
  hasTaskStatus: boolean;
  hasTaskAssignee: boolean;
  hasQuizColumns: boolean;
  hasAuditColumns: boolean;
  hasShortcutOriginalColumn: boolean;
  flattenColumnMatches?: (key: string) => boolean;
};

/** Owns search input, column rules and matching. Navigation consumes the result. */
export function useTreeFilters({
  tree,
  keys,
  columnOrder,
  label,
  fieldInfo,
  appliesTo,
  filterValue,
  cell,
  searchValues,
  propertyDefinitionsById,
  definitions,
  language,
  dataDictionary,
  $tr,
  relationLabels,
  hasTaskStatus,
  hasTaskAssignee,
  hasQuizColumns,
  hasAuditColumns,
  hasShortcutOriginalColumn,
  flattenColumnMatches,
}: FilterContext) {
  const [search, setSearch] = useState("");
  const [searchOptions, setSearchOptions] = useState<GlobalFilterOptions>({
    ...defaultRule(),
    field: "all",
  });
  const [savedSort, setSort] = useState<TreeSort | null>(null),
    [savedFilters, setFilters] = useState<Record<string, FilterRule>>({});
  const filters =
    tree?.id === "system-interface" ? migrateCapabilityFilters(savedFilters) : savedFilters;
  const sort = retainSortColumns(savedSort, (key) => keys.includes(key));
  const filterRule = (key: string) => filters[key] || defaultRule(fieldInfo(key).type);
  const setFilterRule = (key: string, rule: FilterRule) =>
    setFilters((f) => ({ ...f, [key]: rule }));
  const activeColumnFilters = columnOrder.flatMap((key) => {
    const rule = filters[key];
    return rule && filterActive(rule) ? [{ key, rule }] : [];
  });
  const sortActive = !!sort || activeColumnFilters.length > 0;
  const flatMatches =
    flattenColumnMatches && activeColumnFilters.some(({ key }) => flattenColumnMatches(key));
  const searchField =
    searchOptions.field === "all" || keys.includes(searchOptions.field)
      ? searchOptions.field
      : "all";
  const logic = searchOptions.logic;
  const searchActive = !!logic || filterActive({ ...searchOptions, value: search });
  function compileColumn(key: string, rule: FilterRule) {
    const type = key === "all" ? "text" : fieldInfo(key).type;
    return compileTreeColumnFilter(
      tree?.id,
      key,
      type,
      rule,
      propertyDefinitionsById.get(key.slice(2))?.dataTranslations,
    );
  }
  // Column keys are constructed on every render; recompile only if their ordering changes.
  const columnOrderKey = JSON.stringify(columnOrder);
  const fieldKey = JSON.stringify(keys);
  const compiled = useMemo(() => {
    const columns = activeColumnFilters.map(({ key, rule }) => ({
      key,
      join: rule.join,
      ...compileColumn(key, rule),
    }));
    const searchFilter = compileColumn(searchField, {
      ...searchOptions,
      value: search,
      exclude: false,
    });
    const logical = logic ? compileLogicFilter(logic, keys) : null;
    // Some field descriptions collect choices from every node. Resolve each
    // referenced field type once per compilation, not once per matching row.
    const logicFieldTypes = new Map<string, boolean>();
    return {
      isLogicSelect(key: string) {
        if (!logicFieldTypes.has(key)) logicFieldTypes.set(key, fieldInfo(key).type === "select");
        return logicFieldTypes.get(key);
      },
      columns,
      searchFilter,
      logical,
      errors: [
        ...columns.map((c) => (c.error ? label(c.key) + ": " + $tr(c.error) : "")),
        logic && logical?.error ? logicErrorText(logical.error, logic, $tr) : "",
        !logic && searchFilter.error ? $tr(searchFilter.error) : "",
      ].filter(Boolean),
    };
  }, [
    filters,
    columnOrderKey,
    fieldKey,
    search,
    searchOptions,
    searchField,
    hasTaskStatus,
    hasTaskAssignee,
    hasQuizColumns,
    hasAuditColumns,
    hasShortcutOriginalColumn,
    relationLabels,
    definitions,
    language,
    dataDictionary,
    tree?.id,
  ]);
  const matchingExportFilters = (n: Node) => {
    if (compiled.errors.length) return false;
    if (
      !matchesColumnFilters(
        compiled.columns,
        (column) => appliesTo(n, column.key) && column.test(filterValue(n, column.key)),
      )
    )
      return false;
    if (compiled.logical)
      return compiled.logical.test((key) => {
        if (!appliesTo(n, key)) return "";
        return compiled.isLogicSelect(key) ? cell(n, key) : filterValue(n, key);
      });
    if (!searchActive) return true;
    if (!appliesTo(n, searchField)) return false;
    const values = searchField === "all" ? searchValues(n) : [filterValue(n, searchField)];
    if (n.shortcutTo && tree && (searchField === "all" || searchField === "name")) {
      const original = nodeIndex(tree.nodes).byId.get(n.shortcutTo);
      if (original && !original.shortcutTo) values.push(original.name, cell(original, "name"));
    }
    return searchValuesMatch(values, searchOptions, compiled.searchFilter.test);
  };
  function clearFilters() {
    setSearch("");
    setSearchOptions({ ...defaultRule(), field: "all" });
    setFilters({});
    setSort(null);
  }
  return {
    search,
    setSearch,
    searchOptions,
    setSearchOptions,
    searchActive,
    sort,
    setSort,
    sortActive,
    flatMatches,
    filters,
    setFilters,
    filterRule,
    setFilterRule,
    clearFilters,
    matchingExportFilters,
    filterErrors: compiled.errors,
    filterRevision: compiled,
  };
}
