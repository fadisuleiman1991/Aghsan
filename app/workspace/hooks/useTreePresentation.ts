"use client";
import { useSavedState } from "../../settings-store";
import { useMemo, useState } from "react";
import type { FilterRule, FilterType } from "../../lib/filtering";
import { compileFilter, defaultRule, filterActive } from "../../lib/filtering";
import type { Node, Property, Tree } from "../../lib/model";
import { children, flatten, nodeIndex, visibleOutline } from "../../lib/model";
import {
  definitionColumns,
  inferDefinitions,
  propertyValue,
} from "../../lib/tree-properties";
import { usePreferences } from "../../preferences";
type Kind = "tree" | "grid" | "table" | "slides";
export function useTreePresentation(tree: Tree | null) {
  const { language, t: $tr } = usePreferences();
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
  const selected: string | null =
    presentation.selected ?? tree?.nodes[0]?.id ?? null;
  const scope: string | null = presentation.scope ?? null;
  const view: Kind = ["tree", "grid", "table", "slides"].includes(
    presentation.view,
  )
    ? presentation.view
    : "tree";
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
  > = (next) => updateField("selected", next, selected);
  const setScope: React.Dispatch<React.SetStateAction<string | null>> = (
    next,
  ) => updateField("scope", next, scope);
  const setView: React.Dispatch<React.SetStateAction<Kind>> = (next) =>
    updateField("view", next, view);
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
  const slide: number = presentation.slide ?? 0;
  const setSlide: React.Dispatch<React.SetStateAction<number>> = (next) =>
    updateField("slide", next, slide);
  function setSelected(value: React.SetStateAction<string | null>) {
    setSelectedValue(value);
    setInspectorCollapsed(false);
  }
  const [searchOptions, setSearchOptions] = useState({
    ...defaultRule(),
    field: "all",
  });
  const [sort, setSort] = useState<{ key: string; dir: number } | null>(null),
    [filters, setFilters] = useState<Record<string, FilterRule>>({});
  const definitions = useMemo(
    () => tree?.propertyDefinitions || inferDefinitions(tree?.nodes || []),
    [tree?.propertyDefinitions, tree?.nodes],
  );
  const propertyColumns = useMemo(
    () => definitionColumns(definitions),
    [definitions],
  );
  const customKeys = propertyColumns.map((c) => c.key.slice(2));
  const keys = [
    "name",
    "kind",
    "description",
    "color",
    "image",
    ...propertyColumns.map((c) => c.key),
  ];
  const label = (k: string) =>
    (
      ({
        name: $tr("الاسم"),
        kind: $tr("التمثيل"),
        description: $tr("الوصف"),
        color: $tr("اللون"),
        image: $tr("الصورة"),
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
  } =>
    k === "color"
      ? {
          type: "select",
          options: [...new Set((tree?.nodes || []).map((n) => n.color))].sort(),
          swatches: true,
        }
      : k === "kind"
        ? {
            type: "select",
            options: ["category", "item"],
            optionLabels: { category: $tr("صنف"), item: $tr("عنصر") },
          }
        : {
            type:
              propertyColumns.find((c) => c.key === k)?.definition.type ||
              "text",
            options:
              propertyColumns.find((c) => c.key === k)?.definition.options ||
              [],
          };
  function propEntries(props: Property[], prefix = ""): [string, string][] {
    return props.flatMap((p) => {
      const key = prefix ? prefix + " / " + p.name : p.name;
      return [
        [key, p.value] as [string, string],
        ...propEntries(p.children, key),
      ];
    });
  }
  function cell(n: Node, k: string) {
    return k === "kind"
      ? n.kind === "category"
        ? $tr("صنف")
        : $tr("عنصر")
      : k.startsWith("p:")
        ? propertyValue(n.props, k.slice(2))
        : String((n as any)[k] || "");
  }
  const filterRule = (key: string) =>
    filters[key] || defaultRule(fieldInfo(key).type);
  const setFilterRule = (key: string, rule: FilterRule) =>
    setFilters((f) => ({ ...f, [key]: rule }));
  const activeColumnFilters = Object.entries(filters).filter(([, r]) =>
    filterActive(r),
  );
  const sortActive = !!sort || activeColumnFilters.length > 0;
  const searchActive = filterActive({ ...searchOptions, value: search });
  const compiled = useMemo(() => {
    const columns = activeColumnFilters.map(([key, rule]) => ({
      key,
      ...compileFilter(rule, fieldInfo(key).type),
    }));
    const searchFilter = compileFilter(
      { ...searchOptions, value: search, exclude: false },
      searchOptions.field === "all"
        ? "text"
        : fieldInfo(searchOptions.field).type,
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
  }, [filters, search, searchOptions, definitions, language]);
  const matching = (n: Node) => {
    const values =
      searchOptions.field === "all"
        ? [
            n.name,
            n.description,
            cell(n, "kind"),
            ...propEntries(n.props).flatMap(([k, v]) => [k, v]),
          ]
        : [
            searchOptions.field === "kind"
              ? n.kind
              : cell(n, searchOptions.field),
          ];
    const hit =
      searchOptions.operator === "empty"
        ? values.every((v) => compiled.searchFilter.test(v))
        : values.some((v) => compiled.searchFilter.test(v));
    const searchMatch = searchOptions.exclude ? !hit : hit;
    return (
      compiled.errors.length === 0 &&
      (!searchActive || searchMatch) &&
      compiled.columns.every((c) =>
        c.test(c.key === "kind" ? n.kind : cell(n, c.key)),
      )
    );
  };
  const allFlat = useMemo(
    () => (tree ? flatten(tree.nodes, scope) : []),
    [tree?.nodes, scope],
  );
  const levelNodes = tree ? children(tree.nodes, scope).filter(matching) : [];
  const visibleRows = useMemo(() => {
    if (!tree) return [];
    let rows = allFlat.filter(({ node }) => matching(node));
    if (!sortActive && !searchActive) {
      const visible = new Set(
        visibleOutline(tree.nodes, scope, expanded).map((r) => r.node.id),
      );
      rows = rows.filter((r) => visible.has(r.node.id));
    }
    if (sort)
      rows = [...rows].sort((a, b) => {
        const x = cell(a.node, sort.key),
          y = cell(b.node, sort.key);
        if (fieldInfo(sort.key).type === "number") {
          if (x.trim() === "" || y.trim() === "")
            return x.trim() === "" ? (y.trim() === "" ? 0 : 1) : -1;
          return sort.dir * (Number(x) - Number(y));
        }
        return sort.dir * x.localeCompare(y, language, { numeric: true });
      });
    return rows;
  }, [tree?.nodes, scope, expanded, sort, compiled, language, definitions]);
  const outlineRows = useMemo(() => {
    if (!tree) return [];
    if (!sortActive && !searchActive)
      return visibleOutline(tree.nodes, scope, expanded);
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
    scope,
    expanded,
    compiled,
    sortActive,
    searchActive,
    language,
  ]);
  const filteredTreeNodes = () => {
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
    setSlide(0);
    clearFilters();
  }
  return {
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
