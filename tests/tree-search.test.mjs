import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";

registerHooks({ resolve(s, c, next) {
  if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s + ".ts", c.parentURL);
    if (existsSync(fileURLToPath(file))) return { url: file.href, shortCircuit: true };
  }
  return next(s, c);
} });

const { allNodeSearchValues, compileTreeColumnFilter, matchingAncestorIds, searchValuesMatch } =
  await import("../src/features/tree-editor/tree-search.ts");
const { compileFilter, defaultRule } = await import("../src/domain/filtering/filtering.ts");
const node = (id, parentId, more = {}) => ({ id, parentId, kind: "item", name: id, order: 0, description: "", props: [], ...more });

test("global search includes raw and translated text, nested properties and quiz prompts, not answer keys", () => {
  const item = node("Original", null, { quiz: {
    prompt: "question", choices: ["option"], correctAnswer: "private key", correctExplanation: "right", wrongExplanation: "wrong",
  } });
  const values = allNodeSearchValues(item, {
    cell: (_, key) => "displayed " + key,
    propertyEntries: (_, localized) => [["Group / Property", localized ? "translated" : "raw"]],
    translate: (_, source) => "localized " + source,
    hasTaskStatus: true, meta: true, quiz: true,
  });
  for (const value of ["Original", "displayed name", "displayed status", "displayed metaType", "Group / Property", "raw", "translated", "localized question"])
    assert.ok(values.includes(value), value);
  assert.ok(!values.includes("private key"));
});

test("empty search checks every field; exclusion is applied once", () => {
  const empty = { ...defaultRule(), operator: "empty" };
  const positive = compileFilter(empty);
  assert.equal(searchValuesMatch(["", "x"], empty, positive.test), false);
  assert.equal(searchValuesMatch(["", " "], empty, positive.test), true);
  assert.equal(searchValuesMatch(["", "x"], { ...empty, exclude: true }, positive.test), true);
});

test("saved code filters accept former localized text rules and current enum rules", () => {
  const labels = [{ source: "interface", values: { de: "Oberfläche", ar: "واجهة" } }];
  const old = { ...defaultRule(), value: "oberfl" };
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", old, labels).test("interface"), true);
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", { ...old, exclude: true }, labels).test("interface"), false);
  const current = { ...defaultRule("select"), values: ["interface"] };
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", current, labels).test("interface"), true);
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", current, labels).test("Oberfläche"), false);
});

test("outline and export preserve ancestor paths through and above the current scope", () => {
  const root = node("root", null), scope = node("scope", "root"), leaf = node("leaf", "scope"), other = node("other", "root");
  const kept = matchingAncestorIds([root, scope, leaf, other], [{ node: leaf }, { node: other }], n => n.id === "leaf");
  assert.deepEqual([...kept], ["leaf", "scope", "root"]);
});
