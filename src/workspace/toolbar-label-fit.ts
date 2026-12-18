/** Test the intrinsic width of whole groups, including the row's spacing.
 * Prefer view captions to edit captions; no partial or clipped captions. */
export function toolbarLabelsFit(
  available: number,
  widths: readonly number[],
  gap: number,
  padding: number,
) {
  const visible = widths.filter((width) => width > 0);
  return (
    available > 0 &&
    visible.reduce((sum, width) => sum + width, padding) + Math.max(0, visible.length - 1) * gap <=
      available
  );
}
