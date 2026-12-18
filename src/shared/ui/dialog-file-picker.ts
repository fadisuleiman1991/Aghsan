/** Tracks native file chooser events, including programmatic clicks on the import
 * input that lives outside its dialog. One tracker serves the document. */
type FilePicker = {
  input: Element;
  dialog: HTMLDialogElement;
  until: number;
};
type Tracker = {
  references: number;
  picker?: FilePicker;
  detach: () => void;
};

const trackers = new WeakMap<Document, Tracker>();
// Android's activity result and Back callback can reach the WebView in either
// order. After the picker result, only protect the brief native handoff.
const handoffMs = 250;

export function trackDialogFilePickers(doc: Document): () => void {
  let tracker = trackers.get(doc);
  if (!tracker) {
    const state: Tracker = { references: 0, detach: () => {} };
    tracker = state;
    const listen = (event: Event) => {
      const input = event.target as Element | null;
      if (!input?.matches?.('input[type="file"]:not(:disabled)') || event.defaultPrevented) return;
      const dialog =
        input.closest<HTMLDialogElement>("dialog[open]") ||
        doc.activeElement?.closest<HTMLDialogElement>("dialog[open]") ||
        Array.from(doc.querySelectorAll<HTMLDialogElement>("dialog[open]")).pop();
      if (!dialog) return;
      const picker = { input, dialog, until: Infinity };
      state.picker = picker;
      // Default action can still be canceled by the clicked control itself.
      queueMicrotask(() => {
        if (event.defaultPrevented && state.picker === picker) state.picker = undefined;
      });
    };
    const settle = () => {
      if (state.picker) state.picker.until = Date.now() + handoffMs;
    };
    const pickerResult = (event: Event) => {
      if (state.picker?.input === event.target) settle();
    };
    const resume = () => {
      if (!doc.hidden) settle();
    };
    const pageInteraction = (event: Event) => {
      if (!event.isTrusted || !state.picker) return;
      // The chooser's Escape can reach the document just before its result.
      // Keep that event protected, but never block Escape indefinitely if a
      // platform fails to emit focus/change/cancel on return.
      if (event.type === "keydown" && (event as KeyboardEvent).key === "Escape") {
        if (state.picker.until === Infinity) settle();
        return;
      }
      // A new explicit interaction in the page is not the native handoff.
      state.picker = undefined;
    };
    doc.addEventListener("click", listen, true);
    doc.addEventListener("change", pickerResult, true);
    doc.addEventListener("cancel", pickerResult, true);
    doc.addEventListener("pointerdown", pageInteraction, true);
    doc.addEventListener("keydown", pageInteraction, true);
    doc.addEventListener("visibilitychange", resume);
    doc.defaultView?.addEventListener("focus", settle);
    state.detach = () => {
      doc.removeEventListener("click", listen, true);
      doc.removeEventListener("change", pickerResult, true);
      doc.removeEventListener("cancel", pickerResult, true);
      doc.removeEventListener("pointerdown", pageInteraction, true);
      doc.removeEventListener("keydown", pageInteraction, true);
      doc.removeEventListener("visibilitychange", resume);
      doc.defaultView?.removeEventListener("focus", settle);
    };
    trackers.set(doc, state);
  }
  tracker.references++;
  return () => {
    if (--tracker.references !== 0) return;
    tracker.detach();
    trackers.delete(doc);
  };
}

export function forgetDialogFilePicker(dialog: HTMLDialogElement) {
  const tracker = trackers.get(dialog.ownerDocument);
  if (tracker?.picker?.dialog === dialog) tracker.picker = undefined;
}

export function hasDialogFilePicker(dialog: HTMLDialogElement) {
  const tracker = trackers.get(dialog.ownerDocument);
  const picker = tracker?.picker;
  if (!picker || picker.dialog !== dialog) return false;
  if (picker.until >= Date.now()) return true;
  tracker.picker = undefined;
  return false;
}
