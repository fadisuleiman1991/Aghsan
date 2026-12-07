"use client";
import { taskLabels, taskStates, taskStatus } from "../../../domain/trees/tasks";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { useSavedState, useSettings } from "../../preferences/settings-store";
import { quizKinds, quizResults } from "../../../domain/trees/quiz";
import { isQuizColumn, quizColumns, quizColumnLabels, quizColumnValue, quizKindLabel } from "../../../domain/trees/quiz-columns";
import { useEffect, useMemo, useState } from "react";
import type { FilterRule, FilterType } from "../../../domain/filtering/filtering";
import { compileFilter, defaultRule, filterActive } from "../../../domain/filtering/filtering";
import type { Node, Property, Tree } from "../../../domain/trees/model";
import { baseTypes, children, flatten, nodeIndex, nodePath, visibleOutline } from "../../../domain/trees/model";
import {
  definitionColumns,
  inferDefinitions,
  propertyValue,
} from "../../../domain/properties/tree-properties";
import { usePreferences } from "../../preferences/preferences";
import { useNodeFavorites } from "./useNodeFavorites";
import { findTranslation } from "../../../domain/trees/manual-data-translations";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { localizedPropertyValue } from "../../../domain/properties/localized-tree-properties";
import { cardValue } from "../../../domain/trees/card-faces";
const noQuizAnswers: Record<string, string> = {};
type Kind = "tree" | "grid" | "table" | "slides";
export function useTreePresentation(tree: Tree | null, types: {id:string;name:string;semantics?:string}[] = baseTypes, viewerId: string | null = null) {
  const { activeLanguage: language, dataDictionary, answerDictionaries, t: $tr } = usePreferences();
  const [presentation, setPresentation] = useSavedState<any>(
    "tree:" + (tree?.id || "none") + ":view",
    {},
  );
  const cardFace: "image" | "description" =
    presentation.cardFace === "description" ? "description" : "image";
  const toggleCardFace = () =>
    setPresentation((p: any) => ({
      ...p,
      cardFace: p.cardFace === "description" ? "image" : "description",
    }));
  const [displayLimit, setDisplayLimit] = useState(200);
  const [favoriteFilterKey, setFavoriteFilterKey] = useState<string | null>(null);
  const favoriteViewKey = tree ? JSON.stringify([viewerId, tree.id]) : null;
  const favorites = useNodeFavorites(tree, viewerId);
  const favoritesOnly = favorites.ready && favoriteFilterKey === favoriteViewKey;
  function setFavoritesOnly(enabled: boolean) {
    setFavoriteFilterKey(enabled ? favoriteViewKey : null);
  }
  const savedSelected: string | null =
    presentation.selected ?? tree?.nodes[0]?.id ?? null;
  const scope: string | null = presentation.scope ?? null;
  const view: Kind = ["tree", "grid", "table", "slides"].includes(
    presentation.view,
  )
    ? presentation.view
    : "tree";
  const displayScope = view === "tree" || view === "table" ? null : scope;
  const expanded = new Set<string>(
    presentation.expanded ??
      tree?.nodes.filter((n) => !n.parentId).map((n) => n.id) ??
      [],
  );
  function updateField(key: string, next: any, initial: any) {
    setPresentation((p: any) => ({
      ...p,
      [key]: typeof next === "function" ? next(p[key] ?? initial) : next,
    }));
  }
  const setSelectedValue: React.Dispatch<
    React.SetStateAction<string | null>
  > = (next) => updateField("selected", next, savedSelected);
  function revealPath(state: typeof presentation, id: string | null, includeTarget: boolean) {
    if (!tree || !id) return state.expanded;
    const path = nodePath(tree.nodes, id);
    if (!includeTarget || !children(tree.nodes, id).length) path.pop();
    return [...new Set<string>([
      ...(state.expanded ?? expanded),
      ...path.map((node) => node.id),
    ])];
  }
  const setScope: React.Dispatch<React.SetStateAction<string | null>> = (next) =>
    setPresentation((p: any) => {
      const target = typeof next === "function" ? next(p.scope ?? null) : next;
      return { ...p, scope: target, slide: 0, expanded: revealPath(p, target, true) };
    });
  const setView: React.Dispatch<React.SetStateAction<Kind>> = (next) =>
    setPresentation((p: any) => {
      const target = typeof next === "function" ? next(p.view ?? view) : next;
      if (target === "tree" || target === "table")
        return { ...p, view: target, expanded: revealPath(p, p.selected ?? savedSelected, false) };
      if (favoritesOnly) return { ...p, view: target, slide: 0 };
      const id = p.selected ?? savedSelected;
      const currentScope = p.scope ?? null;
      const node = id !== currentScope ? tree?.nodes.find((n) => n.id === id) : undefined;
      const parent = node?.parentId ?? null;
      // Grid and slides show siblings. Keep a deeply selected node by entering its level.
      return node && parent !== currentScope
        ? { ...p, view: target, scope: parent, slide: 0 }
        : { ...p, view: target };
    });
  const setExpanded: React.Dispatch<React.SetStateAction<Set<string>>> = (
    next,
  ) =>
    setPresentation((p: any) => ({
      ...p,
      expanded: Array.from(
        typeof next === "function"
          ? next(new Set(p.expanded ?? Array.from(expanded)))
          : next,
      ),
    }));
  const inspectorCollapsed = !!presentation.inspectorCollapsed;
  const setInspectorCollapsed: React.Dispatch<React.SetStateAction<boolean>> = (
    next,
  ) => updateField("inspectorCollapsed", next, inspectorCollapsed);
  const [search, setSearch] = useState("");
  function setSelected(value: React.SetStateAction<string | null>, revealInspector = true) {
    setSelectedValue(value);
    if (revealInspector) setInspectorCollapsed(false);
  }
  const [searchOptions, setSearchOptions] = useState({
    ...defaultRule(),
    field: "all",
  });
  const [savedSort, setSort] = useState<{ key: string; dir: number } | null>(null),
    [filters, setFilters] = useState<Record<string, FilterRule>>({});
  const definitions = useMemo(
    () => tree?.propertyDefinitions || inferDefinitions(tree?.nodes || []),
    [tree?.propertyDefinitions, tree?.nodes],
  );
  const propertyColumns = useMemo(
    () => definitionColumns(definitions, "", language),
    [definitions, language],
  );
  const customKeys = propertyColumns.map((c) => c.key.slice(2));
  const propertyDefinitionsById = useMemo(() => new Map(propertyColumns.map(({ definition }) => [definition.id, definition])), [propertyColumns]);
  const propertyTypes = useMemo(() => new Map(
    propertyColumns.map(({ definition }) => [definition.id, definition.type]),
  ), [propertyColumns]);
  const hasTaskStatus = !!tree && !isMetaTree(tree) && (types.find((t) => t.id === tree.type)?.semantics ?? tree.type) === "tasks";
  const quizTree = !!tree && !isMetaTree(tree) &&
    (types.find((t) => t.id === tree.type)?.semantics ?? tree.type) === "quiz";
  const hasQuizColumns = view === "table" && quizTree;
  const { ready: settingsReady, owner: settingsOwner } = useSettings();
  const [storedQuizAnswers] = useSavedState("tree:" + (tree?.id ?? "none") + ":quizAnswers", noQuizAnswers);
  const quizAnswers = settingsReady && settingsOwner === viewerId ? storedQuizAnswers : noQuizAnswers;
  const quizSummary = useMemo(() => hasQuizColumns && tree
    ? quizResults(tree.nodes, quizAnswers, answerDictionaries) : undefined, [hasQuizColumns, tree?.nodes, quizAnswers, answerDictionaries]);
  const quizScores = quizSummary?.scores;
  const keys = [
    "name",
    ...(hasTaskStatus ? ["status"] : []),
    ...(hasQuizColumns ? quizColumns : []),
    "kind",
    ...(isMetaTree(tree) ? ["metaVisibility", "metaType"] : ["description"]),
    "color",
    ...(!isMetaTree(tree) ? ["image", ...propertyColumns.map((c) => c.key)] : []),
  ];
  const sort = savedSort && keys.includes(savedSort.key) ? savedSort : null;
  const label = (k: string) => isQuizColumn(k) ? $tr(quizColumnLabels[k]) :
    (
      ({
        name: $tr(messages.name),
        status: $tr(messages.taskStatusLabel),
        kind: $tr(messages.representation),
        description: $tr(messages.description),
        color: $tr(messages.color),
        image: $tr(messages.nodeAttachment),
        metaVisibility: $tr(messages.visibility),
        metaType: $tr(messages.type),
      }) as Record<string, string>
    )[k] ||
    propertyColumns.find((c) => c.key === k)?.label ||
    k.replace(/^p:/, "");
  const fieldInfo = (
    k: string,
  ): {
    type: FilterType;
    options: string[];
    optionLabels?: Record<string, string>;
    swatches?: boolean;
  } => {
    const propertyType = propertyDefinitionsById.get(k.slice(2))?.type;
    return k === "quizPoints" || k === "quizGrade" || k === "quizPassMinimum" ? { type: "number", options: [] }
      : k === "quizKind" ? {
        type: "select", options: [...quizKinds],
        optionLabels: Object.fromEntries(quizKinds.map((kind) => [kind, quizKindLabel(kind, $tr)])),
      } : k === "status" ? {
      type: "select", options: [...taskStates],
      optionLabels: Object.fromEntries(taskStates.map((status) => [status, $tr(taskLabels[status])])),
    } : k === "metaType" ? {type:"select",options:types.map(t=>t.id),optionLabels:Object.fromEntries(types.map(t=>[t.id,$tr(t.name)]))} : k === "metaVisibility" ? {type:"select", options:["private","public","requestPublic"],optionLabels:{private:$tr(messages.private),public:$tr(messages.public),requestPublic:$tr(messages.awaitingAdministratorApproval)}} : k === "color"
      ? {
          type: "select",
          options: [...new Set((tree?.nodes || []).map((n) => n.color))].sort(),
          swatches: true,
        }
      : k === "kind"
        ? {
            type: "select",
            options: ["category", "item"],
            optionLabels: { category: $tr(messages.category), item: $tr(messages.item) },
          }
        : {
            type: propertyType === "multiline" ? "text" : propertyType || "text",
            options: propertyDefinitionsById.get(k.slice(2))?.options || [],
            optionLabels: Object.fromEntries((propertyDefinitionsById.get(k.slice(2))?.options || []).map((option) => [
              option, findTranslation(propertyDefinitionsById.get(k.slice(2))?.dataTranslations, option, language) || option,
            ])),
          };
  };
  function propEntries(props: Property[], prefix = "", node?: Node): [string, string][] {
    return props.flatMap((p) => {
      const key = prefix ? prefix + " / " + p.name : p.name;
      return [
        [key, node ? localizedPropertyValue(node, p, language, propertyTypes.get(p.id), dataDictionary, propertyDefinitionsById.get(p.id)) : p.value] as [string, string],
        ...propEntries(p.children, key, node),
      ];
    });
  }
  function cell(n: Node, k: string) {
    if (isQuizColumn(k)) return hasQuizColumns
      ? quizColumnValue(
        n, k, quizScores?.get(n.id), Object.hasOwn(quizAnswers, n.id) ? quizAnswers[n.id] : undefined,
        $tr, quizSummary?.minimums.get(n.id), (source) => translatedTreeText(n, source, language, dataDictionary),
      ) : "";
    if (k === "status") return $tr(taskLabels[taskStatus(n)]);
    return k === "metaVisibility" ? (n.kind === "category" ? "" : $tr(n.metaVisibility === "public" ? messages.public : n.metaVisibility === "requestPublic" ? messages.awaitingAdministratorApproval : messages.private)) : k === "metaType" ? $tr(types.find(t=>t.id===n.metaType)?.name || n.metaType || "") : k === "kind"
      ? n.kind === "category"
        ? $tr(messages.category)
        : $tr(messages.item)
      : cardValue(n, k, language, propertyTypes, dataDictionary, propertyDefinitionsById);
  }
  const filterRule = (key: string) =>
    filters[key] || defaultRule(fieldInfo(key).type);
  const setFilterRule = (key: string, rule: FilterRule) =>
    setFilters((f) => ({ ...f, [key]: rule }));
  const activeColumnFilters = Object.entries(filters).filter(([key, r]) =>
    keys.includes(key) && filterActive(r),
  );
  const sortActive = !!sort || activeColumnFilters.length > 0;
  const searchField = searchOptions.field === "all" || keys.includes(searchOptions.field) ? searchOptions.field : "all";
  const searchActive = filterActive({ ...searchOptions, value: search });
  const compiled = useMemo(() => {
    const columns = activeColumnFilters.map(([key, rule]) => ({
      key,
      ...compileFilter(rule, fieldInfo(key).type),
    }));
    const searchFilter = compileFilter(
      { ...searchOptions, value: search, exclude: false },
      searchField === "all"
        ? "text"
        : fieldInfo(searchField).type,
    );
    return {
      columns,
      searchFilter,
      errors: [
        ...columns.map((c) =>
          c.error ? label(c.key) + ": " + $tr(c.error) : "",
        ),
        searchFilter.error ? $tr(searchFilter.error) : "",
      ].filter(Boolean),
    };
  }, [filters, search, searchOptions, searchField, hasTaskStatus, hasQuizColumns, definitions, language, dataDictionary]);
  function filterValue(n: Node, key: string) {
    switch (key) {
      case "status": return taskStatus(n);
      case "quizKind": return n.kind === "item" ? n.quiz?.kind ?? "" : "";
      case "kind": return n.kind;
      case "metaVisibility": return n.metaVisibility || "";
      case "metaType": return n.metaType || "";
      default: {
        const id = key.startsWith("p:") ? key.slice(2) : "";
        const type = propertyTypes.get(id);
        return type === "number" || type === "select" ? propertyValue(n.props, id) : cell(n, key);
      }
    }
  }
  const matching = (n: Node) => {
    if (compiled.errors.length || (favoritesOnly && !favorites.ids.has(n.id))) return false;
    if (!compiled.columns.every((column) => column.test(filterValue(n, column.key)))) return false;
    if (!searchActive) return true;
    const quiz = quizTree && n.kind === "item" ? n.quiz : undefined;
    const quizText = quiz ? [quiz.prompt, ...quiz.choices, quiz.correctExplanation, quiz.wrongExplanation] : [];
    const values =
      searchField === "all"
        ? [
            n.name,
            n.description,
            cell(n, "name"),
            cell(n, "description"),
            cell(n, "kind"),
            ...(hasTaskStatus ? [cell(n, "status")] : []),
            ...(isMetaTree(tree) ? [cell(n,"metaVisibility"),cell(n,"metaType")] : []),
            ...propEntries(n.props).flatMap(([k, v]) => [k, v]),
            ...propEntries(n.props, "", n).map(([, value]) => value),
            ...quizText.flatMap((source) => [source, translatedTreeText(n, source, language, dataDictionary)]),
          ]
        : [filterValue(n, searchField)];
    const hit =
      searchOptions.operator === "empty"
        ? values.every((v) => compiled.searchFilter.test(v))
        : values.some((v) => compiled.searchFilter.test(v));
    return searchOptions.exclude ? !hit : hit;
  };
  const allFlat = useMemo(
    () => (tree ? flatten(tree.nodes, displayScope) : []),
    [tree?.nodes, displayScope],
  );
  // Only matched favorites are shown. Project their depth onto the closest
  // visible favorite ancestor, retaining hierarchy without showing other nodes.
  const favoriteRows = useMemo(() => {
    if (!favoritesOnly) return [];
    const nearest = new Map<string, { id: string; depth: number } | undefined>();
    return allFlat.flatMap(({ node }) => {
      const parent = node.parentId ? nearest.get(node.parentId) : undefined;
      if (!matching(node)) {
        nearest.set(node.id, parent);
        return [];
      }
      const depth = parent ? parent.depth + 1 : 0;
      nearest.set(node.id, { id: node.id, depth });
      return [{ node, depth, parentId: parent?.id ?? null }];
    });
  }, [allFlat, favoritesOnly, favorites.ids, compiled, language, dataDictionary, definitions, quizTree, quizScores, quizAnswers]);
  const levelNodes = favoritesOnly
    ? favoriteRows.map(({ node }) => node)
    : tree ? children(tree.nodes, scope).filter(matching) : [];
  const selected = favoritesOnly
    ? favorites.ids.has(savedSelected ?? "") && favoriteRows.some(({ node }) => node.id === savedSelected)
      ? savedSelected
      : favoriteRows[0]?.node.id ?? null
    : savedSelected;
  function slideIndex(state: typeof presentation) {
    const byId = levelNodes.findIndex((n) => n.id === (state.selected ?? selected));
    return byId >= 0 ? byId : favoritesOnly ? 0 : Math.max(0, Math.min(levelNodes.length - 1, state.slide ?? 0));
  }
  const slide = slideIndex(presentation);
  const setSlide: React.Dispatch<React.SetStateAction<number>> = (next) => {
    if (!levelNodes.length) return;
    setPresentation((p: any) => {
      const requested = typeof next === "function" ? next(slideIndex(p)) : next;
      const index = Math.max(0, Math.min(levelNodes.length - 1, requested));
      return { ...p, slide: index, selected: levelNodes[index].id };
    });
  };
  const visibleRows = useMemo(() => {
    if (!tree) return [];
    let rows = favoritesOnly ? favoriteRows : allFlat.filter(({ node }) => matching(node));
    if (!favoritesOnly && !sortActive && !searchActive) {
      const visible = new Set(
        visibleOutline(tree.nodes, displayScope, expanded).map((r) => r.node.id),
      );
      rows = rows.filter((r) => visible.has(r.node.id));
    }
    if (sort)
      rows = [...rows].sort((a, b) => {
        const numeric = fieldInfo(sort.key).type === "number";
        const value = numeric ? filterValue : cell;
        const x = value(a.node, sort.key), y = value(b.node, sort.key);
        if (numeric) {
          if (x.trim() === "" || y.trim() === "")
            return x.trim() === "" ? (y.trim() === "" ? 0 : 1) : -1;
          return sort.dir * (Number(x) - Number(y));
        }
        return sort.dir * x.localeCompare(y, language, { numeric: true });
      });
    return rows;
  }, [tree?.nodes, displayScope, expanded, sort, compiled, language, dataDictionary, definitions, favoritesOnly, favoriteRows, quizTree, quizScores, quizAnswers]);
  const outlineRows = useMemo(() => {
    if (!tree) return [];
    if (favoritesOnly) return favoriteRows;
    if (!sortActive && !searchActive)
      return visibleOutline(tree.nodes, displayScope, expanded);
    // Retain ancestor paths for context while displaying only matches in table/grid/slides.
    const index = nodeIndex(tree.nodes),
      keep = new Set<string>();
    for (const { node } of allFlat)
      if (matching(node)) {
        let id: string | null = node.id;
        while (id && !keep.has(id)) {
          keep.add(id);
          id = index.byId.get(id)?.parentId || null;
        }
      }
    return allFlat.filter((r) => keep.has(r.node.id));
  }, [
    tree?.nodes,
    displayScope,
    expanded,
    compiled,
    sortActive,
    searchActive,
    language,
    dataDictionary,
    favoritesOnly,
    favoriteRows,
    quizTree,
    quizScores,
    quizAnswers,
  ]);
  const filteredTreeNodes = () => {
    if (favoritesOnly)
      return favoriteRows.map(({ node, parentId }) => ({ ...node, parentId }));
    const keep = new Set<string>(),
      index = tree ? nodeIndex(tree.nodes) : null;
    for (const { node } of allFlat)
      if (matching(node)) {
        let id: string | null = node.id;
        while (id && !keep.has(id)) {
          keep.add(id);
          id = index?.byId.get(id)?.parentId || null;
        }
      }
    return (tree?.nodes || [])
      .filter((n) => keep.has(n.id))
      .map((n) => ({
        ...n,
        parentId: n.parentId && keep.has(n.parentId) ? n.parentId : null,
      }));
  };
  function toggle(id: string) {
    setExpanded((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  function clearFilters() {
    setSearch("");
    setSearchOptions({ ...defaultRule(), field: "all" });
    setFilters({});
    setSort(null);
  }
  function depth(n: Node) {
    setScope(n.id);
    setSelected(n.id);
    if (!favoritesOnly) clearFilters();
  }
  useEffect(() => {
    setDisplayLimit(200);
  }, [scope, view, search, searchOptions, sort, filters]);
  useEffect(() => {
    if (scope && tree && !tree.nodes.some((node) => node.id === scope))
      setScope(null);
    if (selected && tree && !tree.nodes.some((node) => node.id === selected))
      setSelected(null);
  }, [tree?.nodes]);

  return {
    favoritesOnly,
    setFavoritesOnly,
    favoriteIds: favorites.ids,
    favoritesReady: favorites.ready,
    toggleFavorite: favorites.toggle,
    cardFace,
    toggleCardFace,
    displayLimit,
    setDisplayLimit,
    selected,
    setSelected,
    inspectorCollapsed,
    setInspectorCollapsed,
    scope,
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
    customKeys,
    keys,
    label,
    propEntries,
    cell,
    visibleRows,
    filteredTreeNodes,
    toggle,
    depth,
    outlineRows,
    fieldInfo,
    filterRule,
    setFilterRule,
    clearFilters,
    filterErrors: compiled.errors,
    definitions,
  };
}
