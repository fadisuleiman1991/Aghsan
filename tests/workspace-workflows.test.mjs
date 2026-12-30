import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";
import React from "react";
import { create, act } from "react-test-renderer";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
      for (const ext of [".tsx", ".ts"]) {
        const url = new URL(specifier + ext, context.parentURL);
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url) && !url.includes("node_modules")) {
      const fileName = fileURLToPath(url);
      const source = ts.transpileModule(readFileSync(fileName, "utf8"), {
        fileName, compilerOptions: { target: 99, module: 99, jsx: 4 },
      }).outputText;
      return { format: "module", source, shortCircuit: true };
    }
    return next(url, context);
  },
});

mockMenuDocument();
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = new EventTarget();
globalThis.location = { hash: "" };
const { useWorkspaceController } = await import("../src/workspace/controller.tsx");
const { baseTypes } = await import("../src/domain/trees/model.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");

const user = { id: "owner", role: "user", email: "owner@example.test", must_change: 1, email_verified: 1 };
let signedIn = false;
let authBody;
let loads = 0;
let respondToAssistant;
let assistantRequested;
const requests = [];
globalThis.fetch = async (path, options) => {
  requests.push(path);
  if (path === "/api/workspace") {
    loads++;
    return Response.json({ user: signedIn ? user : null, trees: [], folders: [], types: baseTypes });
  }
  if (path === "/api/auth") {
    authBody = JSON.parse(options.body);
    if (authBody.action === "password") user.must_change = 0;
    else signedIn = true;
    return Response.json({});
  }
  if (path === "/api/assistant") {
    const response = new Promise((resolve) => (respondToAssistant = resolve));
    assistantRequested();
    return response;
  }
  return Response.json({});
};

let workspace;
let app;
function Probe() {
  workspace = useWorkspaceController();
  return null;
}
await act(async () => { app = create(withPrompts(React.createElement(Probe))); });
assert.equal(workspace.loading, false);
await act(async () => workspace.protect());
assert.equal(workspace.modal, "auth");
await act(async () => workspace.setAuth({
  email: user.email, password: "example password", currentPassword: "", newPassword: "",
}));
await act(async () => workspace.authenticate({ preventDefault() {} }));
assert.equal(authBody.action, "login");
assert.equal(loads, 2, "sign-in refreshes the library");
assert.equal(workspace.modal, "password", "refresh preserves the mandatory-password gate");
await act(async () => workspace.protect());
assert.equal(workspace.modal, "password");
await act(async () => workspace.setAuth({
  email: "", password: "", currentPassword: "example password", newPassword: "another example",
}));
await act(async () => workspace.authenticate({ preventDefault() {} }));
assert.equal(authBody.action, "password");
assert.equal(workspace.modal, null);
assert.equal(workspace.auth.newPassword, "");
assert.equal(loads, 3);

const root = {
  id: "root", name: "Original", description: "", parentId: null, color: "#246468",
  kind: "category", order: 0, image: "", props: [],
};
const child = { ...root, id: "child", parentId: root.id, name: "Example", kind: "item" };
const tree = {
  id: "t", name: "Examples", type: "content", owner: user.id, nodes: [root, child],
  visibility: "private", folder: null, version: 1, propertyDefinitions: [],
};
await act(async () => workspace.setTree(tree));
await act(async () => workspace.copyNode(root));
await act(async () => workspace.paste(null));
const copiedRoot = workspace.tree.nodes.find((node) => !node.parentId && node.id !== root.id);
assert(copiedRoot, "clipboard creates an independent branch");
assert.equal(copiedRoot.name,"Original (2)","new copies get a distinct sibling path");
assert.equal(workspace.tree.nodes.find(n=>n.id===root.id).name,root.name,"copying never renames an existing node");
assert(workspace.tree.nodes.some((node) => node.parentId === copiedRoot.id && node.id !== child.id));
await act(async () => workspace.undo());
assert.deepEqual(workspace.tree.nodes.map((node) => node.id), ["root", "child"]);
assert(!requests.some((path) => path === "/api/trees"), "local clipboard does not write remotely");

await act(async () => workspace.setChatMessage("Rename the branch"));
const request = new Promise((resolve) => (assistantRequested = resolve));
let operation;
await act(async () => {
  operation = workspace.chat();
  await request;
});
const updated = { ...tree, nodes: [{ ...root, name: "Edited while waiting" }, child] };
await act(async () => workspace.setTree(updated));
await act(async () => {
  respondToAssistant(Response.json({ plan: { summary: "Rename", operations: [
    { action: "update", id: root.id, name: "Stale edit" },
  ] } }));
  await operation;
});
assert.equal(workspace.tree.nodes[0].name, "Edited while waiting");
assert.equal(workspace.chatPlan, null);
assert.equal(workspace.error, messages.theTreeChangedWhilePreparingTheRequest);
assert.equal(workspace.busy, false);
await act(async () => app.unmount());
