import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({resolve(specifier, context, next) {
  return next(specifier === "../../shared/preferences/management-config" ? specifier + ".ts" : specifier, context);
}});
const { treeKeyCommand, addRelationKeyCommand, isShortcutTextControl, managedShortcutHint, managedShortcutProps, managedKeyCommand, platformTreeShortcut } = await import("../src/features/tree-editor/editor-shortcuts.ts");
import { messages } from "../src/shared/i18n/translations.ts";

const key = (options) => ({
  altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
  key: "", code: "", defaultPrevented: false, repeat: false, isComposing: false, ...options,
});
for (const mod of ["ctrlKey", "metaKey"]) {
  assert.equal(treeKeyCommand(key({ [mod]: true, key: "Enter" })), "add");
  assert.equal(treeKeyCommand(key({ [mod]: true, key: "س", code: "KeyS" })), "save");
  assert.equal(treeKeyCommand(key({ [mod]: true, code: "KeyZ" })), "undo");
  assert.equal(treeKeyCommand(key({ [mod]: true, shiftKey: true, code: "KeyZ" })), "redo");
}
assert.equal(treeKeyCommand(key({ ctrlKey: true, code: "KeyY" })), "redo");
assert.equal(treeKeyCommand(key({ shiftKey: true, key: "F10" })), "nodeMenu");
assert.equal(treeKeyCommand(key({ code: "KeyS" })), null);
for (const flag of ["altKey", "shiftKey", "defaultPrevented", "repeat", "isComposing"])
  assert.equal(treeKeyCommand(key({ ctrlKey: true, code: "KeyS", [flag]: true })), null);
assert.equal(addRelationKeyCommand(key({ shiftKey: true, code: "Digit1", key: "!" })), "child");
assert.equal(addRelationKeyCommand(key({ shiftKey: true, code: "Digit2", key: "@" })), "sibling");
assert.equal(addRelationKeyCommand(key({ shiftKey: true, ctrlKey: true, code: "Digit2" })), null);
assert.equal(isShortcutTextControl(null), false);
assert.equal(isShortcutTextControl({ closest: selector => selector.includes("[contenteditable]") ? {} : null }), true);
assert.deepEqual([messages.addBranch, messages.addSibling, messages.bulkAddChildren, messages.bulkAddSiblings],
  ["اضافة فرع", "اضافة شقيق", "اضافة فرع لكل عقدة", "اضافة شقيق لكل عقدة"]);

for (const [code, action] of [["KeyC", "copy"], ["KeyX","cut"], ["KeyV","paste"], ["KeyF","search"], ["KeyA","selectAll"]]) {
  assert.equal(treeKeyCommand(key({ ctrlKey: true, code })), action);
  assert.equal(treeKeyCommand(key({ metaKey: true, code })), action);
  assert.equal(treeKeyCommand(key({ ctrlKey: true, shiftKey: true, code })), null);
}
assert.equal(treeKeyCommand(key({ ctrlKey: true, shiftKey: true, key: "Enter" })), "duplicate");


// Desktop menu labels follow the same resolved binding that handles key events.
const customized = { save: "digit4", undo: "off", viewGrid: "digit5" };
assert.equal(managedShortcutHint("save", customized), "Alt+Shift+4");
assert.equal(managedShortcutProps("Save", "save", customized)["aria-keyshortcuts"], "Alt+Shift+4");
assert.equal(managedKeyCommand(key({ altKey: true, shiftKey: true, code: "Digit4" }), customized), "save");
assert.equal(managedKeyCommand(key({ ctrlKey: true, code: "KeyS" }), customized), null);
assert.equal(managedShortcutHint("undo", customized), "");
assert.equal(managedShortcutProps("Undo", "undo", customized)["aria-keyshortcuts"], undefined);
assert.equal(managedShortcutHint("viewTable", customized), "");
assert.equal(managedShortcutHint("viewGrid", customized), "Alt+Shift+5");
assert.equal(managedShortcutHint("copy", customized), "Ctrl/⌘+C");


// The desktop display chooses one modifier; the command and its overrides stay shared.
assert.deepEqual(platformTreeShortcut("save", {}, "Win32"), { hint: "Ctrl+S", aria: "Control+S" });
assert.deepEqual(platformTreeShortcut("save", {}, "MacIntel"), { hint: "⌘+S", aria: "Meta+S" });
assert.equal(platformTreeShortcut("redo", {}, "Linux x86_64").hint, "Ctrl+Y");
assert.equal(platformTreeShortcut("redo", {}, "MacIntel").hint, "⌘+Shift+Z");
assert.equal(platformTreeShortcut("save", customized, "MacIntel").hint, "Alt+Shift+4");
assert.equal(platformTreeShortcut("undo", customized, "Win32").hint, "");

const { createModifierBranchGesture } = await import("../src/features/tree-editor/modifier-branch-gesture.ts");
const gesture = createModifierBranchGesture();
const shift = key({ key: "Shift", shiftKey: true });
const shiftUp = key({ key: "Shift" });
const alt = key({ key: "Alt", altKey: true });
gesture.keydown(shift);
assert.equal(gesture.keyup(shiftUp), "indent");
gesture.keydown(shift);
gesture.keydown(key({ key: "ArrowDown", shiftKey: true }));
assert.equal(gesture.keyup(shiftUp), null, "range selection must not indent");
gesture.keydown(alt);
gesture.keydown({ ...shift, altKey: true });
assert.equal(gesture.keyup({ ...shiftUp, altKey: true }), "outdent");
assert.equal(gesture.keyup(key({ key: "Alt" })), null, "one execution per chord");
gesture.keydown(shift);
gesture.keydown({ ...alt, shiftKey: true });
assert.equal(gesture.keyup(key({ key: "Alt", shiftKey: true })), "outdent");
assert.equal(gesture.keyup(shiftUp), null);
gesture.keydown(shift);
gesture.cancel();
assert.equal(gesture.keyup(shiftUp), null, "mouse or focus movement cancels the chord");
gesture.keydown({ ...shift, ctrlKey: true });
assert.equal(gesture.keyup(shiftUp), null);
gesture.keydown(shift);
gesture.keydown({ ...shift, repeat: true });
assert.equal(gesture.keyup(shiftUp), "indent", "key repeat does not execute extra actions");
