export function movementFrames(dx: number, dy: number) {
  return [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0px, 0px)" }];
}
export function navigationMotion(
  old: {
    tree: string;
    scope: string;
    depth: number;
    view: string;
    slide: number;
  },
  next: typeof old,
  rtl: boolean,
) {
  const sign = rtl ? -1 : 1;
  if (old.tree !== next.tree) return { x: 0, scale: 1, kind: "tree" };
  if (old.scope !== next.scope) {
    const inward = next.depth > old.depth;
    return {
      x: (inward ? 36 : -36) * sign,
      scale: inward ? 0.98 : 1.02,
      kind: inward ? "enter" : "leave",
    };
  }
  if (old.view !== next.view) return { x: 0, scale: 1, kind: "view" };
  if (next.view === "slides" && old.slide !== next.slide)
    return {
      x: (next.slide > old.slide ? 36 : -36) * sign,
      scale: 1,
      kind: "slide",
    };
  return null;
}
export type Rect = { left: number; top: number; width: number; height: number };
/** Transform a card toward the centre of its branch, or reverse to reveal it. */
export function branchFrames(card: Rect, branch: Rect, inward: boolean): Keyframe[] {
  const x = branch.left + branch.width / 2 - (card.left + card.width / 2);
  const y = branch.top + branch.height / 2 - (card.top + card.height / 2);
  const scale = Math.min(0.58, branch.width / card.width, branch.height / card.height);
  const atBranch = { opacity: 0, transform: `translate(${x}px, ${y}px) scale(${scale})` };
  const atLevel = { opacity: 1, transform: "translate(0px, 0px) scale(1)" };
  return inward ? [atBranch, atLevel] : [atLevel, atBranch];
}
export function slideFrames(width: number, direction: number) {
  return {
    outgoing: [
      { transform: "translateX(0px)" },
      { transform: `translateX(${-width * direction}px)` },
    ],
    incoming: [
      { transform: `translateX(${width * direction}px)` },
      { transform: "translateX(0px)" },
    ],
  };
}
export function collapseFrames(distance: number) {
  return [
    { opacity: 1, transform: "translateY(0px)" },
    { opacity: 0.9, offset: 0.8, transform: `translateY(${distance * 0.8}px)` },
    { opacity: 0, transform: `translateY(${distance}px)` },
  ];
}

/** A grid branch itself expands to cover the workspace before its children
 * take over. Returning runs the same geometry in reverse. */
export function gridBranchZoomFrames(card: Rect, viewport: Rect, inward: boolean): Keyframe[] {
  const x = viewport.left + viewport.width / 2 - (card.left + card.width / 2);
  const y = viewport.top + viewport.height / 2 - (card.top + card.height / 2);
  const scale = Math.max(1, viewport.width / Math.max(1, card.width), viewport.height / Math.max(1, card.height));
  const near = { opacity: 1, transform: "translate(0px, 0px) scale(1)" };
  const far = { opacity: 0, transform: `translate(${x}px, ${y}px) scale(${scale})` };
  return inward ? [near, far] : [far, near];
}
