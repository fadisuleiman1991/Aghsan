/** A native dialog stays in the DOM/React event tree even when shown in the
 * browser top layer. A portal changes the DOM path, but React capture still
 * reaches its logical parents. Gesture owners must ignore a dialog other than
 * their own enclosing dialog, without swallowing the viewer's controls. */
export function isForeignDialogTarget(target?: EventTarget | null, surface?: EventTarget | null) {
  const dialog = (target as Element | null)?.closest?.("dialog[open]");
  return dialog?.tagName === "DIALOG" &&
    dialog !== (surface as Element | null)?.closest?.("dialog[open]");
}
