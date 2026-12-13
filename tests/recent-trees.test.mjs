import test from "node:test";
import assert from "node:assert/strict";
import { availableRecentTrees, normalizeRecentTreeIds, recordRecentTree } from "../src/features/library/recent-trees.ts";

test("recent trees are newest first, unique and capped at ten", () => {
  let ids = [];
  for (let i = 0; i < 13; i++) ids = recordRecentTree(ids, "tree-" + i);
  assert.deepEqual(ids, Array.from({ length: 10 }, (_, i) => "tree-" + (12 - i)));
  assert.deepEqual(recordRecentTree(ids, "tree-9"), ["tree-9", ...ids.filter(id => id !== "tree-9")]);
  assert.deepEqual(normalizeRecentTreeIds(["tree-A", "tree-A", null, "../bad", "tree-B"]), ["tree-A", "tree-B"]);
});

test("recent names come from the current authorized catalog, never from browser history", () => {
  const local = { id: "local", name: "Renamed", owner: "owner", visibility: "private" };
  const shared = { id: "shared", name: "Shared", owner: "other", visibility: "public" };
  const hidden = { id: "hidden", name: "Hidden", owner: "other", visibility: "private" };
  const ids = ["hidden", "removed", "shared", "local"];
  assert.deepEqual(availableRecentTrees(ids, [local, shared, hidden], "owner"), [shared, local]);
  assert.deepEqual(availableRecentTrees(ids, [local, shared, hidden], undefined), [shared]);
});
