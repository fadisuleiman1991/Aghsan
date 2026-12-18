import { focusControls, navigationRegion } from "./focus-controls";

const groupSelector = "[data-operation-group]";
const buttonSelector =
  "button, input[type=button], input[type=submit], input[type=reset], [role=button]";
const ownedWidgets =
  navigationRegion +
  ", .preference-menu, [role=menu], [role=listbox], [role=tablist], [role=combobox], [role=grid], [role=tree], [contenteditable]:not([contenteditable=false]), [data-operation-native]";

export function collectOperationGroups(
  root: HTMLElement,
  inDialog: boolean,
  original: ReadonlyMap<HTMLElement, string | null>,
) {
  const selector = inDialog
    ? focusControls + ", [role=button]"
    : buttonSelector + ", input[type=checkbox]";
  const win = root.ownerDocument.defaultView!;
  const next = new Map<Element, HTMLElement[]>();
  const members = new Map<HTMLElement, Element>();
  for (const element of root.querySelectorAll<HTMLElement>(selector)) {
    if (element.closest(ownedWidgets) || element.closest("dialog") !== (inDialog ? root : null))
      continue;
    const group =
      (inDialog &&
      element.matches?.("input,textarea,select,a,summary,[contenteditable],[data-field-menu]")
        ? element
        : null) ??
      element.closest(groupSelector) ??
      (inDialog
        ? (element.closest(".operation-group, .dialog-header") ?? element.parentElement)
        : null);
    if (
      !group ||
      !root.contains(group) ||
      element.matches(":disabled,[aria-disabled=true]") ||
      element.closest("[hidden],[inert],[aria-hidden=true]") ||
      !element.getClientRects().length ||
      win.getComputedStyle(element).visibility !== "visible"
    )
      continue;
    const initial = original.has(element)
      ? original.get(element)
      : element.getAttribute("tabindex");
    if (initial !== null && Number(initial) < 0) continue;
    if (!next.has(group)) next.set(group, []);
    next.get(group)!.push(element);
    members.set(element, group);
  }
  return { groups: next, membership: members };
}
