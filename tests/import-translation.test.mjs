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
        source: ts.transpileModule(readFileSync(file, "utf8"), {
          fileName: file,
          compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
        }).outputText,
      };
    }
    return next(url, c);
  },
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { default: ImportPreviewDialog } = await import("../src/features/import/components/ImportPreviewDialog.tsx");
const { defaultImportSettings } = await import("../src/features/import/import-mapping.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");

test("translation consent is off in each fresh import, disclosed, reversible and passed on submit", async () => {
  assert.ok(messages.treeTranslateDisclosure);
  assert.ok(messages.treeTranslateOptIn);
  const calls = [];
  const base = {
    modal: "importPreview", $tr: x => x, importFlow: {
      importTarget: "new", importName: "Example", importSource: null,
      importNodes: [{ id: "n", name: "Example", parentId: null, kind: "item", order: 0 }],
      importSettings: defaultImportSettings, confirmImport(optIn) { calls.push(optIn); },
    },
  };
  const make = extra => React.createElement(WorkspaceContext.Provider, { value: { ...base, ...extra } },
    React.createElement(ImportPreviewDialog));
  let instance;
  let available = true;
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (path, options) => {
    assert.equal(path, "/api/translate-tree");
    assert.equal(options?.method ?? "GET", "GET");
    return Response.json({ available });
  };
  try {
    await act(async () => { instance = create(make()); });
    const opt = () => instance.root.findAllByType("input").find(i => i.props.type === "checkbox" && i.props["aria-describedby"]);
    const submit = () => instance.root.findByProps({ className: "button primary full" });
    assert.equal(opt().props.checked, false);
    assert.equal(instance.root.findByProps({ id: opt().props["aria-describedby"] }).children[0], messages.treeTranslateDisclosure);
    await act(async () => submit().props.onClick({}));
    await act(async () => opt().props.onChange({ target: { checked: true } }));
    await act(async () => submit().props.onClick({}));
    await act(async () => instance.update(make({ busy: true })));
    assert.equal(opt().props.disabled, true);
    assert.equal(submit().props.disabled, true);
    await act(async () => instance.update(make()));
    assert.equal(opt().props.checked, true);
    await act(async () => opt().props.onChange({ target: { checked: false } }));
    await act(async () => submit().props.onClick({}));
    await act(async () => opt().props.onChange({ target: { checked: true } }));
    await act(async () => instance.update(make({ modal: "import" })));
    await act(async () => instance.update(make()));
    assert.equal(opt().props.checked, false);
    assert.deepEqual(calls, [false, true, false]);
    available = false;
    await act(async () => instance.update(make({ modal: "import" })));
    await act(async () => instance.update(make()));
    assert.equal(opt().props.disabled, true);
    assert.equal(submit().props.disabled, false);
    assert.equal(instance.root.findByProps({ id: opt().props["aria-describedby"] }).children[0], messages.treeTranslateSetupRequired);
    await act(async () => submit().props.onClick({}));
    assert.deepEqual(calls, [false, true, false, false]);
  } finally {
    if (instance) await act(async () => instance.unmount());
    globalThis.fetch = previousFetch;
  }
});

test("failed translation leaves a recoverable preview; insertion sends only incoming text and keeps remapped properties", async () => {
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
  let fail = true;
  const created = [];
  const previousFetch = globalThis.fetch;
  const previousWindow = globalThis.window, previousDocument = globalThis.document,
    previousLocation = globalThis.location;
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.document = { documentElement: { lang: "ar", dir: "rtl", dataset: {} }, title: "" };
  globalThis.location = { search: "", hash: "", pathname: "/", origin: "https://test.example" };
  globalThis.fetch = async (path, options) => {
    if (path === "/api/trees" && options?.method === "POST") {
      const body = JSON.parse(options.body);
      created.push(body);
      return Response.json({ id: "created" });
    }
    if (path === "/api/trees?id=created") return Response.json({
      ...tree, ...created[0], id: "created", visibility: "private",
    });
    if (path === "/api/preferences") return Response.json({ owner: user.id, values: {} });
    if (path === "/api/translate-tree") {
      const body = JSON.parse(options.body);
      calls.push(body);
      if (fail) return Response.json({ error: messages.treeTranslateUnavailable }, { status: 503 });
      return Response.json({ translations: body.texts.map(text => ({ ar: "عربي " + text, en: text, de: "Deutsch " + text })) });
    }
    return Response.json({ user, folders: [], trees: [tree], types: [] });
  };
  let workspace, instance;
  function Probe() { workspace = useWorkspaceController(); return null; }
  try {
    await act(async () => { instance = create(React.createElement(Preferences, null, React.createElement(Probe))); });
    await act(async () => { workspace.setUser(user); workspace.setTree(tree); });
    await act(async () => workspace.startImport(true));
    const file = new File([JSON.stringify({ format: "aghsan-v1", nodes: [incoming] })], "incoming.json", { type: "application/json" });
    await act(async () => workspace.importFlow.selectFile(file));
    assert.equal(workspace.modal, "importPreview");
    const preview = structuredClone(workspace.importFlow.importNodes);
    assert.equal(workspace.importFlow.importNeedsPreview, false, "fresh preview should be ready");
    assert.equal(preview[0].name, incoming.name);
    await act(async () => workspace.importFlow.setImportSettings(settings => ({
      ...settings, indent: settings.indent + 1,
    })));
    assert.equal(workspace.importFlow.importNeedsPreview, true);
    await act(async () => workspace.importFlow.confirmImport(true));
    assert.deepEqual(calls, [], "a stale preview cannot submit");
    await act(async () => workspace.importFlow.refreshPreview());
    assert.equal(workspace.importFlow.importNeedsPreview, false);
    await act(async () => workspace.importFlow.confirmImport(true));
    assert.equal(workspace.modal, "importPreview");
    assert.deepEqual(workspace.importFlow.importNodes, preview);
    assert.deepEqual(workspace.tree.nodes, [existing]);
    assert.equal(workspace.busy, false);
    assert.equal(workspace.error, messages.treeTranslateUnavailable);
    assert.deepEqual(calls, [{ treeId: "destination", texts: ["Incoming text", "Incoming details", "Import note"] }]);
    fail = false;
    await act(async () => workspace.importFlow.confirmImport(true));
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
    await act(async () => workspace.importFlow.selectFile(new File(["Category:\n    - Leaf"], "New tree.txt"), true));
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
    assert.equal(calls.length, 2, "manual text is not sent for translation by default");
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
