export function dropZone(
  point: { clientX: number; clientY: number },
  rect: { left: number; top: number; width: number; height: number },
  horizontal: boolean,
  rtl: boolean,
): "before" | "inside" | "after" {
  let fraction = horizontal
    ? (point.clientX - rect.left) / rect.width
    : (point.clientY - rect.top) / rect.height;
  if (horizontal && rtl) fraction = 1 - fraction;
  return fraction < 0.25 ? "before" : fraction > 0.75 ? "after" : "inside";
}
