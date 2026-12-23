"use client";
import { useEffect, useMemo, useState } from "react";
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
  groupShortcutRows,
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
import { useTableColumns } from "./useTableColumns";
import { useTreeFilters } from "./useTreeFilters";
import { useTreeColumns, type TreePresentationType } from "./useTreeColumns";
import { createTreeNodeComparator } from "../tree-sort";
import {
  projectFavoriteRows,
  projectFilteredExport,
  projectSearchOutline,
  projectShortcutRows,
} from "../tree-row-projections";

const requiredTaskColumns = ["status"];
const noRequiredColumns: string[] = [];

export function useTreePresentation(
  tree: Tree | null,
  types: TreePresentationType[] = baseTypes,
  viewerId: string | null = null,
  flattenColumnMatches?: (key: string) => boolean,
  taskAssignee?: (node: Node, t: (s: string) => string) => string,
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
    scope,
    setScope,
    view,
    setView,
    displayScope,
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
    cardColumnKeys,
    label,
    fieldInfo,
    cell,
    filterValue,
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
    keys,
    (viewerId || "guest") + ":" + (tree?.id || "none"),
    keys.includes("status") ? requiredTaskColumns : noRequiredColumns,
  );
  const {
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
    filterErrors,
    filterRevision,
  } = useTreeFilters({
    tree,
    keys,
    columnOrder: tableColumns.filterOrder,
    label,
    fieldInfo,
    appliesTo,
    filterValue,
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
  const resultScope = flatMatches ? null : displayScope;
  const allFlat = useMemo(
    () => (tree ? flatten(tree.nodes, resultScope) : []),
    [tree?.nodes, resultScope],
  );
  const favoriteRows = useMemo(
    () => (favoritesOnly ? projectFavoriteRows(allFlat, matching) : []),
    [
      allFlat,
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
          )
        : [],
    [
      flatShortcutView,
      groupedShortcutView,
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
  const levelNodes = (
    flatShortcutView
      ? projectedShortcutRows.map(({ node }) => node)
      : favoritesOnly
        ? favoriteRows.map(({ node }) => node)
        : flatMatches
          ? allFlat.map(({ node }) => node).filter(matching)
          : tree
            ? children(tree.nodes, scope).filter(matching)
            : []
  ).filter(shortcutVisible);
  function previewGridLevel(targetScope:string|null, entering:boolean) {
    const targetNodes = !tree ? [] : (
      !entering && flatMatches ? flatten(tree.nodes,null).map(({node})=>node).filter(matching)
        : children(tree.nodes,targetScope).filter(node=>entering||matching(node))
    ).filter(node=>nodeShortcutIsVisible(node,shortcutMode,undefined,shortcutOriginals));
    const target=targetScope?tree?.nodes.find(node=>node.id===targetScope):undefined;
    return {nodes:targetNodes,taskBoard:!!hasTaskStatus&&(targetNodes.some(n=>n.kind==="item")||(!targetNodes.length&&target?.kind==="item"))};
  }
  const taskGrid = hasTaskStatus && view === "grid";
  const scopeNode = scope ? tree?.nodes.find((node) => node.id === scope) : undefined;
  const taskBoard =
    !flatShortcutView &&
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
      : selectedNode && !shortcutVisible(selectedNode)
        ? null
        : savedSelected;
  function slideIndex(state: typeof presentation) {
    const byId = levelNodes.findIndex((n) => n.id === (state.selected ?? selected));
    return byId >= 0
      ? byId
      : favoritesOnly || flatShortcutView
        ? 0
        : Math.max(0, Math.min(levelNodes.length - 1, state.slide ?? 0));
  }
  const slide = slideIndex(presentation);
  const setSlide: React.Dispatch<React.SetStateAction<number>> = (next) => {
    if (!levelNodes.length) return;
    setPresentation((p) => {
      const requested = typeof next === "function" ? next(slideIndex(p)) : next;
      const index = Math.max(0, Math.min(levelNodes.length - 1, requested));
      return { ...p, slide: index, selected: levelNodes[index].id };
    });
  };
  const compareExportNodes = createTreeNodeComparator({
    sort,
    groupedShortcutView,
    language,
    fieldInfo,
    cell,
    filterValue,
    auditFor,
  });
  const visibleRows = useMemo<{ node: Node; depth: number; parentId?: string | null }[]>(() => {
    if (!tree) return [];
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
    if (compareExportNodes) {
      rows = groupedShortcutView
        ? groupShortcutRows(
            tree.nodes,
            rows.map((row) => row.node),
            compareExportNodes,
          )
        : [...rows].sort((a, b) => compareExportNodes(a.node, b.node));
    }
    return flatShortcutView ? rows : rows.filter(({ node }) => shortcutVisible(node));
  }, [
    shortcutMode,
    flatShortcutView,
    groupedShortcutView,
    shownShortcutRows,
    revealedShortcutId,
    tree?.nodes,
    tree?.nodeAudit,
    tree?.draftNodeAudit,
    displayScope,
    allFlat,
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
    if (flatShortcutView) return shownShortcutRows;
    if (favoritesOnly) return favoriteRows.filter(({ node }) => shortcutVisible(node));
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
  const filteredTreeNodes = () => {
    if (favoritesOnly) return favoriteRows.map(({ node, parentId }) => ({ ...node, parentId }));
    return projectFilteredExport(tree?.nodes || [], allFlat, matching);
  };
  function toggle(id: string) {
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
    setScope(n.id);
    setSelected(n.id, revealInspector);
    if (!favoritesOnly) clearFilters();
  }
  useEffect(() => {
    setDisplayLimit(200);
  }, [scope, view, search, searchOptions, sort, filters, shortcutMode]);
  useEffect(() => {
    if (scope && tree && !tree.nodes.some((node) => node.id === scope)) setScope(null);
    if (selected && tree && !tree.nodes.some((node) => node.id === selected)) setSelected(null);
  }, [tree?.nodes]);

  return {
    favoritesOnly,
    setFavoritesOnly,
    shortcutMode,
    flatShortcutView,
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
    slide,
    setSlide,
    sort,
    setSort,
    filters,
    setFilters,
    sortActive,
    allFlat,
    matching,
    levelNodes,
    previewGridLevel,
    taskBoard,
    customKeys,
    keys,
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
    exportVisibleNodes: () =>
      view === "tree"
        ? outlineRows.map(({ node }) => node)
        : view === "table"
          ? visibleRows.map(({ node }) => node)
          : levelNodes,
    toggle,
    depth,
    outlineRows,
    fieldInfo,
    tableColumns,
    filterRule,
    setFilterRule,
    clearFilters,
    filterErrors,
    definitions,
  };
}
