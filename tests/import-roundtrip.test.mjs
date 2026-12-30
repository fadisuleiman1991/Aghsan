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
const { exportObject, toYaml, toTxt } =
  await import("../src/features/export/export-data.ts");
const { readImportSource, previewImport, checkDataGraph, detectFormat } =
  await import("../src/features/import/import-source.ts");
const { defaultImportSettings, detectMapping, recordsToNodes, parseTemplate } =
  await import("../src/features/import/import-mapping.ts");
const { textToNodes } = await import("../src/features/import/import-text.ts");
const { exportExcel } = await import("../src/features/export/excel.ts");
const { pdfPageText } = await import("../src/features/import/import-pdf-layout.ts");
const { updateAvailable, UPDATE_SNOOZE } =
  await import("../src/features/tree-editor/update-policy.ts");
global.location = { origin: "https://test.example" };
global.window = { location };
let blob;
URL.createObjectURL = (b) => {
  blob = b;
  return "blob:test";
};
URL.revokeObjectURL = () => {};
global.setTimeout = () => 0;
global.document = {
  createElement: () => ({ click() {}, remove() {} }),
  body: { appendChild() {} },
};
const node = (id, parentId, kind, name) => ({
  id,
  parentId,
  kind,
  name,
  color: "#226d55",
  description: "D " + name,
  image: "",
  props: [{ id: "p1", name: "Weight", value: "7", children: [] }],
  order: 0,
  done: false,
});
const tree = {
  name: "Roundtrip",
  type: "content",
  color: "#226d55",
  propertyDefinitions: [
    { id: "p1", name: "Weight", type: "number", options: [], children: [] },
  ],
  nodes: [
    node("root", null, "category", "Root"),
    node("sub", "root", "category", "Sub"),
    node("item", "sub", "item", "Item"),
    node("nested", "item", "item", "Nested"),
  ],
};
const settings = { ...defaultImportSettings };
for (const format of ["json", "yaml"]) {
  const raw = exportObject(tree, undefined, location.origin);
  const file = new File(
    [format === "json" ? JSON.stringify(raw) : toYaml(raw)],
    "roundtrip." + format,
  );
  const source = await readImportSource(file, "auto", settings);
  assert.equal(source.metadata, true);
  const result = previewImport(source, settings);
  assert.deepEqual(result.nodes, tree.nodes);
  assert.deepEqual(result.definitions, tree.propertyDefinitions);
  assert.equal(result.warnings.length, 0);
}
const text = toTxt(
  tree,
  { template: "{{name}}", imageMode: "link" },
  location.origin,
);
const txt = previewImport(
  await readImportSource(new File([text], "test.txt"), "auto", settings),
  settings,
);
assert.deepEqual(
  txt.nodes.map((n) => n.name),
  tree.nodes.map((n) => n.name),
);
assert.equal(txt.nodes[3].kind, "item");
assert.equal(txt.nodes[2].kind, "item");
assert.equal(txt.nodes[3].parentId, txt.nodes[2].id);
const templated = textToNodes(
  "Root | main:\n    - Leaf | detail\n        - Child | child text",
  { template: "{{name}} | {{description}}" },
);
assert.equal(templated[1].description, "detail");
assert.equal(templated[2].parentId, templated[1].id);
assert.equal(templated[1].kind, "item");
assert.throws(() => parseTemplate("ab", "{{name}}{{description}}"), /فاصلاً/);
assert.deepEqual(parseTemplate("x | y", "{{name}} | {{description}}"), {
  name: "x",
  description: "y",
});
const records = [
  { Titel: "Root", ID: "a", Parent: "", Darstellung: "category", Budget: "14" },
  { Titel: "Child", ID: "b", Parent: "a", Darstellung: "item", Budget: "28" },
];
// A terminology-only rename must still accept old and new human headers in every supported language.
for (const label of ["التمثيل", "Representation", "Darstellung", "مستوى العقدة", "Node level", "Knotenebene"]) {
  const detected=detectMapping(["name", label]);
  assert.equal(detected.kind,label);
  assert(!detected.properties.includes(label));
}
const mapping = detectMapping(Object.keys(records[0]));
assert.equal(mapping.name, "Titel");
const generic = previewImport(
  {
    format: "json",
    records,
    columns: Object.keys(records[0]),
    warnings: [],
    images: {},
    metadata: false,
  },
  { ...settings, mapping },
);
assert.equal(generic.nodes[1].parentId, "a");
assert.equal(generic.definitions[0].type, "number");
assert.equal(generic.nodes[0].props[0].value, "14");
const warnings = [];
const missing = recordsToNodes(
  [{ name: "A", parent: "Missing" }],
  detectMapping(["name", "parent"]),
  location.origin,
  warnings,
);
assert.equal(missing[0].parentId, null);
assert.equal(warnings.length, 1);
assert.throws(
  () =>
    recordsToNodes(
      [
        { id: "a", name: "A", parent: "b" },
        { id: "b", name: "B", parent: "a" },
      ],
      detectMapping(["id", "name", "parent"]),
      location.origin,
    ),
  /دورة/,
);
const subset = await readImportSource(
  new File(
    [JSON.stringify(exportObject(tree, ["name", "p:p1"]))],
    "partial.json",
  ),
  "auto",
  settings,
);
const partial = previewImport(subset, {
  ...settings,
  mapping: detectMapping(subset.columns),
});
assert.equal(partial.nodes.length, 4);
assert.equal(partial.nodes[0].props[0].value, "7");
assert(partial.warnings.length > 0);
await exportExcel(tree, ["name", "p:p1"], false, "en");
const excel = await readImportSource(
  new File([blob], "test.xlsx"),
  "auto",
  settings,
);
assert(excel.metadata);
assert.deepEqual(previewImport(excel, settings).nodes, tree.nodes);
const multiValues=["7","-2","3.25"];
const multiTree={...tree,propertyDefinitions:[{...tree.propertyDefinitions[0],multiple:true}],nodes:tree.nodes.map(n=>({...n,props:[{...n.props[0],value:multiValues[0],values:multiValues.slice()}]}))};
for(const format of ["json","yaml"]){
  const raw=exportObject(multiTree);
  const source=await readImportSource(new File([format==="json"?JSON.stringify(raw):toYaml(raw)],"multiple."+format),format,settings);
  const result=previewImport(source,settings);
  assert.deepEqual(result.nodes,multiTree.nodes);
  assert.deepEqual(result.definitions,multiTree.propertyDefinitions);
}
const duplicateMulti={...multiTree,nodes:multiTree.nodes.map(n=>({...n,props:[{...n.props[0],value:"7",values:["7","7.0"]}]}))};
const duplicatePacket=exportObject(duplicateMulti);
await assert.rejects(async()=>previewImport(await readImportSource(new File([JSON.stringify(duplicatePacket)],"duplicate-multiple.json"),"json",settings),settings));
const subsetMulti=exportObject(multiTree,["name","p:p1"]);
assert.deepEqual(subsetMulti.nodes[0]["p:p1"],multiValues);
const subsetMultiSource=await readImportSource(new File([JSON.stringify(subsetMulti)],"partial-multiple.json"),"json",settings);
const subsetMultiResult=previewImport(subsetMultiSource,settings);
assert.deepEqual(subsetMultiResult.nodes[0].props[0].values,multiValues);
assert.equal(subsetMultiResult.definitions[0].multiple,true);
assert.equal(subsetMultiResult.definitions[0].type,"number");
assert.match(toTxt(multiTree,{template:"{{name}}: {{p:p1}}",imageMode:"link"},location.origin),/7 · -2 · 3.25/);
const longValues=Array.from({length:5},(_,i)=>`Part ${i} `+"🌿".repeat(4500));
const longTree={...tree,propertyDefinitions:[{...tree.propertyDefinitions[0],type:"multiline",multiple:true}],nodes:[{...tree.nodes[0],props:[{...tree.nodes[0].props[0],value:longValues[0],values:longValues}]}]};
await exportExcel(longTree,["name","p:p1"],false,"en");
const longSource=await readImportSource(new File([blob],"multiple.xlsx"),"excel",settings);
assert(longSource.metadata);
assert.deepEqual(previewImport(longSource,settings).nodes[0].props[0].values,longValues);
assert.deepEqual(previewImport(longSource,settings).definitions,longTree.propertyDefinitions);
console.log("PASS multi-property structured round trips: arrays and types, partial mapping, textual display, XLSX continuation cells");
const thresholdTree = {
  ...tree, type: "quiz",
  nodes: tree.nodes.map((n) => n.id === "root" ? { ...n, quizPassMinimum: 2.5,
    dataTranslations: [{source: n.name, values: {ar: "جذر", de: "Wurzel" + "🌿".repeat(16000)}}],
  }
    : n.id === "sub" ? { ...n, quizPassMinimum: 0 } : n),
};
await exportExcel(thresholdTree, ["name"], false, "en");
const thresholdExcel = await readImportSource(new File([blob], "quiz.xlsx"), "auto", settings);
assert.deepEqual(previewImport(thresholdExcel, settings).nodes, thresholdTree.nodes);
const ExcelJS = (await import("exceljs")).default;
const workbook = new ExcelJS.Workbook();
const sheet = workbook.addWorksheet("Custom");
sheet.addRow(["Report"]);
sheet.addRow(["Title", "Depth", "Count"]);
sheet.addRow(["A", 0, 1]);
sheet.addRow(["B", 1, 2]);
const source = await readImportSource(
  new File([await workbook.xlsx.writeBuffer()], "custom.xlsx"),
  "excel",
  { ...settings, headerRow: 2 },
);
const custom = previewImport(source, {
  ...settings,
  mapping: { ...detectMapping(source.columns), name: "Title", depth: "Depth" },
});
assert.equal(custom.nodes[1].parentId, custom.nodes[0].id);
assert.equal(custom.nodes[0].kind, "category");
const inline = {
  ...tree,
  nodes: [{ ...tree.nodes[0], image: "data:image/png;base64,aGVsbG8=" }],
};
const images = previewImport(
  await readImportSource(
    new File(
      [JSON.stringify({ format: "aghsan-v1", ...inline })],
      "icons.json",
    ),
    "auto",
    settings,
  ),
  settings,
);
assert.equal(images.nodes[0].image, "");
assert.equal(images.images.root, "data:image/png;base64,aGVsbG8=");
const graph = {};
graph.self = graph;
assert.throws(() => checkDataGraph(graph));
await assert.rejects(
  () =>
    readImportSource(
      new File(["a: &x [1]\nb: *x"], "bad.yaml"),
      "yaml",
      settings,
    ),
  /مراجع/,
);
assert.equal(detectFormat("A.YML"), "yaml");
assert.equal(detectFormat("A.docx"), "word");
const pdfItem = (str, x, y, size = 12) => ({
  str,
  transform: [size, 0, 0, size, x, y],
  width: 80,
  height: size,
});
const pdf = pdfPageText(
  [
    pdfItem("Right category", 350, 700, 14),
    pdfItem("• Right item", 370, 670),
    pdfItem("Left category", 50, 700, 14),
    pdfItem("• Left item", 70, 670),
  ],
  600,
  2,
  true,
  14,
);
assert(pdf.indexOf("Right category:") < pdf.indexOf("Left category:"));
assert(pdf.includes("• Right item"));
assert(!updateAvailable("a", "a", 100, 0));
assert(updateAvailable("a", "b", 100, 0));
assert(!updateAvailable("a", "b", 100, 100 + UPDATE_SNOOZE));
assert(updateAvailable("a", "c", 101 + UPDATE_SNOOZE, 100 + UPDATE_SNOOZE));
console.log(
  "PASS reverse imports: JSON/YAML/XLSX exact structure+typed properties, partial field mapping, TXT nested items, templates, header rows, inferred numbers, pending embedded images, alias/cycle rejection, PDF column/heading inference and non-intrusive update policy",
);

assert.equal(textToNodes("- item:")[0].kind, "item");
assert.equal(textToNodes("- item:")[0].name, "item:");

const deep = Array.from({ length: 15000 }, (_, i) => ({
  id: "c" + i,
  name: "Node " + i,
  parent: i ? "c" + (i - 1) : "",
  kind: "category",
}));
assert.equal(
  recordsToNodes(
    deep,
    detectMapping(["id", "name", "parent", "kind"]),
    location.origin,
  ).length,
  15000,
);
console.log(
  "PASS 15000-level structured import with iterative hierarchy inference",
);

assert.equal(detectFormat("file-without-extension", "application/pdf"), "pdf");
assert.equal(detectFormat("Photo", "image/jpeg"), "image");
assert.equal(detectFormat("unknown.bin", "application/octet-stream"), "");
