"use client";
import { useTreeFilterSession, type TreeFilterSession } from "./useTreeFilterSession";
import { retainSortColumns } from "../sort-priority";
import { useMemo } from "react";
import {
  defaultRule,
  filterActive,
  matchesColumnFilters,
  isChoiceFilter,
  type FilterRule,
} from "../../../domain/filtering/filtering";
import {
  compileLogicFilter,
} from "../../../domain/filtering/advanced-filter";
import { logicErrorText } from "../logic-filter-presentation";
import type { PropertyDefinition } from "../../../domain/properties/tree-properties";
import type { PresentationField } from "../../../domain/trees/presentation-columns";
import { flatten,nodeIndex, type Node, type Tree } from "../../../domain/trees/model";
import { isInterfaceConditionColumn, isRetiredInterfaceConditionColumn, interfaceVisibilityProperty } from "../../app-management/interface-condition-keys";
import { interfaceConditionColumnValues } from "../../app-management/interface-conditions";
import { migrateCapabilityFilters } from "../../app-management/interface-capabilities";
import {useSemanticSearch} from "./useSemanticSearch";
import {semanticPassage,hybridSearchRank} from "../../../domain/filtering/semantic-search";
import {compileSmartSearch,smartSearchEnabled} from "../../../domain/filtering/smart-search";
import { compileTreeColumnFilter, searchValuesMatch } from "../tree-search";

type FilterContext = {
  tree: Tree | null;
  session?: TreeFilterSession;
  keys: readonly string[];
  sortKeys?: readonly string[];
  columnOrder: readonly string[];
  label: (key: string) => string;
  fieldInfo: (key: string) => PresentationField;
  appliesTo: (node: Node, key: string) => boolean;
  filterValue: (node: Node, key: string) => string;
  filterValues?:(node:Node,key:string)=>readonly string[];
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
  semanticScope?:string|null;
  semanticGlobalSort?:boolean;
  semanticViewerId?:string|null;
  semanticVisible?:(node:Node)=>boolean;
  semanticVisibilityKey?:string;
};

/** Owns search input, column rules and matching. Navigation consumes the result. */
export function useTreeFilters({
  tree,
  session,
  keys,
  sortKeys=keys,
  columnOrder,
  label,
  fieldInfo,
  appliesTo,
  filterValue,
  filterValues=(node,key)=>[filterValue(node,key)],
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
  semanticScope,semanticGlobalSort,semanticViewerId,semanticVisible,semanticVisibilityKey,
}: FilterContext) {
  const localSession = useTreeFilterSession();
  const activeSession = session ?? localSession;
  const { search, setSearch, searchOptions, setSearchOptions, sort: savedSort, setSort,
    filters: savedFilters, setFilters } = activeSession.forTree(tree?.id);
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
  const sort = retainSortColumns(savedSort, (key) => sortKeys.includes(key));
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
  const smart=searchField===searchOptions.field&&smartSearchEnabled(searchOptions,searchField==="all"?"text":fieldInfo(searchField).type,searchField.startsWith("p:")?propertyDefinitionsById.get(searchField.slice(2))?.type:undefined);
  const searchActive = !!logic || filterActive({ ...searchOptions, value: search });
  function compileColumn(key: string, rule: FilterRule) {
    const field = key === "all" ? {type:"text" as const,options:[]} : fieldInfo(key);
    return compileTreeColumnFilter(
      tree?.id,
      key,
      field.type,
      rule,
      propertyDefinitionsById.get(key.slice(2))?.dataTranslations,
      field.options,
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
      positive:compileColumn(key,{...rule,exclude:false}),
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
        if (!logicFieldTypes.has(key)) logicFieldTypes.set(key, isChoiceFilter(fieldInfo(key).type));
        return logicFieldTypes.get(key);
      },
      columns,
      smartSearch:smart?compileSmartSearch(search,searchOptions.caseSensitive):undefined,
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
    smart,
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
  const isCondition = (key:string)=>isInterfaceConditionColumn(tree?.id,key);
  const valuesForSearch=(n:Node)=>{
    const values=searchField==="all"?searchValues(n):isCondition(searchField)?interfaceConditionColumnValues(n,searchField,language):[...filterValues(n,searchField)];
    if(n.shortcutTo&&tree&&(searchField==="all"||searchField==="name")){
      const original=nodeIndex(tree.nodes).byId.get(n.shortcutTo);
      if(original&&!original.shortcutTo)values.push(original.name,cell(original,"name"));
    }
    return values;
  };
  const matchesStrictColumns = (n: Node) => {
    if (compiled.errors.length) return false;
    // Each of the four scoped fields selects the corresponding audited rule.
    // Generic left-to-right OR/AND combines node predicates: activation and
    // visibility may both match, but text/category cannot cross scopes.
    return matchesColumnFilters(compiled.columns,column=>{
      if(!appliesTo(n,column.key))return false;
      if(isCondition(column.key)) {
        const values=interfaceConditionColumnValues(n,column.key,language);
        return column.rule.operator==="empty" ? values.every(column.test) : values.some(column.test);
      }
      if(column.key.startsWith("p:")&&(propertyDefinitionsById.get(column.key.slice(2))?.multiple||propertyDefinitionsById.get(column.key.slice(2))?.type==="link"))
        return searchValuesMatch(filterValues(n,column.key),column.rule,column.positive.test);
      return column.test(filterValue(n,column.key));
    });
  };

  const scopeForSemantics=semanticGlobalSort&&sort?null:semanticScope??null;
  const semanticIndexIdentity=useMemo(()=>({}),[tree?.id,tree?.nodes,tree?.version,tree?.owner,semanticViewerId,scopeForSemantics,searchField,definitions,language,dataDictionary,hasTaskStatus,hasTaskAssignee,hasQuizColumns]);
  // Layout-only or inactive column changes must not invalidate a completed
  // result when the actual authorized corpus and effective predicates agree.
  const strictFilterKey=JSON.stringify(activeColumnFilters.map(({key,rule})=>[key,rule]));
  const semanticResultIdentity=useMemo(()=>({}),[semanticIndexIdentity,strictFilterKey,semanticVisibilityKey]);
  const semanticSearch=useSemanticSearch({
    enabled:smart&&!searchOptions.caseSensitive&&!compiled.errors.length&&!!tree,
    query:search,indexIdentity:semanticIndexIdentity,resultIdentity:semanticResultIdentity,
    documents:function*(){
      if(!tree)return;
      const requiredCodes=[...new Set((search.match(/[\p{L}\p{N}]+/gu)??[]).filter(token=>/\p{N}/u.test(token)).map(token=>token.toLocaleLowerCase()))];
      for(const {node} of flatten(tree.nodes,scopeForSemantics)){
        if(!appliesTo(node,searchField)||!matchesStrictColumns(node)||semanticVisible&&!semanticVisible(node)){yield undefined;continue;}
        const text=semanticPassage(valuesForSearch(node));
        const codes=requiredCodes.length?new Set((text.match(/[\p{L}\p{N}]+/gu)??[]).map(token=>token.toLocaleLowerCase())):undefined;
        yield text&&requiredCodes.every(token=>codes?.has(token))?{id:node.id,text}:undefined;
      }
    },
  });
  const resultRevision=useMemo(()=>({compiled,semanticHits:semanticSearch.hits}),[compiled,semanticSearch.hits]);
  const smartScores=new Map<string,number|undefined>();
  function smartScore(n:Node):number|undefined{
    const matcher=compiled.smartSearch;
    if(!matcher?.query||!appliesTo(n,searchField))return undefined;
    if(smartScores.has(n.id))return smartScores.get(n.id);
    let score=matcher.score(valuesForSearch(n));
    // Nearby category context: only immediate members of a small matching
    // branch, not every descendant. Never widen a selected field's scope.
    if(score===undefined&&searchField==="all"&&matcher.contextEligible&&tree&&n.parentId){
      const index=nodeIndex(tree.nodes),parent=index.byId.get(n.parentId);
      if(parent&&parent.kind==="category"&&!parent.shortcutTo&&(index.byParent.get(parent.id)?.length??0)<=12&&appliesTo(parent,"name")){
        const context=matcher.score([parent.name,cell(parent,"name")]);
        if(context!==undefined&&context<=2)score=50+context;
      }
    }
    score=hybridSearchRank(score,semanticSearch.hits?.get(n.id));
    smartScores.set(n.id,score);
    return score;
  }
  const matchingExportFilters = (n: Node) => {
    if(!matchesStrictColumns(n))return false;
    if(compiled.logical) {
      // Evaluate concrete assignments lazily and bound compound logical work.
      const assignment=new Map<string,string>();
      const logical=compiled.logical;
      const next = {} as {key?:string;values?:readonly string[]};
      let attempts=0;
      function visit():boolean {
        if(++attempts>512)return false;
        next.key=undefined; next.values=undefined;
        const passed=logical.test(key=>{
          if(!appliesTo(n,key))return "";
          if(assignment.has(key))return assignment.get(key)!;
          if(key.startsWith("p:")&&propertyDefinitionsById.get(key.slice(2))?.multiple) {
            const values=filterValues(n,key).map(value=>compiled.isLogicSelect(key)?(fieldInfo(key).optionLabels?.[value]??value):value);
            if(values.length>1&&!next.key){next.key=key;next.values=values;}
            return values[0]??"";
          }
          return compiled.isLogicSelect(key)?cell(n,key):filterValue(n,key);
        });
        if(passed)return true;
        const {key,values}=next as {key?:string;values?:readonly string[]};
        if(!key||!values)return false;
        for(const value of values){assignment.set(key,value);if(visit()){assignment.delete(key);return true;}if(attempts>512)break;}
        assignment.delete(key);return false;
      }
      return visit();
    }
    if (!searchActive) return true;
    if (!appliesTo(n, searchField)) return false;
    if(compiled.smartSearch?.query)return smartScore(n)!==undefined;
    return searchValuesMatch(valuesForSearch(n),searchOptions,compiled.searchFilter.test);
  };
  function clearFilters() {
    activeSession.forTree(tree?.id).clear();
  }
  return {
    search,
    setSearch,
    searchOptions,
    setSearchOptions,
    searchActive,
    smartSearchActive:!!compiled.smartSearch?.query,
    smartSearchEnabled:smart,
    semanticSearch,
    smartScore,
    sort,
    tableSettingsSort: savedSort,
    setSort,
    sortActive,
    hasActiveColumnFilters: activeColumnFilters.length > 0,
    flatMatches,
    filters,
    setFilters,
    filterRule,
    setFilterRule,
    clearFilters,
    matchingExportFilters,
    filterErrors: compiled.errors,
    filterRevision: resultRevision,
  };
}
