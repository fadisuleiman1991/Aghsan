export type MotionMode = "auto" | "off";
export const motionDuration = 220;
export function motionDisabled() {
  if (typeof document === "undefined") return true;
  return (
    document.documentElement.dataset.motion === "off" ||
    (typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}
export function movementFrames(dx: number, dy: number) {
  return [
    { transform: `translate(${dx}px, ${dy}px)` },
    { transform: "translate(0px, 0px)" },
  ];
}
export function navigationMotion(
  old: {
    tree: string;
    scope: string;
    depth: number;
    view: string;
    slide: number;
  },
  next: typeof old,
  rtl: boolean,
) {
  const sign = rtl ? -1 : 1;
  if (old.tree !== next.tree) return { x: 0, scale: 1, kind: "tree" };
  if (old.scope !== next.scope) {
    const inward = next.depth > old.depth;
    return {
      x: (inward ? 36 : -36) * sign,
      scale: inward ? 0.98 : 1.02,
      kind: inward ? "enter" : "leave",
    };
  }
  if (old.view !== next.view) return { x: 0, scale: 1, kind: "view" };
  if (old.slide !== next.slide)
    return {
      x: (next.slide > old.slide ? 36 : -36) * sign,
      scale: 1,
      kind: "slide",
    };
  return null;
}
type Rect = { left: number; top: number; width: number; height: number };
/** Transform a card toward the centre of its branch, or reverse to reveal it. */
export function branchFrames(card: Rect, branch: Rect, inward: boolean): Keyframe[] {
  const x = branch.left + branch.width / 2 - (card.left + card.width / 2);
  const y = branch.top + branch.height / 2 - (card.top + card.height / 2);
  const scale = Math.min(0.58, branch.width / card.width, branch.height / card.height);
  const atBranch = { opacity: 0, transform: `translate(${x}px, ${y}px) scale(${scale})` };
  const atLevel = { opacity: 1, transform: "translate(0px, 0px) scale(1)" };
  return inward ? [atBranch, atLevel] : [atLevel, atBranch];
}
type Item = {
  element: HTMLElement;
  rect: Rect;
  clone: HTMLElement | null;
  content: string;
  parent: string;
  clip: Rect | null;
};
const selector =
  "[data-motion-key], .toast, .sidebar-backdrop, .plan-preview, .filter-popover, .multi-filter-dialog, .schema-definition, .typed-property, .card-field-chip, .motion-busy-status, .update-notice";
const sameRect = (a: Rect, b: Rect) =>
  Math.abs(a.left - b.left) < 1 &&
  Math.abs(a.top - b.top) < 1 &&
  Math.abs(a.width - b.width) < 1 &&
  Math.abs(a.height - b.height) < 1;
function cloneSmall(el: HTMLElement) {
  if (
    !el.matches(
      "[data-motion-item],dialog,.toast,.motion-busy-status,.sidebar-backdrop",
    )
  )
    return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT);
  let count = 0;
  while (walker.nextNode())
    if (++count > (el.closest(".slide-frame") ? 1800 : 260)) return null;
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
  clone.querySelector(".card-size-face")?.remove();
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
/** Animates visible DOM changes without delaying application state or changing records. */
export function installMotion(root: HTMLElement) {
  if (
    typeof MutationObserver === "undefined" ||
    typeof root.querySelectorAll !== "function"
  )
    return () => {};
  let old = new Map<string, Item>(),
    pending = 0,
    scrollFrame = 0,
    dragging = false,
    stopped = false;
  const running = new Map<HTMLElement, Animation>(),
    ghosts = new Set<HTMLElement>();
  const context = () => ({
    tree: root.dataset.motionTree || "",
    scope: root.dataset.motionScope || "",
    depth: Number(root.dataset.motionDepth || 0),
    view: root.dataset.motionView || "",
    slide: Number(root.dataset.motionSlide || 0),
    dialogDepth: Number(root.dataset.motionDialogDepth || 0),
    modal: root.dataset.motionModal || "",
  });
  let previous = context();
  const keys = new WeakMap<Element, string>();
  let sequence = 0;
  function cancel() {
    for (const animation of running.values()) animation.cancel();
    running.clear();
  }
  function snapshot() {
    const result = new Map<string, Item>();
    let libraryCount = 0,
      canvasCount = 0,
      otherCount = 0;
    const priority = [
      ...root.querySelectorAll<HTMLElement>(
        "dialog[open],.canvas-scroll,.inspector,.toast,.motion-busy-status",
      ),
    ];
    for (const element of [
      ...priority,
      ...root.querySelectorAll<HTMLElement>(selector),
    ]) {
      const canvasRow = ["tree", "table"].includes(context().view) && !!element.dataset.motionKey?.startsWith("node:");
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
      const clip = element.closest<HTMLElement>(
        ".canvas-scroll,.library,.dialog-body",
      );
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
        clone: cloneSmall(element),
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
  }
  function animate(
    el: HTMLElement,
    frames: Keyframe[],
    duration = motionDuration,
    delay = 0,
  ) {
    if (!el.animate || motionDisabled() || el.closest("[data-motion-ghost]"))
      return;
    running.get(el)?.cancel();
    const animation = el.animate(frames, {
      duration,
      delay,
      fill: delay ? "backwards" : "none",
      easing: "cubic-bezier(.2,.7,.2,1)",
    });
    running.set(el, animation);
    animation.finished.then(
      () => {
        if (running.get(el) === animation) running.delete(el);
      },
      () => {},
    );
  }
  function parentKey(key: string, parent: string) {
    if (!parent) return null;
    if (key.startsWith("folder:") || key.startsWith("library-tree:"))
      return "folder:" + parent;
    if (key.startsWith("node:"))
      return key.slice(0, key.lastIndexOf(":") + 1) + parent;
    return null;
  }
  function collapseAnchor(key: string, item: Item, next: Map<string, Item>) {
    let candidate = parentKey(key, item.parent);
    const seen = new Set<string>();
    while (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      const live = next.get(candidate);
      if (live) return live.rect;
      const previousParent = old.get(candidate);
      candidate = previousParent
        ? parentKey(candidate, previousParent.parent)
        : null;
    }
    return null;
  }
  function exit(item: Item, anchor: Rect | null = null) {
    if (!item.clone || ghosts.size >= 24) return;
    const ghost = item.clone;
    ghost.setAttribute("data-motion-ghost", "");
    ghost.classList.add("motion-ghost");
    let holder: HTMLElement | null = null,
      dy = 0;
    if (anchor && item.clip) {
      const top = Math.max(item.clip.top, anchor.top + anchor.height);
      holder = document.createElement("div");
      holder.setAttribute("data-motion-ghost", "");
      holder.setAttribute("aria-hidden", "true");
      holder.setAttribute("inert", "");
      holder.className = "motion-collapse-exit-clip";
      Object.assign(holder.style, {
        position: "fixed",
        left: item.clip.left + "px",
        top: top + "px",
        width: item.clip.width + "px",
        height: Math.max(0, item.clip.top + item.clip.height - top) + "px",
        overflow: "hidden",
        pointerEvents: "none",
      });
      Object.assign(ghost.style, {
        position: "absolute",
        inset: "auto",
        left: item.rect.left - item.clip.left + "px",
        top: item.rect.top - top + "px",
      });
      dy = top - item.rect.top - item.rect.height;
    } else
      Object.assign(ghost.style, {
        position: "fixed",
        inset: "auto",
        left: item.rect.left + "px",
        top: item.rect.top + "px",
      });
    Object.assign(ghost.style, {
      width: item.rect.width + "px",
      height: item.rect.height + "px",
      margin: "0",
      pointerEvents: "none",
      overflow: "hidden",
    });
    if (
      item.element.tagName === "DIALOG" &&
      !document.querySelector("dialog[open]")
    ) {
      const backdrop = document.createElement("div");
      backdrop.className = "motion-ghost motion-exit-backdrop";
      backdrop.setAttribute("aria-hidden", "true");
      backdrop.setAttribute("inert", "");
      document.body.appendChild(backdrop);
      ghosts.add(backdrop);
      const fade = backdrop.animate?.([{ opacity: 1 }, { opacity: 0 }], {
        duration: motionDuration,
      });
      const remove = () => {
        backdrop.remove();
        ghosts.delete(backdrop);
      };
      if (fade) fade.finished.then(remove, remove);
      else remove();
    }
    if (holder) {
      holder.appendChild(ghost);
      document.body.appendChild(holder);
      ghosts.add(holder);
    } else document.body.appendChild(ghost);
    ghosts.add(ghost);
    const animation = ghost.animate?.(
      anchor ? collapseFrames(dy) : [{ opacity: 1 }, { opacity: 0 }],
      { duration: motionDuration, easing: "cubic-bezier(.2,.7,.2,1)" },
    );
    const remove = () => {
      ghost.remove();
      ghosts.delete(ghost);
      holder?.remove();
      if (holder) ghosts.delete(holder);
    };
    if (animation) {
      running.set(ghost, animation);
      animation.finished.then(remove, remove);
    } else remove();
  }
  function slideTransition(stage: HTMLElement, nav: { x: number }) {
    const frame = stage.querySelector<HTMLElement>(".slide-frame"),
      live = frame?.querySelector<HTMLElement>(".compact-node-card");
    if (!frame || !live) return false;
    const outgoing = [...old.values()].find(
      (item) =>
        item.element.classList.contains("compact-node-card") &&
        frame.contains(item.element),
    );
    const width = frame.getBoundingClientRect().width,
      sign = nav.x < 0 ? -1 : 1,
      frames = slideFrames(width, sign);
    if (outgoing?.clone) {
      const ghost = outgoing.clone;
      ghost.setAttribute("data-motion-ghost", "");
      ghost.classList.add("motion-slide-exit");
      Object.assign(ghost.style, {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        margin: "0",
        pointerEvents: "none",
      });
      frame.appendChild(ghost);
      ghosts.add(ghost);
      const animation = ghost.animate?.(frames.outgoing, {
        duration: 260,
        easing: "cubic-bezier(.2,.7,.2,1)",
      });
      const remove = () => {
        ghost.remove();
        ghosts.delete(ghost);
      };
      if (animation) {
        running.set(ghost, animation);
        animation.finished.then(remove, remove);
      } else remove();
    }
    animate(live, frames.incoming, 260);
    return true;
  }
  function branchTransition(
    stage: HTMLElement,
    current: ReturnType<typeof context>,
    next: Map<string, Item>,
    inward: boolean,
  ) {
    const cardKey = "node:" + current.tree + ":";
    const entering = [...next].filter(([key, { element }]) =>
      key.startsWith(cardKey) && element.classList.contains("compact-node-card") && stage.contains(element),
    ).map(([, item]) => item);
    const leaving = [...old].filter(([key, { element }]) =>
      key.startsWith(cardKey) && element.classList.contains("compact-node-card"),
    ).map(([, item]) => item);
    if (!entering.length && !leaving.length) return false;

    const frame = stage.querySelector<HTMLElement>(".slide-frame") || stage;
    const viewport = frame.getBoundingClientRect();
    const center = {
      left: viewport.left + viewport.width * .4,
      top: viewport.top + viewport.height * .4,
      width: viewport.width * .2,
      height: viewport.height * .2,
    };
    const branch = inward ? old.get(cardKey + current.scope) : next.get(cardKey + previous.scope);
    const raw = branch?.rect;
    // Keep an off-screen anchor from sending the animation beyond the viewport.
    const anchor = raw && raw.left + raw.width > viewport.left &&
      raw.left < viewport.right && raw.top + raw.height > viewport.top &&
      raw.top < viewport.bottom ? raw : center;
    const duration = 310;
    if (inward) {
      entering.slice(0, 20).forEach(({element, rect}, i) =>
        animate(element, branchFrames(rect, anchor, true), duration, Math.min(i * 13, 70)),
      );
    } else {
      for (const {element} of entering.slice(0, 20))
        animate(element, [
          { opacity: .25, transform: "scale(1.05)" },
          { opacity: 1, transform: "scale(1)" },
        ], duration);
    }

    // Keep the outgoing cards visible only while they converge into the parent.
    // The local fullscreen container keeps the inert visual copies visible there too.
    if (!inward && leaving.length) {
      const holder = document.createElement("div");
      holder.setAttribute("data-motion-ghost", "");
      holder.setAttribute("aria-hidden", "true");
      holder.setAttribute("inert", "");
      holder.className = "motion-collapse-exit-clip";
      Object.assign(holder.style, {
        position: "fixed", left: viewport.left + "px", top: viewport.top + "px",
        width: viewport.width + "px", height: viewport.height + "px",
        overflow: "hidden", pointerEvents: "none",
      });
      const host = stage.querySelector<HTMLElement>("[data-slide-fullscreen]") || document.body;
      host.appendChild(holder);
      ghosts.add(holder);
      const exits: Promise<unknown>[] = [];
      for (const {clone, rect} of leaving.slice(0, 16)) {
        if (!clone?.animate) continue;
        clone.setAttribute("data-motion-ghost", "");
        Object.assign(clone.style, {
          position: "absolute", inset: "auto",
          left: rect.left - viewport.left + "px", top: rect.top - viewport.top + "px",
          width: rect.width + "px", height: rect.height + "px",
          margin: "0", pointerEvents: "none", overflow: "hidden",
        });
        holder.appendChild(clone);
        const animation = clone.animate(branchFrames(rect, anchor, false), {
          duration, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards",
        });
        running.set(clone, animation);
        exits.push(animation.finished.then(() => {}, () => {}));
      }
      void Promise.all(exits).then(() => {
        holder.remove();
        ghosts.delete(holder);
      });
    }
    return true;
  }
  function refresh() {
    pending = 0;
    if (stopped) return;
    cancel();
    if (motionDisabled()) {
      old.clear();
      previous = context();
      return;
    }
    const next = snapshot(),
      current = context();
    if (motionDisabled()) {
      old = next;
      previous = current;
      return;
    }
    const nav = navigationMotion(
      previous,
      current,
      document.documentElement.dir === "rtl",
    );
    const animated = new Set<HTMLElement>();
    let count = 0;
    if (nav) {
      const stage = root.querySelector<HTMLElement>(".canvas-scroll");
      if (stage) {
        const scopeChanged = current.view === previous.view &&
          (nav.kind === "enter" || nav.kind === "leave");
        const hierarchicalView = current.view === "tree" || current.view === "table";
        if (scopeChanged && hierarchicalView) {
          // The full hierarchy stays put; animate individual rows, not the canvas.
        } else {
          if (nav.kind === "slide" && current.view === "slides")
            slideTransition(stage, nav);
          else if (!dragging && !(
            scopeChanged && branchTransition(stage, current, next, nav.kind === "enter")
          ))
            animate(stage, [
              { opacity: 0.7, transform: `translateX(${nav.x}px) scale(${nav.scale})` },
              { opacity: 1, transform: "translateX(0) scale(1)" },
            ]);
          animated.add(stage);
        }
      }
    }
    for (const [key, item] of next) {
      const before = old.get(key),
        el = item.element;
      if ([...animated].some((parent) => parent === el || parent.contains(el)))
        continue;
      if (
        el.classList.contains("card-flip-out") ||
        el.classList.contains("card-flip-in") ||
        el.classList.contains("motion-dragging")
      )
        continue;
      if (before) {
        if (before.content !== item.content) {
          const body = el.querySelector<HTMLElement>(".dialog-body") || el;
          const sign = current.dialogDepth < previous.dialogDepth ? -1 : 1;
          animate(body, [
            { opacity: 0.35, transform: `translateX(${sign * 14}px)` },
            { opacity: 1, transform: "translateX(0)" },
          ]);
          animated.add(body);
        } else if (!sameRect(before.rect, item.rect) && !dragging) {
          const dx = before.rect.left - item.rect.left,
            dy = before.rect.top - item.rect.top;
          if (Math.abs(dx) + Math.abs(dy) > 1) {
            animate(el, movementFrames(dx, dy));
            animated.add(el);
          } else if (el.matches(".inspector,.canvas-layout,.dialog-body"))
            animate(el, [
              { clipPath: "inset(0 0 15% 0)", opacity: 0.75 },
              { clipPath: "inset(0)", opacity: 1 },
            ]);
        }
      } else if (count++ < 32) {
        animate(el, [{ opacity: 0 }, { opacity: 1 }]);
        animated.add(el);
      }
    }
    if (!dragging)
      for (const [key, item] of old)
        if (!next.has(key)) {
          // Parent ghosts already contain their children; create only the outer exit.
          if (
            [...old].some(
              ([parentKey, parent]) =>
                parentKey !== key &&
                !next.has(parentKey) &&
                parent.clone &&
                parent.element.contains(item.element),
            )
          )
            continue;
          if (nav && item.clip && item.element.matches("[data-motion-item]"))
            continue;
          // Remove collapsed descendants with their branch; the surviving rows
          // close the gap without floating clones crossing over them.
          if (!collapseAnchor(key, item, next)) exit(item);
        }
    old = next;
    previous = current;
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(refresh);
  }
  function capture() {
    if (motionDisabled()) return;
    // Capture layout coordinates, never the interpolated position of a running FLIP.
    cancel();
    old = snapshot();
    previous = context();
  }
  const observer = new MutationObserver((records) => {
    const changed = records.some((record) => {
      const target = record.target as Element;
      if (target.closest?.("[data-motion-ghost]")) return false;
      if (record.type === "childList") {
        const nodes = [...record.addedNodes, ...record.removedNodes];
        if (
          nodes.length &&
          nodes.every((node) =>
            (node as Element).hasAttribute?.("data-motion-ghost"),
          )
        )
          return false;
      }
      return true;
    });
    if (changed) schedule();
  });
  old = snapshot();
  observer.observe(root, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "class",
      "style",
      "open",
      "hidden",
      "checked",
      "aria-expanded",
      "aria-pressed",
      "data-motion-content",
      "data-motion-scope",
      "data-motion-depth",
      "data-motion-view",
      "data-motion-tree",
      "data-motion-slide",
      "data-motion-dialog-depth",
      "data-motion-modal",
    ],
  });
  const interactions = [
    "click",
    "input",
    "change",
    "keydown",
    "pointerdown",
    "drop",
  ];
  for (const type of interactions) root.addEventListener(type, capture, true);
  const scroll = () => {
    if (!scrollFrame)
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        if (!pending && !running.size) {
          old = snapshot();
          previous = context();
        }
      });
  };
  root.addEventListener("scroll", scroll, true);
  const startDrag = (event: Event) => {
    capture();
    dragging = true;
    root.dataset.dragging = "true";
    const el = (event.target as Element).closest<HTMLElement>(
      "[data-motion-item]",
    );
    el?.classList.add("motion-dragging");
  };
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    delete root.dataset.dragging;
    for (const el of root.querySelectorAll(".motion-dragging"))
      el.classList.remove("motion-dragging");
    schedule();
  };
  root.addEventListener("dragstart", startDrag, true);
  root.addEventListener("aghsan-node-drag-start", startDrag, true);
  root.addEventListener("aghsan-node-drag-end", endDrag, true);
  document.addEventListener("pointerup", endDrag, true);
  document.addEventListener("pointercancel", endDrag, true);
  document.addEventListener("dragend", endDrag, true);
  document.addEventListener("drop", endDrag, true);
  const toggleDetails = (event: Event) => {
    if ((event.target as Element).tagName === "DETAILS") schedule();
  };
  root.addEventListener("toggle", toggleDetails, true);
  const settings = () => {
    if (motionDisabled()) {
      cancel();
      for (const ghost of ghosts) ghost.remove();
      ghosts.clear();
    }
    old = snapshot();
    previous = context();
  };
  document.addEventListener("aghsan-motion-change", settings);
  return () => {
    stopped = true;
    observer.disconnect();
    cancel();
    if (pending) cancelAnimationFrame(pending);
    if (scrollFrame) cancelAnimationFrame(scrollFrame);
    for (const ghost of ghosts) ghost.remove();
    for (const type of interactions)
      root.removeEventListener(type, capture, true);
    root.removeEventListener("scroll", scroll, true);
    root.removeEventListener("dragstart", startDrag, true);
    root.removeEventListener("aghsan-node-drag-start", startDrag, true);
    root.removeEventListener("aghsan-node-drag-end", endDrag, true);
    document.removeEventListener("pointerup", endDrag, true);
    document.removeEventListener("pointercancel", endDrag, true);
    root.removeEventListener("toggle", toggleDetails, true);
    document.removeEventListener("dragend", endDrag, true);
    document.removeEventListener("drop", endDrag, true);
    document.removeEventListener("aghsan-motion-change", settings);
  };
}

export function slideFrames(width: number, direction: number) {
  return {
    outgoing: [
      { transform: "translateX(0px)" },
      { transform: `translateX(${-width * direction}px)` },
    ],
    incoming: [
      { transform: `translateX(${width * direction}px)` },
      { transform: "translateX(0px)" },
    ],
  };
}
export function collapseFrames(distance: number) {
  return [
    { opacity: 1, transform: "translateY(0px)" },
    { opacity: 0.9, offset: 0.8, transform: `translateY(${distance * 0.8}px)` },
    { opacity: 0, transform: `translateY(${distance}px)` },
  ];
}
