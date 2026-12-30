import { createDragCarry } from "../../../shared/ui/drag-visual";
import { selectedBranchRoots } from "../../../domain/trees/bulk-branches";
import { flatten, type Node } from "../../../domain/trees/model";

export type DragPoint = { clientX: number; clientY: number };
export type DragOrigin = DragPoint & { dataTransfer?: DataTransfer | null };

export function carriedBranchRows(
  nodes: Node[],
  selected: ReadonlySet<string>,
  expanded?: ReadonlySet<string>,
) {
  const roots = new Set(selectedBranchRoots(nodes, selected).map((node) => node.id));
  const carried = new Map<string, number>();
  return flatten(nodes).flatMap(({ node }) => {
    // Only traverse the open portion of a carried branch. A hidden child
    // selected together with its parent still moves, but stays hidden.
    const parentDepth =
      node.parentId && (!expanded || expanded.has(node.parentId))
        ? carried.get(node.parentId)
        : undefined;
    if (!roots.has(node.id) && parentDepth === undefined) return [];
    const depth = parentDepth === undefined ? 0 : parentDepth + 1;
    carried.set(node.id, depth);
    return [{ node, depth }];
  });
}

type CarriedRows = ReturnType<typeof carriedBranchRows>;
type DragSurface = { canvas: HTMLElement; anchorId: string };

function cloneAppearance(source: HTMLElement, doc: Document) {
  const box = source.getBoundingClientRect();
  const clone = source.cloneNode(true) as HTMLElement;
  for (const element of [clone, ...clone.querySelectorAll<HTMLElement>("*")]) {
    for (const attribute of [
      "id",
      "name",
      "tabindex",
      "autofocus",
      "draggable",
      "data-node-id",
      "data-motion-key",
      "data-motion-item",
      "data-drop-zone",
      "data-drop-option",
      "data-drop-edge",
      "data-drop-invalid",
      "data-touch-row-pickup",
      "data-branch-move-highlight",
    ])
      element.removeAttribute(attribute);
    element.classList.remove("motion-dragging", "touch-pickup-active");
  }
  // The carried card is outside Grid/Slides CSS and outside lazy-image
  // intersection observers. Preserve the active face, including ordinary
  // thumbnails and their small-card or slide-cover sizing, not just Studio.
  if (source.getAttribute("data-card-face") || source.getAttribute("data-card-studio-active")) {
    clone.style.display = "flex";
    clone.style.flexDirection = "column";
    const originalImages = source.querySelectorAll<HTMLImageElement>("img");
    const copiedImages = clone.querySelectorAll<HTMLImageElement>("img");
    originalImages.forEach((image, index) => {
      const copy = copiedImages[index];
      if (!copy) return;
      copy.loading = "eager";
      if (image.currentSrc) {
        copy.src = image.currentSrc;
        copy.removeAttribute("srcset");
        copy.removeAttribute("sizes");
      }
      const style = doc.defaultView?.getComputedStyle(image);
      const rect = image.getBoundingClientRect();
      if (rect.width && rect.height) Object.assign(copy.style, {
        boxSizing: "border-box", width: rect.width + "px", height: rect.height + "px",
        minWidth: rect.width + "px", maxWidth: rect.width + "px",
        minHeight: rect.height + "px", maxHeight: rect.height + "px",
        flex: "none", objectFit: style?.objectFit, objectPosition: style?.objectPosition,
        padding: style?.padding, margin: style?.margin,
      });
    });
    // Preserve the viewport of a scrolled card so its visible image stays at
    // the same location in the detached carry.
    const originals = source.querySelectorAll<HTMLElement>(".grid-card-scroll, .slide-card-scroll");
    const copies = clone.querySelectorAll<HTMLElement>(".grid-card-scroll, .slide-card-scroll");
    originals.forEach((body, index) => {
      const copy = copies[index];
      if (!copy) return;
      const style = doc.defaultView?.getComputedStyle(body);
      if (style) Object.assign(copy.style, { display: style.display, flexDirection: style.flexDirection });
      const { scrollLeft, scrollTop } = body;
      if (scrollLeft || scrollTop) doc.defaultView?.requestAnimationFrame?.(() => {
        copy.scrollLeft = scrollLeft;
        copy.scrollTop = scrollTop;
      });
    });
  }
  clone.style.setProperty("transform", "none");
  clone.style.width = `${box.width}px`;
  clone.style.height = `${box.height}px`;
  // Preserve the actual widths of reordered, resized, pinned and ordinary cells.
  if (source.tagName === "TR") {
    const table = doc.createElement("table"),
      body = doc.createElement("tbody");
    table.className = "data-table table-row-preview-table";
    table.style.width = `${box.width}px`;
    const cells = (source as HTMLTableRowElement).cells;
    Array.from((clone as HTMLTableRowElement).cells).forEach((cell, index) => {
      const width = `${cells[index].getBoundingClientRect().width}px`;
      Object.assign(cell.style, {
        position: "static",
        boxSizing: "border-box",
        width,
        minWidth: width,
        maxWidth: width,
      });
    });
    body.appendChild(clone);
    table.appendChild(body);
    return table;
  }
  return clone;
}

function createVisualDragPreview(
  doc: Document,
  rows: CarriedRows,
  origin: DragOrigin,
  label: (node: Node) => string,
  { canvas, anchorId }: DragSurface,
) {
  const mounted = new Map(
    Array.from(canvas.querySelectorAll<HTMLElement>("[data-node-id]"), (element) => [
      element.getAttribute("data-node-id"),
      element,
    ]),
  );
  const anchor = mounted.get(anchorId);
  if (!anchor) return null;
  const box = anchor.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const panel = doc.createElement("div");
  panel.className = "carried-branches-preview carried-branches-visual";
  panel.setAttribute("aria-hidden", "true");
  panel.inert = true;
  panel.dir = doc.defaultView?.getComputedStyle(anchor).direction || doc.documentElement.dir;
  panel.style.width = `${box.width}px`;
  // The shared fixed shell carries this panel; keep the rows in its flow so
  // its overflow, border and shadow follow the visible stack.
  panel.style.position = "static";
  panel.style.opacity = "1";
  // Keep the grabbed node anchored under the finger/cursor. Pack the rest
  // immediately with it without changing their order in the actual tree.
  const ordered = [
    ...rows.filter(({ node }) => node.id === anchorId),
    ...rows.filter(({ node }) => node.id !== anchorId),
  ];
  for (const { node, depth } of ordered) {
    const original = mounted.get(node.id);
    const item = doc.createElement("div");
    item.dataset.carriedNode = node.id;
    item.className = "carried-branch-copy";
    if (original) item.appendChild(cloneAppearance(original, doc));
    else {
      // Carried roots or open rows on a later page may be unmounted.
      // Keep their labels and hierarchy when there is no live row to copy.
      item.className += " carried-branch-unmounted";
      item.style.setProperty("--ui-drag-depth", String(Math.min(depth, 12)));
      item.style.setProperty("--node-color", node.color);
      const name = doc.createElement("bdi");
      name.textContent = label(node);
      item.appendChild(name);
    }
    panel.appendChild(item);
  }
  const carried = createDragCarry(anchor, origin, { content: panel });
  if (!carried) return null;
  let blank: HTMLCanvasElement | undefined;
  if (origin.dataTransfer) {
    // Use a real transparent element for browsers that ignore detached drag images.
    blank = doc.createElement("canvas");
    blank.width = blank.height = 1;
    blank.className = "carried-branch-native-placeholder";
    blank.setAttribute("aria-hidden", "true");
    (doc.fullscreenElement || doc.body).appendChild(blank);
    try {
      origin.dataTransfer.setDragImage(blank, 0, 0);
    } catch {
      /* Older browsers use their native preview too. */
    }
  }
  return {
    move: carried.move,
    remove: () => {
      blank?.remove();
      carried.remove();
    },
  };
}

export function createBranchDragPreview(
  doc: Document,
  rows: ReturnType<typeof carriedBranchRows>,
  origin: DragOrigin,
  label: (node: Node) => string,
  countLabel: string,
  surface?: DragSurface,
) {
  const visual = surface && createVisualDragPreview(doc, rows, origin, label, surface);
  if (visual) return visual;
  const win = doc.defaultView;
  if (!win || rows.length < 2) return null;
  const panel = doc.createElement("div");
  panel.className = "carried-branches-preview";
  panel.setAttribute("aria-hidden", "true");
  panel.inert = true;
  const h = doc.createElement("strong");
  h.textContent = countLabel;
  const names = doc.createElement("ul");
  const rowLimit = Math.max(4, Math.floor((win.innerHeight * 0.52 - 32) / 22));
  const columns = Math.min(
    Math.max(1, Math.floor((win.innerWidth - 24) / 140)),
    Math.max(1, Math.ceil(rows.length / rowLimit)),
    4,
  );
  names.style.setProperty("--ui-drag-columns", String(columns));
  for (const { node, depth } of rows) {
    const item = doc.createElement("li");
    item.dataset.carriedNode = node.id;
    item.style.setProperty("--ui-drag-depth", String(Math.min(depth, 4)));
    item.style.setProperty("--node-color", node.color);
    const name = doc.createElement("bdi");
    name.textContent = label(node);
    item.appendChild(name);
    names.appendChild(item);
  }
  panel.appendChild(h);
  panel.appendChild(names);
  (doc.fullscreenElement || doc.body).appendChild(panel);
  const { width, height } = panel.getBoundingClientRect();
  const max = (n: number, limit: number) => Math.round(Math.max(6, Math.min(n, limit - 6)));
  function move({ clientX: x, clientY: y }: DragPoint) {
    const left = max(
      x + width + 20 < win!.innerWidth ? x + 17 : x - width - 17,
      win!.innerWidth - width,
    );
    const top = max(
      y + height + 24 < win!.innerHeight ? y + 20 : y - height - 19,
      win!.innerHeight - height,
    );
    panel.style.transform = `translate3d(${left}px,${top}px,0)`;
  }
  move(origin);
  if (origin.dataTransfer) {
    // The full stack follows the pointer in the DOM. Suppress the browser's
    // extra screenshot of just the anchor row/card during native mouse drag.
    try {
      const blank = doc.createElement("canvas");
      blank.width = blank.height = 1;
      origin.dataTransfer.setDragImage(blank, 0, 0);
    } catch {
      /* Older browsers can keep their default native drag image. */
    }
  }
  return { move, remove: () => panel.remove() };
}
