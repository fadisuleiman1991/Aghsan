import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { create, act } from "react-test-renderer";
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
        source: ts.transpileModule(file.endsWith("/InfoDialogButton.tsx") ? readFileSync(file,"utf8").replace('import { createPortal } from "react-dom";', 'const createPortal = (child: React.ReactNode) => child;') : readFileSync(file, "utf8"), {
          fileName: file,
          compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
        }).outputText,
      };
    }
    return next(url, c);
  },
});
mockMenuDocument();
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { default: ImportPreviewDialog } = await import("../src/features/import/components/ImportPreviewDialog.tsx");
const { defaultImportSettings } = await import("../src/features/import/import-mapping.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");

test("the import language shortcut opens the same dialog with and without text", async () => {
  const { default: ImportDialog } = await import("../src/features/import/components/ImportDialog.tsx");
  const calls = [];
  let instance;
  const make = (importText, importFormat = "auto") => React.createElement(
    WorkspaceContext.Provider,
    { value: {
      modal: "import", $tr: x => x, newTree: { type: "default" }, types: [],
      importFlow: {
        importText, importFormat, importTarget: "current",
        selectFile: async (file, manual, options) => calls.push([await file.text(), manual, options]),
        fileRef: { current: { click: () => calls.push("picker") } },
        importSettings: defaultImportSettings,
      },
    }},
    React.createElement(ImportDialog),
  );
  try {
    await act(async () => { instance = create(make("Sample data")); });
    const translationButton = () => instance.root.findAllByType("button").find(
      button => button.props["aria-label"] === messages.importFileLanguages,
    );
    for (const text of ["Sample data", ""]) {
      await act(async () => instance.update(make(text)));
      await act(async () => translationButton().props.onClick());
      const dialog = instance.root.findByType("dialog");
      assert.deepEqual(dialog.findAllByType("bdi").map(node => node.props.lang), ["ar", "en", "de"]);
      const inputs = dialog.findAllByProps({ type: "file" });
      assert.equal(inputs.length, 3);
      assert.equal(calls.length, 0, "opening never initiates a picker or preview");
      if (!text) {
        const de = new File(["Deutscher Inhalt"], "Deutsch.txt");
        await act(async () => inputs[2].props.onChange({ currentTarget: { files: [de] } }));
        const preview = dialog.findAllByType("button").find(button =>
          button.children.includes(messages.previewImportedData));
        await act(async () => preview.props.onClick());
        assert.deepEqual(calls, [["Deutscher Inhalt", false, { base: "de", alternatives: [] }]]);
      }
      const close = dialog.findAllByType("button").find(button => button.props["aria-label"] === messages.close);
      await act(async () => close.props.onClick());
    }
    await act(async () => instance.update(make("", "zip")));
    assert.equal(translationButton(), undefined);
  } finally {
    if (instance) await act(async () => instance.unmount());
  }
});

test("typed text and files remain selectable without one overwriting the other", async () => {
  const { default: ImportDialog } = await import("../src/features/import/components/ImportDialog.tsx");
  const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
  const calls = [];
  let instance;
  const make = React.createElement(WorkspaceContext.Provider, { value: {
    modal: "import", $tr: value => value, types: [], newTree: { type: "default" },
    importFlow: {
      importText: "النص اليدوي", importFormat: "auto", importTarget: "current",
      selectFile: async (file, manual, options) => calls.push({file, manual, options}),
      importSettings: defaultImportSettings,
    },
  }}, React.createElement(ImportDialog));
  try {
    await act(async () => { instance = create(make); });
    const trigger = instance.root.findAllByType("button").find(
      button => button.props["aria-label"] === messages.importFileLanguages,
    );
    await act(async () => trigger.props.onClick());
    const dialog = instance.root.findByType("dialog");
    const fileInputs = dialog.findAllByProps({ type: "file" });
    const setFile = (i, file) => fileInputs[i].props.onChange({ currentTarget: { files: [file] } });
    const preview = () => dialog.findAllByType("button").find(
      button => button.children.includes(messages.previewImportedData),
    ).props.onClick();
    const base = (i) => dialog.findAllByProps({ type: "radio" })[i];
    const ar = new File(["نص الملف"], "Arabic.txt");
    const de = new File(["Dateiinhalt"], "Deutsch.txt");
    await act(async () => { setFile(0, ar); setFile(2, de); });
    await act(async () => preview());
    assert.equal(calls[0].manual, true);
    assert.equal(await calls[0].file.text(), "النص اليدوي");
    assert.deepEqual(calls[0].options, { base: "ar", alternatives: [["de", de]] });
    await act(async () => base(2).props.onChange());
    await act(async () => preview());
    assert.equal(calls[1].file, de);
    assert.equal(calls[1].options.manualAlternativeLanguage, "ar");
    assert.equal(await calls[1].options.alternatives[0][1].text(), "النص اليدوي");
    const menu = label => dialog.findAllByType(FieldMenu).find(node => node.props["aria-label"] === label);
    await act(async () => menu(messages.importSourceForLanguage).props.onValueChange("file"));
    await act(async () => preview());
    assert.deepEqual(calls[2].options, { base: "de", alternatives: [["ar", ar]] });
    await act(async () => menu(messages.importManualTextLanguage).props.onValueChange("en"));
    await act(async () => preview());
    assert.equal(calls[3].options.manualAlternativeLanguage, "en");
    assert.equal(calls[3].options.alternatives.find(([code]) => code === "ar")[1], ar);
    assert.equal(await calls[3].options.alternatives.find(([code]) => code === "en")[1].text(), "النص اليدوي");
  } finally {
    if (instance) await act(async () => instance.unmount());
  }
});

test("the import translation editor stages multiple languages, copies the app language, and preserves the source", async () => {
  const calls = [];
  const original = { id: "n", name: "Original node", description: "Original description", props: [], parentId: null, kind: "item", order: 0 };
  const make = (modal = "importPreview") => React.createElement(WorkspaceContext.Provider, { value: {
    modal, $tr: x => x, importFlow: {
      importTarget: "new", importName: "Original tree", importSource: null,
      importNodes: [original], importSettings: defaultImportSettings,
      confirmImport(edits) { calls.push(edits); },
    },
  }}, React.createElement(ImportPreviewDialog));
  let instance;
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw Error("Manual translation should never call a service"); };
  try {
    await act(async () => { instance = create(make()); });
    const submit = () => instance.root.findByProps({ className: "button primary full" });
    await act(async () => submit().props.onClick());
    assert.deepEqual(calls, [undefined]);
    const trigger = () => instance.root.findAllByType("button").find(button =>
      button.props["aria-label"] === messages.dataTranslationEdit);
    const group = () => instance.root.findByProps({ className: "data-translation-form" });
    const toggle = (language) => group().findAllByType("button").find(button =>
      button.findAllByType("bdi").some(span => span.props.lang === language));
    const inputs = (language) => group().findAllByProps({ lang: language }).filter(field =>
      field.type === "input" || field.type === "textarea");
    await act(async () => trigger().props.onClick());
    assert.deepEqual(group().findAllByType("bdi").map(span => span.props.lang), ["ar", "en", "de"]);
    assert.equal(inputs("de").length, 0);
    await act(async () => toggle("de").props.onClick());
    await act(async () => toggle("en").props.onClick());
    assert.equal(inputs("de").length, 3);
    const edit = (language, index, value) => inputs(language)[index].props.onChange({ target: { value } });
    await act(async () => {
      edit("de", 0, "Baum");
      edit("de", 1, "Knoten");
      edit("de", 2, "Beschreibung");
      edit("en", 1, "English variant");
      edit("ar", 1, "ترجمة يدوية");
      toggle("de").props.onClick();
    });
    assert.equal(inputs("de").length, 0);
    const copy = () => group().findAllByType("input").find(field => field.props.type === "checkbox");
    await act(async () => copy().props.onChange({ target: { checked: true } }));
    assert(inputs("ar").every(input => input.props.disabled));
    assert.equal(inputs("ar")[1].props.value, original.name);
    assert.equal(inputs("en")[1].props.disabled, false);
    await act(async () => copy().props.onChange({ target: { checked: false } }));
    assert.equal(inputs("ar")[1].props.value, "ترجمة يدوية");
    await act(async () => copy().props.onChange({ target: { checked: true } }));
    const back = () => instance.root.findByType("dialog").findByProps({className:"icon-button dialog-close"});
    assert.equal(instance.root.findByType("dialog").findByType("h2").children.join(""), messages.dataTranslationEdit);
    assert.equal(group().findAllByType("p").length, 0, "the populated editor has no explanatory copy");
    await act(async () => back().props.onClick());
    assert.equal(instance.root.findAllByType("dialog").length, 0);
    await act(async () => trigger().props.onClick());
    assert.equal(copy().props.checked, true);
    const apply = group().findAllByType("button").find(item => item.children.includes(messages.dataTranslationApply));
    await act(async () => apply.props.onClick());
    await act(async () => submit().props.onClick());
    assert.deepEqual(calls[1].nameVariants, { ar: "Original tree", de: "Baum" });
    assert.equal(calls[1].nodes[0].name, original.name);
    assert.deepEqual(calls[1].nodes[0].dataTranslations, [
      { source: original.name, values: { ar: original.name, en: "English variant", de: "Knoten" } },
      { source: original.description, values: { ar: original.description, de: "Beschreibung" } },
    ]);
    assert.equal(original.dataTranslations, undefined);
    await act(async () => instance.update(make("import")));
    await act(async () => instance.update(make()));
    await act(async () => submit().props.onClick());
    assert.equal(calls[2], undefined);
    await act(async () => instance.update(make("import")));
    await act(async () => instance.update(make()));
    await act(async () => trigger().props.onClick());
    assert.equal(toggle("ar").props["aria-expanded"], true);
    assert.equal(toggle("de").props["aria-expanded"], false);
    await act(async () => { edit("ar", 0, "غير محفوظ"); back().props.onClick(); });
    await act(async () => submit().props.onClick());
    assert.equal(calls[3], undefined);
  } finally {
    if (instance) await act(async () => instance.unmount());
    globalThis.fetch = previousFetch;
  }
});

test("manual translation stays with imported nodes after remapping and does not change existing nodes", async () => {
  const { Preferences } = await import("../src/features/preferences/preferences.tsx");
  const { useWorkspaceController } = await import("../src/workspace/controller.tsx");
  const incoming = {
    id: "incoming", name: "Incoming text", description: "Incoming details",
    parentId: null, kind: "item", color: "#123456", image: "", order: 0,
    props: [{ id: "temporary-property-id", name: "Note", value: "Import note", children: [] }],
  };
  const existing = { ...incoming, id: "existing", name: "Sensitive existing node", description: "",
    props: [{ id: "destination-property-id", name: "Note", value: "Existing note", children: [] }] };
  const tree = { id: "destination", owner: "owner", name: "Destination tree", folder: null, type: "content",
    visibility: "private", pending: 0, version: 1, updated: 1, nodes: [existing], propertyDefinitions: [
      { id: "destination-property-id", name: "Note", type: "text", options: [], children: [] },
    ] };
  const user = { id: "owner", email: "owner@example.test", must_change: 0 };
  const calls = [];
  const created = [];
  let rejectPreflight=false, preflightCount=0;
  const previousFetch = globalThis.fetch;
  const previousWindow = globalThis.window, previousDocument = globalThis.document,
    previousLocation = globalThis.location;
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.document = { documentElement: { lang: "ar", dir: "rtl", dataset: {} }, title: "" };
  globalThis.location = { search: "", hash: "", pathname: "/", origin: "https://test.example" };
  globalThis.fetch = async (path, options) => {
    if (path === "/api/trees" && options?.method === "POST") {
      const body = JSON.parse(options.body);
      if (body.action === "validateImport") { preflightCount++; return rejectPreflight?Response.json({error:"forbidden"},{status:403}):Response.json({ok:true}); }
      created.push(body);
      return Response.json({ id: "created" });
    }
    if (path === "/api/trees?id=created") return Response.json({
      ...tree, ...created[0], id: "created", visibility: "private",
    });
    if (path === "/api/preferences") return Response.json({ owner: user.id, values: {} });
    if (path === "/api/translate-tree") { calls.push(path); throw Error("Unexpected automatic translation"); }
    return Response.json({ user, folders: [], trees: [tree], types: [] });
  };
  let workspace, instance;
  function Probe() { workspace = useWorkspaceController(); return null; }
  try {
    await act(async () => { instance = create(React.createElement(Preferences, null, withPrompts(React.createElement(Probe)))); });
    await act(async () => { workspace.setUser(user); workspace.setTree(tree); });
    await act(async () => workspace.startImport(true));
    const partial=new File([JSON.stringify({format:"aghsan-v1",nodes:[{name:"Repair candidate"}]})],"partial.json");
    await act(async()=>workspace.importFlow.selectFile(partial));
    assert.ok(workspace.importFlow.importIssues.some(issue=>issue.severity==="repair"));
    await act(async()=>workspace.importFlow.confirmImport());
    assert.equal(preflightCount,0,"unapproved repairs never reach server");
    assert.equal(workspace.tree.nodes.length,1);
    await act(async()=>workspace.importFlow.setRepairsApproved(true));
    await act(async()=>workspace.importFlow.setImportParent(""));
    assert.equal(workspace.importFlow.repairsApproved,false);
    await act(async()=>workspace.importFlow.confirmImport());
    assert.equal(preflightCount,0,"destination change invalidates prior approval");
    await act(async()=>workspace.startImport(true));
    const file = new File([JSON.stringify({ format: "aghsan-v1", nodes: [incoming] })], "incoming.json", { type: "application/json" });
    await act(async () => workspace.importFlow.selectFile(file));
    assert.equal(workspace.modal, "importPreview");
    assert.equal(workspace.importFlow.importNeedsPreview, false, "fresh preview should be ready");
    assert.equal(workspace.importFlow.importNodes[0].name, incoming.name);
    await act(async () => workspace.importFlow.setImportSettings(settings => ({
      ...settings, indent: settings.indent + 1,
    })));
    assert.equal(workspace.importFlow.importNeedsPreview, true);
    await act(async () => workspace.importFlow.confirmImport());
    assert.deepEqual(calls, [], "a stale preview cannot submit");
    await act(async () => workspace.importFlow.refreshPreview());
    assert.equal(workspace.importFlow.importNeedsPreview, false);
    const nodes = workspace.importFlow.importNodes.map((n) => ({
      ...n, dataTranslations: [{source: n.name, values: { de: "Deutsch Incoming text" }}],
    }));
    const { inferDefinitions } = await import("../src/domain/properties/tree-properties.ts");
    rejectPreflight=true;
    await act(async () => workspace.importFlow.confirmImport({nodes, definitions: workspace.importFlow.importDefinitions ?? inferDefinitions(nodes)}));
    assert.equal(workspace.modal,"importPreview");
    assert.equal(workspace.tree.nodes.length,1,"denied preflight never changes destination");
    assert.equal(workspace.importFlow.importValidationIssue.severity,"block");
    rejectPreflight=false;
    await act(async () => workspace.importFlow.confirmImport({nodes, definitions: workspace.importFlow.importDefinitions ?? inferDefinitions(nodes)}));
    assert.equal(workspace.modal, null);
    assert.equal(workspace.tree.nodes.length, 2);
    const inserted = workspace.tree.nodes.find(n => n.id !== "existing");
    assert.equal(inserted.name, "Incoming text");
    assert.notEqual(inserted.id, incoming.id);
    assert.equal(inserted.props[0].id, "destination-property-id");
    assert.equal(inserted.dataTranslations.find(row => row.source === "Incoming text").values.de, "Deutsch Incoming text");
    assert.equal(workspace.tree.nodes.find(n => n.id === "existing").dataTranslations, undefined);
    assert.equal(workspace.dirty, true);
    await act(async () => workspace.undo());
    assert.deepEqual(workspace.tree.nodes, [existing]);

    await act(async () => workspace.setDirty(true));
    await act(async () => workspace.startImport());
    const baseFile = new File(["Category:\n    - Leaf"], "New tree.txt");
    const wrong = new File(["Kategorie:\n    - Blatt\n    - Extra"], "Falsch.txt");
    await act(async () => workspace.importFlow.selectFile(baseFile, true, { base: "en", alternatives: [["de", wrong]] }));
    assert.equal(workspace.modal, "import", "mismatched files stay unimported");
    const de = new File(["Kategorie:\n    - Blatt"], "Neuer Baum.txt");
    await act(async () => workspace.importFlow.selectFile(baseFile, true, { base: "en", alternatives: [["de", de]] }));
    assert.equal(workspace.modal, "importPreview");
    assert.equal(workspace.importFlow.importNeedsPreview, false);
    await act(async () => workspace.importFlow.confirmImport());
    assert.equal(workspace.leaveOpen, true, "creating a new tree checks unsaved edits");
    assert.deepEqual(created, []);
    await act(async () => workspace.cancelLeave());
    assert.equal(workspace.modal, "importPreview");
    assert.equal(workspace.tree.id, "destination");
    await act(async () => workspace.setDirty(false));
    await act(async () => workspace.importFlow.confirmImport());
    assert.equal(workspace.modal, null);
    assert.equal(workspace.tree.id, "created");
    assert.equal(workspace.tree.visibility, "private");
    assert.equal(created[0].name, "New tree");
    assert.deepEqual(created[0].nodes.map(node => node.name), ["Category", "Leaf"]);
    assert.deepEqual(created[0].nameVariants, { en: "New tree", de: "Neuer Baum" });
    assert.equal(created[0].nodes[0].dataTranslations[0].values.de, "Kategorie");
    assert.equal(created[0].nodes[1].dataTranslations[0].values.de, "Blatt");
    await act(async () => workspace.startImport());
    await act(async () => workspace.importFlow.selectFile(de, false, {
      base: "de",
      alternatives: [["en", baseFile]],
      manualAlternativeLanguage: "en",
    }));
    assert.equal(workspace.modal, "importPreview");
    assert.deepEqual(workspace.importFlow.importNodes.map(node => node.name), ["Kategorie", "Blatt"]);
    await act(async () => workspace.importFlow.confirmImport());
    assert.deepEqual(created[1].nameVariants, { de: "Neuer Baum" });
    assert.equal(created[1].nodes[1].dataTranslations[0].values.en, "Leaf");
    assert.equal(calls.length, 0, "manual text is never sent for translation");
  } finally {
    if (instance) await act(async () => instance.unmount());
    globalThis.fetch = previousFetch;
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
    globalThis.location = previousLocation;
  }
});

test("an extra-language translation updates only the private dictionary and omits cached, non-text and machine-valued inputs", async () => {
  const { translatePrivateTreeDictionary } = await import("../src/features/tree-editor/translate-tree-data.ts");
  const source = {
    id: "n", parentId: null, kind: "item", name: "Study plan", description: "Read a chapter",
    color: "#123456", image: "/api/media?id=12300000-0000-0000-0000-000000000001", order: 0,
    props: [
      { id: "note", name: "Note", value: "A private note", children: [] },
      { id: "number", name: "Number", value: "25", children: [] },
      { id: "choice", name: "Choice", value: "Keep canonical", children: [] },
    ],
  };
  const schema = [{ id: "note", type: "text" }, { id: "number", type: "number" }, { id: "choice", type: "select" }];
  const before = structuredClone(source);
  const old = { "Study plan": "Plan déjà traduit" };
  const oldFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (path, options) => {
      assert.equal(path, "/api/translate-tree");
      const body = JSON.parse(options.body);
      assert.deepEqual(body, { treeId: "mine", target: "fr", texts: ["Read a chapter", "A private note"] });
      return Response.json({ translations: [{ value: "Lire un chapitre" }, { value: "Une note privée" }] });
    };
    const dictionary = await translatePrivateTreeDictionary([source], schema, "fr", "mine", old);
    assert.deepEqual({ ...dictionary }, { "Study plan": "Plan déjà traduit", "Read a chapter": "Lire un chapitre", "A private note": "Une note privée" });
    assert.deepEqual(source, before);
    assert.equal(source.dataTranslations, undefined);
  } finally { globalThis.fetch = oldFetch; }
});

test("import preparation leaves preview untouched, retries only missing images, and guards the destination after upload", async () => {
  const { prepareImport } = await import("../src/features/import/prepare-import.ts");
  const node = id => ({ id, parentId: null, kind: "item", name: id, order: 0,
    color: "#123456", description: "", props: [], image: "" });
  const previewNodes = [node("first"), node("second")];
  const images = { first: "data:image/png;base64,QQ==", second: "data:image/png;base64,Qg==" };
  const uploaded = {};
  const uploads = [];
  let failSecond = true;
  let changed = false;
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (path, options) => {
    if (path.startsWith("data:")) return new Response(path.endsWith("QQ==") ? "A" : "B", {
      headers: { "content-type": "image/png" },
    });
    assert.equal(path, "/api/media");
    assert.equal(options.method, "POST");
    const id = await options.body.get("file").text();
    uploads.push(id);
    if (uploads.length === 3) changed = true;
    return id === "B" && failSecond
      ? Response.json({ error: "upload failed" }, { status: 500 })
      : Response.json({ url: "/api/media?id=" + id });
  };
  const tree = { id: "destination", nodes: [node("original")] };
  const opts = { previewNodes, definitions: [], automaticTranslation: false, images, uploaded,
    destination: { tree, parent: null, position: 0, assertCurrent() {
      if (changed) throw Error("changed tree");
    } },
  };
  try {
    await assert.rejects(prepareImport(opts), /upload failed/);
    assert.deepEqual(uploaded, { first: "/api/media?id=A" });
    failSecond = false;
    await assert.rejects(prepareImport(opts), /changed tree/);
    changed = false;
    const result = await prepareImport(opts);
    assert.equal(result.kind, "insertion");
    assert.deepEqual(uploads, ["A", "B", "B"]);
    assert.deepEqual(result.insertion.nodes.filter(n => n.image).map(n => n.image), [
      "/api/media?id=A", "/api/media?id=B",
    ]);
    assert.equal(previewNodes.every(n => !n.image), true);
    assert.deepEqual(tree.nodes, [node("original")]);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("the shared translation editor opens empty data and respects only external edit locks", async () => {
  const {default:DataTranslationEditor}=await import("../src/shared/ui/DataTranslationEditor.tsx");
  let instance, applied=0;
  const make=(disabled,fields=[])=>React.createElement(DataTranslationEditor,{
    fields,disabled,read:()=>"",apply:()=>applied++,
  },null);
  const trigger=()=>instance.root.findByProps({className:"icon-button data-translation-picker"});
  await act(async()=>{instance=create(make(false));});
  assert.equal(trigger().props.disabled,false);
  await act(async()=>trigger().props.onClick());
  const group=instance.root.findByProps({className:"data-translation-form"});
  assert.ok(group.findAllByType("p").some(p=>p.children.includes(messages.dataTranslationNoText)));
  assert.equal(group.findByType("input").props.disabled,true);
  await act(async()=>group.findAllByType("button").find(b=>b.children.includes(messages.dataTranslationApply)).props.onClick());
  assert.equal(applied,0);
  assert.equal(instance.root.findAllByType("dialog").length,0);
  await act(async()=>instance.update(make(true)));
  assert.equal(trigger().props.disabled,true);
  await act(async()=>instance.unmount());
});

test("allowed values translate together with exact positional line validation", async()=>{
  const {default:DataTranslationEditor}=await import("../src/shared/ui/DataTranslationEditor.tsx");
  const {Preferences}=await import("../src/features/preferences/preferences.tsx");
  const {translateText}=await import("../src/shared/i18n/i18n.ts");
  const {definitionTranslationFields,updateDefinitionTranslation,findTranslation}=await import("../src/domain/trees/manual-data-translations.ts");
  const priorElement=globalThis.document.documentElement;
  globalThis.document.documentElement={lang:"ar",dir:"rtl",dataset:{}};
  try { for(const language of ["ar","en","de"]){
    let schema=[{id:"color",name:"Color",type:"selectText",options:["Red","Green","123"],children:[]}];
    let instance, applied=0;
    const target=language==="de"?"en":"de";
    try {
      await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:language},React.createElement(DataTranslationEditor,{
        initiallyOpen:true,fields:definitionTranslationFields(schema),
        read:(field,code)=>findTranslation(schema[0].dataTranslations,field.source,code),
        apply:edits=>{++applied;schema=edits.reduce((prior,edit)=>updateDefinitionTranslation(prior,edit.field,edit.code,edit.value),schema);}
      })));});
      const group=()=>instance.root.findByProps({className:"data-translation-form"});
      const toggle=code=>group().findAllByType("button").find(b=>b.findAllByType("bdi").some(span=>span.props.lang===code));
      await act(async()=>toggle(target).props.onClick());
      const input=()=>group().findAllByType("textarea").find(f=>f.props.lang===target);
      assert.equal(input().props.value,"Red\nGreen\n123");
      const apply=()=>group().findAllByType("button").find(b=>b.children.includes(translateText(messages.dataTranslationApply,language)));
      for(const [text,key,args] of [
        ["Rot\nGrün",messages.dataTranslationOptionLineMismatch,[3,2]],
        ["Rot\n\n123",messages.dataTranslationOptionEmptyLine,[2]],
        ["Rot\nGrün\n123\nExtra",messages.dataTranslationOptionLineMismatch,[3,4]],
        ["Rot\n"+"x".repeat(201)+"\n123",messages.dataTranslationOptionLongLine,[2]]
      ]){
        await act(async()=>input().props.onChange({target:{value:text}}));
        assert.equal(input().props["aria-invalid"],true);
        assert.equal(apply().props.disabled,true);
        const error=group().findByProps({role:"alert"});
        const expected=translateText(key,language,args);
        assert.equal(error.children.join(""),expected);
        assert.equal(error.props.id,input().props["aria-describedby"]);
        assert(!/\{\d+\}/.test(error.children.join("")),"actual rendered error has interpolated line counts");
        if(key===messages.dataTranslationOptionLineMismatch) for(const n of args) assert(error.children.join("").includes(String(n)));
        await act(async()=>apply().props.onClick());
        assert.equal(applied,0);
      }
      await act(async()=>toggle(target).props.onClick());
      assert.equal(apply().props.disabled,true,"collapsed language still blocks invalid apply");
      await act(async()=>toggle(target).props.onClick());
      await act(async()=>input().props.onChange({target:{value:"Rot\nGrün\n123"}}));
      assert.equal(apply().props.disabled,false);
      assert.equal(input().props["aria-invalid"],undefined);
      assert.equal(group().findAllByProps({role:"alert"}).length,0);
      await act(async()=>apply().props.onClick());
      assert.equal(applied,1);
      assert.deepEqual(schema[0].options,["Red","Green","123"]);
      assert.equal(findTranslation(schema[0].dataTranslations,"Green",target),"Grün");
    } finally {if(instance)await act(async()=>instance.unmount());}
  }} finally {if(priorElement)globalThis.document.documentElement=priorElement;else delete globalThis.document.documentElement;}
});

test("external links use a full-width stacked text field and move help into import information", async () => {
  const {default: ImportDialog}=await import("../src/features/import/components/ImportDialog.tsx");
  const {default: TransferInfo}=await import("../src/features/export/components/TransferInfo.tsx");
  const value={modal:"import",$tr:x=>x,newTree:{type:"content"},types:[],importFlow:{
    importFormat:"externalLinks",importTarget:"new",importText:"https://example.org",setImportText(){},previewExternalLinks(){},importSettings:defaultImportSettings,
  }};
  let instance;
  try {
    await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value},React.createElement(React.Fragment,null,React.createElement(ImportDialog),React.createElement(TransferInfo,{kind:"import"}))));});
    const textarea=instance.root.findByType("textarea");
    assert.equal(textarea.props["aria-label"],messages.externalLinksInput);
    assert.equal(textarea.parent.type,"label");
    assert.ok(textarea.parent.findByType("span").children.includes(messages.externalLinksInput));
    assert.equal(instance.root.findAllByProps({className:"service-note"}).length,0);
    assert.equal(instance.root.findAllByType("dialog").length,0,"information remains closed until requested");
    const buttons=instance.root.findAllByProps({className:"icon-button transfer-info-button"});
    assert.equal(buttons.length,1);
    await act(async()=>buttons[0].props.onClick({currentTarget:{ownerDocument:{body:{}},closest:()=>null}}));
    const info=instance.root.findByType("dialog");
    assert.equal(info.findByProps({className:"dialog-context-help"}).props["data-dialog-help-topic"],"importData");
    for(const text of [messages.externalLinksHelp,messages.externalLinksClassifyHelp]) assert.ok(info.findAllByType("p").some(p=>p.children.includes(text)));
  } finally {if(instance)await act(async()=>instance.unmount());}
});
