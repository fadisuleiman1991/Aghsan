import { spatialWrappedTarget, wrappedStep, type Direction } from "./focus-lanes";

export const focusControls =
  "button, a[href], input:not([type=hidden]), textarea, select, summary, [contenteditable=true], [tabindex]";
export const typingControls =
  "textarea, select, input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=reset],[type=file]), [contenteditable=true], [role=textbox], [role=combobox], [role=slider], [role=separator]";
export const navigationRegion = "[data-navigation-region]";
export const closedMenuTrigger = 'button[aria-haspopup="menu"][aria-expanded="false"]';
export const directionKey = (key: string): key is Direction =>
  key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";
export function isAvailableControl(el: HTMLElement) {
  return (
    !el.matches(":disabled,[aria-disabled=true]") &&
    !el.closest("[hidden],[inert],[aria-hidden=true]") &&
    !!el.getClientRects().length &&
    el.ownerDocument.defaultView?.getComputedStyle(el).visibility === "visible" &&
    !(el.matches("summary") && !el.parentElement?.matches("details"))
  );
}

type RegionEvent = Pick<
  KeyboardEvent,
  | "target"
  | "key"
  | "defaultPrevented"
  | "altKey"
  | "ctrlKey"
  | "metaKey"
  | "shiftKey"
  | "preventDefault"
  | "stopPropagation"
> & { isComposing?: boolean };
export function navigateRegion(event: RegionEvent, region: HTMLElement) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey)
    return;
  const target = event.target as HTMLElement;
  if (
    target?.closest?.(navigationRegion) !== region ||
    target.closest("dialog") !== region.closest("dialog") ||
    target.closest("[role=menu], [role=listbox], [role=tablist], [data-operation-native]")
  )
    return;

  const items = [...region.querySelectorAll<HTMLElement>(focusControls)].filter(
    (item) =>
      item.closest(navigationRegion) === region &&
      item.closest("dialog") === region.closest("dialog") &&
      !item.closest("[role=menu], [role=listbox], [role=tablist], [data-operation-native]") &&
      item.tabIndex >= 0 &&
      isAvailableControl(item),
  );
  let next: HTMLElement | undefined;
  if (event.key === "Tab") {
    next = wrappedStep(items, target, !event.shiftKey);
  } else if (directionKey(event.key) && !event.shiftKey && !target.matches(typingControls)) {
    next = spatialWrappedTarget(target, items, event.key);
  }
  if (!next) return;
  event.preventDefault();
  event.stopPropagation();
  next.focus();
}
