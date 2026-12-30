"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  baseTypes,
  children,
  flatten,
  nodeIndex,
  nodePath,
  visibleOutline,
  type Node,
  type Tree,
} from "../../../domain/trees/model";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import {
  nodeShortcutIsVisible,
  shortcutDisplayMode,
  shortcutOriginalIds,
  type ShortcutDisplayMode,
} from "../../../domain/trees/node-shortcuts";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { useSavedState, useSettings } from "../../preferences/settings-store";
import { usePreferences } from "../../preferences/preferences";
import { useNodeFavorites } from "./useNodeFavorites";
import { allNodeSearchValues } from "../tree-search";
import { useSavedTreeNavigation } from "./useSavedTreeNavigation";
import { propertyOperationsKeys } from "../property-management/property-operation-columns";
import { useTableColumns } from "./useTableColumns";
import type { TreeFilterSession } from "./useTreeFilterSession";
import { useTreeFilters } from "./useTreeFilters";
import { useTreeColumns, type TreePresentationType } from "./useTreeColumns";
import { createTreeNodeComparator } from "../tree-sort";
import { multiSortKey,projectMultiSortRows,projectMultiSortLevel,projectMultiSortOutline,markPrimaryOccurrences, type MultiOccurrenceRow } from "../multi-sort-occurrences";
import {
  projectFavoriteRows,
  projectContextualFilteredHierarchy,
  visibleFilteredHierarchy,
  projectFilteredExport,
  projectSearchOutline,
  projectShortcutRows,
  sortTreeSiblingRows,
} from "../tree-row-projections";

const requiredTaskColumns = ["status"];
const noRequiredColumns: string[] = [];

export function useTreePresentation(
  tree: Tree | null,
  types: TreePresentationType[] = baseTypes,
  viewerId: string | null = null,
  flattenColumnMatches?: (key: string) => boolean,
  taskAssignee?: (node: Node, t: (s: string) => string) => string,
  filterSession?: TreeFilterSession,
  filteredHierarchy = false,
  markVisit?: () => void,
  restoredVisit?: {treeId:string;id:string}|null,
  sortWithinTree = false,
) {
  const { activeLanguage: language, dataDictionary, answerDictionaries, t: $tr } = usePreferences();
  const [displayLimit, setDisplayLimit] = useState(200);
  const [nodeReveal, requestNodeReveal] = useState<{ treeId: string; id: string } | null>(null);
  const [favoriteFilterKey, setFavoriteFilterKey] = useState<string | null>(null);
  const favoriteViewKey = tree ? JSON.stringify([viewerId, tree.id]) : null;
  const favorites = useNodeFavorites(tree, viewerId);
  const favoritesOnly = favorites.ready && favoriteFilterKey === favoriteViewKey;
  function setFavoritesOnly(enabled: boolean) {
    setFavoriteFilterKey(enabled ? favoriteViewKey : null);
  }
  const {
    presentation,
    setPresentation,
    cardFace,
    toggleCardFace,
    savedSelected,
    setSelected,
    scope: savedScope,
    setScope,
    view,
    setView,
    displayScope: navigationDisplayScope,
    expanded,
    setExpanded,
    inspectorCollapsed,
    setInspectorCollapsed,
  } = useSavedTreeNavigation(tree, favoritesOnly);
  const { ready: settingsReady, owner: settingsOwner } = useSettings();
  const [storedShortcutMode, storeShortcutMode] = useSavedState<ShortcutDisplayMode | boolean>(
    "tree:" + (tree?.id ?? "none") + ":hideNodeShortcuts",
    "all",
  );
  const [revealedShortcut, setRevealedShortcut] = useState<{ treeId: string; id: string } | null>(
    null,
  );
  const shortcutMode =
    tree && !isMetaTree(tree) && settingsReady && settingsOwner === viewerId
      ? shortcutDisplayMode(storedShortcutMode)
      : "all";
  const groupedShortcutView = shortcutMode === "linked";
  const flatShortcutView = shortcutMode === "only" || groupedShortcutView;
  const [closedGroups, setClosedGroups] = useState<{
    treeId: string;
    ids: ReadonlySet<string>;
  } | null>(null);
  const closedShortcutGroups = closedGroups?.treeId === tree?.id ? closedGroups?.ids : undefined;
  function setShortcutGroupOpen(id: string, open: boolean) {
    if (!tree) return;
    setClosedGroups((previous) => {
      const ids = new Set(previous?.treeId === tree.id ? previous.ids : []);
      if (open) ids.delete(id);
      else ids.add(id);
      return { treeId: tree.id, ids };
    });
  }

  const shortcutOriginals = useMemo(
    () => (shortcutMode === "linked" && tree ? shortcutOriginalIds(tree.nodes) : undefined),
    [shortcutMode, tree?.nodes],
  );
  const hasNodeShortcuts = useMemo(
    () => tree?.nodes.some((node) => !!node.shortcutTo) ?? false,
    [tree?.nodes],
  );
  const canToggleNodeShortcuts =
    !!tree && !isMetaTree(tree) && (hasNodeShortcuts || shortcutMode !== "all");
  const revealedShortcutId =
    revealedShortcut &&
    revealedShortcut.treeId === tree?.id &&
    savedSelected === revealedShortcut.id
      ? revealedShortcut.id
      : undefined;
  const shortcutVisible = (node: Node) =>
    nodeShortcutIsVisible(node, shortcutMode, revealedShortcutId, shortcutOriginals);
  function setShortcutMode(mode: ShortcutDisplayMode) {
    if (!tree || isMetaTree(tree) || shortcutMode === mode) return;
    setRevealedShortcut(null);
    storeShortcutMode(mode);
  }
  useEffect(() => {
    if (revealedShortcut && revealedShortcutId === undefined) setRevealedShortcut(null);
  }, [revealedShortcut, revealedShortcutId]);

  const {
    keys,
    tableSettingsKeys,
    cardColumnKeys,
    label,
    fieldInfo,
    cell,
    filterValue,
    filterValues,
    multiValues,
    appliesTo,
    propsFor,
    propEntries,
    auditFor,
    definitions,
    propertyDefinitionsById,
    customKeys,
    builtInCardFields,
    hasTaskStatus,
    hasTaskAssignee,
    taskStages,
    quizTree,
    hasQuizColumns,
    hasAuditColumns,
    quizAnswers,
    quizScores,
    hasShortcutOriginalColumn,
    relationLabels,
  } = useTreeColumns({
    tree,
    types,
    view,
    viewerId,
    language,
    dataDictionary,
    answerDictionaries,
    $tr,
    settingsReady,
    settingsOwner,
    hasNodeShortcuts,
    shortcutMode,
    shortcutTarget,
    taskAssignee,
  });
  const tableColumns = useTableColumns(
    tableSettingsKeys,
    (viewerId || "guest") + ":" + (tree?.id || "none"),
    keys.includes("status") ? requiredTaskColumns : noRequiredColumns,
  );
  const propertyOperationsColumns = useTableColumns(propertyOperationsKeys,
    (viewerId || "guest") + ":" + (tree?.id || "none"), noRequiredColumns, true);
  const {
    search,
    setSearch,
    searchOptions,
    setSearchOptions,
    searchActive,
    smartSearchActive,
    smartSearchEnabled,
    semanticSearch,
    smartScore,
    sort,
    tableSettingsSort,
    setSort,
    sortActive,
    hasActiveColumnFilters,
    flatMatches,
    filters,
    setFilters,
    filterRule,
    setFilterRule,
    clearFilters,
    matchingExportFilters,
    filterErrors,
    filterRevision,
  } = useTreeFilters({
    tree,
    session: filterSession,
    keys,
    sortKeys: tableSettingsKeys,
    columnOrder: tableColumns.filterOrder.filter(key=>tableSettingsKeys.includes(key)),
    label,
    fieldInfo,
    appliesTo,
    filterValue,
    filterValues,
    cell,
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
    semanticScope:flatShortcutView?null:navigationDisplayScope,semanticGlobalSort:!sortWithinTree,semanticViewerId:viewerId,
    semanticVisible:node=>shortcutVisible(node)&&(!favoritesOnly||favorites.ids.has(node.id)),
    semanticVisibilityKey:JSON.stringify([shortcutMode,revealedShortcutId,favoritesOnly,favoritesOnly?[...favorites.ids]:[]]),
    searchValues: (node) =>
      allNodeSearchValues(node, {
        cell,
        hasTaskStatus,
        meta: isMetaTree(tree),
        quiz: quizTree,
        propertyEntries: (item, localized) =>
          propEntries(propsFor(item), "", localized ? item : undefined),
        translate: (item, source) => translatedTreeText(item, source, language, dataDictionary),
      }),
  });
  const matching = (n: Node) =>
    (!favoritesOnly || favorites.ids.has(n.id)) && matchingExportFilters(n);
  const compareExportNodes = createTreeNodeComparator({
    sort,
    groupedShortcutView,
    language,
    fieldInfo,
    cell:(node,key)=>multiValues(node,key)[0]?.display??cell(node,key),
    filterValue:(node,key)=>multiValues(node,key)[0]?.value??filterValue(node,key),
    auditFor,
  });
  const siblingSorting=sortWithinTree&&!!compareExportNodes;
  const flatSorting=!!compareExportNodes&&!siblingSorting;
  // A normal sort is a whole-tree, flat display in all four views.
  // Keep the saved branch navigation intact for when the sort is removed.
  const flatCardSorting=flatSorting&&!flatShortcutView&&(view==="grid"||view==="slides");
  const scope=flatCardSorting?null:savedScope;
  const displayScope=flatCardSorting?null:navigationDisplayScope;
  const resultScope=flatMatches?null:displayScope;
  const allFlat=useMemo(()=>tree?flatten(tree.nodes,resultScope):[],[tree?.nodes,resultScope]);
  // Canonical pre-order ranks retain branch grouping in every flat projection
  // (favorites, search results, shortcuts) without sorting unrelated nodes
  // as though their invisible parents were the same.
  const hierarchyRanks=useMemo(()=>{
    if(!tree||!siblingSorting)return undefined;
    return new Map(sortTreeSiblingRows(flatten(tree.nodes),compareExportNodes).map(({node},index)=>[node.id,index]));
  },[tree?.nodes,tree?.nodeAudit,tree?.draftNodeAudit,siblingSorting,sort,language,dataDictionary,definitions,quizTree,quizScores,quizAnswers,taskStages,taskAssignee,shortcutMode]);
  const projectionCompare=hierarchyRanks?(a:Node,b:Node)=>(hierarchyRanks.get(a.id)??Infinity)-(hierarchyRanks.get(b.id)??Infinity):compareExportNodes;
  const canonicalRows=useMemo(()=>hierarchyRanks?[...allFlat].sort((a,b)=>projectionCompare!(a.node,b.node)):allFlat,[allFlat,hierarchyRanks]);
  const favoriteRows = useMemo(
    () => {
      if(!favoritesOnly)return [];
      const rows=projectFavoriteRows(canonicalRows,matching);
      return projectionCompare&&!siblingSorting?[...rows].sort((a,b)=>projectionCompare(a.node,b.node)):rows;
    },
    [
      allFlat,hierarchyRanks,sort,tree?.nodeAudit,tree?.draftNodeAudit,
      favoritesOnly,
      favorites.ids,
      filterRevision,
      language,
      dataDictionary,
      definitions,
      quizTree,
      quizScores,
      quizAnswers,
      taskStages,
      taskAssignee,
    ],
  );
  const projectedShortcutRows = useMemo(
    () =>
      flatShortcutView && tree
        ? projectShortcutRows(
            tree.nodes,
            (node) => shortcutVisible(node) && matching(node),
            groupedShortcutView,
            projectionCompare,
          )
        : [],
    [
      flatShortcutView,
      groupedShortcutView,sort,hierarchyRanks,tree?.nodeAudit,tree?.draftNodeAudit,
      shortcutMode,
      shortcutOriginals,
      revealedShortcutId,
      tree?.nodes,
      favoritesOnly,
      favorites.ids,
      filterRevision,
      language,
      dataDictionary,
      definitions,
      quizTree,
      quizScores,
      quizAnswers,
      taskStages,
      hasTaskStatus,
      taskAssignee,
    ],
  );
  const shortcutGroupParents = useMemo(
    () => new Set(projectedShortcutRows.flatMap((row) => (row.parentId ? [row.parentId] : []))),
    [projectedShortcutRows],
  );
  const shownShortcutRows = useMemo(
    () =>
      groupedShortcutView
        ? projectedShortcutRows.filter(
            (row) => row.parentId === null || !closedShortcutGroups?.has(row.parentId),
          )
        : projectedShortcutRows,
    [groupedShortcutView, closedShortcutGroups, projectedShortcutRows],
  );
  function toggleShortcutGroup(id: string) {
    const willOpen = closedShortcutGroups?.has(id) === true;
    setShortcutGroupOpen(id, willOpen);
    if (
      !willOpen &&
      projectedShortcutRows.some((row) => row.node.id === savedSelected && row.parentId === id)
    )
      setSelected(id);
  }
  function showAllShortcutGroups(open: boolean) {
    if (tree)
      setClosedGroups({ treeId: tree.id, ids: open ? new Set() : new Set(shortcutGroupParents) });
  }
  const projectedFilteredHierarchy = (view === "table" || view === "tree") &&
    !favoritesOnly && !flatShortcutView && (searchActive || hasActiveColumnFilters || siblingSorting || (view==="tree"&&flatSorting));
  const filteredProjection = useMemo(()=>tree&&projectedFilteredHierarchy
    ? projectContextualFilteredHierarchy(tree.nodes,
      canonicalRows,
      node=>shortcutVisible(node)&&matching(node),filteredHierarchy,
      flatSorting?compareExportNodes:undefined,flatSorting)
    : undefined,[tree?.nodes,allFlat,hierarchyRanks,projectedFilteredHierarchy,filteredHierarchy,siblingSorting,flatSorting,filterRevision,language,dataDictionary,definitions,quizTree,quizScores,quizAnswers,taskStages,taskAssignee,shortcutMode,shortcutOriginals,revealedShortcutId,sort]);
  const filterExpansionKey = projectedFilteredHierarchy ? JSON.stringify([tree?.id,displayScope,filteredHierarchy,search,searchOptions,filters,siblingSorting]) : "";
  const [closedFilterState,setClosedFilterState] = useState<{key:string;ids:ReadonlySet<string>}>({key:"",ids:new Set()});
  const noClosed = useMemo(()=>new Set<string>(),[]);
  const closedFilterBranches = closedFilterState.key===filterExpansionKey ? closedFilterState.ids : noClosed;
  const filteredRows = useMemo(()=>filteredProjection?visibleFilteredHierarchy(filteredProjection.rows,closedFilterBranches):[],[filteredProjection,closedFilterBranches]);
  const filterContextIds=filteredProjection?.contextualIds;
  const filterEligibleIds=filteredProjection?.matchingIds;
  const filterBranchIds=filteredProjection?.branches;
  const filterExpanded=useMemo(()=>filterBranchIds?new Set([...filterBranchIds].filter(id=>!closedFilterBranches.has(id))):undefined,[filterBranchIds,closedFilterBranches]);
  function setFilteredBranchesOpen(open:boolean) {
    if(filterBranchIds) setClosedFilterState({key:filterExpansionKey,ids:open?new Set():new Set(filterBranchIds)});
  }
  const repeatedSortKey=multiSortKey(sort,propertyDefinitionsById);
  const compareOccurrenceNodes=createTreeNodeComparator({
    sort,groupedShortcutView,language,fieldInfo,
    cell:(node,key)=>multiValues(node,key)[0]?.display??cell(node,key),
    filterValue:(node,key)=>multiValues(node,key)[0]?.value??filterValue(node,key),
    auditFor,
  });
  const compareRelevance=(a:Node,b:Node)=>(smartScore(a)??Infinity)-(smartScore(b)??Infinity)||0;
  const rankFlat=smartSearchActive&&!compareExportNodes&&!favoritesOnly&&!groupedShortcutView;
  const levelNodes = (
    flatShortcutView
      ? projectedShortcutRows.map(({ node }) => node)
      : favoritesOnly
        ? favoriteRows.map(({ node }) => node)
        : (flatMatches || flatSorting)
          ? allFlat.map(({ node }) => node).filter(matching)
          : tree
            ? children(tree.nodes, scope).filter(matching)
            : []
  ).filter(shortcutVisible);
  if(projectionCompare&&!groupedShortcutView)levelNodes.sort(projectionCompare);
  else if(rankFlat&&(view==="grid"||view==="slides"))levelNodes.sort(compareRelevance);
  const preserveLevelOrder=groupedShortcutView||!!hierarchyRanks&&(flatMatches||flatShortcutView||favoritesOnly);
  const levelOccurrences=projectMultiSortLevel(levelNodes,repeatedSortKey,multiValues,compareOccurrenceNodes,preserveLevelOrder);
  function previewGridLevel(targetScope:string|null, entering:boolean) {
    const targetNodes = !tree ? [] : (
      (flatSorting && !flatShortcutView) || (!entering && flatMatches) ? flatten(tree.nodes,null).map(({node})=>node).filter(matching)
        : children(tree.nodes,targetScope).filter(node=>entering||matching(node))
    ).filter(node=>nodeShortcutIsVisible(node,shortcutMode,undefined,shortcutOriginals));
    if(projectionCompare)targetNodes.sort(projectionCompare);
    else if(rankFlat&&!entering)targetNodes.sort(compareRelevance);
    const target=targetScope?tree?.nodes.find(node=>node.id===targetScope):undefined;
    return {nodes:targetNodes,taskBoard:!flatSorting&&!!hasTaskStatus&&(targetNodes.some(n=>n.kind==="item")||(!targetNodes.length&&target?.kind==="item"))};
  }
  const taskGrid = hasTaskStatus && view === "grid";
  const scopeNode = scope ? tree?.nodes.find((node) => node.id === scope) : undefined;
  const taskBoard =
    !flatCardSorting && !flatShortcutView &&
    taskGrid &&
    (levelNodes.some((node) => node.kind === "item") ||
      (!levelNodes.length && scopeNode?.kind === "item"));
  const selectedNode =
    savedSelected && tree ? nodeIndex(tree.nodes).byId.get(savedSelected) : undefined;
  const selectableShortcutRows =
    view === "tree" || view === "table" ? shownShortcutRows : projectedShortcutRows;
  const selected = flatShortcutView
    ? (selectableShortcutRows.find(({ node }) => node.id === savedSelected)?.node.id ??
      selectableShortcutRows[0]?.node.id ??
      null)
    : favoritesOnly
      ? selectedNode &&
        shortcutVisible(selectedNode) &&
        favoriteRows.some(({ node }) => node.id === savedSelected)
        ? savedSelected
        : (favoriteRows.find(({ node }) => shortcutVisible(node))?.node.id ?? null)
      : selectedNode && (!shortcutVisible(selectedNode) || (filterEligibleIds && !filterEligibleIds.has(selectedNode.id)))
        ? null
        : savedSelected;
  function slideIndex(state: typeof presentation) {
    const current=state.selected??selected;
    const saved=state.slide??0;
    const byId = levelOccurrences[saved]?.node.id===current?saved:levelOccurrences.findIndex(({node}) => node.id === current);
    return byId >= 0
      ? byId
      : favoritesOnly || flatShortcutView
        ? 0
        : Math.max(0, Math.min(levelOccurrences.length - 1, state.slide ?? 0));
  }
  const slide = slideIndex(presentation);
  const setSlide: React.Dispatch<React.SetStateAction<number>> = (next) => {
    if (!levelOccurrences.length) return;
    setPresentation((p) => {
      const requested = typeof next === "function" ? next(slideIndex(p)) : next;
      const index = Math.max(0, Math.min(levelOccurrences.length - 1, requested));
      return { ...p, slide: index, selected: levelOccurrences[index].node.id };
    });
  };
  const visibleRows = useMemo<{ node: Node; depth: number; parentId?: string | null }[]>(() => {
    if (!tree) return [];
    if (projectedFilteredHierarchy) return filteredRows;
    let rows = flatShortcutView
      ? shownShortcutRows
      : favoritesOnly
        ? favoriteRows
        : allFlat.filter(({ node }) => matching(node));
    if (!flatShortcutView && !favoritesOnly && !sortActive && !searchActive) {
      const visible = new Set(
        visibleOutline(tree.nodes, displayScope, expanded).map((r) => r.node.id),
      );
      rows = rows.filter((r) => visible.has(r.node.id));
    }
    // Shortcut/favorite projections already applied the selected comparator
    // before collapse/filtering; never regroup collapsed shortcut aliases.
    if(projectionCompare&&!flatShortcutView&&!favoritesOnly)
      rows=[...rows].sort((a,b)=>projectionCompare(a.node,b.node));
    if(rankFlat&&flatShortcutView&&!compareExportNodes)rows=[...rows].sort((a,b)=>compareRelevance(a.node,b.node));
    return flatShortcutView ? rows : rows.filter(({ node }) => shortcutVisible(node));
  }, [
    projectedFilteredHierarchy,
    filteredRows,
    shortcutMode,
    flatShortcutView,
    groupedShortcutView,
    shownShortcutRows,flatSorting,
    revealedShortcutId,
    tree?.nodes,
    tree?.nodeAudit,
    tree?.draftNodeAudit,
    displayScope,
    allFlat,hierarchyRanks,
    expanded,
    sort,
    filterRevision,
    language,
    dataDictionary,
    definitions,
    favoritesOnly,
    favoriteRows,
    quizTree,
    quizScores,
    quizAnswers,
    taskAssignee,
  ]);
  const outlineRows = useMemo<{ node: Node; depth: number; parentId?: string | null }[]>(() => {
    if (!tree) return [];
    if (flatShortcutView) return rankFlat?[...shownShortcutRows].sort((a,b)=>compareRelevance(a.node,b.node)):shownShortcutRows;
    if (favoritesOnly) return favoriteRows.filter(({ node }) => shortcutVisible(node)).map(row=>flatSorting?{...row,depth:0,parentId:null}:row);
    if (projectedFilteredHierarchy) return filteredRows;
    if(flatSorting)return visibleRows.map(row=>({...row,depth:0,parentId:null}));
    if (!sortActive && !searchActive)
      return visibleOutline(tree.nodes, displayScope, expanded).filter(({ node }) =>
        shortcutVisible(node),
      );
    // Retain ancestor paths for context while displaying only matches in table/grid/slides.
    return projectSearchOutline(
      tree.nodes,
      allFlat,
      (node) => shortcutVisible(node) && matching(node),
    );
  }, [
    projectedFilteredHierarchy,
    filteredRows,visibleRows,flatSorting,
    sort,
    shortcutMode,
    flatShortcutView,
    shownShortcutRows,
    revealedShortcutId,
    tree?.nodes,
    displayScope,
    allFlat,
    expanded,
    filterRevision,
    sortActive,
    searchActive,
    language,
    dataDictionary,
    favoritesOnly,
    favoriteRows,
    quizTree,
    quizScores,
    quizAnswers,
    taskStages,
    taskAssignee,
  ]);
  const hierarchicalOccurrences=groupedShortcutView||siblingSorting||projectedFilteredHierarchy&&!flatSorting;
  const tableOccurrenceRows=hierarchicalOccurrences
    ? projectMultiSortOutline(visibleRows,repeatedSortKey,multiValues,compareOccurrenceNodes,siblingSorting)
    : projectMultiSortRows(visibleRows,repeatedSortKey,multiValues,compareOccurrenceNodes);
  const outlineOccurrenceRows:MultiOccurrenceRow[]=hierarchicalOccurrences
    ? projectMultiSortOutline(outlineRows,repeatedSortKey,multiValues,compareOccurrenceNodes,siblingSorting)
    : repeatedSortKey?markPrimaryOccurrences(projectMultiSortRows(outlineRows,repeatedSortKey,multiValues,compareOccurrenceNodes)):outlineRows;
  const filteredTreeNodes = () => {
    if (favoritesOnly) return favoriteRows.map(({ node, parentId }) => ({ ...node, parentId }));
    return projectFilteredExport(tree?.nodes || [], allFlat, matching);
  };
  function toggle(id: string) {
    if(projectedFilteredHierarchy){
      if(!filterBranchIds?.has(id))return;
      setClosedFilterState(previous=>{
        const ids=new Set(previous.key===filterExpansionKey?previous.ids:[]);
        ids.has(id)?ids.delete(id):ids.add(id);
        return {key:filterExpansionKey,ids};
      });
      return;
    }
    setExpanded((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  function shortcutTarget(n: Node) {
    const target = n.shortcutTo && tree ? nodeIndex(tree.nodes).byId.get(n.shortcutTo) : undefined;
    return target && !target.shortcutTo ? target : undefined;
  }
  function revealLinkedNode(target: Node) {
    if (!tree || !nodeIndex(tree.nodes).byId.has(target.id)) return false;
    markVisit?.();
    if (groupedShortcutView && shortcutTarget(target))
      setShortcutGroupOpen(target.shortcutTo!, true);
    setRevealedShortcut(
      !nodeShortcutIsVisible(target, shortcutMode, undefined, shortcutOriginals)
        ? { treeId: tree.id, id: target.id }
        : null,
    );
    const ancestors = nodePath(tree.nodes, target.parentId).map((parent) => parent.id);
    setExpanded((prior) => new Set([...prior, ...ancestors]));
    setFavoritesOnly(false);
    clearFilters();
    setScope(view === "grid" || view === "slides" ? target.parentId : null);
    setSelected(target.id);
    requestNodeReveal({ treeId: tree.id, id: target.id });
    return true;
  }
  function openNodeShortcut(n: Node) {
    const target = shortcutTarget(n);
    return !!target && revealLinkedNode(target);
  }
  function depth(n: Node, revealInspector = true) {
    if (n.shortcutTo) {
      openNodeShortcut(n);
      return;
    }
    markVisit?.();
    setScope(n.id);
    setSelected(n.id, revealInspector);
    if (!favoritesOnly) clearFilters();
  }
  const revealedVisit=useRef<typeof restoredVisit>(null);
  useEffect(()=>{
    if(!tree || restoredVisit?.treeId!==tree.id || revealedVisit.current===restoredVisit)return;
    revealedVisit.current=restoredVisit;
    const node=tree.nodes.find(n=>n.id===restoredVisit.id);
    if(!node)return; // a deleted or currently inaccessible node never becomes a reveal target
    if(view==="tree" || view==="table") {
      const ancestors=nodePath(tree.nodes,node.parentId).map(n=>n.id);
      if(ancestors.some(id=>!expanded.has(id)))setExpanded(prev=>new Set([...prev,...ancestors]));
    }
    requestNodeReveal(restoredVisit);
  },[restoredVisit,tree?.id,tree?.nodes,view]);
  useEffect(() => {
    setDisplayLimit(200);
  }, [scope, view, search, searchOptions, sort, filters, shortcutMode, projectedFilteredHierarchy]);
  useEffect(() => {
    if (savedScope && tree && !tree.nodes.some((node) => node.id === savedScope)) setScope(null);
    if (savedSelected && tree && !tree.nodes.some((node) => node.id === savedSelected)) setSelected(null, false);
  }, [tree?.nodes, savedScope, savedSelected]);

  return {
    favoritesOnly,
    setFavoritesOnly,
    shortcutMode,
    flatShortcutView,
    flatCardSorting,
    groupedShortcutView,
    shortcutGroupParents,
    closedShortcutGroups,
    toggleShortcutGroup,
    showAllShortcutGroups,
    canToggleNodeShortcuts,
    setShortcutMode,
    favoriteIds: favorites.ids,
    favoritesReady: favorites.ready,
    toggleFavorite: favorites.toggle,
    setFavoriteNodes: favorites.setMany,
    cardFace,
    toggleCardFace,
    displayLimit,
    setDisplayLimit,
    nodeReveal,
    requestNodeReveal,
    selected,
    setSelected,
    inspectorCollapsed,
    setInspectorCollapsed,
    scope,
    displayScope,
    setScope,
    view,
    setView,
    expanded,
    setExpanded,
    search,
    setSearch,
    searchOptions,
    setSearchOptions,
    searchActive,
    smartSearchEnabled,
    semanticSearch,
    slide,
    setSlide,
    sort,
    tableSettingsSort,
    setSort,
    filters,
    setFilters,
    sortActive,
    projectedFilteredHierarchy,
    filterContextIds,
    filterEligibleIds,
    filterBranchIds,
    filterExpanded,
    setFilteredBranchesOpen,
    allFlat,
    matching,
    levelNodes,
    levelOccurrences,
    repeatedSortKey,
    tableOccurrenceRows,
    outlineOccurrenceRows,
    previewGridLevel,
    taskBoard,
    customKeys,
    keys,
    tableSettingsKeys,
    cardColumnKeys,
    label,
    propEntries,
    appliesTo,
    propsFor,
    shortcutTarget,
    openNodeShortcut,
    revealLinkedNode,
    cell,
    builtInCardFields,
    visibleRows,
    filteredTreeNodes,
    matchingExportFilters,
    compareExportNodes,
    sortWithinTree,
    exportVisibleNodes: () =>
      view === "tree"
        ? outlineRows.filter(({node})=>!filterContextIds?.has(node.id)).map(({ node }) => node)
        : view === "table"
          ? visibleRows.filter(({node})=>!filterContextIds?.has(node.id)).map(({ node }) => node)
          : levelNodes,
    toggle,
    depth,
    outlineRows,
    fieldInfo,
    tableColumns,
    propertyOperationsColumns,
    filterRule,
    setFilterRule,
    clearFilters,
    filterErrors,
    definitions,
  };
}
