import assert from "node:assert/strict";
import {
  keyboardRange,
  visibleKeyboardStep,
  isNavigationArrow,
} from "../src/features/tree-editor/keyboard-navigation.ts";

assert.equal(visibleKeyboardStep("ArrowRight", false), 1);
assert.equal(visibleKeyboardStep("ArrowLeft", true), 1);
assert.equal(visibleKeyboardStep("ArrowRight", true), -1);
assert.equal(visibleKeyboardStep("ArrowDown", true, 3), 3);
assert.equal(visibleKeyboardStep("ArrowUp", false, 4), -4);
assert.equal(isNavigationArrow("Enter"), false);
assert.equal(isNavigationArrow("ArrowDown"), true);
const visible = ["p", "a", "b", "c", "d"];
const baseline = new Set(["outside"]);
assert.deepEqual([...keyboardRange(visible, "a", "d", baseline)], ["outside", "a", "b", "c", "d"]);
assert.deepEqual([...keyboardRange(visible, "a", "b", baseline)], ["outside", "a", "b"]);
assert.deepEqual([...keyboardRange(visible, "c", "a", baseline)], ["outside", "a", "b", "c"]);
assert.deepEqual([...keyboardRange(visible, "a", "missing", baseline)], ["outside"]);
assert.deepEqual([...baseline], ["outside"]);

const {
  branchIds,
  bulkExpansionCommand,
  hierarchyExpansionBlock,
  visibleAfterCollapse,
  visibleBranchAnchor,
} = await import("../src/features/tree-editor/branch-expansion.ts");
const branches = [
  { id: "p", parentId: null },
  { id: "a", parentId: "p" },
  { id: "b", parentId: "a" },
  { id: "c", parentId: null },
];
for (const view of ["tree", "table"]) {
  assert.equal(bulkExpansionCommand(view, "ArrowLeft", true, true), "expand");
  assert.equal(bulkExpansionCommand(view, "ArrowRight", true, true), "collapse");
  assert.equal(bulkExpansionCommand(view, "ArrowRight", true, false), "expand");
  assert.equal(bulkExpansionCommand(view, "ArrowLeft", true, false), "collapse");
  assert.equal(bulkExpansionCommand(view, "ArrowLeft", false, true), null);
  assert.equal(bulkExpansionCommand(view, "ArrowUp", true, true), null);
  assert.equal(hierarchyExpansionBlock(view, true, false, false), "favorites");
}
assert.equal(bulkExpansionCommand("grid", "ArrowLeft", true, true), null);
assert.equal(bulkExpansionCommand("slides", "ArrowRight", true, false), null);
assert.equal(hierarchyExpansionBlock("table", false, true, false), "flat-table");
assert.equal(hierarchyExpansionBlock("table", false, false, true), "flat-table");
assert.equal(hierarchyExpansionBlock("tree", false, false, false), null);
assert.deepEqual([...branchIds(branches)], ["p", "a"]);
assert.equal(visibleAfterCollapse(branches, "b"), "p");
assert.equal(visibleAfterCollapse(branches, "c"), "c");
assert.equal(
  visibleAfterCollapse(
    [
      { id: "a", parentId: "b" },
      { id: "b", parentId: "a" },
    ],
    "a",
  ),
  undefined,
);

const index = new Map(branches.map((node) => [node.id, node]));
const precedingRows = Array.from({ length: 205 }, (_, i) => ({
  node: { id: `row-${i}`, parentId: null },
}));
assert.equal(visibleBranchAnchor(index, [...precedingRows, { node: branches[2] }], "b"), 205);
assert.equal(visibleBranchAnchor(index, [{ node: branches[0] }, { node: branches[1] }], "b"), 1);
assert.equal(visibleBranchAnchor(index, [{ node: branches[0] }], "b"), 0);
assert.equal(visibleBranchAnchor(index, [], "b"), -1);
