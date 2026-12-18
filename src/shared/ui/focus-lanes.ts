export type Direction = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
export type Box = { left: number; right: number; top: number; bottom: number };
export const horizontalArrow = (key: Direction) => key === "ArrowLeft" || key === "ArrowRight";
export const forwardArrow = (key: Direction) => key === "ArrowRight" || key === "ArrowDown";

export function wrappedStep<T>(items: readonly T[], current: T, forward: boolean): T | undefined {
  if (!items.length) return undefined;
  const index = items.indexOf(current);
  return items[
    index < 0
      ? forward
        ? 0
        : items.length - 1
      : (index + (forward ? 1 : -1) + items.length) % items.length
  ];
}

/** Favor controls sharing the same visual row or column. */
export function spatialScore(from: Box, to: Box, direction: Direction) {
  const horizontal = horizontalArrow(direction),
    sign = forwardArrow(direction) ? 1 : -1;
  const [a0, a1, ap0, ap1] = horizontal
    ? [from.left, from.right, from.top, from.bottom]
    : [from.top, from.bottom, from.left, from.right];
  const [b0, b1, bp0, bp1] = horizontal
    ? [to.left, to.right, to.top, to.bottom]
    : [to.top, to.bottom, to.left, to.right];
  const forward = ((b0 + b1 - (a0 + a1)) / 2) * sign;
  if (forward < 1) return Infinity;
  const crossGap = Math.max(0, bp0 - ap1, ap0 - bp1);
  const crossCenter = Math.abs(bp0 + bp1 - (ap0 + ap1)) / 2;
  const gap = Math.max(0, sign > 0 ? b0 - a1 : a0 - b1);
  return gap + forward * 0.15 + crossGap * 3 + crossCenter * 0.35;
}
const x = (r: Box) => (r.left + r.right) / 2;
const y = (r: Box) => (r.top + r.bottom) / 2;

function ordered<T extends HTMLElement>(items: T[], axis: "x" | "y") {
  const center = axis === "x" ? x : y;
  return [...items].sort(
    (a, b) => center(a.getBoundingClientRect()) - center(b.getBoundingClientRect()),
  );
}
function aligned(from: Box, items: HTMLElement[], axis: "x" | "y") {
  const center = axis === "x" ? x : y;
  return [...items].sort(
    (a, b) =>
      Math.abs(center(a.getBoundingClientRect()) - center(from)) -
      Math.abs(center(b.getBoundingClientRect()) - center(from)),
  );
}
function sameVisualRow(from: Box, to: Box) {
  return Math.min(from.bottom, to.bottom) - Math.max(from.top, to.top) > 2;
}
export function spatialWrappedTarget(target: HTMLElement, items: HTMLElement[], key: Direction) {
  const from = target.getBoundingClientRect();
  const candidates = items.filter(
    (other) => other !== target && !other.contains(target) && !target.contains(other),
  );
  let best: HTMLElement | undefined,
    min = Infinity;
  for (const other of candidates) {
    const score = spatialScore(from, other.getBoundingClientRect(), key);
    if (score < min) {
      min = score;
      best = other;
    }
  }
  if (best) return best;
  const horizontal = horizontalArrow(key);
  const forward = forwardArrow(key);
  const lane = candidates.filter((other) => {
    const box = other.getBoundingClientRect();
    return horizontal ? sameVisualRow(from, box) : from.left < box.right && box.left < from.right;
  });
  const result = ordered(lane.length ? lane : candidates, horizontal ? "x" : "y");
  return forward ? result[0] : result.at(-1);
}

const operationGroups = ["views", "view-actions", "edit-actions"];
const toolbarBand = "operations";
const bands = ["header", "summary", toolbarBand, "path", "canvas"];
const rowSelector = "tr,.outline-row";
const cardSelector = "article[data-node-id]";

export function workspaceArrowTarget(
  target: HTMLElement,
  group: string,
  groups: ReadonlyMap<string, HTMLElement[]>,
  view: string | undefined,
  key: Direction,
) {
  const from = target.getBoundingClientRect();
  const forward = forwardArrow(key),
    horizontal = horizontalArrow(key);
  const band = operationGroups.includes(group) ? toolbarBand : group;
  const members = (part: string) =>
    part === toolbarBand
      ? operationGroups.flatMap((k) => groups.get(k) ?? [])
      : (groups.get(part) ?? []);
  const own = members(band);
  const row = group === "canvas" ? target.closest<HTMLElement>(rowSelector) : null;
  const card = group === "canvas" ? target.closest<HTMLElement>(cardSelector) : null;
  if (horizontal) {
    if (row)
      return wrappedStep(
        ordered(
          own.filter((el) => el.closest(rowSelector) === row),
          "x",
        ),
        target,
        forward,
      );
    if (card && view === "grid") {
      const cards = [
        ...new Set(
          own
            .map((el) => el.closest<HTMLElement>(cardSelector))
            .filter((el): el is HTMLElement => !!el),
        ),
      ];
      // A horizontal grid walk continues on the next visual row and wraps at the end.
      cards.sort((a, b) => {
        const ar = a.getBoundingClientRect(),
          br = b.getBoundingClientRect();
        const ascending = sameVisualRow(ar, br) ? x(ar) - x(br) : ar.top - br.top;
        return ascending;
      });
      const next = wrappedStep(cards, card, forward);
      return next === card ? target : next;
    }
    const lane =
      band === "inspector" && target.closest(".inspector-title")
        ? own.filter((el) => el.closest(".inspector-title"))
        : own.filter((el) => sameVisualRow(from, el.getBoundingClientRect()));
    return wrappedStep(
      ordered(lane.includes(target) ? lane : [target, ...lane], "x"),
      target,
      forward,
    );
  }
  if (card && (view === "grid" || view === "slides")) {
    const actions = own.filter((el) => el !== card && el.closest(cardSelector) === card);
    const line = [card, ...ordered(actions, "y")];
    return wrappedStep(line, target, forward);
  }
  if (row) {
    const rows = [
      ...new Set(
        own
          .map((el) => el.closest<HTMLElement>(rowSelector))
          .filter((el): el is HTMLElement => !!el),
      ),
    ];
    const index = rows.indexOf(row);
    const next = rows[index + (forward ? 1 : -1)];
    if (next)
      return aligned(
        from,
        own.filter((el) => el.closest(rowSelector) === next),
        "x",
      )[0];
  }
  if (!bands.includes(band)) return spatialWrappedTarget(target, own, key);
  const available = bands.filter((part) => members(part).length);
  const next = wrappedStep(available, band, forward);
  if (!next || next === band) {
    if (row) {
      const rows = own.map((el) => el.closest<HTMLElement>(rowSelector)).filter(Boolean);
      const to = forward ? rows[0] : rows.at(-1);
      return aligned(
        from,
        own.filter((el) => el.closest(rowSelector) === to),
        "x",
      )[0];
    }
    return spatialWrappedTarget(target, own, key);
  }
  const options = members(next);
  if (next === "canvas") {
    const rows = options.map((el) => el.closest(rowSelector)).filter(Boolean);
    const to = forward ? rows[0] : rows.at(-1);
    if (to)
      return aligned(
        from,
        options.filter((el) => el.closest(rowSelector) === to),
        "x",
      )[0];
    return options.find((el) => el.matches(cardSelector)) ?? options[0];
  }
  return aligned(from, options, "x")[0];
}
