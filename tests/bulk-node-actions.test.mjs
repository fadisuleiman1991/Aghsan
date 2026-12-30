import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import React, { useState } from "react";
import { act, create } from "react-test-renderer";
import assert from "node:assert/strict";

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

const { carriedBranchRows, createBranchDragPreview } = await import("../src/features/tree-editor/movement/branch-drag-preview.ts");
const { moveSelectedBranchesOneLevel } = await import("../src/domain/trees/selected-branch-movement.ts");
const { validateMetaNodes } = await import("../src/domain/meta/meta-tree.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const { children, flatten, validateNodes } = await import("../src/domain/trees/model.ts");
const { applyBulkEdits } = await import("../src/domain/trees/bulk-edits.ts");
const { buildBulkEditPatch } = await import("../src/features/tree-editor/node-form/bulk-edit-patch.ts");
const {
  addToSelectedNodes, cloneSelectedBranches, moveSelectedBlock, relocateSelectedBranches,
  selectedBranchNodes, selectedBranchRoots, selectedTargets, dropSelectedBranches, nodeActionTargets,
} = await import("../src/domain/trees/bulk-branches.ts");
const node = (id, parentId = null, order = 0, kind = "category") =>
  ({ id, parentId, order, kind, name: id, description: "", image: "", color: "#123456", props: [] });
const nodes = [
  node("p"), node("a", "p"), node("b", "p", 1), node("x", "b", 0, "item"),
  node("c", "p", 2), node("d", "p", 3), node("dest", null, 1),
  node("leaf", null, 2, "item"),
];
const picked = (...ids) => new Set(ids);
const ids = (rows, parent = null) => children(rows, parent).map(n => n.id);
const parents = (rows, keys) => keys.map(id => rows.find(n => n.id === id)?.parentId);
let idCounter = 0;
const makeId = () => `new-${++idCounter}`;

const editForm = {
  values: { name: "Exercise {n}", color: "#123456", description: "", quizKind: "choice",
    choices: " One \r\n\r\n Two ", points: "0", correct: "", passMinimum: "" },
  properties: new Map([["notes", ""]]),
  renamePattern: true, isQuiz: true, meta: false, selectedItems: true, selectedCategories: true,
};
const patch = buildBulkEditPatch(editForm);
assert.equal(patch.name, undefined);
assert.equal(patch.namePattern, "Exercise {n}");
assert.equal(patch.color, "#123456");
assert.equal(patch.description, "");
assert.equal(patch.properties, editForm.properties);
assert.deepEqual(patch.quiz, { kind: "choice", choices: ["One", "Two"], points: 0, correct: "" });
assert.equal(patch.quizPassMinimum, null, "an explicitly cleared threshold is not an omitted field");
assert.equal(buildBulkEditPatch({ ...editForm, values: { passMinimum: "0" } }).quizPassMinimum, 0);
assert.ok(!("quizPassMinimum" in buildBulkEditPatch({ ...editForm, selectedCategories: false })));
assert.ok(!("quizPassMinimum" in buildBulkEditPatch({ ...editForm, values: {} })));
for (const options of [{ isQuiz: false }, { meta: true }, { selectedItems: false }]) {
  assert.ok(!("quiz" in buildBulkEditPatch({ ...editForm, ...options })));
}
assert.equal(buildBulkEditPatch({ ...editForm, renamePattern: false }).name, "Exercise {n}");

assert.deepEqual(selectedBranchRoots(nodes, picked("x", "b", "a", "missing")).map(n => n.id), ["a", "b"]);
assert.deepEqual(selectedBranchNodes(nodes, selectedBranchRoots(nodes, picked("x", "b"))).map(n => n.id), ["b", "x"]);
assert.deepEqual(selectedTargets(nodes, picked("a", "b", "missing"), picked("a")), {
  all: picked("a", "b"), shown: picked("a"), hidden: 1,
});
assert.deepEqual(ids(moveSelectedBlock(nodes, picked("b", "c"), "earlier"), "p"), ["b", "c", "a", "d"]);
assert.deepEqual(ids(moveSelectedBlock(nodes, picked("b", "c"), "later"), "p"), ["a", "d", "b", "c"]);
assert.deepEqual(ids(moveSelectedBlock(nodes, picked("b", "c"), "indent"), "a"), ["b", "c"]);
assert.deepEqual(ids(moveSelectedBlock(nodes, picked("b", "c"), "outdent")), ["p", "b", "c", "dest", "leaf"]);
assert.throws(() => moveSelectedBlock(nodes, picked("b", "dest"), "earlier"), { message: messages.bulkDifferentParents });
assert.throws(() => relocateSelectedBranches(nodes, picked("b", "x"), "x"), { message: messages.aNodeCannotBeMovedIntoItself });
assert.throws(() => relocateSelectedBranches(nodes, picked("a", "b"), "leaf"), { message: messages.aCategoryCannotBePlacedUnderAn });
const moved = relocateSelectedBranches(nodes, picked("x", "b", "a"), "dest");
assert.deepEqual(ids(moved, "dest"), ["a", "b"]);
assert.deepEqual(ids(moved, "b"), ["x"]);
assert.deepEqual(ids(moved, "p"), ["c", "d"]);
assert.deepEqual(ids(nodes, "p"), ["a", "b", "c", "d"], "mutation must not touch the previous undo snapshot");
assert.equal(relocateSelectedBranches(nodes, picked("c", "d"), "p"), nodes, "no-op does not increment history");

const mixed = nodes.concat([node("second", "dest"), node("nested", "second", 0, "item")]);
const carried = picked("b", "x", "second");
const snapshot = carriedBranchRows(mixed, carried);
assert.deepEqual(snapshot.map(({ node, depth }) => [node.id, depth]), [
  ["b", 0], ["x", 1], ["second", 0], ["nested", 1],
], "all carried descendants are represented exactly once, across parents");
assert.deepEqual(carriedBranchRows(mixed, carried, picked()).map(({ node }) => node.id),
  ["b", "second"], "collapsed branches do not reveal children in the drag image, even if selected");
assert.deepEqual(carriedBranchRows(mixed, carried, picked("second")).map(({ node }) => node.id),
  ["b", "second", "nested"], "only descendants of expanded carried branches are shown");
assert.deepEqual(carriedBranchRows(mixed, picked("b", "x"), picked("x")).map(({ node }) => node.id),
  ["b"], "a saved expansion deeper inside a closed branch does not reveal it");
assert.throws(() => moveSelectedBlock(mixed, carried, "outdent"), { message: messages.bulkDifferentParents });
const differentParents = dropSelectedBranches(mixed, carried, mixed.find(n => n.id === "a"), "inside");
assert.deepEqual(ids(differentParents, "a"), ["b", "second"]);
assert.deepEqual(parents(differentParents, ["x", "nested", "c"]), ["b", "second", "p"]);
assert.throws(() => dropSelectedBranches(mixed, carried, mixed.find(n => n.id === "x"), "before"),
  { message: messages.aNodeCannotBeMovedIntoItself });
const forest = [
  node("p"), node("q", null, 1),
  node("a", "p"), node("b", "p", 1), node("x", "b", 0, "item"), node("c", "p", 2),
  node("e", "q"), node("f", "q", 1), node("y", "f", 0, "item"), node("g", "q", 2),
];
const mixedIndent = moveSelectedBranchesOneLevel(forest, picked("p", "b", "f"), "indent");
assert.deepEqual(mixedIndent.movedIds, ["f"], "selected root p has no preceding sibling, descendants don't move twice");
assert.deepEqual(parents(mixedIndent.next, ["p", "b", "f", "y"]), [null, "p", "e", "f"]);
const adaptedIndent = moveSelectedBranchesOneLevel(forest, picked("b", "x", "f"), "indent");
assert.deepEqual(adaptedIndent.movedIds, ["b", "f"]);
assert.deepEqual(parents(adaptedIndent.next, ["b", "x", "f", "y"]), ["a", "b", "e", "f"]);
const independentIndent = moveSelectedBranchesOneLevel(forest, picked("b", "f"), "indentOnly");
assert.deepEqual(parents(independentIndent.next, ["b", "x", "f", "y"]), ["a", "a", "e", "e"]);
const adaptedOut = moveSelectedBranchesOneLevel(forest, picked("b", "f"), "outdentMerge");
assert.deepEqual(ids(adaptedOut.next), ["p", "b", "q", "f"]);
assert.deepEqual(parents(adaptedOut.next, ["x", "c", "y", "g"]), ["b", "b", "f", "f"]);
const noAdaptOut = moveSelectedBranchesOneLevel(forest, picked("b", "f"), "outdent");
assert.deepEqual(parents(noAdaptOut.next, ["x", "c", "y", "g"]), ["b", "p", "f", "q"]);
const partiallyValid = [node("top"), node("r", null, 1), node("l", "r"), node("m", "r", 1)];
const partialOut = moveSelectedBranchesOneLevel(partiallyValid, picked("top", "m"), "outdent");
assert.deepEqual(partialOut.movedIds, ["m"]);
assert.deepEqual(parents(partialOut.next, ["top", "m", "l"]), [null, null, "r"]);
const advanced = [node("folder", null, 0), node("other", null, 1), node("leaf", "folder", 0, "item"),
  node("blocked", "folder", 1, "item"), node("validParent", "other"), node("valid", "other", 1, "item")];
const partialAdvanced = moveSelectedBranchesOneLevel(advanced, picked("blocked", "valid"), "indent", validateMetaNodes);
assert.deepEqual(partialAdvanced.movedIds, ["valid"]);
assert.equal(parents(partialAdvanced.next, ["blocked"])[0], "folder");
assert.equal(moveSelectedBranchesOneLevel(forest, picked("p"), "outdent").next, forest);
assert.deepEqual(parents(forest, ["b", "f", "c", "g"]), ["p", "q", "p", "q"], "input remains unchanged for undo");
const fakeElement = (tag) => ({ tag, dataset: {}, children: [], style: { setProperty() {} },
  appendChild(child) { this.children.push(child); }, append(...children) { this.children.push(...children); },
  setAttribute() {}, getBoundingClientRect() { return { width: 130, height: 110 }; },
  remove() { this.removed = true; },
});
const body = fakeElement("body");
const fakeDoc = { defaultView: { innerWidth: 450, innerHeight: 700 }, createElement: fakeElement, body };
let nativeImage;
const overlay = createBranchDragPreview(fakeDoc, snapshot, {
  clientX: 100, clientY: 100, dataTransfer: { setDragImage: element => { nativeImage = element; } },
}, n => n.name, "4 nodes");
const panel = body.children[0];
assert.deepEqual(panel.children[1].children.map(item => item.children[0].textContent), ["b", "x", "second", "nested"]);
assert.equal(nativeImage.tag, "canvas");
const originalPosition = panel.style.transform;
overlay.move({ clientX: 210, clientY: 210 });
assert.notEqual(panel.style.transform, originalPosition);
overlay.remove();
assert.equal(panel.removed, true);
const touchOverlay = createBranchDragPreview(fakeDoc, snapshot, { clientX: 100, clientY: 105 }, n => n.name, "4 nodes");
assert.equal(body.children[1].children[1].children.length, 4);
touchOverlay.remove();

const visualElement = (tag, properties = {}) => ({
  ...fakeElement(tag), tagName: tag.toUpperCase(), ...properties,
  attributes: new Map(Object.entries(properties.attributes ?? {})),
  setAttribute(name, value) { this.attributes.set(name, value); },
  getAttribute(name) { return this.attributes.get(name) ?? null; },
  removeAttribute(name) { this.attributes.delete(name); },
  classList: { remove() {} },
  querySelectorAll(selector) { return this.children.flatMap(child =>
    [child, ...child.querySelectorAll(selector)]).filter(child =>
    selector === "*" || selector === "[data-node-id]" && child.getAttribute("data-node-id")); },
  getBoundingClientRect() { return { left: 10, top: 20, width: 140, height: 36 }; },
  cloneNode(deep) {
    const next = visualElement(tag, { className: this.className, textContent: this.textContent,
      attributes: Object.fromEntries(this.attributes) });
    if (deep) this.children.forEach(child => next.appendChild(child.cloneNode(true)));
    return next;
  },
});
const visualBody = visualElement("body");
const dragCanvas = visualElement("div");
for (const id of ["b", "second"]) {
  const visual = visualElement("div", { className: "outline-row", attributes: {
    "data-node-id": id, "data-motion-key": "original:" + id, "id": "row-" + id,
  } });
  visual.appendChild(visualElement("button", { textContent: "Rendered " + id, attributes: { id: "action-" + id } }));
  dragCanvas.appendChild(visual);
}
const visualDoc = { ...fakeDoc, body: visualBody, createElement: visualElement, documentElement: {dir:"rtl"},
  defaultView: { ...fakeDoc.defaultView, getComputedStyle: () => ({direction:"rtl"}) } };
for (const child of dragCanvas.children) {
  child.ownerDocument = visualDoc;
  child.closest = () => null;
}
const visualPreview = createBranchDragPreview(visualDoc, snapshot,
  { clientX: 35, clientY: 28, dataTransfer: { setDragImage: el => { nativeImage = el; } } },
  n => n.name, "4 nodes", { canvas: dragCanvas, anchorId: "second" });
const movingLayer = visualBody.children[0];
assert.match(movingLayer.className, /shared-drag-carry/);
const carriedPanel = movingLayer.children[0];
assert.match(carriedPanel.className, /carried-branches-visual/);
assert.equal(movingLayer.inert, true);
assert.equal(movingLayer.dir, "rtl");
assert.deepEqual(carriedPanel.children.map(child => child.dataset.carriedNode), ["second", "b", "x", "nested"]);
assert.equal(carriedPanel.children[0].children[0].className, "outline-row");
assert.equal(carriedPanel.children[0].children[0].children[0].textContent, "Rendered second");
assert.equal(carriedPanel.children[0].children[0].getAttribute("data-node-id"), null);
assert.equal(carriedPanel.children[0].children[0].children[0].getAttribute("id"), null);
assert.equal(dragCanvas.children[1].getAttribute("data-node-id"), "second");
assert.equal(carriedPanel.children[2].children[0].textContent, "x");
assert.equal(movingLayer.style.transform, "translate3d(10px, 20px, 0)");
visualPreview.move({clientX:65,clientY:100});
assert.equal(movingLayer.style.transform, "translate3d(40px, 92px, 0)");
assert.equal(nativeImage,visualBody.children[1]);
visualPreview.remove();
assert.equal(movingLayer.removed,true);
assert.equal(nativeImage.removed,true);
console.log("PASS visual drag preview: maintains live row appearance, RTL, attached fallback and anchored pointer movement");
// Studio image stays present in the shared carry used by both native mouse
// and touch. The detached clone must not wait for lazy loading or lose srcset.
const studioCard=visualElement("article",{className:"node-card",attributes:{"data-node-id":"second","data-card-studio-active":"true"}});
const studioImage=visualElement("img",{className:"studio-media-image",currentSrc:"https://example.test/actual.png",attributes:{src:"https://example.test/old.png",srcset:"old.png 1x"}});
function studioSelector(selector){return this.children.flatMap(child=>[child,...child.querySelectorAll(selector)]).filter(child=>selector==="*"||selector==="[data-node-id]"&&child.getAttribute("data-node-id")||selector==="img"&&child.tagName==="IMG");}
studioCard.querySelectorAll=studioSelector;
studioCard.cloneNode=()=>{const copy=visualElement("article",{className:"node-card",attributes:Object.fromEntries(studioCard.attributes)});copy.querySelectorAll=studioSelector;copy.appendChild(studioImage.cloneNode(true));return copy;};
studioCard.ownerDocument=visualDoc;studioCard.closest=()=>null;studioCard.appendChild(studioImage);
const studioCanvas=visualElement("div");studioCanvas.appendChild(studioCard);
for(const dataTransfer of [undefined,{setDragImage(){}}]){
 const carriedStudio=createBranchDragPreview(visualDoc,snapshot,{clientX:35,clientY:28,dataTransfer},n=>n.name,"4 nodes",{canvas:studioCanvas,anchorId:"second"});
 const shell=visualBody.children.find(part=>part.className?.includes("shared-drag-carry")&&!part.removed);
 const ghostCard=shell.children[0].children[0].children[0];
 assert.equal(ghostCard.style.display,"flex");
 assert.equal(ghostCard.children[0].loading,"eager");
 assert.equal(ghostCard.children[0].src,studioImage.currentSrc);
 assert.equal(ghostCard.children[0].getAttribute("srcset"),null);
 carriedStudio.remove();
}
console.log("PASS Studio carry keeps loaded image for mouse and touch");
// Ordinary front/back and compact/slide pictures must use the exact same
// drag carry. Check frozen dimensions and object-fit rather than Studio-only
// classes; user media can appear inside either face and with multiple images.
for(const face of ["front","back"]){
 studioCard.removeAttribute("data-card-studio-active");
 studioCard.setAttribute("data-card-face",face);
 studioImage.className="node-image";
 studioImage.getBoundingClientRect=()=>({width:face==="front"?24:180,height:face==="front"?24:120});
 visualDoc.defaultView.getComputedStyle=()=>({direction:"rtl",objectFit:face==="front"?"contain":"cover",objectPosition:"center",padding:"0px",margin:"0px"});
 for(const dataTransfer of [undefined,{setDragImage(){}}]){
  const preview=createBranchDragPreview(visualDoc,snapshot,{clientX:35,clientY:28,dataTransfer},n=>n.name,"4 nodes",{canvas:studioCanvas,anchorId:"second"});
  const shell=visualBody.children.find(part=>part.className?.includes("shared-drag-carry")&&!part.removed);
  const card=shell.children[0].children[0].children[0],image=card.children[0];
  assert.equal(card.getAttribute("data-card-face"),face);
  assert.equal(image.loading,"eager");
  assert.equal(image.src,studioImage.currentSrc);
  assert.equal(image.style.width,face==="front"?"24px":"180px");
  assert.equal(image.style.height,face==="front"?"24px":"120px");
  assert.equal(image.style.objectFit,face==="front"?"contain":"cover");
  preview.remove();
 }
}
console.log("PASS non-Studio front/back image carry retains tiny thumbnails and slide-cover sizing for mouse and touch");



const newLeaf = { name: "Generated", kind: "item", color: "#343434", description: "" };
const added = addToSelectedNodes(nodes, picked("b", "x"), newLeaf, "child", makeId);
assert.deepEqual(added.added.map(n => n.parentId), ["b", "x"]);
assert.equal(added.nodes.length, nodes.length + 2, "add targets nodes, not normalized branches");
const sibling = addToSelectedNodes(nodes, picked("b", "c"), { ...newLeaf, kind: "category" }, "sibling", makeId);
assert.deepEqual(ids(sibling.nodes, "p"), ["a", "b", sibling.added[0].id, "c", sibling.added[1].id, "d"]);
const clone = cloneSelectedBranches(nodes, selectedBranchRoots(nodes, picked("b", "x")), nodes,
  root => root.parentId, false, true, makeId);
assert.deepEqual(ids(clone.nodes, "p"), ["a", "b", clone.ids[0], "c", "d"]);
assert.equal(ids(clone.nodes, clone.ids[0]).length, 1);
assert.notEqual(ids(clone.nodes, clone.ids[0])[0], "x");
assert.equal(validateNodes(clone.nodes).length, nodes.length + 2);
assert.deepEqual(
  applyBulkEdits({ nodes }, picked("x", "b"), { namePattern: "{n}. {name}" }, []).filter(n => n.id === "x" || n.id === "b").map(n => n.name),
  ["1. b", "2. x"],
);

const { useDialogNavigation } = await import("../src/workspace/hooks/useDialogNavigation.ts");
const { default: BulkActions } = await import("../src/features/tree-editor/components/node-actions/BulkActions.tsx");
const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { useTreeEditor } = await import("../src/features/tree-editor/hooks/useTreeEditor.ts");
const { useBranchClipboard } = await import("../src/features/tree-editor/clipboard/useBranchClipboard.ts");
const { default: CanvasActions } = await import("../src/features/tree-editor/components/toolbar/CanvasActions.tsx");
const t = (message, ...args) => message.replace(/\{(\d+)\}/g, (_, i) => String(args[+i] ?? ""));
const noOp = () => {};
const owner = { id: "owner", role: "user", must_change: 0 };
const probes = [];
let state, viewScope;
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = new EventTarget();
function Harness() {
  const editor = useTreeEditor(owner, noOp);
  const { ops, setOps, openNodeOperation, operationEntry } = useDialogNavigation();
  const [multiIds, setMultiIds] = useState(new Set());
  const [favoriteIds, setFavorites] = useState(new Set());
  const [expanded, setExpanded] = useState(picked("p"));
  const [view, setView] = useState("tree");
  const [filter, setFilter] = useState(picked("p", "a", "b", "c", "d", "dest", "leaf"));
  const revealBranchMove = (_nodes, id) => probes.push(id);
  const clipboard = useBranchClipboard({
    ...editor, revealBranchMove, setOps, setSelected: noOp, setMultiIds, workspace: noOp,
    openTree: noOp, run: noOp, setError: noOp, setNotice: noOp,
  });
  const rows = flatten(editor.tree?.nodes ?? []);
  state = { ...editor, ...clipboard, ops, setOps, openNodeOperation, multiIds, setMultiIds, setExpanded, expanded,
    view, setView, outlineRows: rows.filter(({node}) => filter.has(node.id)), visibleRows: rows,
    setFilter, searchActive: false, sortActive: false, favoriteIds, favoritesReady: true,
    levelNodes: (editor.tree?.nodes ?? []).filter(node => node.parentId === viewScope),
    favoritesOnly: false, displayLimit: 1, activeType: { color: "#123456", semantics: "content" },
    busy: false, $tr: t, setFavoriteNodes(keys, favorite) {
      setFavorites(prior => {
        const next = new Set(prior);
        keys.forEach(id => favorite ? next.add(id) : next.delete(id));
        return next;
      });
      return true;
    }, revealBranchMove, setSelected: noOp, setInspectorCollapsed: noOp,
  };
  return React.createElement(WorkspaceContext.Provider, { value: state }, [
    React.createElement(CanvasActions, { key: "all" }), ops && React.createElement(BulkActions, { key: ops, anchorId: ops, initialAction: operationEntry }),
  ]);
}
let diagram;
await act(async () => { diagram = create(React.createElement(Harness)); });
await act(async () => state.setTree({ id: "t", owner: owner.id, nodes, propertyDefinitions: [], version: 1 }));
const button = label => diagram.root.findAllByType("button").find(b => b.children.includes(label));
const start = async (id = [...state.multiIds][0]) => act(async () => state.setOps(id));
const click = async label => act(async () => button(label).props.onClick());
const quit = () => act(async () => state.setOps(null));
await act(async () => diagram.root.findByProps({ "aria-label": messages.selectAll }).props.onChange());
assert.equal(state.multiIds.size, 7, "select all means all rendered-result rows, not displayLimit");
await act(async () => state.setMultiIds(picked("b", "x")));
await start();
assert.ok(button(messages.bulkAddChildren));
assert.ok(button(messages.bulkAddSiblings));
assert.equal(button(messages.cancel), undefined);
const removedOperations = [messages.addNodeToFavorites, messages.removeNodeFromFavorites, messages.bulkMoveTo,
  messages.indent, messages.outdent, messages.moveEarlierAmongSiblings, messages.moveLaterAmongSiblings];
for (const label of removedOperations) assert.equal(button(label), undefined, label + " is not duplicated in the group menu");
await quit();
await start("a");
assert.ok(button(messages.addBranch));
assert.ok(button(messages.addSibling));
assert.equal(button(messages.bulkAddSiblings), undefined);
const pressSibling = () => diagram.root.findByType("dialog").props.onKeyDown({
  nativeEvent: { shiftKey: true, code: "Digit2" },
  target: { closest: () => null }, preventDefault() {},
});
await act(async () => pressSibling());
assert.ok(diagram.root.findByType("form"), "Shift+2 opens the sibling form without making an edit");
await quit();
await start("a");
for (const label of removedOperations) assert.equal(button(label), undefined, label + " is not duplicated in the single node menu");
await quit();
await start();
await click(messages.bulkExpandBranches);
assert.deepEqual(state.expanded, picked("p", "b"));
await act(async () => state.undo());
assert.deepEqual(state.expanded, picked("p"));
await act(async () => state.redo());
assert.deepEqual(state.expanded, picked("p", "b"));

await act(async () => state.setMultiIds(picked("a", "b", "x")));
await start();
await click(messages.copyBranch);
assert.deepEqual(state.clipboard.roots, ["a", "b"]);
assert.deepEqual(state.clipboardIds, picked("x", "b", "a"));
await act(async () => state.setMultiIds(picked("dest", "c")));
await start();
await click(messages.pasteAsAChild);
assert.equal(state.tree.nodes.length, nodes.length + 6, "copies pasted once per destination");
assert.equal(ids(state.tree.nodes, "dest").length, 2);
assert.equal(ids(state.tree.nodes, "c").length, 2);
const copiedId = ids(state.tree.nodes, "dest")[1];
assert.equal(ids(state.tree.nodes, copiedId).length, 1);
assert.match(copiedId, /^[0-9a-f-]{36}$/);
await act(async () => state.undo());
assert.equal(state.tree.nodes.length, nodes.length, "multi-paste undoes in one step");

await act(async () => state.setMultiIds(picked("a", "b")));
await start();
await click(messages.cutBranch);
assert.equal(state.clipboard.cut, true);
assert.equal(state.multiIds.size, 0, "cut rows no longer target commands");
assert.deepEqual(state.clipboardIds, picked("a", "b", "x"), "cut preview covers descendants");
assert.deepEqual(ids(state.tree.nodes, "p"), ["a", "b", "c", "d"], "cut has not mutated the tree");
await act(async () => state.cancelCut());
assert.equal(state.clipboard, null);
assert.deepEqual(ids(state.tree.nodes, "p"), ["a", "b", "c", "d"]);
await act(async () => state.setMultiIds(picked("a", "b")));
await start();
await click(messages.cutBranch);
await act(async () => state.setMultiIds(picked("dest", "c")));
await start();
await click(messages.pasteAsAChild);
assert.equal(state.tree.nodes.length, nodes.length);
assert.ok(diagram.root.findByProps({ role: "alert" }).children.join("").includes(messages.bulkCutSingleDestination));
await quit();
await act(async () => state.setMultiIds(picked("dest")));
await start();
await click(messages.pasteAsAChild);
assert.deepEqual(ids(state.tree.nodes, "dest"), ["a", "b"]);
assert.deepEqual(parents(state.tree.nodes, ["a", "b", "x"]), ["dest", "dest", "b"]);
assert.equal(state.clipboard, null);
assert.equal(probes.at(-1), "a");
await act(async () => state.undo());
assert.deepEqual(ids(state.tree.nodes, "p"), ["a", "b", "c", "d"]);

await act(async () => state.setMultiIds(picked("a", "b")));
await start();
await click(messages.editSelected);
const descriptionToggle = diagram.root.findAllByType("label")
  .find(label => label.props.className === "bulk-field-title" && label.children.includes(messages.description));
await act(async () => descriptionToggle.findByType("input").props.onChange());
await act(async () => diagram.root.findByProps({ "aria-label": messages.description }).props.onChange({
  target: { value: "Updated together" },
}));
await act(async () => diagram.root.findByType("form").props.onSubmit({ preventDefault() {} }));
assert.equal(state.ops, null);
assert.deepEqual(["a", "b", "c"].map(id => state.tree.nodes.find(n => n.id === id).description),
  ["Updated together", "Updated together", ""]);
await act(async () => state.undo());
assert.deepEqual(["a", "b"].map(id => state.tree.nodes.find(n => n.id === id).description), ["", ""],
  "one undo restores both descriptions after the bulk form save");

// A direct Edit command has no parent operations menu. A deletion started
// inside node operations does have a parent and must return to it.
const beforeCancel = state.tree.nodes;
await act(async () => state.openNodeOperation("a", "delete"));
assert.ok(button(messages.confirmDeleteSelected));
assert.equal(diagram.root.findAllByProps({ "aria-label": messages.backToPreviousForm }).length, 0);
await click(messages.cancel);
assert.equal(state.ops, null);
assert.equal(diagram.root.findAllByType("dialog").length, 0);
assert.equal(state.tree.nodes, beforeCancel);
await act(async () => state.openNodeOperation("a", "delete"));
const closeDirect = diagram.root.findAllByType("button").find(b => b.props["aria-label"] === messages.close);
await act(async () => closeDirect.props.onClick());
assert.equal(state.ops, null);
await start("a");
await click(messages.deleteSelected);
await click(messages.cancel);
assert.equal(state.ops, "a");
assert.ok(button(messages.deleteSelected));
assert.equal(state.tree.nodes, beforeCancel);
await quit();

await act(async () => state.setMultiIds(picked("b", "c")));
await start();
await click(messages.deleteSelected);
assert.equal(state.tree.nodes, beforeCancel, "the confirmation panel must not modify data before acceptance");
await click(messages.confirmDeleteSelected);
assert.equal(state.ops, null);
assert.ok(!state.tree.nodes.some(({ id }) => ["b", "x", "c"].includes(id)));
assert.ok(state.tree.nodes.some(({ id }) => id === "a"));
await act(async () => state.undo());
assert.deepEqual(state.tree.nodes, beforeCancel, "one undo restores the confirmed selection and descendants");

// Representation edits from the real group form are one atomic operation.
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
async function changeSelectedRepresentation(ids, level) {
  await act(async () => state.setMultiIds(picked(...ids)));
  await start();
  await click(messages.editSelected);
  const title = diagram.root.findAllByType("label")
    .find(label => label.props.className === "bulk-field-title" && label.children.includes(messages.representation));
  await act(async () => title.findByType("input").props.onChange());
  const menu = diagram.root.findAllByType(FieldMenu).find(node => node.props["aria-label"] === messages.representation);
  await act(async () => menu.props.onValueChange(level));
  await act(async () => diagram.root.findByType("form").props.onSubmit({ preventDefault() {} }));
}
const beforeRepresentation = state.tree.nodes;
await changeSelectedRepresentation(["p", "a"], "item");
assert.equal(state.tree.nodes, beforeRepresentation, "invalid final edge must reject the entire selection");
assert.deepEqual(state.multiIds, picked("p", "a"));
assert.ok(diagram.root.findByProps({role:"alert"}).children.join("").includes(messages.aCategoryCannotBePlacedUnderAn));
await quit();
await changeSelectedRepresentation(["p", "a", "b", "c", "d"], "item");
assert.equal(state.ops, null);
assert.ok(state.tree.nodes.filter(n=>["p","a","b","c","d","x"].includes(n.id)).every(n=>n.kind==="item"));
assert.equal(state.tree.nodes.find(n=>n.id==="dest").kind,"category");
assert.deepEqual(parents(state.tree.nodes, ["a", "b", "x"]), ["p", "p", "b"]);
await act(async () => state.undo());
assert.deepEqual(state.tree.nodes, beforeRepresentation, "a valid conversion of nested categories undoes in one step");

const { default: RichTextField } = await import("../src/shared/ui/RichTextField.tsx");
const oldRich = {text:"Existing",marks:[{start:0,end:8,italic:true}]};
const otherRich = {text:"Existing",marks:[{start:0,end:8,bold:true}]};
const replacement = {text:"New description",marks:[{start:0,end:3,bold:true,color:"#123456"}]};
const richNodes = beforeRepresentation.map(n=>n.id==="a"||n.id==="b"||n.id==="c" ? {
  ...n, description:oldRich.text, descriptionRichText:n.id==="b"?otherRich:oldRich
}:n);
await act(async()=>state.setTree({...state.tree,nodes:richNodes}));
const descTitle = ()=>diagram.root.findAllByType("label").find(label =>
  label.props.className==="bulk-field-title" && label.children.some(child=>typeof child==="string" && child.startsWith(messages.description)));
const richField=()=>diagram.root.findAllByType(RichTextField).find(n=>n.props.label===messages.description);
async function openDescription(ids) {
  await act(async()=>state.setMultiIds(picked(...ids)));
  await start();
  await click(messages.editSelected);
  assert.equal(richField(),undefined,"disabled-by-checkbox field must not mount a text editor");
  await act(async()=>descTitle().findByType("input").props.onChange());
  assert.ok(diagram.root.findAllByType("button").some(n=>n.props.className?.includes("rich-text-expand")),
    "the shared description editor supplies its standard rich-text icon");
}
const submitBulk=()=>act(async()=>diagram.root.findByType("form").props.onSubmit({preventDefault(){}}));
await openDescription(["a"]);
assert.equal(richField().props.value,oldRich.text);
assert.deepEqual(richField().props.doc,oldRich);
await submitBulk();
assert.deepEqual(state.tree.nodes.find(n=>n.id==="a").descriptionRichText,oldRich);
await openDescription(["a","c"]);
assert.equal(richField().props.value,oldRich.text);
assert.deepEqual(richField().props.doc,oldRich);
await act(async()=>richField().props.onChange(replacement.text,replacement));
await submitBulk();
assert.deepEqual(state.tree.nodes.find(n=>n.id==="a").descriptionRichText,replacement);
assert.deepEqual(state.tree.nodes.find(n=>n.id==="c").descriptionRichText,replacement);
assert.deepEqual(state.tree.nodes.find(n=>n.id==="b").descriptionRichText,otherRich);
await act(async()=>state.undo());
await openDescription(["a","b"]);
assert.equal(richField().props.value,"","same text with different formatting counts as mixed");
assert.equal(richField().props.doc,undefined);
await act(async()=>richField().props.onChange(replacement.text,replacement));
await act(async()=>descTitle().findByType("input").props.onChange());
assert.equal(richField(),undefined);
await submitBulk();
assert.deepEqual(state.tree.nodes.find(n=>n.id==="a").descriptionRichText,oldRich);
assert.deepEqual(state.tree.nodes.find(n=>n.id==="b").descriptionRichText,otherRich);
await openDescription(["a","b"]);
await act(async()=>richField().props.onChange(replacement.text,replacement));
await quit();
assert.deepEqual(state.tree.nodes.find(n=>n.id==="a").descriptionRichText,oldRich);
assert.deepEqual(state.tree.nodes.find(n=>n.id==="b").descriptionRichText,otherRich);
await openDescription(["a","b"]);
await act(async()=>richField().props.onChange("",undefined));
await submitBulk();
for(const id of ["a","b"]){
  const n=state.tree.nodes.find(n=>n.id===id);
  assert.equal(n.description,"");assert.equal(n.descriptionRichText,undefined);
}
await act(async()=>state.undo());
await openDescription(["a"]);
const staleTree={...state.tree,version:state.tree.version+1};
await act(async()=>state.setTree(staleTree));
assert.equal(richField().props.disabled,true);
await submitBulk();
assert.equal(state.tree,staleTree,"stale/disabled form cannot apply formatting");
await quit();

await act(async () => diagram.unmount());
console.log("PASS bulk node actions: stable normalized branch groups, preparation safeguards, independent additions/copies, one-step undo, visible/hidden selection, multi-target paste, deduplicated node menu and expansion");
