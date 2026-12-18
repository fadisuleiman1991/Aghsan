export type Arrow = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

export function isNavigationArrow(key: string): key is Arrow {
  return key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight";
}

export function visibleKeyboardStep(key: Arrow, rtl: boolean, columns = 1) {
  if (key === "ArrowUp") return -columns;
  if (key === "ArrowDown") return columns;
  return (key === "ArrowLeft") === rtl ? 1 : -1;
}

export function keyboardRange(
  ids: string[],
  start: string,
  end: string,
  baseline: ReadonlySet<string>,
) {
  const a = ids.indexOf(start),
    b = ids.indexOf(end);
  if (a < 0 || b < 0) return new Set(baseline);
  return new Set([...baseline, ...ids.slice(Math.min(a, b), Math.max(a, b) + 1)]);
}
