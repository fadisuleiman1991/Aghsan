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
  const buttons = group.findAllByType("button");
  const button = name => buttons.find(b => b.findByType("bdi").children[0] === name);
  assert.equal(buttons.length, 6);
  assert.equal(button(messages.id), undefined);
  assert.equal(button("Nested"), undefined);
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
