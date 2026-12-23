import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
      for (const ext of [".ts", ".tsx"]) {
        const file = new URL(specifier + ext, context.parentURL);
        if (existsSync(file)) return { url: file.href, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith("file:") && url.endsWith(".tsx") && !url.includes("node_modules")) {
      const file = new URL(url);
      return {
        format: "module", shortCircuit: true,
        source: ts.transpileModule(readFileSync(file, "utf8"), {
          fileName: file.pathname,
          compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
        }).outputText,
      };
    }
    return next(url, context);
  },
});

const { nodeCountColumns, nodeCounts, nodeCountValue } =
  await import("../src/domain/trees/node-count-columns.ts");
const { cardMetadataFields, cardExpression } = await import("../src/domain/trees/card-faces.ts");
const { presentationMetadataColumns } = await import("../src/domain/trees/presentation-columns.ts");
const { compileFilter, defaultRule } = await import("../src/domain/filtering/filtering.ts");
const { createTreeNodeComparator } = await import("../src/features/tree-editor/tree-sort.ts");
const { normalizeColumns } = await import("../src/features/tree-editor/table-columns.ts");

const sample = [
  { id: "a1", parentId: "a" },
  { id: "sub", parentId: "a1" },
  { id: "a2", parentId: "a" },
  { id: "shortcut", parentId: "b", shortcutTo: "a" },
  { id: "a", parentId: null },
  { id: "b", parentId: null },
];

test("counts the whole underlying tree, excludes self, and does not traverse shortcut targets", () => {
  const counts = nodeCounts(sample);
  assert.deepEqual(counts.get("a"), { directChildCount: 2, descendantCount: 3 });
  assert.deepEqual(counts.get("a1"), { directChildCount: 1, descendantCount: 1 });
  assert.deepEqual(counts.get("b"), { directChildCount: 1, descendantCount: 1 });
  assert.deepEqual(counts.get("shortcut"), { directChildCount: 0, descendantCount: 0 });
  assert.equal(nodeCountValue(counts, "sub", "descendantCount"), "0");
  assert.equal(nodeCounts(sample), counts);
  const moved = sample.map((node) => node.id === "sub" ? { ...node, parentId: "b" } : node);
  assert.equal(nodeCountValue(nodeCounts(moved), "a", "descendantCount"), "2");
  assert.equal(nodeCountValue(nodeCounts(moved), "b", "descendantCount"), "2");
});

test("supports deeply nested trees without recursion or per-row traversal", () => {
  const rows = Array.from({ length: 15000 }, (_, i) => ({
    id: String(i), parentId: i === 0 ? null : String(i - 1),
  }));
  assert.equal(nodeCountValue(nodeCounts(rows), "0", "descendantCount"), "14999");
});

test("table, numeric filters and sort, and configurable card output use the same count values", () => {
  const counts = nodeCounts(sample);
  const table = presentationMetadataColumns({
    meta: false, showShortcutOriginal: false, relationLabels: new Map(),
    typeIds: [], typeNames: new Map(), translate: (s) => s, originalName: () => "",
    countValue: (node, key) => nodeCountValue(counts, node.id, key),
  });
  assert.deepEqual(table.afterKindKeys.slice(-2), nodeCountColumns);
  const field = table.byKey.get("descendantCount");
  assert.equal(field.field.type, "number");
  assert.equal(field.text(sample[0]), "1");
  const rule = { ...defaultRule("number"), operator: "gt", value: "1" };
  const filter = compileFilter(rule, field.field.type);
  assert.deepEqual(sample.filter((node) => filter.test(field.text(node))).map((n) => n.id), ["a"]);
  const compare = createTreeNodeComparator({
    sort: { key: field.key, dir: -1 }, groupedShortcutView: false, language: "en",
    fieldInfo: () => field.field, cell: field.text, filterValue: field.text, auditFor: () => undefined,
  });
  assert(compare(sample[4], sample[5]) < 0);
  assert.deepEqual(normalizeColumns(null, ["name", ...nodeCountColumns], [], nodeCountColumns).hidden,
    nodeCountColumns);
  assert(cardMetadataFields({ audit: false, relations: false, shortcuts: false })
    .some((value) => value.key === "descendantCount"));
  assert.equal(cardExpression("{{descendantCount}}", sample[4], "en", undefined, undefined, undefined,
    (key) => table.byKey.get(key).text(sample[4])), "3");
});

test("Excel scope does not change totals and the exported cells are numbers", async () => {
  const { createExcel } = await import("../src/features/export/excel.ts");
  const { default: ExcelJS } = await import("exceljs");
  const nodes = sample.map((node) => ({
    ...node, name: node.id, description: "", props: [], image: "",
    color: "#cc0000", kind: "category", order: 0,
  }));
  const partial = { name: "Export", nodes: [nodes[4]] };
  const file = await createExcel(partial, nodeCountColumns, false, "de",
    undefined, partial, undefined, nodes);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.worksheets[0];
  assert.equal(sheet.getCell("A1").value, "Direkte Unterknoten");
  assert.equal(sheet.getCell("B1").value, "Alle Nachfahren");
  assert.equal(sheet.getCell("A2").value, 2);
  assert.equal(sheet.getCell("B2").value, 3);
});

test("the actual workspace presentation hooks expose counts for both ordinary and management trees", async () => {
  const { useTreeColumns } = await import("../src/features/tree-editor/hooks/useTreeColumns.ts");
  const { useTableColumns } = await import("../src/features/tree-editor/hooks/useTableColumns.ts");
  const nodes = sample.map((node) => ({ ...node, props: [] }));
  for (const treeId of ["example", "meta_example"]) {
    function WorkspaceProbe() {
      const index = useTreeColumns({
        tree: { id: treeId, nodes, propertyDefinitions: [] },
        types: [], view: "table", viewerId: null, language: "en", $tr: (msg) => msg,
        answerDictionaries: [], settingsReady: true, settingsOwner: null,
        hasNodeShortcuts: true, shortcutMode: "grouped", shortcutTarget: () => undefined,
      });
      const columns = useTableColumns(index.keys, "guest:" + treeId);
      assert(nodeCountColumns.every((key) => columns.hidden.includes(key)));
      assert(nodeCountColumns.every((key) => index.fieldInfo(key).type === "number"));
      const visibleRows = [nodes[4]]; // Parents stay visible, descendants are collapsed.
      return React.createElement("span", null, visibleRows.flatMap((row) =>
        nodeCountColumns.map((key) => index.filterValue(row, key))).join("/"));
    }
    assert.equal(renderToStaticMarkup(React.createElement(WorkspaceProbe)), "<span>2/3</span>");
  }
});
