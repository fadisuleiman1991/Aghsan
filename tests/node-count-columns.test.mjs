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
  const nodes = sample.map((node) => ({ ...node, name: node.id, kind: "category", order: 0, props: [] }));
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
      assert(columns.hidden.includes("depth"));
      assert(columns.hidden.includes("nodePosition"));
      assert.equal(index.fieldInfo("nodePosition").type,"text");
      assert.equal(index.cell(nodes[1],"nodePosition"),"1.1.1");
      assert.equal(index.filterValue(nodes[4],"nodePosition"),"1");
      assert.equal(index.fieldInfo("depth").type,"number");
      assert.equal(index.cell(nodes[1],"depth"),"2");
      const visibleRows = [nodes[4]]; // Parents stay visible, descendants are collapsed.
      return React.createElement("span", null, visibleRows.flatMap((row) =>
        nodeCountColumns.map((key) => index.filterValue(row, key))).join("/"));
    }
    assert.equal(renderToStaticMarkup(React.createElement(WorkspaceProbe)), "<span>2/3</span>");
  }
});

test("absolute depth is numeric, root-zero, scoped independently of display, and recomputed after moving", async () => {
  const {nodeDepths,nodeDepthValue}=await import("../src/domain/trees/tree-traversal.ts");
  const {richExpressionFields}=await import("../src/domain/trees/rich-expressions.ts");
  const {exportObject,formatNodeRich}=await import("../src/features/export/export-data.ts");
  const nodes=sample.map(n=>({...n,name:n.id,kind:"category",order:0,image:"",color:"#123456",description:"",props:[]}));
  const depths=nodeDepths(nodes);
  assert.deepEqual(nodes.map(n=>depths.get(n.id)),[1,2,1,1,0,0]);
  assert.equal(nodeDepths(nodes),depths);
  const moved=nodes.map(n=>n.id==="sub"?{...n,parentId:null}:n);
  assert.equal(nodeDepths(moved).get("sub"),0);
  const long=Array.from({length:15000},(_,i)=>({id:String(i),parentId:i?String(i-1):null}));
  assert.equal(nodeDepths(long).get("14999"),14999);
  assert.equal(nodeDepths([{id:"bad",parentId:"bad"}]).size,0);
  const table=presentationMetadataColumns({meta:false,showShortcutOriginal:false,relationLabels:new Map(),typeIds:[],typeNames:new Map(),translate:s=>s,originalName:()=>"",depthValue:n=>nodeDepthValue(depths,n.id)});
  const field=table.byKey.get("depth");
  assert.equal(field.field.type,"number");
  assert.equal(field.text(nodes[1]),"2");
  const rule={...defaultRule("number"),operator:"gt",value:"1"};
  assert.deepEqual(nodes.filter(n=>compileFilter(rule,field.field.type).test(field.text(n))).map(n=>n.id),["sub"]);
  assert(cardMetadataFields({audit:false,relations:false,shortcuts:false}).some(f=>f.key==="depth"));
  assert(richExpressionFields({scope:"general"},{}).some(f=>f.key==="depth"));
  assert.equal(cardExpression("{{depth}}",nodes[1],"en",undefined,undefined,undefined,key=>table.byKey.get(key).text(nodes[1])),"2");
  const tree={name:"Depth",nodes:[{...nodes[1],parentId:null}],propertyDefinitions:[]};
  const exportResult=exportObject(tree,["name","depth"],undefined,false,undefined,depths);
  assert.equal(exportResult.nodes[0].depth,2);
  assert.equal(exportObject(tree,["name"]).nodes[0].depth,undefined);
  assert.equal(formatNodeRich(tree.nodes[0],{template:"{{depth}}",sourceDepths:depths},0).text,"2");
  const {createExcel}=await import("../src/features/export/excel.ts");
  const {default:ExcelJS}=await import("exceljs");
  const file=await createExcel(tree,["depth"],false,"de",undefined,tree,undefined,nodes);
  const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await file.arrayBuffer());
  assert.equal(workbook.worksheets[0].getCell("A1").value,"Tiefe");
  assert.equal(workbook.worksheets[0].getCell("A2").value,2);
});

test("node position is an exact hierarchical ordinal path across scope, filtering, sorting and Excel", async () => {
  const {nodePositions,nodePositionValue,flatten,visibleOutline}=await import("../src/domain/trees/tree-traversal.ts");
  const {entryField}=await import("../src/features/tree-editor/direct-entry.ts");
  const {tableValueFormat,normalizeColumns}=await import("../src/features/tree-editor/table-columns.ts");
  const {tableColumnGroup}=await import("../src/features/tree-editor/table-column-groups.ts");
  const {messages}=await import("../src/shared/i18n/translations.ts");
  const {translateText}=await import("../src/shared/i18n/i18n.ts");
  const {createExcel}=await import("../src/features/export/excel.ts");
  const {default:ExcelJS}=await import("exceljs");
  const nodes=sample.map((n,i)=>({...n,name:n.id,kind:n.id==="a2"?"item":"category",order:i,image:"",color:"#123456",description:"",props:[]}));
  for(let i=3;i<=10;i++)nodes.push({...nodes[2],id:"a"+i,name:"a"+i,order:i+10});
  const positions=nodePositions(nodes);
  assert.deepEqual([...positions].slice(0,5), [["a","1"],["a1","1.1"],["sub","1.1.1"],["a2","1.2"],["a3","1.3"]]);
  assert.equal(positions.get("a10"),"1.10");
  assert.equal(positions.get("b"),"2");
  assert.equal(positions.get("shortcut"),"2.1");
  assert.equal(positions,nodePositions(nodes));
  assert.deepEqual([...positions.keys()],flatten(nodes).map(r=>r.node.id));
  assert.deepEqual(visibleOutline(nodes,null,new Set()).map(r=>positions.get(r.node.id)),["1","2"]);
  assert.deepEqual(visibleOutline(nodes,"a",new Set()).map(r=>positions.get(r.node.id)).slice(0,2),["1.1","1.2"]);
  const columns=presentationMetadataColumns({meta:false,showShortcutOriginal:false,relationLabels:new Map(),typeIds:[],typeNames:new Map(),translate:s=>s,originalName:()=>"",positionValue:n=>nodePositionValue(positions,n.id)});
  const rank=columns.byKey.get("nodePosition");
  const filter=compileFilter({...defaultRule("text"),operator:"equals",value:"1.10"},"text");
  assert.deepEqual(nodes.filter(n=>filter.test(rank.text(n))).map(n=>n.id),["a10"]);
  const compare=createTreeNodeComparator({sort:{key:rank.key,dir:1},groupedShortcutView:false,language:"ar",fieldInfo:()=>rank.field,cell:rank.text,filterValue:rank.text,auditFor:()=>undefined});
  assert.deepEqual(nodes.slice().sort(compare).map(n=>n.id),[...positions.keys()]);
  const moved=nodes.map(n=>n.id==="a1"?{...n,parentId:"b"}:n);
  assert.equal(nodePositions(moved).get("a1"),"2.1");
  assert.equal(nodePositions(moved).get("sub"),"2.1.1");
  assert.equal(nodePositions(moved).get("a2"),"1.1");
  const reordered=nodes.map(n=>n.id==="b"?{...n,order:-1}:n);
  assert.equal(nodePositions(reordered).get("b"),"1");
  const authorized=nodes.filter(n=>n.id!=="a1"&&n.id!=="sub");
  assert.equal(nodePositions(authorized).get("a2"),"1.1");
  assert.equal(nodePositionValue(nodePositions(authorized),"sub"),"");
  assert.equal(entryField(nodes[4],"nodePosition",[]),undefined);
  assert.equal(tableValueFormat(undefined,"nodePosition").align,"center");
  assert.equal(tableColumnGroup("nodePosition"),"general");
  assert(normalizeColumns(null,["name","nodePosition"],[],["nodePosition"]).hidden.includes("nodePosition"));
  const tenth=nodes.find(n=>n.id==="a10");
  const projected={name:"Export",nodes:[{...tenth,parentId:null}],propertyDefinitions:[]};
  const source={...projected,nodes};
  for(const [lang,label] of [["ar","الترتيب الشجري"],["en","Hierarchical position"],["de","Hierarchische Position"]]){
    assert.equal(translateText(messages.nodePosition,lang),label);
    const file=await createExcel(projected,["nodePosition"],false,lang,undefined,source,undefined,nodes);
    const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await file.arrayBuffer());
    const sheet=workbook.worksheets[0];
    assert.equal(sheet.getCell("A1").value,label);
    assert.equal(sheet.getCell("A2").value,"1.10");
    assert.equal(sheet.getCell("A2").alignment.horizontal,"center");
  }
  const direct=await createExcel(projected,["nodePosition"],false,"en",undefined,source,undefined,nodes,{rows:[{node:tenth,depth:0}],cell:(n,k)=>k==="nodePosition"?rank.text(n):undefined,type:()=>rank.field.type});
  const directWorkbook=new ExcelJS.Workbook();await directWorkbook.xlsx.load(await direct.arrayBuffer());
  assert.equal(directWorkbook.worksheets[0].getCell("A2").value,"1.10");
});
