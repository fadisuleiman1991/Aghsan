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

const { projectFavoriteRows, projectFilteredExport, projectSearchOutline, projectShortcutRows } =
  await import("../src/features/tree-editor/tree-row-projections.ts");
const { flatten } = await import("../src/domain/trees/model.ts");
const hierarchy = rows => rows.map(({ node, parentId, depth }) => [node.id, parentId, depth]);

test("favorite rows skip nonmatches without mutating branch structure", () => {
  const nodes = [node("root", null), node("gap", "root"), node("fav", "gap"), node("other", null)];
  const matching = n => n.id === "root" || n.id === "fav";
  assert.deepEqual(hierarchy(projectFavoriteRows(flatten(nodes), matching)), [["root", null, 0], ["fav", "root", 1]]);
  assert.deepEqual(hierarchy(projectFavoriteRows(flatten(nodes, "root"), matching)), [["fav", null, 0]]);
  assert.equal(nodes[2].parentId, "gap");
});

test("shortcut-only and grouped rows use display ancestry, not original placement", () => {
  const nodes = [node("root", null), node("original", "root"), node("alias", null, { shortcutTo: "original" }), node("missing", null, { shortcutTo: "unknown" })];
  const matching = n => !!n.shortcutTo;
  assert.deepEqual(hierarchy(projectShortcutRows(nodes, matching, false)), [["alias", null, 0], ["missing", null, 0]]);
  assert.deepEqual(hierarchy(projectShortcutRows(nodes, matching, true)), [["original", null, 0], ["alias", "original", 1], ["missing", null, 0]]);
  assert.equal(nodes[2].parentId, null);
});

test("scoped outline and export share the match while export retains ancestors outside the scope", () => {
  const nodes = [node("outside", null), node("scope", "outside"), node("parent", "scope"), node("leaf", "parent"), node("nonmatch", "scope")];
  const rows = flatten(nodes, "scope");
  const matches = n => n.id === "leaf";
  assert.deepEqual(projectSearchOutline(nodes, rows, matches).map(({ node, depth }) => [node.id, depth]), [["parent", 0], ["leaf", 1]]);
  assert.deepEqual(projectFilteredExport(nodes, rows, matches).map(({ id, parentId }) => [id, parentId]),
    [["outside", null], ["scope", "outside"], ["parent", "scope"], ["leaf", "parent"]]);
  assert.deepEqual(projectFilteredExport(nodes, rows, () => false), []);
});

const { createTreeNodeComparator } = await import("../src/features/tree-editor/tree-sort.ts");

test("tree sorting uses raw numbers and dates, with missing values last in both directions", () => {
  const values = [node("high", null, { order: 10 }), node("missing", null), node("low", null, { order: 2 })];
  const options = {
    groupedShortcutView: false,
    language: "de",
    fieldInfo: () => ({ type: "number", options: [] }),
    cell: () => "display label",
    filterValue: ({ id, order }) => id === "missing" ? "" : String(order),
    auditFor: id => id === "missing" ? undefined : { createdAt: id === "high" ? 1700000000000 : 1600000000000 },
  };
  for (const key of ["p:score", "nodeCreatedAt"]) {
    for (const [dir, expected] of [[1, ["low", "high", "missing"]], [-1, ["high", "low", "missing"]]]) {
      const compare = createTreeNodeComparator({ ...options, sort: { key, dir } });
      assert.deepEqual([...values].sort(compare).map(({ id }) => id), expected);
    }
  }
});

test("shortcut-group roots sort by their original name and render natural numeric text order", () => {
  const roots = [node("large", null, { name: "Original 10" }), node("small", null, { name: "Original 2" })];
  const compare = createTreeNodeComparator({
    sort: { key: "shortcutOriginal", dir: 1 },
    groupedShortcutView: true,
    language: "en",
    fieldInfo: () => ({ type: "text", options: [] }),
    cell: (node, key) => key === "name" ? node.name : "same placeholder",
    filterValue: () => "",
    auditFor: () => undefined,
  });
  assert.deepEqual([...roots].sort(compare).map(({ id }) => id), ["small", "large"]);
});
