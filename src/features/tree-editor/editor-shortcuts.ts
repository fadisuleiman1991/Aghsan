import {
  controlShortcutIds,
  type ControlShortcut,
  type ManagementConfig,
  type ViewTab,
} from "../../shared/preferences/management-config";

export const treeShortcuts = {
  add: { aria: "Control+Enter Meta+Enter", hint: "Ctrl/⌘+Enter" },
  save: { aria: "Control+S Meta+S", hint: "Ctrl/⌘+S" },
  undo: { aria: "Control+Z Meta+Z", hint: "Ctrl/⌘+Z" },
  redo: { aria: "Control+Shift+Z Meta+Shift+Z Control+Y", hint: "Ctrl+Y / ⌘+Shift+Z" },
  nodeMenu: { aria: "Shift+F10", hint: "Shift+F10" },
  copy: { aria: "Control+C Meta+C", hint: "Ctrl/⌘+C" },
  cut: { aria: "Control+X Meta+X", hint: "Ctrl/⌘+X" },
  paste: { aria: "Control+V Meta+V", hint: "Ctrl/⌘+V" },
  duplicate: { aria: "Control+Shift+Enter Meta+Shift+Enter", hint: "Ctrl/⌘+Shift+Enter" },
  selectAll: { aria: "Control+A Meta+A", hint: "Ctrl/⌘+A" },
  search: { aria: "Control+F Meta+F", hint: "Ctrl/⌘+F" },
} as const;

export const viewShortcut: Record<ViewTab, ControlShortcut> = {
  tree: "viewTree",
  grid: "viewGrid",
  table: "viewTable",
  slides: "viewSlides",
};
export type TreeShortcutAction = keyof typeof treeShortcuts | ControlShortcut;
export function isControlShortcut(action: TreeShortcutAction): action is ControlShortcut {
  return (controlShortcutIds as readonly string[]).includes(action);
}
export const fullscreenUtilityShortcut = "aghsan:fullscreen-utility";
export const desktopSearchShortcut = "aghsan:desktop-search";
export const fullscreenSearchShortcut = "aghsan:fullscreen-search";

export const addRelationShortcuts = {
  child: { aria: "Shift+1", hint: "Shift+1" },
  sibling: { aria: "Shift+2", hint: "Shift+2" },
} as const;

type ShortcutEvent = Pick<
  KeyboardEvent,
  | "altKey"
  | "ctrlKey"
  | "metaKey"
  | "shiftKey"
  | "key"
  | "code"
  | "repeat"
  | "isComposing"
  | "defaultPrevented"
>;

function ignore(event: ShortcutEvent) {
  return event.altKey || event.isComposing || event.repeat || event.defaultPrevented;
}

export function treeKeyCommand(event: ShortcutEvent): keyof typeof treeShortcuts | null {
  if (ignore(event)) return null;
  if (!event.metaKey && !event.ctrlKey)
    return event.shiftKey && event.key === "F10" ? "nodeMenu" : null;
  if (event.metaKey && event.ctrlKey) return null;
  if (event.code === "KeyZ" || event.key.toLowerCase() === "z")
    return event.shiftKey ? "redo" : "undo";
  if (event.key === "Enter") return event.shiftKey ? "duplicate" : "add";
  if (event.shiftKey) return null;
  if (event.ctrlKey && (event.code === "KeyY" || event.key.toLowerCase() === "y")) return "redo";
  if (event.code === "KeyS" || event.key.toLowerCase() === "s") return "save";
  if (event.code === "KeyC" || event.key.toLowerCase() === "c") return "copy";
  if (event.code === "KeyX" || event.key.toLowerCase() === "x") return "cut";
  if (event.code === "KeyV" || event.key.toLowerCase() === "v") return "paste";
  if (event.code === "KeyA" || event.key.toLowerCase() === "a") return "selectAll";
  if (event.code === "KeyF" || event.key.toLowerCase() === "f") return "search";
  return null;
}

export function addRelationKeyCommand(
  event: ShortcutEvent,
): keyof typeof addRelationShortcuts | null {
  if (ignore(event) || event.ctrlKey || event.metaKey || !event.shiftKey) return null;
  if (event.code === "Digit1") return "child";
  if (event.code === "Digit2") return "sibling";
  return null;
}

export function isShortcutTextControl(target: Element | null) {
  return !!target?.closest(
    "input:not([type=checkbox],[type=radio]),textarea,select,[data-field-menu],.field-menu-options,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=combobox]",
  );
}

export function shortcutProps(label: string, shortcut: { aria: string; hint: string }) {
  return { title: label + " (" + shortcut.hint + ")", "aria-keyshortcuts": shortcut.aria };
}

type ShortcutOverrides = ManagementConfig["shortcuts"];

export function managedKeyCommand(
  event: ShortcutEvent,
  choices: ShortcutOverrides,
): TreeShortcutAction | null {
  if (
    event.altKey &&
    event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.isComposing &&
    !event.repeat &&
    !event.defaultPrevented &&
    /^Digit[1-9]$/.test(event.code)
  ) {
    const digit = "digit" + event.code.slice(-1);
    return (
      (Object.keys(choices) as (keyof ShortcutOverrides)[]).find((id) => choices[id] === digit) ??
      null
    );
  }
  const action = treeKeyCommand(event);
  return action &&
    (!Object.hasOwn(choices, action) || choices[action as keyof ShortcutOverrides] === "default")
    ? action
    : null;
}

export function managedShortcutHint(command: TreeShortcutAction, choices: ShortcutOverrides) {
  const choice = choices[command as keyof ShortcutOverrides];
  return choice === "off"
    ? ""
    : choice?.startsWith("digit")
      ? "Alt+Shift+" + choice.slice(-1)
      : isControlShortcut(command)
        ? ""
        : treeShortcuts[command].hint;
}

export function managedShortcutProps(
  label: string,
  command: TreeShortcutAction,
  choices: ShortcutOverrides,
): { title: string; "aria-keyshortcuts"?: string } {
  const choice = command in choices ? choices[command as keyof ShortcutOverrides] : undefined;
  if (choice === "off") return { title: label };
  if (choice?.startsWith("digit")) {
    const digit = choice.slice(-1);
    return shortcutProps(label, { aria: "Alt+Shift+" + digit, hint: "Alt+Shift+" + digit });
  }
  return isControlShortcut(command)
    ? { title: label }
    : shortcutProps(label, treeShortcuts[command]);
}

/** Reuse the actual control and its availability checks when dispatching a shortcut. */
export function shortcutControlProps(
  label: string,
  command: ControlShortcut,
  choices: ShortcutOverrides,
) {
  return { "data-shortcut-control": command, ...managedShortcutProps(label, command, choices) };
}

export function platformTreeShortcut(
  command: TreeShortcutAction,
  choices: ShortcutOverrides,
  platform: string,
) {
  const hint = managedShortcutHint(command, choices);
  const aria = managedShortcutProps("", command, choices)["aria-keyshortcuts"];
  const apple = /Mac|iPhone|iPad|iPod/i.test(platform);
  return {
    hint: hint.includes("Ctrl/⌘")
      ? hint.replace("Ctrl/⌘", apple ? "⌘" : "Ctrl")
      : hint === treeShortcuts.redo.hint
        ? apple
          ? "⌘+Shift+Z"
          : "Ctrl+Y"
        : hint,
    aria: aria
      ?.split(" ")
      .filter((binding) => (apple ? !binding.startsWith("Control+") : !binding.startsWith("Meta+")))
      .join(" "),
  };
}
