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
const richTemplate="Item {{name}}\nLink";
const richOptions={...o,levelTemplates:{item:{template:richTemplate,richText:{text:richTemplate,marks:[
 {start:5,end:13,bold:true,color:"#123456",size:20,align:"center"},
 {start:14,end:18,italic:true,underline:true,background:"#ffff00",href:"https://example.com/",align:"end"},
]}}}};
const richZip=await JSZip.loadAsync(await (await createWord(tree,richOptions)).arrayBuffer());
const richXml=await richZip.file("word/document.xml").async("string");
assert.match(richXml,/<w:color w:val="123456"/);
assert.match(richXml,/<w:sz w:val="30"/);
assert.match(richXml,/<w:jc w:val="center"/);
assert.match(richXml,/<w:shd[^>]*w:fill="FFFF00"|<w:shd[^>]*w:fill="ffff00"/);
assert.match(await richZip.file("word/_rels/document.xml.rels").async("string"),/https:\/\/example.com\//);
assert.match(toTxt(tree,richOptions,window.location.origin),/Item First Link/);
printTree(tree,richOptions,popup);
assert.match(html,/font-weight:bold;color:#123456;font-size:20px/);
assert.match(html,/text-align:center/);
assert.match(html,/href="https:\/\/example.com\/"/);
assert.match(html,/<h1[^>]*>الرئيسي<\/h1>/);
// Selected stored definitions, not per-export editable copies: one general
// fallback plus scoped private override, including a nested formatted definition.
const storedGeneral={id:"stored-general",name:"General",scope:"general",expression:"General {{name}}",richText:{text:"General {{name}}",marks:[{start:0,end:7,bold:true,color:"#123456"}]}};
const storedPrivate={id:"stored-private",name:"Items",scope:"private",levelIds:["item"],expression:"{{rich:stored-general}}: {{p:p1}}"};
const storedOptions={...richOptions,expressionIds:["stored-general","stored-private"],richExpressionLibrary:[storedGeneral,storedPrivate]};
assert.match(toTxt(tree,storedOptions,window.location.origin),/General First: 7/);
assert.match(toTxt(tree,storedOptions,window.location.origin),/General Sub:/);
assert.doesNotMatch(toTxt(tree,storedOptions,window.location.origin),/Item First Link/);
const storedZip=await JSZip.loadAsync(await (await createWord(tree,storedOptions)).arrayBuffer());
const storedXml=await storedZip.file("word/document.xml").async("string");
assert.match(storedXml,/<w:color w:val="123456"/);
assert.match(storedXml,/General/);
assert.match(storedXml,/First/);
printTree(tree,storedOptions,popup);
assert.match(html,/font-weight:bold;color:#123456/);
assert.match(html,/First/);
assert.match(toTxt(tree,{...storedOptions,expressionIds:["missing"]},window.location.origin),/Item First Link/,"legacy fallback remains usable");
const {compatibleExportRichExpressions,updateExportRichSelection}=await import("../src/features/export/rich-expression-selection.ts");
const typeOnly={id:"task-field",name:"Task status",scope:"private",expression:"{{status}}"};
assert.deepEqual(compatibleExportRichExpressions([typeOnly],["name"],[]),[]);
assert.deepEqual(compatibleExportRichExpressions([typeOnly],["name","status"],[]).map(d=>d.id),["task-field"]);
assert.deepEqual(compatibleExportRichExpressions([storedGeneral,storedPrivate],["name","p:p1"],[],true).map(d=>d.id),["stored-general"]);
const replacement={id:"replacement",name:"Replacement",scope:"general",levelIds:["item"],expression:"Replacement {{name}}"};
const folderOnly={id:"folder-only",name:"Folder",scope:"private",levelIds:["category"],expression:"Folder {{name}}"};
const library=[storedGeneral,storedPrivate,replacement,folderOnly];
const switched=updateExportRichSelection(["stored-general","stored-private","folder-only","unavailable"],replacement,library,true);
assert.deepEqual(switched,["stored-general","folder-only","unavailable","replacement"]);
assert.match(toTxt(tree,{...storedOptions,expressionIds:switched,richExpressionLibrary:library},window.location.origin),/Replacement First/);
assert.doesNotMatch(toTxt(tree,{...storedOptions,expressionIds:switched,richExpressionLibrary:library},window.location.origin),/General First: 7/);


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

// XLSX layout is an independent table-column configuration; it does not change
// the live view or flatten typed values into strings.
const {resolveExcelColumns}=await import("../src/features/export/export-data.ts");
const typed={...tree,propertyDefinitions:[
  {id:"num",name:"Number",type:"number",children:[]},
  {id:"date",name:"Date",type:"date",children:[]},
  {id:"code",name:"Code",type:"text",children:[]},
  {id:"web",name:"Web",type:"link",children:[]},
],nodes:tree.nodes.slice(0,2).map((n,i)=>({...n,props:[
  {id:"num",name:"Number",value:String(i+10.5),children:[]},
  {id:"date",name:"Date",value:"2026-03-01T10:15",children:[]},
  {id:"code",name:"Code",value:"0007",children:[]},
  {id:"web",name:"Web",value:JSON.stringify({url:"https://example.org",label:"Website"}),children:[]},
]}))};
const keys=["name","p:num","p:date","p:code","p:web"];
const state={pinned:["p:date"],hidden:["name"],pinnedOrder:["p:date"],freeOrder:["p:web","p:code","p:num"],
 widths:{"p:code":350},formats:{"p:num":{bold:true,color:"#123456",align:"center",fontSize:20}}};
const layout=resolveExcelColumns(keys,[],state);
assert.deepEqual(layout.ordered,["p:date","p:web","p:code","p:num"]);
await exportExcel(typed,keys,false,"en",{...o,excelColumns:state});
const configured=new ExcelJS.Workbook();
await configured.xlsx.load(await blob.arrayBuffer());
let configuredSheet=configured.worksheets[0];
assert.equal(configuredSheet.getCell("A1").text,"Date");
assert.equal(configuredSheet.getCell("A2").value.toISOString(),"2026-03-01T10:15:00.000Z");
assert.equal(configuredSheet.getCell("A2").numFmt,"yyyy-mm-dd hh:mm");
assert.equal(configuredSheet.getCell("B2").value.hyperlink,"https://example.org/");
assert.equal(configuredSheet.getCell("C2").value,"0007");
assert.equal(configuredSheet.getCell("D2").value,10.5);
assert.equal(configuredSheet.getCell("D2").font.color.argb,"FF123456");
assert.equal(configuredSheet.getCell("D2").font.size,15);
assert.equal(configuredSheet.getCell("D2").alignment.horizontal,"center");
assert.equal(configuredSheet.views[0].xSplit,1);
assert.equal(configuredSheet.views[0].ySplit,1);
// Pinning is persisted in the actual workbook's frozen pane, not only in the app.
// Without any pinned columns the header row stays frozen but horizontal scrolling is free.
await exportExcel(typed,keys,false,"en",o);
const unpinned=new ExcelJS.Workbook();await unpinned.xlsx.load(await blob.arrayBuffer());
assert.equal(unpinned.worksheets[0].views[0].xSplit??0,0);
assert.equal(unpinned.worksheets[0].views[0].ySplit,1);
const twoPins={...state,pinned:["p:date","p:web"],pinnedOrder:["p:date","p:web"],freeOrder:["p:code","p:num"]};
await exportExcel(typed,keys,false,"en",{...o,excelColumns:twoPins});
const twoPinned=new ExcelJS.Workbook();await twoPinned.xlsx.load(await blob.arrayBuffer());
assert.equal(twoPinned.worksheets[0].views[0].xSplit,2);
assert.equal(twoPinned.worksheets[0].views[0].ySplit,1);
assert.deepEqual([twoPinned.worksheets[0].getCell("A1").text,twoPinned.worksheets[0].getCell("B1").text],["Date","Web"]);
assert.ok(configuredSheet.getColumn(3).width>45);
assert.equal(configured.getWorksheet("_aghsan_schema").state,"veryHidden");
await exportExcel(typed,keys,false,"en",{...o,excelColumns:{...state,fitContent:true}});
const fitted=new ExcelJS.Workbook();await fitted.xlsx.load(await blob.arrayBuffer());
assert.ok(fitted.worksheets[0].getColumn(3).width<20,"fit-to-content recalculates width rather than preserving manual size");

const visibleRows=[{node:typed.nodes[1],depth:0},{node:typed.nodes[0],depth:1,occurrence:{id:"repeat1",key:"p:code",index:0,value:"A",display:"A",otherValues:["B"]}},{node:typed.nodes[0],depth:1,occurrence:{id:"repeat2",key:"p:code",index:1,value:"B",display:"B",otherValues:["A"]}}];
const directLayout=resolveExcelColumns(keys,["p:code","name"],{pinned:["p:code"],hidden:["p:date","p:web","p:num"],pinnedOrder:["p:code"],freeOrder:["name"],formats:{name:{bold:true}},widths:{name:280}});
await exportExcel(typed,directLayout.ordered,false,"en",o,typed,undefined,typed.nodes,{
 rows:visibleRows,layout:directLayout,label:key=>key==="name"?"Node":"Code",
 cell:(n,key)=>key==="name"?n.name:key==="p:code"?"0007":undefined,
 type:()=>"text",
});
const direct=new ExcelJS.Workbook();
await direct.xlsx.load(await blob.arrayBuffer());
const directSheet=direct.worksheets[0];
assert.equal(direct.worksheets.length,1,"presentation export carries no hidden source data");
assert.equal(directSheet.columnCount,2);
assert.deepEqual([2,3,4].map(row=>directSheet.getCell(row,1).value),["0007","A","B"]);
assert.deepEqual([2,3,4].map(row=>directSheet.getCell(row,2).value),["Sub","الرئيسي","الرئيسي"]);
assert.equal(directSheet.getCell("B3").alignment.indent,1);
assert.equal(directSheet.getCell("B2").font.bold,true);
assert.equal(directSheet.views[0].xSplit,1);
const directZip=await JSZip.loadAsync(await blob.arrayBuffer());
const directXml=await directZip.file("xl/sharedStrings.xml").async("string");
assert.doesNotMatch(directXml,/PRIVATE DESCRIPTION|__props|10\.5|2026-03-01|example\.org/);
assert.deepEqual(exportObject(typed,["name","p:code","metaNodeCount"],"https://test.example",false,(node,key)=>key==="metaNodeCount"?"2":undefined).nodes[0],{"name":"الرئيسي","p:code":"0007",metaNodeCount:"2"});
console.log("PASS independently formatted XLSX columns, typed dates/numbers/links, auto-fit, ordered visible table occurrences without hidden native metadata, and selected structured display columns");

// Real table settings menu -> useExportWorkflow -> binary download. The user
// does not need to open a second export dialog, and ordinary export prefs stay unchanged.
const React=(await import("react")).default;
const {create,act}=await import("react-test-renderer");
const {WorkspaceContext}=await import("../src/workspace/context.tsx");
const {TransientSettings,useSettings}=await import("../src/features/preferences/settings-store.tsx");
const {defaultInterfaceProfiles,changeInterfaceFeature,interfaceProfileKey}=await import("../src/shared/preferences/interface-profiles.ts");
const {ViewFormatChoicePopup,runCurrentViewExport}=await import("../src/features/tree-editor/components/toolbar/ViewFormatControl.tsx");
const {useExportWorkflow}=await import("../src/features/export/useExportWorkflow.ts");
const {translateText}=await import("../src/shared/i18n/i18n.ts");
const {messages:uiMessages}=await import("../src/shared/i18n/translations.ts");
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let finished,closed=false,workflow,tableProfileStore,dispatchCurrentView;
function TableProfileProbe(){tableProfileStore=useSettings();return null;}
const done=new Promise(resolve=>finished=resolve);
const liveColumns={ordered:["p:code","name"],pinned:["p:code"],widths:{name:280},formats:{name:{bold:true}},fitContent:false,operationsTable:false};
function Probe(){
  workflow=useExportWorkflow({tree:typed,language:"en",keys:["name","p:code"],tablePresentation:{
    view:"table",tableSettingsKeys:keys,tableColumns:liveColumns,rows:visibleRows,label:key=>key==="name"?"Node":"Code",
    cell:(node,key)=>key==="name"?node.name:"0007",appliesTo:()=>true,fieldInfo:()=>({type:"text",options:[]}),
    searchActive:true,sortActive:true,groupedShortcutView:false,projectedFilteredHierarchy:false,
  },matchingExportFilters:()=>true,exportVisibleNodes:()=>typed.nodes,compareExportNodes:undefined,favoriteIds:new Set,run:async fn=>{try{await fn();}finally{finished();}},setNotice(){},modal:null,multiIds:new Set,dirty:false,rootName:"Library"});
  const context={...workflow,view:"table",tree:typed,$tr:key=>translateText(key,"en"),tableColumns:liveColumns,busy:false};
  dispatchCurrentView=transfer=>runCurrentViewExport(context,transfer,()=>{closed=true;},()=>assert.fail("unexpected dialog navigation"));
  return React.createElement(WorkspaceContext.Provider,{value:context},
    React.createElement(ViewFormatChoicePopup,{mode:"table",anchor:null,onClose(){closed=true;},onChoose(){throw Error("unexpected dialog navigation");}}));
}
let rendered;
try{
 await act(async()=>{rendered=create(React.createElement(TransientSettings,{owner:"test"},React.createElement(TableProfileProbe),React.createElement(Probe)));});
 const originalOptions=JSON.stringify(workflow.exportOptions);
 await act(()=>tableProfileStore.set(interfaceProfileKey,changeInterfaceFeature(defaultInterfaceProfiles,"advanced","transfer",false)));
 assert.equal(rendered.root.findAllByType("button").some(button=>button.findAllByType("span").some(span=>span.children.includes(translateText(uiMessages.exportCurrentTableAction,"en")))),false);
 assert(rendered.root.findAllByType("button").length>0,"format options remain available");
 await act(()=>dispatchCurrentView(false));assert.equal(closed,false,"global dispatcher honors disabled transfer");
 await act(()=>tableProfileStore.set(interfaceProfileKey,defaultInterfaceProfiles));

 const directAction=rendered.root.findAllByType("button").find(button=>button.findAllByType("span").some(span=>span.children.includes(translateText(uiMessages.exportCurrentTableAction,"en"))));
 assert.equal(directAction,undefined,"enabled transfer does not add export to local format settings");
 await act(async()=>{dispatchCurrentView(true);await done;});
 assert.equal(closed,true);
 assert.equal(JSON.stringify(workflow.exportOptions),originalOptions);
 const actual=new ExcelJS.Workbook();await actual.xlsx.load(await blob.arrayBuffer());
 assert.equal(actual.worksheets.length,1);
 assert.deepEqual([2,3,4].map(row=>actual.worksheets[0].getCell(row,1).value),["0007","A","B"]);
 assert.equal(actual.worksheets[0].columnCount,2);
}finally{if(rendered)await act(()=>rendered.unmount());}
console.log("PASS global current-view dispatcher through real workflow and binary output, independent of ordinary export settings");

let richWorkflow,richSettings;
const richTree={...tree,id:"document-rich"};
function RichProbe(){
  richSettings=useSettings();
  richWorkflow=useExportWorkflow({tree:richTree,language:"en",keys:["name","p:p1"],
    matchingExportFilters:()=>true,exportVisibleNodes:()=>richTree.nodes,compareExportNodes:undefined,favoriteIds:new Set,run:async fn=>fn(),setNotice(){},modal:null,multiIds:new Set,dirty:false,rootName:"Library"});
  return null;
}
try{
 await act(async()=>{rendered=create(React.createElement(TransientSettings,{owner:"test"},React.createElement(RichProbe)));});
 await act(()=>{
   richSettings.set("account:richExpressions",[storedGeneral]);
   richSettings.set("tree:document-rich:richExpressions",[storedPrivate]);
   richSettings.set("tree:document-rich:export",{...richOptions,expressionIds:["stored-general","stored-private"]});
 });
 await act(async()=>richWorkflow.exportFile("txt"));
 assert.match(await blob.text(),/General First: 7/);
 await act(()=>richSettings.set("account:richExpressions",[{...storedGeneral,expression:"Revised {{name}}",richText:undefined}]));
 await act(async()=>richWorkflow.exportFile("txt"));
 assert.match(await blob.text(),/Revised First: 7/,"workflow reads current definitions, not an export-time copy");
 await act(()=>richSettings.set("tree:document-rich:richExpressions",[{...storedPrivate,usage:"card"}]));
 await act(async()=>richWorkflow.exportFile("txt"));
 assert.match(await blob.text(),/Revised First/);
 assert.doesNotMatch(await blob.text(),/Revised First: 7/,"card-only scoped definition cannot be exported");
 assert.deepEqual(richSettings.values["tree:document-rich:export"].expressionIds,["stored-general","stored-private"]);
 await act(()=>richSettings.set("tree:document-rich:richExpressions",[{...storedPrivate,usage:"export"}]));
 await act(async()=>richWorkflow.exportFile("txt"));
 assert.match(await blob.text(),/Revised First: 7/,"restoring usage restores saved export selection");

 assert.equal(richSettings.values["tree:document-rich:export"].richExpressionLibrary,undefined,"runtime library stays out of stored export settings");
}finally{if(rendered)await act(()=>rendered.unmount());}
console.log("PASS selected scoped stored expressions through the real export workflow with current definition edits");

const {importTree}=await import("../src/features/import/office.ts");
await exportExcel(typed,["p:num"],true,"en",o);
const sumBook=new ExcelJS.Workbook();await sumBook.xlsx.load(await blob.arrayBuffer());
assert.equal(sumBook.worksheets[0].getCell("A4").value.formula,"SUM(A2:A3)");
const sumImported=await importTree(new File([blob],"numeric-first.xlsx"),"excel");
assert.equal(sumImported.length,typed.nodes.length,"native import skips summary even when first/all visible columns are numeric");
