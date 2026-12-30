import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import React from "react";
import { act, create } from "react-test-renderer";
registerHooks({
  resolve(s, c, next) {
    if (s.startsWith(".") && !/\.[a-z]+$/i.test(s))
      for (const ext of [".tsx", ".ts"]) {
        const u = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(u))) return { url: u.href, shortCircuit: true };
      }
    return next(s, c);
  },
  load(url, c, next) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url) && !url.includes("node_modules")) {
      const file = fileURLToPath(url);
      return {
        format: "module", shortCircuit: true,
        source: ts.transpileModule(readFileSync(file, "utf8"), {
          fileName: file,
          compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
        }).outputText,
      };
    }
    return next(url, c);
  },
});
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { default: ImportOptions } = await import("../src/features/import/components/ImportOptions.tsx");
const { default: ExpressionInput } = await import("../src/shared/ui/ExpressionInput.tsx");
const { defaultImportSettings, parseTemplate } = await import("../src/features/import/import-mapping.ts");
const { textToNodes } = await import("../src/features/import/import-text.ts");
const { insertSeparatedTemplateToken } = await import("../src/domain/properties/template-fields.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");

test("insert tokens with valid delimiters before, after or inside a previously saved template", () => {
  const withDesc = insertSeparatedTemplateToken("{{name}}", "{{description}}", " | ");
  const withColor = insertSeparatedTemplateToken(withDesc.value, "{{color}}", " | ", 0);
  assert.equal(withColor.value, "{{color}} | {{name}} | {{description}}");
  assert.equal(withColor.caret, "{{color}}".length);
  assert.deepEqual(parseTemplate("#123456 | Title | Description", withColor.value), { color: "#123456", name: "Title", description: "Description" });
  const inside = insertSeparatedTemplateToken("{{name}} / {{description}}", "{{p:Title}}", " | ", 4);
  assert.equal(inside.value, "{{name}} | {{p:Title}} / {{description}}");
  assert.deepEqual(parseTemplate("Name | Other / Details", inside.value), { name: "Name", "p:Title": "Other", description: "Details" });
});

test("shared editor restores the caret without focusing, preserves existing focus for pointer only", async () => {
  let value, instance;
  const ownerDocument = { activeElement: null };
  let prevented = 0, focusCalls = 0;
  const area = {
    ownerDocument, selectionStart: 0, selectionEnd: 0,
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; },
    focus() { focusCalls++; },
  };
  function Probe() {
    const [v,set] = React.useState("prefix literal");
    value = v;
    return React.createElement(ExpressionInput, { label: "Expression", value: v, onChange: set, references: [{ key: "name", label: "Name" }] });
  }
  await act(async () => { instance = create(React.createElement(Probe), { createNodeMock: element => element.type === "textarea" ? area : null }); });
  const activate = () => instance.root.findByType("button").props.onClick();
  const down = () => instance.root.findByType("button").props.onPointerDown({ button: 0, preventDefault() { prevented++; } });
  await act(async () => { down(); activate(); });
  assert.equal(value, "prefix literal{{name}}");
  assert.equal(area.selectionEnd, value.length);
  assert.equal(focusCalls, 0);
  assert.equal(prevented, 0);
  ownerDocument.activeElement = area;
  area.selectionStart = 0;
  area.selectionEnd = 6;
  await act(async () => { down(); activate(); });
  assert.equal(value, "{{name}} literal{{name}}");
  assert.equal(area.selectionEnd, 8);
  assert.equal(prevented, 1);
  assert.equal(focusCalls, 0);
  ownerDocument.activeElement = null;
  await act(async () => activate()); // Keyboard activation need not dispatch a pointer event.
  assert.equal(value, "{{name}}{{name}} literal{{name}}");
  assert.equal(focusCalls, 0);
  await act(async () => instance.unmount());
});

test("text import buttons offer parser-backed fields and use existing property names rather than internal IDs", async () => {
  let value, instance;
  const definitions = [
    { id: "uuid-invisible", name: "Review status", type: "text", children: [], options: [] },
    { id: "category", name: "Nested", type: "tree", children: [], options: [] },
  ];
  function Probe() {
    const [settings,set] = React.useState(defaultImportSettings);
    value = settings.template;
    return React.createElement(WorkspaceContext.Provider, { value: {
      $tr: text => text, definitions, importFlow: { importSettings: settings, setImportSettings: set, importTarget: "current" },
    } }, React.createElement(ImportOptions));
  }
  await act(async () => { instance = create(React.createElement(Probe)); });
  const group = instance.root.findByProps({ "aria-label": messages.insertFieldIntoImportTemplate });
  const buttons = group.findAllByType("button").filter(b => b.props["data-expression-reference"]);
  const button = name => buttons.find(b => b.findByType("bdi").children[0] === name);
  assert.equal(buttons.length, 7);
  assert.equal(button(messages.id), undefined);
  assert.equal(button("Nested").props["data-expression-reference"], "p:category");
  await act(async () => button(messages.description).props.onClick());
  await act(async () => button("Review status").props.onClick());
  assert.equal(value, "{{name}} | {{description}} | {{p:Review status}}");
  const [node] = textToNodes("Title | Detailed description | Waiting", { template: value });
  assert.equal(node.name, "Title");
  assert.equal(node.description, "Detailed description");
  assert.equal(node.props[0].name, "Review status");
  assert.equal(node.props[0].value, "Waiting");
  await act(async () => instance.unmount());
});

test("template previews preserve existing typed fields by name or export ID, and still infer new fields", async () => {
  const { previewImport } = await import("../src/features/import/import-source.ts");
  const { importIntoTree } = await import("../src/features/import/import-into-tree.ts");
  const oldLocation = globalThis.location;
  globalThis.location = { origin: "https://aghsan.test" };
  try {
    const destination = [
      { id: "uuid-stage", name: "Stage", type: "select", options: ["Waiting", "Done"], children: [] },
      { id: "uuid-label", name: "Reference", type: "text", options: [], children: [] },
      { id: "uuid-count", name: "Count", type: "number", options: [], children: [] },
    ];
    const source = { format: "txt", columns: [], text: "Task | Waiting | 003 | 2 | 4", warnings: [], images: {}, metadata: false };
    const settings = { ...defaultImportSettings, template: "{{name}} | {{p:Stage}} | {{p:uuid-label}} | {{p:Count}} | {{p:New field}}" };
    const result = previewImport(source, settings, destination);
    assert.deepEqual(result.definitions.map(d => [d.name, d.type]), [
      ["Stage", "select"], ["Reference", "text"], ["Count", "number"], ["New field", "number"],
    ]);
    const tree = { id: "target", propertyDefinitions: destination, nodes: [] };
    const merged = importIntoTree(tree, result.nodes, result.definitions, null, 0);
    const props = merged.nodes[0].props;
    assert.deepEqual(props.slice(0, 3).map(p => [p.id, p.name, p.value]), [
      ["uuid-stage", "Stage", "Waiting"], ["uuid-label", "Reference", "003"], ["uuid-count", "Count", "2"],
    ]);
    assert.equal(props[3].name, "New field");
    assert.equal(props[3].value, "4");
    assert.equal(destination.length, 3);
    const standalone = previewImport(source, settings);
    assert.equal(standalone.definitions[0].type, "text");
    assert.equal(standalone.definitions[1].name, "uuid-label");
    const structured = previewImport({ ...source, text: undefined, columns: ["name", "Stage"], records: [{ name: "Task", Stage: "Waiting" }] }, settings, destination);
    assert.equal(structured.definitions[0].name, "Stage");
    assert.equal(structured.definitions[0].type, "text");
  } finally { globalThis.location = oldLocation; }
});


test("nested expression palettes collapse independently and insert stable tree-valued import references", async () => {
  const { previewImport } = await import("../src/features/import/import-source.ts");
  const { importIntoTree } = await import("../src/features/import/import-into-tree.ts");
  const oldLocation = globalThis.location;
  globalThis.location = { origin: "https://aghsan.test" };
  const branch = { id: "shipping-id", name: "Shipping", type: "tree", options: [], children: [
    { id: "cost-id", name: "Cost", type: "number", children: [], options: [] },
    { id: "unit-id", name: "Unit", type: "select", children: [], options: ["EUR", "USD"] },
  ] };
  const another = { ...branch, id: "tax-id", name: "Tax", children: [{ ...branch.children[0], id: "tax-cost-id" }] };
  const definitions = [branch, another];
  let value, instance;
  function Probe() {
    const [settings,set] = React.useState(defaultImportSettings);
    value = settings.template;
    return React.createElement(WorkspaceContext.Provider, { value: {
      $tr: text => text, definitions, importFlow: { importSettings: settings, setImportSettings: set, importTarget: "current" },
    } }, React.createElement(ImportOptions));
  }
  try {
    await act(async () => { instance = create(React.createElement(Probe)); });
    const btn = key => instance.root.findByProps({ "data-expression-reference": key });
    const shipping = btn("p:shipping-id");
    assert.equal(shipping.findByType("bdi").children[0], "Shipping");
    assert.equal(btn("p:cost-id").findByType("bdi").children[0], "Cost");
    assert.equal(btn("p:tax-cost-id").findByType("bdi").children[0], "Cost");
    const toggle = instance.root.findAllByType("button").find(b => b.props["aria-expanded"] === true && b.props["aria-label"]?.endsWith(": Shipping"));
    assert.ok(toggle);
    const panel = instance.root.findByProps({id: toggle.props["aria-controls"]});
    await act(async() => toggle.props.onClick());
    assert.equal(panel.props.hidden,true);
    assert.equal(value,"{{name}}", "folding a property never inserts it");
    await act(async() => toggle.props.onClick());
    assert.equal(panel.props.hidden,false);
    for (const key of ["p:shipping-id","p:cost-id","p:unit-id","p:tax-cost-id"]) await act(async() => btn(key).props.onClick());
    assert.equal(value,"{{name}} | {{p:shipping-id}} | {{p:cost-id}} | {{p:unit-id}} | {{p:tax-cost-id}}");
    const source={ format:"txt", columns:[], text:"Parcel | Express | 3.50 | EUR | 2", warnings:[], images:{}, metadata:false };
    const result=previewImport(source,{...defaultImportSettings,template:value},definitions);
    assert.deepEqual(result.nodes[0].props.map(p=>[p.id,p.value,p.children.map(c=>[c.id,c.value])]),[
      ["shipping-id","Express",[["cost-id","3.50"],["unit-id","EUR"]]],
      ["tax-id","",[["tax-cost-id","2"]]],
    ]);
    const imported=importIntoTree({id:"target",propertyDefinitions:definitions,nodes:[]},result.nodes,result.definitions,null,0);
    assert.deepEqual(imported.nodes[0].props,result.nodes[0].props);
    assert.equal(imported.propertyDefinitions.length,2);
    assert.throws(()=>previewImport({...source,text:"Parcel | Express | invalid"},{...defaultImportSettings,template:"{{name}} | {{p:shipping-id}} | {{p:cost-id}}"},definitions));
  } finally {
    if(instance) await act(async()=>instance.unmount());
    globalThis.location=oldLocation;
  }
});

test("export keeps legacy text read-only while computed defaults preserve the nested reference grammar", async () => {
  const { default: TemplateFields } = await import("../src/features/tree-editor/components/tree-settings/TemplateFields.tsx");
  const { default: PropertyDefaultExpressionInput } = await import("../src/features/tree-editor/components/tree-settings/PropertyDefaultExpressionInput.tsx");
  const schema = [{ id:"parent-id", name:"Parent", type:"tree", options:[], children:[
    { id:"child-id", name:"Child", type:"number", options:[], children:[] },
  ] }];
  const keys=["name","p:parent-id","p:child-id"];
  const labels={name:"Name","p:parent-id":"Parent","p:child-id":"Parent / Child"};
  let value, instance;
  function Probe() {
    const [options,set]=React.useState({template:"{{name}}"});
    value=options.template;
    return React.createElement(WorkspaceContext.Provider,{value:{
      $tr:text=>text, keys, archiveKeys:keys, modal:"export", label:key=>labels[key], definitions:schema,
      tree:{id:"target",propertyDefinitions:schema},exportOptions:options,setExportOptions:set,
    }},React.createElement(TemplateFields));
  }
  await act(async()=>{instance=create(React.createElement(Probe));});
  try {
    assert.equal(instance.root.findAllByType('textarea').length,0,"export only selects named stored definitions");
    assert.equal(instance.root.findAllByProps({"data-expression-reference":"p:child-id"}).length,0);
    assert.equal(value,"{{name}}","legacy fallback text remains unchanged");
  } finally {await act(async()=>instance.unmount());}
  function DefaultProbe(){
    const [expression,set]=React.useState("1 + "); value=expression;
    return React.createElement(PropertyDefaultExpressionInput,{definitionId:"parent-id",definitionType:"number",definitions:schema,value:expression,onChange:set});
  }
  await act(async()=>{instance=create(React.createElement(DefaultProbe));});
  try {
    assert.equal(instance.root.findAllByProps({"data-expression-reference":"p:parent-id"}).length,0,"do not allow inserting self");
    assert.equal(instance.root.findAllByProps({"data-expression-reference":"name"}).length,0,"numeric palette does not include text properties");
    const child=instance.root.findByProps({"data-expression-reference":"p:child-id"});
    assert.equal(child.findByType("bdi").children[0],"Child");
    assert.ok(instance.root.findAllByType("button").some(b=>b.props["aria-label"]?.endsWith(": Parent")),"omitted self still provides structural parent");
    await act(async()=>child.props.onClick());
    assert.equal(value,"1 + {{p:child-id}}");
  } finally {await act(async()=>instance.unmount());}
  const {TransientSettings,useSettings}=await import("../src/features/preferences/settings-store.tsx");
  let settings;
  function SavedProbe({mode}){settings=useSettings();const [v,set]=React.useState("");value=v;return React.createElement(ExpressionInput,{label:"expression",value:v,onChange:set,references:[{key:"p:child-id",label:"Child"}],savedUse:{treeId:"target",mode,keys:["p:child-id"]}});}
  const draw=mode=>React.createElement(TransientSettings,{owner:"test"},React.createElement(SavedProbe,{mode}));
  await act(async()=>{instance=create(draw("card"));});
  await act(async()=>settings.set("tree:target:logicExpressions",[{name:"Total",expression:"{{p:child-id}} * 2"},{name:"Valid",expression:"Total > 4"}]));
  const savedButton=name=>instance.root.findByProps({'data-saved-expression-reference':name});
  await act(async()=>savedButton("Total").props.onClick());assert.equal(value,"{{expr:Total}}");
  await act(async()=>instance.update(draw("export")));assert.equal(savedButton("Valid").props.disabled,false);
  await act(async()=>instance.update(draw("property")));assert.equal(savedButton("Valid").props.disabled,true);assert.equal(savedButton("Total").props.disabled,false);
  await act(async()=>instance.update(draw("import")));assert.equal(savedButton("Total").props.disabled,true);assert.equal(savedButton("Valid").props.disabled,true);
  await act(async()=>instance.unmount());
});
