import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activityCursor, activityDay, activityStart, summarizeTreeActivity,
} from "../src/domain/trees/activity.ts";

const node = (id, order, parentId = null, name = "PRIVATE CONTENT") => ({ id, parentId, order, name });
test("one compact summary, without capturing content or counting a shifted index as a move", () => {
  const prior = [node("a", 0), node("b", 1), node("c", 2, null, "Removed label")];
  const next = [node("x", 0), node("a", 1), node("b", 2, "a", "CHANGED PRIVATE CONTENT")];
  const summary = summarizeTreeActivity(prior, next);
  assert.deepEqual(summary, {
    counts: { added: 1, edited: 1, moved: 1, removed: 1 },
    ids: { added: ["x"], edited: ["b"], moved: ["b"], removed: ["c"] },
    removedNames: [{ id: "c", name: "Removed label" }],
  });
  assert.doesNotMatch(JSON.stringify(summary), /PRIVATE CONTENT/);
  const added = summarizeTreeActivity([], Array.from({length: 160}, (_, i) => node(String(i), i)));
  assert.equal(added.counts.added, 160);
  assert.equal(added.ids.added.length, 20);
  assert.deepEqual(summarizeTreeActivity(prior, prior).counts, {added: 0, edited: 0, moved: 0, removed: 0});
});
test("day starts at local midnight and 7/30-day windows respect their boundaries", () => {
  const now = 1_800_000_000_000;
  const midnight = now - 25 * 3_600_000;
  assert.equal(activityStart("today", now, midnight), midnight);
  assert.equal(activityStart("today", now, now - 90 * activityDay), now - activityDay);
  assert.equal(activityStart("week", now, midnight), now - 7 * activityDay);
  assert.equal(activityStart("month", now, midnight), now - 30 * activityDay);
  const id = "b9de211e-af6c-400d-9f7a-f24454d841d6";
  assert.deepEqual(activityCursor(now + ":" + id), {at: now, oldId: id});
  assert.deepEqual(activityCursor(now + ":42"), {at: now, sequence: 42});
  assert.equal(activityCursor("999:untrusted"), null);
});
