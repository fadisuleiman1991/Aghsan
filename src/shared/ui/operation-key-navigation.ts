"use client";
import { useLayoutEffect, type RefObject } from "react";
import {
  closedMenuTrigger,
  directionKey,
  navigationRegion,
  typingControls,
} from "./focus-controls";
import { spatialWrappedTarget, type Direction } from "./focus-lanes";
import { collectOperationGroups } from "./operation-groups";

export function operationArrowStep(key: string, rtl: boolean) {
  switch (key) {
    case "ArrowDown":
      return 1;
    case "ArrowUp":
      return -1;
    case "ArrowRight":
      return rtl ? -1 : 1;
    case "ArrowLeft":
      return rtl ? 1 : -1;
    default:
      return 0;
  }
}

/** One native tab stop per group; keep modal trapping and control activation native. */
export function bindOperationKeys(root: HTMLElement, inDialog = false) {
  const original = new Map<HTMLElement, string | null>();
  const last = new WeakMap<Element, HTMLElement>();
  let groups = new Map<Element, HTMLElement[]>();
  let membership = new Map<HTMLElement, Element>();
  const win = root.ownerDocument.defaultView!;

  function restore(element: HTMLElement, prior: string | null) {
    if (prior === null) element.removeAttribute("tabindex");
    else element.setAttribute("tabindex", prior);
  }

  function gather() {
    ({ groups, membership } = collectOperationGroups(root, inDialog, original));
    for (const [element, prior] of original) {
      if (membership.has(element)) continue;
      restore(element, prior);
      original.delete(element);
    }
    for (const [group, controls] of groups) {
      if (controls.length === 1 && !original.has(controls[0])) continue;
      const active = root.ownerDocument.activeElement as HTMLElement | null;
      const previous = last.get(group);
      const stop =
        active && controls.includes(active)
          ? active
          : previous && controls.includes(previous)
            ? previous
            : controls[0];
      for (const control of controls) {
        if (!original.has(control)) original.set(control, control.getAttribute("tabindex"));
        const index = control === stop ? "0" : "-1";
        if (control.getAttribute("tabindex") !== index) control.setAttribute("tabindex", index);
      }
    }
  }

  function focusin(event: FocusEvent) {
    const element = event.target as HTMLElement;
    const group = membership.get(element);
    if (!group) return;
    last.set(group, element);
    gather();
  }

  function keydown(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const element = event.target as HTMLElement;
    const group = membership.get(element);
    if (!group || element.matches?.(typingControls)) return;
    const controls = groups.get(group)!;
    if (inDialog && typeof element.getBoundingClientRect === "function") {
      if (!operationArrowStep(event.key, false)) return;
      const next = spatialWrappedTarget(
        element,
        [...groups.values()].flat(),
        event.key as Direction,
      );
      if (next) {
        event.preventDefault();
        next.focus();
      }
      return;
    }
    if (controls.length < 2) return;
    const step = operationArrowStep(event.key, win.getComputedStyle(group).direction === "rtl");
    if (!step) return;
    event.preventDefault();
    controls[(controls.indexOf(element) + step + controls.length) % controls.length].focus();
  }

  function captureMenuArrows(event: KeyboardEvent) {
    const trigger = event.target as HTMLElement;
    if (
      !inDialog ||
      !directionKey(event.key) ||
      !trigger?.matches?.(closedMenuTrigger) ||
      trigger.closest("dialog") !== root ||
      trigger.closest(navigationRegion)
    )
      return;
    keydown(event);
    if (event.defaultPrevented) event.stopPropagation();
  }
  gather();
  const observer = new MutationObserver(gather);
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      "disabled",
      "hidden",
      "aria-disabled",
      "aria-hidden",
      "inert",
      "open",
      "class",
      "style",
    ],
  });
  root.addEventListener("focusin", focusin);
  root.addEventListener("keydown", keydown);
  if (inDialog) root.addEventListener("keydown", captureMenuArrows, true);
  win.addEventListener("resize", gather);
  return () => {
    observer.disconnect();
    root.removeEventListener("focusin", focusin);
    root.removeEventListener("keydown", keydown);
    if (inDialog) root.removeEventListener("keydown", captureMenuArrows, true);
    win.removeEventListener("resize", gather);
    for (const [element, prior] of original) restore(element, prior);
  };
}

export function useOperationKeys(
  ref: RefObject<HTMLElement | null>,
  inDialog = false,
  enabled = true,
) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (root?.ownerDocument?.defaultView && enabled) return bindOperationKeys(root, inDialog);
  }, [ref, inDialog, enabled]);
}
