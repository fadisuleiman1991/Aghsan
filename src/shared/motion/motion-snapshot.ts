import type { Rect } from "./keyframes";

export type MotionItem = {
  element: HTMLElement;
  rect: Rect;
  clone: HTMLElement | null;
  content: string;
  parent: string;
  clip: Rect | null;
};
const selector =
  "[data-motion-key], .toast, .sidebar-backdrop, .plan-preview, .filter-popover, .multi-filter-dialog, .schema-definition, .typed-property, .card-field-chip, .motion-busy-status, .update-notice";
function cloneSmall(el: HTMLElement) {
  if (!el.matches("[data-motion-item],dialog,.toast,.motion-busy-status,.sidebar-backdrop"))
    return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT);
  let count = 0;
  while (walker.nextNode()) if (++count > (el.closest(".slide-frame") ? 1800 : 260)) return null;
  let clone: HTMLElement;
  if (el.tagName === "DIALOG") {
    clone = document.createElement("div");
    clone.className = el.className;
    clone.setAttribute("open", "");
    for (const child of el.childNodes) clone.appendChild(child.cloneNode(true));
  } else if (["TR", "TD", "TH"].includes(el.tagName)) {
    clone = document.createElement("table");
    clone.className = el.closest("table")?.className || "";
    const body = document.createElement("tbody");
    clone.appendChild(body);
    if (el.tagName === "TR") body.appendChild(el.cloneNode(true));
    else {
      const row = document.createElement("tr");
      row.appendChild(el.cloneNode(true));
      body.appendChild(row);
    }
  } else clone = el.cloneNode(true) as HTMLElement;
  clone.setAttribute("aria-hidden", "true");
  clone.setAttribute("inert", "");
  for (const item of [clone, ...clone.querySelectorAll<HTMLElement>("*")]) {
    item.removeAttribute("id");
    item.removeAttribute("name");
    item.removeAttribute("autofocus");
    item.removeAttribute("data-motion-key");
    item.removeAttribute("data-drop-zone");
    item.removeAttribute("data-drop-edge");
    item.removeAttribute("aria-modal");
    item.removeAttribute("role");
  }
  return clone;
}
/** Capture eligible DOM elements with stable per-workspace keys. */
export function createMotionSnapshot(root: HTMLElement, currentView: () => string) {
  const keys = new WeakMap<Element, string>();
  let sequence = 0;
  return function snapshot(includeClones = true) {
    const result = new Map<string, MotionItem>();
    let libraryCount = 0,
      canvasCount = 0,
      otherCount = 0;
    const priority = [
      ...root.querySelectorAll<HTMLElement>(
        "dialog[open],.canvas-scroll,.inspector,.toast,.motion-busy-status",
      ),
    ];
    for (const element of [...priority, ...root.querySelectorAll<HTMLElement>(selector)]) {
      const canvasRow =
        ["tree", "table"].includes(currentView()) &&
        !!element.dataset.motionKey?.startsWith("node:");
      if (!canvasRow && result.size >= 160) continue;
      if (element.closest("[data-motion-ghost]")) continue;
      const r = element.getBoundingClientRect();
      if (
        !r.width ||
        !r.height ||
        (!canvasRow && r.bottom < 0) ||
        (!canvasRow && r.top > innerHeight) ||
        r.right < 0 ||
        r.left > innerWidth
      )
        continue;
      const clip = element.closest<HTMLElement>(".canvas-scroll,.library,.dialog-body");
      if (clip && clip !== element) {
        const c = clip.getBoundingClientRect();
        if (
          (!canvasRow && r.bottom < c.top) ||
          (!canvasRow && r.top > c.bottom) ||
          r.right < c.left ||
          r.left > c.right
        )
          continue;
      }
      let key = element.dataset.motionKey || keys.get(element);
      if (!key) {
        key = "auto:" + ++sequence;
        keys.set(element, key);
      }
      if (result.has(key)) continue;
      if (!canvasRow) {
        if (element.closest(".library")) {
          if (libraryCount++ >= 48) continue;
        } else if (element.closest(".canvas-scroll")) {
          if (!canvasRow && canvasCount++ >= 80) continue;
        } else if (otherCount++ >= 48) continue;
      }
      result.set(key, {
        element,
        rect: { left: r.left, top: r.top, width: r.width, height: r.height },
        clone: includeClones ? cloneSmall(element) : null,
        content: element.dataset.motionContent || "",
        parent: element.dataset.motionParent || "",
        clip: clip
          ? (() => {
              const c = clip.getBoundingClientRect();
              return {
                left: c.left,
                top: c.top,
                width: c.width,
                height: c.height,
              };
            })()
          : null,
      });
    }
    return result;
  };
}
