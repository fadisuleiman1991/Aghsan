"use client";
import { useEffect } from "react";
import { useWorkspace } from "../../../workspace/context";
import { createModifierBranchGesture } from "../modifier-branch-gesture";
import { isShortcutTextControl } from "../editor-shortcuts";

export function useModifierBranchMovement(enabled: boolean) {
  const {
    tree,
    view,
    canEdit,
    busy,
    modal,
    ops,
    layoutHistory,
    multiIds,
    selected,
    performBranchMove,
    clipboard,
    favoritesOnly,
    flatShortcutView,
    outlineRows,
    visibleRows,
  } = useWorkspace();
  useEffect(() => {
    if (
      !enabled ||
      !tree ||
      !canEdit ||
      busy ||
      modal ||
      ops ||
      layoutHistory ||
      favoritesOnly ||
      flatShortcutView ||
      clipboard?.cut ||
      (view !== "tree" && view !== "table")
    )
      return;
    const gesture = createModifierBranchGesture();
    const availableIds = new Set(
      (view === "tree" ? outlineRows : visibleRows).map(({ node }) => node.id),
    );
    const validTarget = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        !target ||
        isShortcutTextControl(target) ||
        target.closest(".sidebar,[role=menu],[role=listbox],[role=dialog]") ||
        document.querySelector(
          "dialog[open],[role=menu][data-state=open],.preference-menu[data-state=open]",
        )
      )
        return null;
      return target === document.body || target.closest(".canvas-scroll") ? target : null;
    };
    const keydown = (event: KeyboardEvent) => {
      gesture.keydown(event);
      if ((event.key === "Shift" || event.key === "Alt") && !validTarget(event)) gesture.cancel();
    };
    const keyup = (event: KeyboardEvent) => {
      const action = gesture.keyup(event);
      if (!action) return;
      const target = validTarget(event);
      if (!target || document.getSelection()?.isCollapsed === false) return;
      const focused = target.closest<HTMLElement>("[data-node-id]")?.dataset.nodeId;
      const checked = [...multiIds].find((id) => availableIds.has(id));
      const id = checked
        ? focused && multiIds.has(focused)
          ? focused
          : checked
        : (focused ?? selected);
      if (id && availableIds.has(id)) performBranchMove(id, action);
    };
    const cancel = () => gesture.cancel();
    document.addEventListener("keydown", keydown);
    document.addEventListener("keyup", keyup);
    document.addEventListener("pointerdown", cancel, true);
    document.addEventListener("focusin", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("keyup", keyup);
      document.removeEventListener("pointerdown", cancel, true);
      document.removeEventListener("focusin", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [
    enabled,
    tree,
    view,
    canEdit,
    busy,
    modal,
    ops,
    layoutHistory,
    multiIds,
    selected,
    performBranchMove,
    clipboard,
    favoritesOnly,
    flatShortcutView,
    outlineRows,
    visibleRows,
  ]);
}
