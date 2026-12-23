export type DragPoint = { clientX: number; clientY: number };
export type DragAxis = "x" | "y";

type CarryOptions = { content?: HTMLElement; className?: string; appendTo?: HTMLElement };
export function dragLayoutRect(element: HTMLElement): DOMRect {
  return element.getBoundingClientRect();
}

export function dragHitAt(elements: Iterable<HTMLElement>, { clientX, clientY }: DragPoint) {
  for (const element of elements) {
    const rect = dragLayoutRect(element);
    if (
      rect.left <= clientX &&
      clientX < rect.right &&
      rect.top <= clientY &&
      clientY < rect.bottom
    )
      return element;
  }
}

export function createDragCarry(
  source: HTMLElement,
  origin: DragPoint,
  { content, className = "", appendTo }: CarryOptions = {},
) {
  const box = source.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const doc = source.ownerDocument;
  const element = doc.createElement("div");
  element.className = ["shared-drag-carry", className].filter(Boolean).join(" ");
  element.setAttribute("aria-hidden", "true");
  element.inert = true;
  element.dir = doc.defaultView?.getComputedStyle(source).direction || doc.documentElement.dir;
  element.style.width = `${box.width}px`;
  const clone = content ?? (source.cloneNode(true) as HTMLElement);
  for (const part of [clone, ...clone.querySelectorAll("*")]) {
    for (const attribute of [
      "id",
      "name",
      "tabindex",
      "autofocus",
      "draggable",
      "data-node-id",
      "data-motion-item",
      "data-motion-key",
      "data-column-settings-key",
      "data-task-drag-id",
      "data-library-drag",
      "data-library-item",
      "data-library-drag-source",
      "data-drop-zone",
      "data-drop-invalid",
    ])
      part.removeAttribute(attribute);
  }
  element.appendChild(clone);
  const offsetX = Math.max(0, Math.min(box.width, origin.clientX - box.left));
  const offsetY = Math.max(0, Math.min(box.height, origin.clientY - box.top));
  function move({ clientX, clientY }: DragPoint) {
    element.style.transform = `translate3d(${clientX - offsetX}px, ${clientY - offsetY}px, 0)`;
  }
  move(origin);
  (
    appendTo ??
    source.closest<HTMLElement>("dialog[open]") ??
    doc.fullscreenElement ??
    doc.body
  ).appendChild(element);
  return { element, offsetX, offsetY, move, remove: () => element.remove() };
}
