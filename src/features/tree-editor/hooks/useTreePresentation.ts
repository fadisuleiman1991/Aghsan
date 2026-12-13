"use client";
import { visibleNodeAudit } from "../../../domain/trees/node-audit";
import { isNodeAuditColumn, nodeAuditColumns, nodeAuditColumnValue, nodeAuditLabels } from "../../../domain/trees/node-audit-columns";
import { currentTaskStage, orderedTaskStages, taskStageTitle } from "../../../domain/trees/task-stages";
import { allowedParentRelationsColumn, childRelationsColumn, parentRelationColumn, relationCellText } from "../../../domain/trees/node-relations";
import { defaultNodeLevels, levelIdFor } from "../../../domain/trees/node-levels";
import { propertyApplies, visibleProperties } from "../../../domain/properties/property-applicability";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { useSavedState, useSettings } from "../../preferences/settings-store";
import { quizKinds, quizResults } from "../../../domain/trees/quiz";
import { isQuizColumn, quizColumns, quizColumnLabels, quizColumnValue, quizKindLabel } from "../../../domain/trees/quiz-columns";
import { useEffect, useMemo, useState } from "react";
import type { FilterRule, FilterType } from "../../../domain/filtering/filtering";
import { defaultRule, filterActive } from "../../../domain/filtering/filtering";
import type { Node, Property, Tree } from "../../../domain/trees/model";
import { baseTypes, children, displayTreeTypeName, flatten, nodeIndex, nodePath, visibleOutline } from "../../../domain/trees/model";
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
import { capabilityValues, interfaceCapabilities, isCapabilityColumn, migrateCapabilityFilters } from "../../app-management/interface-capabilities";
import { cardMetadataFields, cardValue } from "../../../domain/trees/card-faces";
import { allNodeSearchValues, compileTreeColumnFilter, matchingAncestorIds, searchValuesMatch } from "../tree-search";
import { groupShortcutRows, nodeShortcutIsVisible, shortcutDisplayMode, shortcutOriginalColumn, shortcutOriginalIds, type ShortcutDisplayMode } from "../../../domain/trees/node-shortcuts";
import { useSavedTreeNavigation } from "./useSavedTreeNavigation";

const noQuizAnswers: Record<string, string> = {};
export function useTreePresentation(tree: Tree | null, types: (import("../../../domain/library/localized-library-name").LibraryNameItem & {id:string;semantics?:string})[] = baseTypes, viewerId: string | null = null, flattenColumnMatches?: (key: string) => boolean) {
  const { activeLanguage: language, dataDictionary, answerDictionaries, t: $tr } = usePreferences();
  const displayType = (type: typeof types[number]) => displayTreeTypeName(type, language, $tr);
  const typeNames = new Map(types.map(type => [type.id, displayType(type)]));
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
    presentation, setPresentation, cardFace, toggleCardFace,
    savedSelected, setSelected, scope, setScope, view, setView, displayScope,
    expanded, setExpanded, inspectorCollapsed, setInspectorCollapsed,
  } = useSavedTreeNavigation(tree, favoritesOnly);
  const [search, setSearch] = useState("");
  const [searchOptions, setSearchOptions] = useState({
    ...defaultRule(),
    field: "all",
  });
  const [savedSort, setSort] = useState<{ key: string; dir: number } | null>(null),
    [savedFilters, setFilters] = useState<Record<string, FilterRule>>({});
  const filters=tree?.id==="system-interface"?migrateCapabilityFilters(savedFilters):savedFilters;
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
  const taskStages = useMemo(() => orderedTaskStages(tree?.taskStages), [tree?.taskStages]);
  const quizTree = !!tree && !isMetaTree(tree) &&
    (types.find((t) => t.id === tree.type)?.semantics ?? tree.type) === "quiz";
  const hasQuizColumns = view === "table" && quizTree;
  const canReadAudit = !!viewerId && !!tree && tree.owner === viewerId && !isMetaTree(tree);
  const hasAuditColumns = view === "table" && canReadAudit;
  const auditDates = useMemo(() => new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }), [language]);
  const auditFor = (id: string) => visibleNodeAudit(id, tree?.nodeAudit, tree?.draftNodeAudit);
  const { ready: settingsReady, owner: settingsOwner } = useSettings();
  const [storedShortcutMode, storeShortcutMode] = useSavedState<ShortcutDisplayMode | boolean>(
    "tree:" + (tree?.id ?? "none") + ":hideNodeShortcuts", "all",
  );
  const [revealedShortcut, setRevealedShortcut] = useState<{ treeId: string; id: string } | null>(null);
  const shortcutMode = tree && !isMetaTree(tree) && settingsReady && settingsOwner === viewerId
    ? shortcutDisplayMode(storedShortcutMode) : "all";
  const groupedShortcutView = shortcutMode === "linked";
  const flatShortcutView = shortcutMode === "only" || groupedShortcutView;
  const [closedGroups, setClosedGroups] = useState<{ treeId: string; ids: ReadonlySet<string> } | null>(null);
  const closedShortcutGroups = closedGroups?.treeId === tree?.id ? closedGroups?.ids : undefined;
  function setShortcutGroupOpen(id: string, open: boolean) {
    if (!tree) return;
    setClosedGroups(previous => {
      const ids = new Set(previous?.treeId === tree.id ? previous.ids : []);
      if (open) ids.delete(id);
      else ids.add(id);
      return { treeId: tree.id, ids };
    });
  }

  const shortcutOriginals = useMemo(() =>
    shortcutMode === "linked" && tree ? shortcutOriginalIds(tree.nodes) : undefined,
  [shortcutMode, tree?.nodes]);
  const hasNodeShortcuts = useMemo(() => tree?.nodes.some(node => !!node.shortcutTo) ?? false, [tree?.nodes]);
  const canToggleNodeShortcuts = !!tree && !isMetaTree(tree) && (hasNodeShortcuts || shortcutMode !== "all");
  const revealedShortcutId = revealedShortcut && revealedShortcut.treeId === tree?.id && savedSelected === revealedShortcut.id
    ? revealedShortcut.id : undefined;
  const shortcutVisible = (node: Node) => nodeShortcutIsVisible(node, shortcutMode, revealedShortcutId, shortcutOriginals);
  function setShortcutMode(mode: ShortcutDisplayMode) {
    if (!tree || isMetaTree(tree) || shortcutMode === mode) return;
    setRevealedShortcut(null);
    storeShortcutMode(mode);
  }
  useEffect(() => {
    if (revealedShortcut && revealedShortcutId === undefined) setRevealedShortcut(null);
  }, [revealedShortcut, revealedShortcutId]);

  const [storedQuizAnswers] = useSavedState("tree:" + (tree?.id ?? "none") + ":quizAnswers", noQuizAnswers);
  const quizAnswers = settingsReady && settingsOwner === viewerId ? storedQuizAnswers : noQuizAnswers;
  const quizSummary = useMemo(() => hasQuizColumns && tree
    ? quizResults(tree.nodes, quizAnswers, answerDictionaries) : undefined, [hasQuizColumns, tree?.nodes, quizAnswers, answerDictionaries]);
  const quizScores = quizSummary?.scores;
  const hasShortcutOriginalColumn = view === "table" && hasNodeShortcuts && shortcutMode !== "without";
  const relationLabels = useMemo(() => new Map(tree?.relationTypes?.map(({ id, label }) => [id, label])), [tree?.relationTypes]);
  const hasRelations = relationLabels.size > 0;
  const builtInCardFields = useMemo(() => cardMetadataFields({
    audit: canReadAudit, relations: hasRelations, shortcuts: hasNodeShortcuts,
  }), [canReadAudit, hasRelations, hasNodeShortcuts]);
  const keys = [
    "name",
    ...(hasShortcutOriginalColumn ? [shortcutOriginalColumn] : []),
    ...(relationLabels.size ? [parentRelationColumn, allowedParentRelationsColumn, childRelationsColumn] : []),
    ...(hasTaskStatus ? ["status"] : []),
    ...(hasQuizColumns ? quizColumns : []),
    "kind",
    ...(isMetaTree(tree) ? ["metaVisibility", "metaType", "metaArchived"] : ["description"]),
    "color",
    ...(!isMetaTree(tree) ? ["image", ...propertyColumns.map((c) => c.key)] : []),
    ...(hasAuditColumns ? nodeAuditColumns : []),
  ];
  const sort = savedSort && keys.includes(savedSort.key) ? savedSort : null;
  const label = (k: string) => isNodeAuditColumn(k) ? $tr(nodeAuditLabels[k]) : isQuizColumn(k) ? $tr(quizColumnLabels[k]) :
    (
      ({
        name: $tr(messages.name),
        [allowedParentRelationsColumn]: $tr(messages.allowedParentRelations),
        [childRelationsColumn]: $tr(messages.allowedChildRelations),
        [parentRelationColumn]: $tr(messages.relationToParent),
        [shortcutOriginalColumn]: $tr(messages.nodeShortcutTarget),
        status: $tr(messages.taskStatusLabel),
        kind: $tr(messages.representation),
        description: $tr(messages.description),
        color: $tr(messages.color),
        image: $tr(messages.nodeAttachment),
        metaVisibility: $tr(messages.visibility),
        metaType: $tr(messages.type),
        metaArchived: $tr(messages.libraryArchiveColumn),
      }) as Record<string, string>
    )[k] ||
    propertyColumns.find((c) => c.key === k)?.label ||
    k.replace(/^p:/, "");
  const levelLabels = Object.fromEntries((tree?.nodeLevels ?? defaultNodeLevels).map(({ id, label }) => [
    id, label || $tr(id === "category" ? messages.category : messages.item),
  ]));
  const fieldInfo = (
    k: string,
  ): {
    type: FilterType;
    options: string[];
    optionLabels?: Record<string, string>;
    swatches?: boolean;
  } => {
    if (k === parentRelationColumn) return { type: "select", options: [...relationLabels.keys()], optionLabels: Object.fromEntries(relationLabels) };
    const propertyType = propertyDefinitionsById.get(k.slice(2))?.type;
    return k === "quizPoints" || k === "quizGrade" || k === "quizPassMinimum" ? { type: "number", options: [] }
      : k === "quizKind" ? {
        type: "select", options: [...quizKinds],
        optionLabels: Object.fromEntries(quizKinds.map((kind) => [kind, quizKindLabel(kind, $tr)])),
      } : k === "status" ? {
      type: "select", options: taskStages.map(stage => stage.id),
      optionLabels: Object.fromEntries(taskStages.map(stage => [stage.id, taskStageTitle(stage, $tr)])),
    } : k === "metaArchived" ? { type:"select", options:["archived","active"], optionLabels:{archived:$tr(messages.libraryArchived),active:$tr(messages.libraryNotArchived)} } : k === "metaType" ? {type:"select",options:types.map(t=>t.id),optionLabels:Object.fromEntries(typeNames)} : k === "metaVisibility" ? {type:"select", options:["private","public","requestPublic"],optionLabels:{private:$tr(messages.private),public:$tr(messages.public),requestPublic:$tr(messages.awaitingAdministratorApproval)}} : k === "color"
      ? {
          type: "select",
          options: [...new Set((tree?.nodes || []).map((n) => n.color))].sort(),
          swatches: true,
        }
      : k === "kind"
        ? {
            type: "select",
            options: Object.keys(levelLabels),
            optionLabels: levelLabels,
          }
        : {
            type: propertyType === "multiline" ? "text" : propertyType || "text",
            options: propertyDefinitionsById.get(k.slice(2))?.options || [],
            optionLabels: Object.fromEntries((propertyDefinitionsById.get(k.slice(2))?.options || []).map((option) => [
              option, findTranslation(propertyDefinitionsById.get(k.slice(2))?.dataTranslations, option, language) || option,
            ])),
          };
  };
  const appliesTo = (node: Node, key: string) => key === shortcutOriginalColumn ? !!node.shortcutTo
    : !key.startsWith("p:") || propertyApplies(propertyDefinitionsById.get(key.slice(2)), node);
  const propsFor = (node: Node) => visibleProperties(node.props, propertyDefinitionsById, node);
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
    if (!appliesTo(n, k)) return "";
    if (k === parentRelationColumn || k === allowedParentRelationsColumn || k === childRelationsColumn) return relationCellText(n, k, relationLabels, $tr);
    if (k === shortcutOriginalColumn) {
      const original = shortcutTarget(n);
      return original ? translatedTreeText(original, original.name, language, dataDictionary) : $tr(messages.shortcutOriginalUnavailable);
    }
    if(tree?.id==="system-interface"&&isCapabilityColumn(k)){
      const selected=new Set(capabilityValues(propertyValue(n.props,k.slice(2))));
      return interfaceCapabilities.filter(({id})=>selected.has(id)).map(({label})=>$tr(label)).join(" · ");
    }
    if (isNodeAuditColumn(k)) return canReadAudit ? nodeAuditColumnValue(auditFor(n.id), k, language, auditDates) : "";
    if (isQuizColumn(k)) return hasQuizColumns
      ? quizColumnValue(
        n, k, quizScores?.get(n.id), Object.hasOwn(quizAnswers, n.id) ? quizAnswers[n.id] : undefined,
        $tr, quizSummary?.minimums.get(n.id), (source) => translatedTreeText(n, source, language, dataDictionary),
      ) : "";
    if (k === "status") return n.shortcutTo ? "" : taskStageTitle(currentTaskStage(n, taskStages), $tr);
    if (k === "metaArchived") return $tr(n.metaArchived ? messages.libraryArchived : messages.libraryNotArchived);
    return k === "metaVisibility" ? (n.kind === "category" ? "" : $tr(n.metaVisibility === "public" ? messages.public : n.metaVisibility === "requestPublic" ? messages.awaitingAdministratorApproval : messages.private)) : k === "metaType" ? (typeNames.get(n.metaType || "") || n.metaType || "") : k === "kind"
      ? levelLabels[levelIdFor(n)] ?? levelLabels[n.kind]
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
  const flatMatches = flattenColumnMatches && activeColumnFilters.some(([key]) => flattenColumnMatches(key));
  const searchField = searchOptions.field === "all" || keys.includes(searchOptions.field) ? searchOptions.field : "all";
  const searchActive = filterActive({ ...searchOptions, value: search });
  function compileColumn(key: string, rule: FilterRule) {
    const type = key==="all" ? "text" : fieldInfo(key).type;
    return compileTreeColumnFilter(tree?.id, key, type, rule, propertyDefinitionsById.get(key.slice(2))?.dataTranslations);
  }
  const compiled = useMemo(() => {
    const columns = activeColumnFilters.map(([key, rule]) => ({
      key,
      ...compileColumn(key,rule),
    }));
    const searchFilter = compileColumn(searchField,{ ...searchOptions, value: search, exclude: false });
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
  }, [filters, search, searchOptions, searchField, hasTaskStatus, hasQuizColumns, hasAuditColumns, hasShortcutOriginalColumn, relationLabels, definitions, language, dataDictionary, tree?.id]);
  function filterValue(n: Node, key: string) {
    switch (key) {
      case "status": return n.shortcutTo ? "" : currentTaskStage(n, taskStages).id;
      case "quizKind": return n.kind === "item" ? n.quiz?.kind ?? "" : "";
      case "kind": return levelIdFor(n);
      case "metaVisibility": return n.metaVisibility || "";
      case "metaArchived": return n.metaArchived ? "archived" : "active";
      case "metaType": return n.metaType || "";
      case parentRelationColumn: return n.relationTypeId ?? "";
      default: {
        const id = key.startsWith("p:") ? key.slice(2) : "";
        const type = propertyTypes.get(id);
        return type === "number" || type === "select" ? propertyValue(n.props, id) : cell(n, key);
      }
    }
  }
  const matchingExportFilters = (n: Node) => {
    if (compiled.errors.length) return false;
    if (!compiled.columns.every((column) => appliesTo(n, column.key) && column.test(filterValue(n, column.key)))) return false;
    if (!searchActive) return true;
    if (!appliesTo(n, searchField)) return false;
    const values = searchField === "all" ? allNodeSearchValues(n, {
      cell, hasTaskStatus, meta: isMetaTree(tree), quiz: quizTree,
      propertyEntries: (node, localized) => propEntries(propsFor(node), "", localized ? node : undefined),
      translate: (node, source) => translatedTreeText(node, source, language, dataDictionary),
    }) : [filterValue(n, searchField)];
    if (n.shortcutTo && tree && (searchField === "all" || searchField === "name")) {
      const original = nodeIndex(tree.nodes).byId.get(n.shortcutTo);
      if (original && !original.shortcutTo) values.push(original.name, cell(original, "name"));
    }
    return searchValuesMatch(values, searchOptions, compiled.searchFilter.test);
  };
  const matching = (n: Node) => (!favoritesOnly || favorites.ids.has(n.id)) && matchingExportFilters(n);
  const resultScope = flatMatches ? null : displayScope;
  const allFlat = useMemo(
    () => (tree ? flatten(tree.nodes, resultScope) : []),
    [tree?.nodes, resultScope],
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
  }, [allFlat, favoritesOnly, favorites.ids, compiled, language, dataDictionary, definitions, quizTree, quizScores, quizAnswers, taskStages]);
  // Projection stays separate from the real parents in tree.nodes and exports.
  const projectedShortcutRows = useMemo(() => {
    if (!flatShortcutView || !tree) return [];
    const matches = flatten(tree.nodes).filter(({ node }) => shortcutVisible(node) && matching(node))
      .map(({ node }) => node);
    return groupedShortcutView ? groupShortcutRows(tree.nodes, matches)
      : matches.map(node => ({ node, depth: 0, parentId: null }));
  }, [flatShortcutView, groupedShortcutView, shortcutMode, shortcutOriginals, revealedShortcutId, tree?.nodes, favoritesOnly, favorites.ids,
    compiled, language, dataDictionary, definitions, quizTree, quizScores, quizAnswers, taskStages, hasTaskStatus]);
  const shortcutGroupParents = useMemo(() => new Set(projectedShortcutRows.flatMap(row => row.parentId ? [row.parentId] : [])), [projectedShortcutRows]);
  const shownShortcutRows = useMemo(() => groupedShortcutView
    ? projectedShortcutRows.filter(row => row.parentId === null || !closedShortcutGroups?.has(row.parentId))
    : projectedShortcutRows, [groupedShortcutView, closedShortcutGroups, projectedShortcutRows]);
  function toggleShortcutGroup(id: string) {
    const willOpen = closedShortcutGroups?.has(id) === true;
    setShortcutGroupOpen(id, willOpen);
    if (!willOpen && projectedShortcutRows.some(row => row.node.id === savedSelected && row.parentId === id))
      setSelected(id);
  }
  function showAllShortcutGroups(open: boolean) {
    if (tree) setClosedGroups({ treeId: tree.id, ids: open ? new Set() : new Set(shortcutGroupParents) });
  }
  const levelNodes = (flatShortcutView
    ? projectedShortcutRows.map(({ node }) => node)
    : favoritesOnly ? favoriteRows.map(({ node }) => node)
    : flatMatches ? allFlat.map(({node}) => node).filter(matching)
    : tree ? children(tree.nodes, scope).filter(matching) : []).filter(shortcutVisible);
  const taskGrid = hasTaskStatus && view === "grid";
  const scopeNode = scope ? tree?.nodes.find(node => node.id === scope) : undefined;
  const taskBoard = !flatShortcutView && taskGrid && (levelNodes.some(node => node.kind === "item") || !levelNodes.length && scopeNode?.kind === "item");
  const selectedNode = savedSelected && tree ? nodeIndex(tree.nodes).byId.get(savedSelected) : undefined;
  const selectableShortcutRows = view === "tree" || view === "table" ? shownShortcutRows : projectedShortcutRows;
  const selected = flatShortcutView
    ? selectableShortcutRows.find(({ node }) => node.id === savedSelected)?.node.id ?? selectableShortcutRows[0]?.node.id ?? null
    : favoritesOnly
      ? selectedNode && shortcutVisible(selectedNode) && favoriteRows.some(({ node }) => node.id === savedSelected)
        ? savedSelected
        : favoriteRows.find(({ node }) => shortcutVisible(node))?.node.id ?? null
      : selectedNode && !shortcutVisible(selectedNode) ? null : savedSelected;
  function slideIndex(state: typeof presentation) {
    const byId = levelNodes.findIndex((n) => n.id === (state.selected ?? selected));
    return byId >= 0 ? byId : favoritesOnly || flatShortcutView ? 0 : Math.max(0, Math.min(levelNodes.length - 1, state.slide ?? 0));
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
  const compareExportNodes = sort ? (a: Node, b: Node) => {
    const column = sort.key;
    const dateField = column === "nodeCreatedAt" ? "createdAt" : column === "nodeUpdatedAt" ? "updatedAt" : null;
    const numeric = !!dateField || fieldInfo(column).type === "number";
    const value = (node: Node) => column === shortcutOriginalColumn && groupedShortcutView && !node.shortcutTo ? cell(node, "name")
      : dateField ? String(auditFor(node.id)?.[dateField] ?? "")
      : numeric ? filterValue(node, column) : cell(node, column);
    const x = value(a), y = value(b);
    if (numeric) {
      if (x.trim() === "" || y.trim() === "")
        return x.trim() === "" ? (y.trim() === "" ? 0 : 1) : -1;
      return sort.dir * (Number(x) - Number(y));
    }
    return sort.dir * x.localeCompare(y, language, { numeric: true });
  } : undefined;
  const visibleRows = useMemo<{node: Node; depth: number; parentId?: string | null}[]>(() => {
    if (!tree) return [];
    let rows = flatShortcutView ? shownShortcutRows : favoritesOnly ? favoriteRows : allFlat.filter(({ node }) => matching(node));
    if (!flatShortcutView && !favoritesOnly && !sortActive && !searchActive) {
      const visible = new Set(
        visibleOutline(tree.nodes, displayScope, expanded).map((r) => r.node.id),
      );
      rows = rows.filter((r) => visible.has(r.node.id));
    }
    if (compareExportNodes) {
      rows = groupedShortcutView
        ? groupShortcutRows(tree.nodes, rows.map(row => row.node), compareExportNodes)
        : [...rows].sort((a, b) => compareExportNodes(a.node, b.node));
    }
    return flatShortcutView ? rows : rows.filter(({ node }) => shortcutVisible(node));
  }, [shortcutMode, flatShortcutView, groupedShortcutView, shownShortcutRows, revealedShortcutId, tree?.nodes, tree?.nodeAudit, tree?.draftNodeAudit, displayScope, allFlat, expanded, sort, compiled, language, dataDictionary, definitions, favoritesOnly, favoriteRows, quizTree, quizScores, quizAnswers]);
  const outlineRows = useMemo<{node: Node; depth: number; parentId?: string | null}[]>(() => {
    if (!tree) return [];
    if (flatShortcutView) return shownShortcutRows;
    if (favoritesOnly) return favoriteRows.filter(({ node }) => shortcutVisible(node));
    if (!sortActive && !searchActive)
      return visibleOutline(tree.nodes, displayScope, expanded).filter(({ node }) => shortcutVisible(node));
    // Retain ancestor paths for context while displaying only matches in table/grid/slides.
    const keep = matchingAncestorIds(tree.nodes, allFlat, node => shortcutVisible(node) && matching(node));
    return allFlat.filter(({ node }) => keep.has(node.id));
  }, [
    shortcutMode,
    flatShortcutView,
    shownShortcutRows,
    revealedShortcutId,
    tree?.nodes,
    displayScope,
    allFlat,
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
    taskStages,
  ]);
  const filteredTreeNodes = () => {
    if (favoritesOnly)
      return favoriteRows.map(({ node, parentId }) => ({ ...node, parentId }));
    const keep = matchingAncestorIds(tree?.nodes || [], allFlat, matching);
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
  function shortcutTarget(n: Node) {
    const target = n.shortcutTo && tree ? nodeIndex(tree.nodes).byId.get(n.shortcutTo) : undefined;
    return target && !target.shortcutTo ? target : undefined;
  }
  function revealLinkedNode(target: Node) {
    if (!tree || !nodeIndex(tree.nodes).byId.has(target.id)) return false;
    if (groupedShortcutView && shortcutTarget(target)) setShortcutGroupOpen(target.shortcutTo!, true);
    setRevealedShortcut(!nodeShortcutIsVisible(target, shortcutMode, undefined, shortcutOriginals) ? { treeId: tree.id, id: target.id } : null);
    const ancestors = nodePath(tree.nodes, target.parentId).map(parent => parent.id);
    setExpanded(prior => new Set([...prior, ...ancestors]));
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
  function depth(n: Node) {
    if (n.shortcutTo) { openNodeShortcut(n); return; }
    setScope(n.id);
    setSelected(n.id);
    if (!favoritesOnly) clearFilters();
  }
  useEffect(() => {
    setDisplayLimit(200);
  }, [scope, view, search, searchOptions, sort, filters, shortcutMode]);
  useEffect(() => {
    if (scope && tree && !tree.nodes.some((node) => node.id === scope))
      setScope(null);
    if (selected && tree && !tree.nodes.some((node) => node.id === selected))
      setSelected(null);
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
    taskBoard,
    customKeys,
    keys,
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
    matchingExportFilters, compareExportNodes,
    exportVisibleNodes: () => view === "tree" ? outlineRows.map(({node}) => node)
      : view === "table" ? visibleRows.map(({node}) => node) : levelNodes,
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
