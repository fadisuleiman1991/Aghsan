type ModifierEvent = Pick<KeyboardEvent, "key" | "shiftKey" | "altKey" | "ctrlKey" |
  "metaKey" | "repeat" | "isComposing" | "defaultPrevented">;

/** Recognizes a modifier-only tap on release, never Shift used with other keys. */
export function createModifierBranchGesture() {
  let phase: "idle" | "indent" | "outdent" | "blocked" = "idle";
  return {
    keydown(event: ModifierEvent) {
      if (event.ctrlKey || event.metaKey || event.isComposing || event.defaultPrevented ||
          (event.key !== "Shift" && event.key !== "Alt")) {
        phase = "blocked";
      } else if (phase !== "blocked" && !event.repeat && event.shiftKey) {
        phase = event.altKey ? "outdent" : "indent";
      }
    },
    keyup(event: ModifierEvent) {
      const completed = !event.defaultPrevented && !event.isComposing &&
        !event.ctrlKey && !event.metaKey &&
        ((event.key === "Shift" && phase === "indent") ||
          ((event.key === "Alt" || event.key === "Shift") && phase === "outdent"))
        ? phase : null;
      if (completed) phase = "blocked";
      if (!event.shiftKey && !event.altKey) phase = "idle";
      return completed;
    },
    cancel() {
      if (phase !== "idle") phase = "blocked";
    },
  };
}
