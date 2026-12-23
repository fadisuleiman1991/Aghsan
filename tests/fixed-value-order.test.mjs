import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
      const file = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(file)) return { url: file.href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const { cycleTreeSort, fixedValueOrder, moveFixedValue } =
  await import("../src/features/tree-editor/fixed-value-order.ts");
const { createTreeNodeComparator } = await import("../src/features/tree-editor/tree-sort.ts");

test("enum order respects existing options and reconciles renamed or newly added values", () => {
  const values = fixedValueOrder(
    ["todo", "doing", "done", "", "doing"],
    ["done", "unknown", "done", null],
  );
  assert.deepEqual(values, ["done", "todo", "doing", ""]);
  assert.deepEqual(moveFixedValue(values, "doing", -1), ["done", "doing", "todo", ""]);
  assert.deepEqual(moveFixedValue(values, "", -1), ["done", "todo", "", "doing"]);
  assert.deepEqual(fixedValueOrder(["todo", "done"], ["", "done"]), ["", "done", "todo"]);
  assert.deepEqual(moveFixedValue(values, "done", -1), values);
  assert.deepEqual(moveFixedValue(values, "missing", 1), values);
  const a = cycleTreeSort(null, "status", values);
  const b = cycleTreeSort(a, "status", []);
  assert.deepEqual(a, { key: "status", dir: 1, valueOrder: values });
  assert.deepEqual(b, { key: "status", dir: -1, valueOrder: values });
  assert.equal(cycleTreeSort(b, "status", values), null);
  assert.deepEqual(cycleTreeSort(a, "name"), { key: "name", dir: 1 });
});

test("table and export use raw option IDs, reverse known ranks and keep blank values last", () => {
  const rows = [
    { id: "1", status: "todo", label: "A" },
    { id: "2", status: "done", label: "Z" },
    { id: "3", status: "", label: "" },
    { id: "4", status: "unknown", label: "B" },
    { id: "5", status: "done", label: "Z" },
  ];
  const order = (dir, valueOrder, language) => {
    let calls = 0;
    const cmp = createTreeNodeComparator({
      sort: { key: "status", dir, valueOrder },
      groupedShortcutView: false,
      language,
      fieldInfo: () => {
        calls++;
        return { type: "select", options: ["todo", "done"] };
      },
      cell: (row) => row.label,
      filterValue: (row) => row.status,
      auditFor: () => undefined,
    });
    const ids = [...rows].sort(cmp).map((row) => row.id);
    assert.equal(calls, 1);
    return ids;
  };
  assert.deepEqual(order(1, ["done", "todo"], "ar"), ["2", "5", "1", "4", "3"]);
  assert.deepEqual(order(-1, ["done", "todo"], "de"), ["1", "2", "5", "4", "3"]);
  assert.deepEqual(order(1, ["done", "", "todo"], "ar"), ["2", "5", "3", "1", "4"]);
  assert.deepEqual(order(-1, ["done", "", "todo"], "de"), ["1", "3", "2", "5", "4"]);
  assert.deepEqual(order(1, undefined, "en"), ["3", "1", "4", "2", "5"]);
});

const {
  cycleColumnSort,
  moveSortPriority,
  retainSortColumns,
  setColumnValueOrder,
  treeSortColumns,
} = await import("../src/features/tree-editor/sort-priority.ts");

test("click cycles ascending, descending, off and new columns keep prior priorities", () => {
  let sort = cycleColumnSort(null, "status", ["done", "todo"]);
  assert.deepEqual(sort.pinned, [{ key: "status", dir: 1, valueOrder: ["done", "todo"] }]);
  sort = cycleColumnSort(sort, "status");
  sort = cycleColumnSort(sort, "name");
  sort = cycleColumnSort(sort, "cost");
  assert.deepEqual(
    treeSortColumns(sort).map(({ key, dir }) => [key, dir]),
    [
      ["status", -1],
      ["name", 1],
      ["cost", 1],
    ],
  );
  sort = moveSortPriority(sort, "name", 0);
  assert.deepEqual(
    treeSortColumns(sort).map(({ key }) => key),
    ["name", "status", "cost"],
  );
  sort = cycleColumnSort(cycleColumnSort(sort, "name"), "name");
  assert.deepEqual(
    treeSortColumns(sort).map(({ key }) => key),
    ["status", "cost"],
  );
  sort = retainSortColumns(sort, (key) => key !== "cost");
  assert.deepEqual(treeSortColumns(sort), [
    { key: "status", dir: -1, valueOrder: ["done", "todo"] },
  ]);
  assert.equal(cycleColumnSort(sort, "status"), null);
});

test("legacy temporary sorts now have a rank without changing existing order", () => {
  const saved = { key: "cost", dir: -1, pinned: [{ key: "status", dir: 1 }] };
  assert.deepEqual(
    treeSortColumns(saved).map(({ key }) => key),
    ["status", "cost"],
  );
  assert.deepEqual(
    treeSortColumns(moveSortPriority(saved, "cost", 0)).map(({ key }) => key),
    ["cost", "status"],
  );
  assert.deepEqual(treeSortColumns(cycleColumnSort(saved, "cost")), [{ key: "status", dir: 1 }]);
  assert.deepEqual(treeSortColumns({ key: "name", dir: -1 }), [{ key: "name", dir: -1 }]);
});

test("saved multicriteria sort breaks ties using the next prioritized column and keeps custom ranks", () => {
  let sort = cycleColumnSort(null, "status");
  sort = cycleColumnSort(sort, "cost");
  sort = setColumnValueOrder(sort, "status", ["done", "todo"]);
  sort = cycleColumnSort(sort, "cost");
  const rows = [
    { id: "a", status: "todo", cost: "8" },
    { id: "b", status: "done", cost: "2" },
    { id: "c", status: "done", cost: "10" },
  ];
  const order = (sort) =>
    [...rows]
      .sort(
        createTreeNodeComparator({
          sort: JSON.parse(JSON.stringify(sort)),
          groupedShortcutView: false,
          language: "en",
          fieldInfo: (key) =>
            key === "cost"
              ? { type: "number", options: [] }
              : { type: "select", options: ["done", "todo"] },
          cell: (node, key) => node[key],
          filterValue: (node, key) => node[key],
          auditFor: () => undefined,
        }),
      )
      .map(({ id }) => id);
  assert.deepEqual(order(sort), ["c", "b", "a"]);
  assert.deepEqual(order(moveSortPriority(sort, "cost", 0)), ["c", "a", "b"]);
  assert.deepEqual(order(cycleColumnSort(cycleColumnSort(sort, "status"), "status")), [
    "c",
    "a",
    "b",
  ]);
});

const { toggleSimpleColumnSort } = await import('../src/features/tree-editor/sort-priority.ts');
assert.deepEqual(toggleSimpleColumnSort(null,'name'),{key:'name',dir:1});
assert.deepEqual(toggleSimpleColumnSort({key:'name',dir:1},'name'),{key:'name',dir:-1});
assert.deepEqual(toggleSimpleColumnSort({key:'name',dir:-1},'name'),{key:'name',dir:1});
assert.deepEqual(toggleSimpleColumnSort({key:'name',dir:1,pinned:[{key:'name',dir:1},{key:'kind',dir:1}]},'kind'),{key:'kind',dir:1});
