import { createDragCarry } from "../../shared/ui/drag-visual";

type Point = { clientX: number; clientY: number };

export function createTableRowDragPreview(row: HTMLTableRowElement, origin: Point) {
  const box = row.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const doc = row.ownerDocument;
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
  return createDragCarry(row, origin, { content: table, className: "table-row-drag-preview" });
}
