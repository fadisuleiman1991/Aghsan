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
import { isInterfaceConditionColumn, isRetiredInterfaceConditionColumn, interfaceVisibilityProperty } from "../../app-management/interface-condition-keys";
import { interfaceConditionColumnValues } from "../../app-management/interface-conditions";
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
  const retired = (key:string,rule:FilterRule)=>isRetiredInterfaceConditionColumn(key) ||
    (key==="p:"+interfaceVisibilityProperty && !["equals","empty","notEmpty"].includes(rule.operator)) ||
    (key==="p:"+interfaceVisibilityProperty && rule.operator==="equals" &&
      (rule.values??[rule.value]).some(value=>!["","visible","hidden"].includes(value)));
  const filters =
    tree?.id === "system-interface"
      ? migrateCapabilityFilters(Object.entries(savedFilters).some(([key,rule])=>retired(key,rule))
        ? Object.fromEntries(Object.entries(savedFilters).filter(([key,rule])=>!retired(key,rule)))
        : savedFilters)
      : savedFilters;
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
    tree?.id === "system-interface" && isRetiredInterfaceConditionColumn(searchOptions.field)
      ? "all"
      : searchOptions.field === "all" || keys.includes(searchOptions.field)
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
      rule,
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
    const isCondition = (key:string)=>isInterfaceConditionColumn(tree?.id,key);
    // Each of the four scoped fields selects the corresponding audited rule.
    // Generic left-to-right OR/AND combines node predicates: activation and
    // visibility may both match, but text/category cannot cross scopes.
    if(!matchesColumnFilters(compiled.columns,column=>{
      if(!appliesTo(n,column.key))return false;
      if(isCondition(column.key)) {
        const values=interfaceConditionColumnValues(n,column.key,language);
        return column.rule.operator==="empty" ? values.every(column.test) : values.some(column.test);
      }
      return column.test(filterValue(n,column.key));
    }))return false;
    if(compiled.logical)return compiled.logical.test(key=>{
      if(!appliesTo(n,key))return "";
      return compiled.isLogicSelect(key)?cell(n,key):filterValue(n,key);
    });
    if (!searchActive) return true;
    if (!appliesTo(n, searchField)) return false;
    const values = searchField === "all" ? searchValues(n) : isCondition(searchField) ? interfaceConditionColumnValues(n,searchField,language) : [filterValue(n, searchField)];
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
