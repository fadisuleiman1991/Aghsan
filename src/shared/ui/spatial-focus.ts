"use client";
import { useLayoutEffect, type RefObject } from "react";

import { handleFieldEscape } from "./focus-field-exit";
import {
  closedMenuTrigger,
  directionKey,
  focusControls,
  isAvailableControl,
  navigationRegion,
  typingControls,
} from "./focus-controls";
import {
  spatialWrappedTarget,
  workspaceArrowTarget,
  wrappedStep,
  type Direction,
} from "./focus-lanes";
export { spatialScore } from "./focus-lanes";

export const workspaceFocusOrder = [
  "library",
  "header",
  "desktop-menu",
  "summary",
  "views",
  "view-actions",
  "edit-actions",
  "path",
  "canvas",
  "inspector",
  "home",
] as const;

const groupSelector = "[data-focus-group]";
const ownNavigation =
  navigationRegion +
  ", [role=menu], [role=listbox], [role=tablist], .preference-menu, [data-operation-native]";

export function bindSpatialFocus(root: HTMLElement, order: readonly string[], dialog = false) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const remembered = new Map<string, HTMLElement>();
  let currentGroup: string | undefined;
  const groupOf = (element: HTMLElement) =>
    element.closest<HTMLElement>(groupSelector)?.dataset.focusGroup;

  function area() {
    if (dialog) return root;
    return (
      root.querySelector<HTMLElement>("[data-workspace-fullscreen]") ??
      (!root.hasAttribute("data-desktop-workspace")
        ? root.querySelector<HTMLElement>(".sidebar.mobile-open")
        : null) ??
      root
    );
  }
  function inScope(element: HTMLElement, scope: HTMLElement) {
    return (
      scope.contains(element) &&
      element.closest("dialog") === (dialog ? root : null) &&
      !element.closest(ownNavigation)
    );
  }
  function candidates(scope: HTMLElement) {
    const groups = new Map<string, HTMLElement[]>();
    const regions = [
      ...(scope.matches(groupSelector) ? [scope] : []),
      ...scope.querySelectorAll<HTMLElement>(groupSelector),
    ];
    for (const region of regions) {
      const group = region.dataset.focusGroup!;
      if (!dialog && group === "library") {
        const bounds = region.getBoundingClientRect();
        if (bounds.right <= 0 || bounds.left >= win.innerWidth) continue;
      }
      if (!groups.has(group)) groups.set(group, []);
      const items = groups.get(group)!;
      const children = [...region.querySelectorAll<HTMLElement>(focusControls)].filter(
        (el) =>
          el.closest(groupSelector) === region &&
          inScope(el, scope) &&
          isAvailableControl(el) &&
          (el.getAttribute("tabindex") !== "-1" ||
            el.matches(".node-name,[data-focus-entry],[data-arrow-stop]")),
      );
      const actionable = children.filter((el) => !el.matches("[data-focus-entry]"));
      if (actionable.length) items.push(...children);
      else if (region.hasAttribute("data-focus-entry") && isAvailableControl(region))
        items.push(region);
      else items.push(...children);
    }
    return groups;
  }
  function entry(groups: Map<string, HTMLElement[]>, key: string) {
    const members = groups.get(key) ?? [];
    const prior = remembered.get(key);
    if (prior && members.includes(prior)) return prior;
    return (
      (key === "canvas"
        ? members.find((el) => el.matches(".node-name,article[data-node-id]"))
        : undefined) ?? members[0]
    );
  }
  function keydown(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const escape = event.key === "Escape";
    if (event.key !== "Tab" && !escape && (event.shiftKey || !directionKey(event.key))) return;
    const original = event.target as HTMLElement;
    const scope = area();
    if (
      !original?.closest ||
      (!inScope(original, scope) && !(original === doc.body && !dialog && !escape))
    )
      return;
    if (
      !dialog &&
      doc.querySelector(
        "dialog[open],[role=menu][data-state=open],.preference-menu[data-state=open]",
      )
    )
      return;
    const group = currentGroup ?? groupOf(original);
    const groups = candidates(scope);
    const available = order.filter((key) => !!entry(groups, key));
    if (escape) {
      handleFieldEscape(event, scope);
      return;
    }
    if (event.key === "Tab") {
      const next = wrappedStep(available, group ?? "", !event.shiftKey);
      const stop = next && entry(groups, next);
      if (stop) {
        event.preventDefault();
        stop.focus();
      }
      return;
    }
    if (!group || original.closest(typingControls)) return;
    const target = groupOf(original) === group ? original : entry(groups, group);
    if (!target) return;
    const direction = event.key as Direction;
    const next = dialog
      ? spatialWrappedTarget(target, [...groups.values()].flat(), direction)
      : workspaceArrowTarget(target, group, groups, root.dataset.motionView, direction);
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
  function closedMenuArrow(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.shiftKey ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !directionKey(event.key)
    )
      return;
    const target = event.target as HTMLElement;
    if (
      !target?.matches?.(closedMenuTrigger) ||
      target.closest("[role=menubar]") ||
      !target.closest(groupSelector) ||
      !inScope(target, area())
    )
      return;
    if (
      !dialog &&
      doc.querySelector(
        "dialog[open],[role=menu][data-state=open],.preference-menu[data-state=open]",
      )
    )
      return;
    keydown(event);
    // Closed menu buttons open with Enter/Space; arrows remain spatial.
    event.preventDefault();
    event.stopPropagation();
  }
  function focusin(event: FocusEvent) {
    const target = event.target as HTMLElement;
    if (!inScope(target, area())) return;
    const group = groupOf(target);
    if (!group) return;
    currentGroup = group;
    remembered.set(group, target);
  }
  function clicked(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target?.closest || !inScope(target, area())) return;
    const group = groupOf(target);
    if (group) currentGroup = group;
  }
  // Existing widget/typing handlers run first; this controls the app's visual regions only.
  const keyRoot = dialog ? root : doc;
  keyRoot.addEventListener("keydown", closedMenuArrow as EventListener, true);
  keyRoot.addEventListener("keydown", keydown as EventListener);
  root.addEventListener("focusin", focusin);
  root.addEventListener("click", clicked);
  return () => {
    keyRoot.removeEventListener("keydown", closedMenuArrow as EventListener, true);
    keyRoot.removeEventListener("keydown", keydown as EventListener);
    root.removeEventListener("focusin", focusin);
    root.removeEventListener("click", clicked);
  };
}

export function useSpatialFocus(
  ref: RefObject<HTMLElement | null>,
  order?: readonly string[],
  dialog = false,
) {
  useLayoutEffect(() => {
    const node = ref.current;
    if (order && node?.ownerDocument?.defaultView) return bindSpatialFocus(node, order, dialog);
  }, [ref, order, dialog]);
}
