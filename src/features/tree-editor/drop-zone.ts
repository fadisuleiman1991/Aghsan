export type DropZone = "before" | "inside" | "after";
export type RowDropHit = { id: string; zone: DropZone };

export function dropZone(
  point: { clientX: number; clientY: number },
  rect: { left: number; top: number; width: number; height: number },
  horizontal: boolean,
  rtl: boolean,
): DropZone {
  let fraction = horizontal
    ? (point.clientX - rect.left) / rect.width
    : (point.clientY - rect.top) / rect.height;
  if (horizontal && rtl) fraction = 1 - fraction;
  return fraction < 0.25 ? "before" : fraction > 0.75 ? "after" : "inside";
}

/** At an outdent, the upper and lower edges offer separate sibling levels. */
export function resolveVerticalDrop(
  hit: RowDropHit,
  rowIds: readonly string[],
  depths: readonly number[] = [],
): {
  marker: RowDropHit & { root?: boolean };
  targetId: string | null;
  zone: DropZone;
  alternate?: RowDropHit;
} {
  const index = rowIds.indexOf(hit.id);
  if (index < 0 || hit.zone === "inside") return { marker: hit, targetId: hit.id, zone: hit.zone };
  const above = rowIds[index - 1],
    below = rowIds[index + 1];
  if (hit.zone === "before") {
    const alternate =
      above && depths[index - 1] > depths[index]
        ? { id: above, zone: "after" as const }
        : undefined;
    return { marker: hit, targetId: hit.id, zone: hit.zone, ...(alternate ? { alternate } : {}) };
  }
  if (below) {
    if (depths[index] > depths[index + 1])
      return {
        marker: hit,
        targetId: hit.id,
        zone: "after",
        alternate: { id: below, zone: "before" },
      };
    return { marker: { id: below, zone: "before" }, targetId: below, zone: "before" };
  }
  return { marker: { ...hit, root: true }, targetId: null, zone: "inside" };
}
