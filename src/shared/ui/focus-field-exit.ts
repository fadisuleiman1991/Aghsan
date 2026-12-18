/** Escape leaves a field without changing its value or dismissing the containing dialog. */
export const escapeFieldSelector =
  "input:not([type=hidden],[type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=file]), textarea, select, [contenteditable=true], [role=textbox], [role=combobox]";
const focusable =
  "button, a[href], input:not([type=hidden]), textarea, select, summary, [contenteditable=true], [tabindex]";

export function exitFieldForward(field: HTMLElement, scope: HTMLElement) {
  const pairedControl = field
    .closest("[data-focus-pair]")
    ?.querySelector<HTMLElement>("[data-focus-pair-options]:not(:disabled)");
  if (pairedControl && scope.contains(pairedControl)) {
    pairedControl.focus({ preventScroll: true });
    return;
  }
  const doc = field.ownerDocument;
  const dialog = field.closest("dialog");
  const controls = [...scope.querySelectorAll<HTMLElement>(focusable)].filter(
    (el) =>
      el.closest("dialog") === dialog &&
      !el.matches(":disabled,[aria-disabled=true]") &&
      !el.closest("[hidden],[inert],[aria-hidden=true],[role=menu],[role=listbox]") &&
      el.getClientRects().length > 0 &&
      doc.defaultView?.getComputedStyle(el).visibility === "visible" &&
      (el.tabIndex >= 0 || el === field),
  );
  const index = controls.indexOf(field);
  const target = controls[index + 1] ?? controls.find((el) => el !== field);
  if (target) target.focus({ preventScroll: true });
  else field.blur();
}

export function handleFieldEscape(
  event: Pick<KeyboardEvent, "target" | "key" | "defaultPrevented" | "preventDefault">,
  scope: HTMLElement,
) {
  const field = event.target as HTMLElement;
  if (event.key !== "Escape" || event.defaultPrevented || !field?.matches?.(escapeFieldSelector))
    return false;
  event.preventDefault();
  exitFieldForward(field, scope);
  return true;
}
