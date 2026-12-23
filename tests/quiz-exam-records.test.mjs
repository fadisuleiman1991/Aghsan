import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { test } from "node:test";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
      const url = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(url)) return { url: url.href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const { recordCompletedExam, removeExamRecord } = await import("../src/domain/trees/quiz-exam.ts");
const { validatePreferenceValue } = await import("../src/shared/preferences/preference-keys.ts");

const key = "tree:trip:quizExam";
const settings = { count: 4, minimumPoints: 3 };
const result = { score: 3, possible: 4, percent: 75, passed: true, correct: 3, incorrect: 1 };

test("completed records round-trip without exposing answers; individual deletion preserves legacy counts", () => {
  const prior = { completed: 5, passed: 3, draft: { settings, index: 0, questionIds: ["a", "b", "c", "d"], answers: [] } };
  const metadata = { id: "exam-1", completedAt: 1797800000000 };
  const history = recordCompletedExam(prior, settings, result, metadata);
  assert.equal(history.draft, undefined);
  assert.equal(history.completed, 6);
  assert.equal(history.passed, 4);
  assert.equal(recordCompletedExam(history, settings, result, metadata), history);
  const restored = JSON.parse(validatePreferenceValue({ ...history, records: [{ ...history.records[0], answers: ["private"] }] }, key));
  assert.deepEqual(restored, history);
  const deleted = removeExamRecord(restored, metadata.id);
  assert.equal(deleted.records.length, 0);
  assert.equal(deleted.completed, 5);
  assert.equal(deleted.passed, 3);
  assert.equal(removeExamRecord(deleted, metadata.id), deleted);
});

test("inconsistent attempt records are rejected", () => {
  const record = { ...result, ...{ id: "id", completedAt: 1797800000000, settings } };
  for (const records of [[record, record], [{ ...record, incorrect: 4 }], [{ ...record, percent: 100 }], [{ ...record, completedAt: Infinity }]]) {
    assert.throws(() => validatePreferenceValue({ completed: 2, passed: 1, records }, key));
  }
  assert.throws(() => validatePreferenceValue({ completed: 2, passed: 0, records: [record] }, key));
});
