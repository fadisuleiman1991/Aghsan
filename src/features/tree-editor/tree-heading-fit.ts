export function treeHeadingFit(
  available: number,
  title: number,
  fullExtras: number,
  compactExtras: number,
) {
  if (title + fullExtras <= available) return "full";
  if (title + compactExtras <= available) return "compact";
  return title <= available ? "stacked" : "scroll";
}
