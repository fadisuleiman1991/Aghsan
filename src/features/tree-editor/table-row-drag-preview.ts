type Point = { clientX: number; clientY: number };

export function createTableRowDragPreview(row: HTMLTableRowElement, origin: Point) {
  const box = row.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const doc = row.ownerDocument;
  const element = doc.createElement("div");
  element.className = "table-row-drag-preview";
  element.setAttribute("aria-hidden", "true");
  element.inert = true;
  element.dir = doc.defaultView?.getComputedStyle(row).direction || doc.documentElement.dir;
  element.style.width = `${box.width}px`;
  // Position with the grabbed point intact even when the table is horizontally scrolled.
  const offsetX = Math.max(0, Math.min(box.width, origin.clientX - box.left));
  const offsetY = Math.max(0, Math.min(box.height, origin.clientY - box.top));
  const table = doc.createElement("table");
  table.className = "data-table table-row-preview-table";
  const tbody = doc.createElement("tbody");

  const copy = row.cloneNode(true) as HTMLTableRowElement;
  copy.removeAttribute("id");
  copy.removeAttribute("data-node-id");
  copy.removeAttribute("data-drop-zone");
  copy.removeAttribute("data-touch-row-pickup");
  copy.classList.remove("motion-dragging");
  copy.querySelectorAll("[id], [name]").forEach((el) => {
    el.removeAttribute("id");
    el.removeAttribute("name");
  });
  Array.from(row.cells).forEach((cell, index) => {
    const clone = copy.cells[index];
    const width = `${cell.getBoundingClientRect().width}px`;
    clone.style.boxSizing = "border-box";
    clone.style.width = width;
    clone.style.minWidth = width;
    clone.style.maxWidth = width;
  });
  copy.style.height = `${box.height}px`;
  tbody.appendChild(copy);
  table.appendChild(tbody);
  element.appendChild(table);

  function move({ clientX, clientY }: Point) {
    element.style.transform = `translate3d(${clientX - offsetX}px, ${clientY - offsetY}px, 0)`;
  }
  move(origin);
  (doc.fullscreenElement || doc.body).appendChild(element);
  return { element, offsetX, offsetY, move, remove: () => element.remove() };
}
