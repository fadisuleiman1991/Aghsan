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
globalThis.window = { location: { origin: "https://example.test" } };
let blob;
URL.createObjectURL = (b) => {
  blob = b;
  return "blob:test";
};
URL.revokeObjectURL = () => {};
globalThis.document = {
  createElement() {
    return { click() {}, remove() {} };
  },
  body: { appendChild() {} },
};
// No disk, network or real user records are used by this test.
const { exportWord } = await import("../src/features/export/word.ts");
const { exportExcel } = await import("../src/features/export/excel.ts");
const { downloadJson } = await import("../src/features/export/structured.ts");
const { importTree } = await import("../src/features/import/office.ts");
const property = {
  id: "p",
  name: "الميزانية",
  value: "25",
  children: [{ id: "p2", name: "العملة", value: "EUR", children: [] }],
};
const tree = {
  id: "test",
  name: "معرفة عربية",
  owner: "test",
  folder: null,
  type: "knowledge",
  visibility: "private",
  pending: 0,
  version: 1,
  updated: 0,
  nodes: [
    {
      id: "folder",
      parentId: null,
      kind: "category",
      name: "المعرفة",
      temporaryLevel: 3,
      color: "#73dcc5",
      image: "",
      description: "توصيف عربي",
      props: [],
      order: 0,
    },
    {
      id: "leaf",
      parentId: "folder",
      kind: "item",
      name: "تفصيل",
      color: "#aabbcc",
      image: "",
      description: "فقرة عربية",
      props: [property],
      order: 1,
    },
  ],
};
await exportExcel(
  tree,
  ["name", "kind", "description", "p:الميزانية"],
  true,
);
assert.ok(blob.size > 1000);
const imported = await importTree(
  new File([blob], "test.xlsx"),
  "excel",
);
assert.equal(imported.length, 2);
assert.equal(imported[0].temporaryLevel, 3);
assert.equal(imported[1].parentId, "folder");
assert.equal(imported[1].props[0].name, property.name);
assert.equal(imported[1].props[0].value, property.value);
assert.equal(imported[1].props[0].children[0].value, "EUR");
assert.equal(imported[1].description, "فقرة عربية");
let preparedWord;
await exportWord(tree, {
  pageColumns: 2,
  pageNumbers: true,
  toc: false,
  template: "{{name}}\n{{description}}\n{{props}}",
  imageMode: "link",
  excelStyled: true,
  fields: [],
  compact: true,
  color: "#182d38",
  font: "Arial",
  size: 12,
  rtl: true,
  sum: false,
}, file => { preparedWord = file; });
assert.equal(preparedWord.blob, blob, "manual Word link must use the exact same document as the automatic download");
assert.equal(preparedWord.name, tree.name + ".docx");
assert.ok(blob.size > 1000);
const mammoth = await import("mammoth");
const result = await mammoth.extractRawText({
  buffer: Buffer.from(await blob.arrayBuffer()),
});
assert.match(result.value, /المعرفة/);
assert.match(result.value, /فقرة عربية/);
assert.match(result.value, /الميزانية/);
console.log(
  "PASS Office: real XLSX round trip preserves hierarchy and nested properties; real DOCX contains Arabic headings, descriptions and property values",
);

const typedSchema = [
  { id: "cost", name: "Cost", type: "number", options: [], children: [] },
  {
    id: "state",
    name: "State",
    type: "select",
    options: ["Open", "Closed"],
    children: [],
  },
];
const typedTree = {
  ...tree,
  propertyDefinitions: typedSchema,
  nodes: tree.nodes.map((n) => ({
    ...n,
    props: [
      { id: "cost", name: "Cost", value: "25", children: [] },
      { id: "state", name: "State", value: "Open", children: [] },
    ],
  })),
};
await exportExcel(typedTree, ["name", "p:cost", "p:state"], true, "en");
let schema;
const typedImported = await importTree(
  new File([blob], "typed.xlsx"),
  "excel",
  { onDefinitions: (v) => (schema = v) },
);
assert.deepEqual(schema, typedSchema);
assert.deepEqual(typedImported[1].props, typedTree.nodes[1].props);
downloadJson(typedTree);
const json = JSON.parse(await blob.text());
assert.deepEqual(json.propertyDefinitions, typedSchema);
const jsonImported = await importTree(
  new File([blob], "typed.json"),
  "json",
  { onDefinitions: (v) => (schema = v) },
);
assert.deepEqual(
  jsonImported,
  typedTree.nodes.map((n) => ({ ...n, done: false })),
);
console.log(
  "PASS typed export: XLSX hidden metadata and JSON preserve property definitions, types, allowed choices and matching values",
);
