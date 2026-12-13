import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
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
import assert from "node:assert/strict";
import JSZip from "jszip";
import yaml from "js-yaml";
import ExcelJS from "exceljs";
const { createWord } = await import("../src/features/export/word.ts");
const { exportExcel } = await import("../src/features/export/excel.ts");
const { downloadStructured } = await import("../src/features/export/structured.ts");
const { printTree } = await import("../src/features/export/pdf.ts");
const { exportObject, toYaml, toTxt, formatNode, exportFields } =
  await import("../src/features/export/export-data.ts");
let blob,
  filename,
  html,
  printed = false;
global.window = { location: { origin: "https://test.example" } };
global.document = {
  createElement: () => ({
    click() {},
    remove() {},
    set download(v) {
      filename = v;
    },
  }),
  body: { appendChild() {} },
};
URL.createObjectURL = (b) => {
  blob = b;
  return "blob:test";
};
global.setTimeout = () => 0;
const property = { id: "p1", name: "عدد", value: "7", children: [] };
const node = (id, parentId, kind, name, order) => ({
  id,
  parentId,
  kind,
  name,
  order,
  color: "#226d55",
  description: "PRIVATE DESCRIPTION",
  image: "",
  props: [property],
  done: false,
});
const tree = {
  name: "Test شجرة",
  type: "content",
  color: "#226d55",
  propertyDefinitions: [
    { id: "p1", name: "عدد", type: "number", children: [] },
  ],
  nodes: [
    node("root", null, "category", "الرئيسي", 0),
    node("sub", "root", "category", "Sub", 0),
    node("one", "sub", "item", "First", 0),
    node("two", "sub", "item", "Second", 1),
    node("other", "root", "category", "Other", 1),
  ],
};
const o = {
  descriptions: false,
  compact: false,
  twoColumns: false,
  merge: false,
  color: "#203549",
  font: "Arial",
  size: 12,
  rtl: true,
  sum: false,
  language: "ar",
  pageColumns: 2,
  pageNumbers: true,
  toc: false,
  template: "{{name}}",
  imageMode: "link",
  excelStyled: true,
  fields: exportFields,
};
assert.equal(
  formatNode(tree.nodes[2], "{{name}} {{p:p1}} {{depth}} {{bad}}", 2),
  "First 7 2 ",
);
assert.equal(formatNode(tree.nodes[0], "{{constructor}}"), "");
const object = exportObject(tree, exportFields, window.location.origin);
assert.deepEqual(yaml.load(toYaml(object)), JSON.parse(JSON.stringify(object)));
assert.equal(exportObject(tree, ["name"]).nodes[0].description, undefined);
assert.equal(
  toTxt(tree, o, window.location.origin),
  "الرئيسي:\n\n    Sub:\n        - First\n        - Second\n\n    Other:\n",
);
const zip = await JSZip.loadAsync(
  await (await createWord(tree, o)).arrayBuffer(),
);
const xml = await zip.file("word/document.xml").async("string");
assert.match(xml, /<w:cols[^>]*w:num="2"/);
assert.match(xml, /w:top="1440"/);
assert.match(xml, /w:pStyle w:val="Heading1"/);
assert.match(xml, /w:pStyle w:val="Heading2"/);
assert.match(xml, /<w:numPr>/);
assert(!xml.includes("PRIVATE DESCRIPTION"));
assert(!xml.includes("عدد"));
assert.match(await zip.file("word/footer1.xml").async("string"), /PAGE/);
const alt = await JSZip.loadAsync(
  await (
    await createWord(tree, {
      ...o,
      compact: true,
      pageColumns: 3,
      toc: true,
      pageNumbers: false,
      template: "{{name}}: {{description}}",
    })
  ).arrayBuffer(),
);
const ax = await alt.file("word/document.xml").async("string");
assert.match(ax, /TOC/);
assert.match(ax, /w:num="3"/);
assert.match(ax, /w:top="720"/);
assert.match(ax, /PRIVATE DESCRIPTION/);
assert(!alt.file("word/footer1.xml"));
await exportExcel(tree, ["name", "p:p1"], true, "ar", o);
const book = new ExcelJS.Workbook();
await book.xlsx.load(await blob.arrayBuffer());
const sheet = book.worksheets[0];
assert.equal(sheet.getCell("A1").text, "الاسم");
assert.equal(sheet.getCell("B2").value, 7);
assert.equal(sheet.getCell("B7").value.formula, "SUM(B2:B6)");
assert.equal(sheet.getRow(1).fill.fgColor.argb, "FF226D55");
assert.equal(book.getWorksheet("_aghsan_schema").state, "veryHidden");
await exportExcel(tree, ["name", "description"], false, "en", {
  ...o,
  excelStyled: false,
});
const plain = new ExcelJS.Workbook();
await plain.xlsx.load(await blob.arrayBuffer());
assert(!plain.worksheets[0].getCell("A1").fill?.fgColor);
await downloadStructured(tree, "yaml", o);
assert.equal(filename, tree.name + ".yaml");
assert.equal(yaml.load(await blob.text()).nodes.length, 5);
await downloadStructured(tree, "json", { ...o, fields: ["name", "kind"] });
assert.deepEqual(Object.keys(JSON.parse(await blob.text()).nodes[0]), [
  "name",
  "kind",
]);
const popup = {
  document: {
    write(v) {
      html = v;
    },
    close() {},
    images: [],
  },
  focus() {},
  print() {
    printed = true;
  },
};
printTree(tree, o, popup);
await Promise.resolve();
assert(printed);
assert.match(html, /column-count:2/);
assert.match(html, /@bottom-center/);
assert(!html.includes("PRIVATE DESCRIPTION"));
assert.match(html, /<ul><li>First/);
const { prepareExport } = await import("../src/features/export/prepare-export.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
printed = false;
window.open = () => assert.fail("asynchronous export must reuse the popup opened by the click");
assert.equal(await prepareExport("pdf", tree, o, "ar", [], () => tree.nodes, popup), messages.chooseSaveAsPdfInThePrint);
assert(printed);
await assert.rejects(prepareExport("pdf", tree, o, "ar", [], () => tree.nodes, null), { message: messages.allowPrintWindow });
let failedPopupClosed = false;
await assert.rejects(prepareExport("pdf", tree, o, "ar", [], () => tree.nodes, {
  ...popup,
  document: { ...popup.document, write() { throw new Error("write failed"); } },
  close() { failedPopupClosed = true; },
}), /write failed/);
assert(failedPopupClosed);

console.log(
  "PASS: DOCX defaults/options, XLSX style/plain/sums, YAML roundtrip, JSON selection, TXT hierarchy, PDF shared layout",
);
// Exercise actual embedded image records in each binary format without network access.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=",
  "base64",
);
global.fetch = async () =>
  new Response(png, { headers: { "content-type": "image/png" } });
global.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
global.document.createElement = (tag) =>
  tag === "canvas"
    ? {
        getContext: () => ({ drawImage() {} }),
        toBlob: (cb) => cb(new Blob([png], { type: "image/png" })),
        toDataURL: () => "data:image/png;base64," + png.toString("base64"),
      }
    : {
        click() {},
        remove() {},
        set download(v) {
          filename = v;
        },
      };
const imageTree = {
  ...tree,
  nodes: [{ ...tree.nodes[0], image: "/api/media?id=test" }],
};
const imageOptions = {
  ...o,
  imageMode: "icon",
  template: "{{name}} {{ image }}",
};
const imageDoc = await JSZip.loadAsync(
  await (await createWord(imageTree, imageOptions)).arrayBuffer(),
);
assert(
  Object.keys(imageDoc.files).some(
    (p) => p.startsWith("word/media/") && p.endsWith(".png"),
  ),
);
await exportExcel(imageTree, ["name", "image"], false, "ar", imageOptions);
const imageBook = await JSZip.loadAsync(await blob.arrayBuffer());
assert(
  Object.keys(imageBook.files).some(
    (p) => p.startsWith("xl/media/") && p.endsWith(".png"),
  ),
);
await downloadStructured(imageTree, "json", imageOptions);
assert.match(
  JSON.parse(await blob.text()).nodes[0].image,
  /^data:image\/png;base64,/,
);
const linkDoc = await JSZip.loadAsync(
  await (
    await createWord(imageTree, { ...o, template: "{{image}}" })
  ).arrayBuffer(),
);
assert.match(
  await linkDoc.file("word/document.xml").async("string"),
  /https:\/\/test.example\/api\/media/,
);
assert(
  !Object.keys(linkDoc.files).some(
    (p) => p.startsWith("word/media/") && p.endsWith(".png"),
  ),
);
console.log(
  "PASS images: Word/Excel embedded PNG records, JSON embedded data, absolute image links by default",
);

const selectedProperty = exportObject(tree, ["name", "p:p1"]);
assert.equal(selectedProperty.nodes[0]["p:p1"], "7");
assert.equal(selectedProperty.nodes[0].props, undefined);
assert.equal(selectedProperty.nodes[0].description, undefined);
console.log("PASS structured exports: individual custom property selection");

assert.match(
  await linkDoc.file("word/_rels/document.xml.rels").async("string"),
  /relationships\/hyperlink/,
);
await exportExcel(imageTree, ["image"], false, "ar", o);
const linkedExcel = new ExcelJS.Workbook();
await linkedExcel.xlsx.load(await blob.arrayBuffer());
assert.equal(
  linkedExcel.worksheets[0].getCell("A2").value.hyperlink,
  "https://test.example/api/media?id=test",
);
console.log("PASS images: clickable Word and Excel hyperlinks");
const { propertyTokens, insertTemplateText } =
  await import("../src/domain/properties/template-fields.ts");
const chosenTemplate = propertyTokens(["p:p1", "p:p2"], " / ", {
  "p:p1": "عدد",
  "p:p2": "لون",
});
assert.equal(chosenTemplate, "عدد: {{p:p1}} / لون: {{p:p2}}");
const selectedNode = {
  ...tree.nodes[0],
  props: [
    { id: "p1", name: "عدد", value: "7", children: [] },
    { id: "p2", name: "لون", value: "أخضر", children: [] },
    { id: "p3", name: "خاص", value: "OMITTED", children: [] },
  ],
};
assert.equal(formatNode(selectedNode, chosenTemplate), "عدد: 7 / لون: أخضر");
assert.equal(
  formatNode(selectedNode, propertyTokens(["p:p2", "p:p1"], "\n")),
  "أخضر\n7",
);
assert.equal(
  insertTemplateText("{{name}}", " | " + chosenTemplate).value,
  "{{name}} | " + chosenTemplate,
);
assert.equal(insertTemplateText("abc-def", "X", 3, 4).value, "abcXdef");
console.log(
  "PASS explicit property templates: individual fields, names, arbitrary separators, line breaks, insertion and replacement without leaking unselected values",
);

const multilineZip = await JSZip.loadAsync(
  await (
    await createWord(
      { ...tree, nodes: [selectedNode] },
      { ...o, template: propertyTokens(["p:p1", "p:p2"], "\n") },
    )
  ).arrayBuffer(),
);
assert.match(
  await multilineZip.file("word/document.xml").async("string"),
  /<w:cr\/>/,
);
console.log("PASS actual DOCX line separator");
const tocZip = await JSZip.loadAsync(
  await (
    await createWord(tree, {
      ...o,
      toc: true,
      pageColumns: 3,
      headingColor: "#aa2200",
    })
  ).arrayBuffer(),
);
const tocXml = await tocZip.file("word/document.xml").async("string");
const stylesXml = await tocZip.file("word/styles.xml").async("string");
assert.equal((tocXml.match(/<w:sectPr>/g) || []).length, 2);
assert.equal((tocXml.match(/w:num="3"/g) || []).length, 2);
assert.match(tocXml, /<w:type w:val="nextPage"/);
assert.match(tocXml, /<w:pStyle w:val="TOCHeading"/);
assert.match(tocXml, /فهرس/);
assert.match(tocXml, /w:leader="none"/);
assert(!tocXml.includes("w:hyperlink"));
assert.equal((tocXml.match(/<w:footerReference/g) || []).length, 2);
assert.match(await tocZip.file("word/footer1.xml").async("string"), /PAGE/);
assert.match(await tocZip.file("word/footer2.xml").async("string"), /PAGE/);
assert.match(stylesXml, /<w:color w:val="aa2200"/i);
assert.match(stylesXml, /<w:style[^>]*w:styleId="Heading9"/);
assert.match(stylesXml, /<w:outlineLvl w:val="8"/);
const h1Style = stylesXml.match(
  /<w:style[^>]*w:styleId="Heading1"[\s\S]*?<\/w:style>/,
)[0];
const h2Style = stylesXml.match(
  /<w:style[^>]*w:styleId="Heading2"[\s\S]*?<\/w:style>/,
)[0];
assert(
  Number(h1Style.match(/w:sz w:val="(\d+)"/)[1]) >
    Number(h2Style.match(/w:sz w:val="(\d+)"/)[1]),
);
assert.match(
  tocXml,
  /<w:pStyle w:val="Heading1"\/>[\s\S]*?<w:spacing[^>]*w:before="0"/,
);
assert.match(
  tocXml,
  /<w:pStyle w:val="TOCHeading"\/>[\s\S]*?<w:spacing[^>]*w:before="0"/,
);
assert.match(
  await zip.file("word/styles.xml").async("string"),
  /w:color w:val="2e74b5"/i,
);
console.log(
  "PASS Word headings and contents: depth styles/sizes, Word palette/custom color, separate matching-column sections, continuous footer numbering, plain entries and zero first-heading spacing",
);

const shortcut = { ...node('alias', 'root', 'item', 'Shortcut label', 2), shortcutTo: 'one' };
const linkedTree = { ...tree, nodes: [...tree.nodes, shortcut] };
const docXml = async t => (await JSZip.loadAsync(await (await createWord(t, o)).arrayBuffer())).file('word/document.xml').async('string');
const linkedXml = await docXml(linkedTree);
assert.match(linkedXml, /<w:bookmarkStart[^>]*w:name="AghsanNode1"[^>]*>/);
assert.match(linkedXml, /<w:hyperlink[^>]*w:anchor="AghsanNode1"[^>]*>[\s\S]*?Shortcut label[\s\S]*?<\/w:hyperlink>/);
const unlinkedXml = await docXml({ ...tree, nodes: [{ ...shortcut, parentId: null }] });
assert.doesNotMatch(unlinkedXml, /w:hyperlink/);
assert.match(unlinkedXml, /الأصل غير موجود/);
const { projectExportScope, exportRows } = await import('../src/features/export/export-scope.ts');
const basis = { matches: n => n.id === 'one', visible: [{...shortcut,parentId:'one'},tree.nodes[2]], favorites: new Set(['sub','one']), selected: new Set(['one','alias']) };
assert.equal(projectExportScope(linkedTree,'all',basis).tree,linkedTree);
assert.deepEqual(projectExportScope(linkedTree,'filtered',basis).tree.nodes.map(n => [n.id,n.parentId]),[['one',null]]);
assert.deepEqual(projectExportScope(linkedTree,'favorites',basis).tree.nodes.map(n => [n.id,n.parentId]),[['sub',null],['one','sub']]);
assert.deepEqual(projectExportScope(linkedTree,'selected',basis).tree.nodes.map(n => n.id),['one','alias']);
const visible = projectExportScope(linkedTree,'view',basis);
assert.deepEqual(visible.tree.nodes.map(n => [n.id,n.parentId]),[['alias',null],['one',null]]);
assert.deepEqual(exportRows(visible.tree.nodes,visible.ordered).map(r=>r.node.id),['alias','one']);
const sorted = projectExportScope(linkedTree,'all',{...basis,compare:(a,b)=>a.id.localeCompare(b.id)});
assert.deepEqual(exportObject(sorted.tree,exportFields,window.location.origin,sorted.ordered).nodes.map(n=>n.id), ['alias','one','other','root','sub','two']);
assert.equal(sorted.tree.nodes.find(n=>n.id==='one').parentId,'sub');
assert.ok(toTxt(sorted.tree,{...o,orderedRows:true},window.location.origin).indexOf('Shortcut label') < toTxt(sorted.tree,{...o,orderedRows:true},window.location.origin).indexOf('First'));
printTree(sorted.tree,{...o,orderedRows:true},popup);
assert.ok(html.indexOf('Shortcut label') < html.indexOf('<li>First'));
await exportExcel(sorted.tree,['name'],false,'en',{...o,orderedRows:true});
const sortedBook = new ExcelJS.Workbook(); await sortedBook.xlsx.load(await blob.arrayBuffer());
assert.equal(sortedBook.worksheets[0].getCell('A2').value,'Shortcut label');
assert.equal(sortedBook.worksheets[0].getCell('A3').value,'First');
const withoutAliases = { ...basis, visible: linkedTree.nodes, favorites: new Set(['one','alias']), includeShortcuts: false };
for (const scope of ['all','filtered','view','favorites','selected']) {
  const clean = projectExportScope(linkedTree,scope,{...withoutAliases,matches:()=>true});
  assert.ok(clean.tree.nodes.every(n=>!n.shortcutTo),scope);
  assert.ok(clean.tree.nodes.some(n=>n.id==='one'),scope);
}
assert.equal(projectExportScope(linkedTree,'all',basis).tree.nodes.find(n=>n.id==='alias').shortcutTo,'one');
assert.ok(linkedTree.nodes.some(n=>n.shortcutTo),'export must not mutate the source tree');

const typedExport=exportObject({...tree,relationTypes:[{id:'p',label:'Part'}],nodes:tree.nodes.map(n=>n.id==='one'?{...n,relationTypeId:'p',allowedParentRelationTypeIds:['p']}:n)});
assert.deepEqual(typedExport.nodes.find(n=>n.id==='one').allowedParentRelationTypeIds,['p']);
