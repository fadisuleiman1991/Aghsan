import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
registerHooks({
  resolve(s, c, next) {
    if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
      const u = new URL(s + ".ts", c.parentURL);
      if (existsSync(fileURLToPath(u)))
        return { url: u.href, shortCircuit: true };
    }
    return next(s, c);
  },
});
const { importIntoTree } = await import("../src/features/import/import-into-tree.ts");
const { children } = await import("../src/domain/trees/model.ts");
const n = (id, parentId, kind, name, order = 0) => ({
  id,
  parentId,
  kind,
  name,
  color: "#226d55",
  description: "D " + name,
  image: "",
  props: [],
  order,
  done: false,
});
const tree = {
  id: "tree",
  name: "Original",
  type: "content",
  owner: "u",
  propertyDefinitions: [
    {
      id: "original-cost",
      name: "Cost",
      type: "number",
      options: [],
      children: [],
    },
  ],
  nodes: [
    n("root", null, "category", "Root"),
    n("a", "root", "item", "A"),
    n("b", "root", "item", "B", 1),
  ],
};
const before = structuredClone(tree);
const incoming = [
  {
    ...n("root", null, "category", "Imported category"),
    props: [{ id: "source-cost", name: "Cost", value: "7", children: [] }],
  },
  n("child", "root", "item", "Nested"),
];
const schema = [
  {
    id: "source-cost",
    name: "Cost",
    type: "number",
    options: [],
    children: [],
  },
];
const result = importIntoTree(tree, incoming, schema, "root", 1);
assert.deepEqual(tree, before);
assert.equal(result.nodes.length, 5);
const added = result.nodes.find((n) => n.name === "Imported category");
assert.notEqual(added.id, "root");
assert.equal(added.parentId, "root");
assert.equal(added.props[0].id, "original-cost");
assert.equal(result.nodes.find((n) => n.name === "Nested").parentId, added.id);
assert.equal(children(result.nodes, "root")[0].name, "Imported category");
const items = importIntoTree(
  tree,
  [n("a", null, "item", "Inserted")],
  [],
  "root",
  1,
);
assert.deepEqual(
  children(items.nodes, "root").map((n) => n.name),
  ["A", "Inserted", "B"],
);
const underItem = importIntoTree(
  tree,
  [n("nested", null, "item", "Sub item")],
  [],
  "a",
  0,
);
assert.equal(underItem.nodes.at(-1).parentId, "a");
assert.throws(
  () => importIntoTree(tree, incoming, schema, "a", 0),
  /صنف تحت عنصر/,
);
assert.throws(
  () => importIntoTree(tree, incoming, schema, "missing", 0),
  /الأصل/,
);
assert.throws(
  () =>
    importIntoTree(tree, incoming, [{ ...schema[0], type: "text" }], null, 0),
  /غير متوافقة/,
);
assert.deepEqual(tree, before);
assert.equal(new Set(result.nodes.map((n) => n.id)).size, result.nodes.length);
console.log(
  "PASS insertion: non-destructive merge, parent selection, requested order, category-before-item rule, nested nodes, fresh IDs, typed schema reconciliation and rejection without mutation",
);
