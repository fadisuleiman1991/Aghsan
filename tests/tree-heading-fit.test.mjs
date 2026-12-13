import assert from "node:assert/strict";
import { treeHeadingFit } from "../src/features/tree-editor/tree-heading-fit.ts";
for (const [width, title, expected] of [[400, 180, "full"], [400, 300, "compact"], [400, 365, "stacked"], [400, 800, "scroll"]])
  assert.equal(treeHeadingFit(width, title, 210, 96), expected);
assert.equal(treeHeadingFit(399, 303, 210, 96), "compact");
assert.equal(treeHeadingFit(398, 303, 210, 96), "stacked");
