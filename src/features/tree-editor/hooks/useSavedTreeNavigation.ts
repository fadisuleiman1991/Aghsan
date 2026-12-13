"use client";

import type { Dispatch, SetStateAction } from "react";
import type { Tree } from "../../../domain/trees/model";
import { children, nodePath } from "../../../domain/trees/model";
import { useSavedState } from "../../preferences/settings-store";

type TreeView = "tree" | "grid" | "table" | "slides";

type SavedTreeNavigation = {
  cardFace?: "image" | "description";
  selected?: string | null;
  scope?: string | null;
  view?: TreeView;
  expanded?: string[];
  inspectorCollapsed?: boolean;
  slide?: number;
};

function isTreeView(value: unknown): value is TreeView {
  return value === "tree" || value === "grid" || value === "table" || value === "slides";
}

export function useSavedTreeNavigation(tree: Tree | null, favoritesOnly: boolean) {
  const [presentation, setPresentation] = useSavedState<SavedTreeNavigation>(
    "tree:" + (tree?.id || "none") + ":view",
    {},
  );
  const cardFace: "image" | "description" =
    presentation.cardFace === "description" ? "description" : "image";
  const toggleCardFace = () =>
    setPresentation((p) => ({
      ...p,
      cardFace: p.cardFace === "description" ? "image" : "description",
    }));
  const savedSelected: string | null =
    presentation.selected ?? tree?.nodes[0]?.id ?? null;
  const scope: string | null = presentation.scope ?? null;
  const view = isTreeView(presentation.view) ? presentation.view : "tree";
  const displayScope = view === "tree" || view === "table" ? null : scope;
  const expanded = new Set<string>(
    presentation.expanded ??
      tree?.nodes.filter((n) => !n.parentId).map((n) => n.id) ??
      [],
  );
  const setSelectedValue: Dispatch<SetStateAction<string | null>> = (next) =>
    setPresentation((p) => ({
      ...p,
      selected: typeof next === "function" ? next(p.selected ?? savedSelected) : next,
    }));
  function revealPath(state: typeof presentation, id: string | null, includeTarget: boolean) {
    if (!tree || !id) return state.expanded;
    const path = nodePath(tree.nodes, id);
    if (!includeTarget || !children(tree.nodes, id).length) path.pop();
    return [...new Set<string>([
      ...(state.expanded ?? expanded),
      ...path.map((node) => node.id),
    ])];
  }
  const setScope: Dispatch<SetStateAction<string | null>> = (next) =>
    setPresentation((p) => {
      const target = typeof next === "function" ? next(p.scope ?? null) : next;
      return { ...p, scope: target, slide: 0, expanded: revealPath(p, target, true) };
    });
  const setView: Dispatch<SetStateAction<TreeView>> = (next) =>
    setPresentation((p) => {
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
  const setExpanded: Dispatch<SetStateAction<Set<string>>> = (
    next,
  ) =>
    setPresentation((p) => ({
      ...p,
      expanded: Array.from(
        typeof next === "function"
          ? next(new Set(p.expanded ?? Array.from(expanded)))
          : next,
      ),
    }));
  const inspectorCollapsed = !!presentation.inspectorCollapsed;
  const setInspectorCollapsed: Dispatch<SetStateAction<boolean>> = (next) =>
    setPresentation((p) => ({
      ...p,
      inspectorCollapsed: typeof next === "function"
        ? next(p.inspectorCollapsed ?? inspectorCollapsed)
        : next,
    }));
  function setSelected(value: SetStateAction<string | null>, revealInspector = true) {
    setSelectedValue(value);
    if (revealInspector) setInspectorCollapsed(false);
  }

  return {
    presentation, setPresentation, cardFace, toggleCardFace,
    savedSelected, setSelected, scope, setScope, view, setView, displayScope,
    expanded, setExpanded, inspectorCollapsed, setInspectorCollapsed,
  };
}
