import { mockMenuDocument, mockOpenPopoverDocument } from "./helpers/ui-controls.mjs";
import { columnSortableDom } from "./helpers/column-sortable-dom.mjs";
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
        fileName,
        compilerOptions: { target: 99, module: 99, jsx: 4 },
      }).outputText;
      return { format: "module", source, shortCircuit: true };
    }
    return next(url, context);
  },
});

import test from "node:test";

mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.requestAnimationFrame = (run) => {
  run();
  return 1;
};
const { AppPromptContext } = await import("../src/shared/ui/AppPrompts.tsx");
const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { DirectEntryProvider, DirectEntryToggle, EntryCell, useDirectEntry } =
  await import("../src/features/tree-editor/components/DirectEntry.tsx");
const {
  blankEntry,
  entryField,
  followingEntry,
  foldBlankEntryLevels,
  indentEntry,
  materializeEntry,
  namePartsAtCaret,
  outdentEntry,
  previewEntryRows,
} = await import("../src/features/tree-editor/direct-entry.ts");
const { useColumnHeaderDrag } =
  await import("../src/features/tree-editor/hooks/useColumnHeaderDrag.ts");
const { flatten, visibleOutline } = await import("../src/domain/trees/model.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const node = (id, parentId, kind = "item", order = 0) => ({
  id,
  parentId,
  kind,
  order,
  name: id,
  props: [],
  description: "",
  image: "",
  color: "#123456",
});
const defs = [{ id: "count", name: "Count", type: "number", children: [], options: [] }];
const cellKeys = ["name", "p:count"];
const parent = node("Parent", null, "category");
const child = node("Child", parent.id);
const tail = node("Tail", null, "category", 1);
const tree = { id: "own-tree", type: "content", nodes: [parent, child, tail] };
const h = React.createElement;

test("writable properties preserve unrelated fields; computed and inapplicable fields stay read-only", () => {
  const count = { ...defs[0], required: true };
  const branch = { id: "meta", name: "Meta", type: "tree", children: [count], options: [] };
  const write = entryField(child, "p:count", [branch]).write("42");
  assert.equal(write.props[0].children[0].value, "42");
  assert.deepEqual(child.props, []);
  assert.equal(entryField(child, "p:count", [{ ...count, defaultMode: "childrenSum" }]), undefined);
  assert.equal(entryField(parent, "p:count", [{ ...count, levelIds: ["item"] }]), undefined);
  assert.equal(entryField(child, "createdAt", defs), undefined);
  assert.equal(blankEntry(tree, parent.id, "draft", child.color).order, 1);
  assert.equal(blankEntry(tree, "missing", "draft", child.color), undefined);
});

test("Enter inserts the first child of a populated branch or a sibling of a childless row", async () => {
  let saved = tree.nodes;
  let acceptRemoval = false;
  const prompts = [];
  function Rows({ rows }) {
    const { rows: projected } = useDirectEntry();
    return projected.flatMap(({ node: n, depth }) =>
      cellKeys.map((key) =>
        h(
          "span",
          { key: n.id + key, "data-depth": depth },
          h(EntryCell, { node: n, column: key, columns: cellKeys, label: key }),
        ),
      ),
    );
  }
  function Harness() {
    const [nodes, set] = useState(tree.nodes);
    const [expanded, setExpanded] = useState(new Set());
    const rows = visibleOutline(nodes, null, expanded);
    const context = {
      tree: { ...tree, nodes },
      canEdit: true,
      busy: false,
      view: "table",
      scope: tail.id,
      displayScope: null,
      visibleRows: rows,
      outlineRows: rows,
      definitions: defs,
      displayLimit: 200,
      canvasRef: { current: null },
      activeType: { color: child.color },
      expanded,
      setExpanded,
      setSelected() {},
      setDisplayLimit() {},
      setError() {},
      $tr: (text) => text,
      commit(next) {
        saved = next;
        set(next);
        return true;
      },
    };
    return h(
      WorkspaceContext.Provider,
      { value: context },
      h(
        AppPromptContext.Provider,
        { value: {
          confirmAction: async (question) => { prompts.push(question); return acceptRemoval; },
          chooseConfirmation: async (question) => { prompts.push(question); return acceptRemoval ? "alternative" : null; },
        } },
        h(DirectEntryProvider, null, h(DirectEntryToggle), h(Rows, { rows })),
      ),
    );
  }
  let view;
  let caret;
  await act(() => {
    view = create(h(Harness), {
      createNodeMock(element) {
        if (
          !["input", "textarea"].includes(element.type) ||
          !("data-entry-editor" in element.props)
        )
          return null;
        return {
          tagName: "INPUT",
          value: element.props.value,
          focus() {},
          setSelectionRange(start, end) {
            caret = [start, end];
          },
          select() {
            assert.fail("editing must not select the whole name");
          },
        };
      },
    });
  });
  const button = (id, key) =>
    view.root
      .findAllByType("button")
      .find((b) => b.props["data-entry-node"] === id && b.props["data-entry-column"] === key);
  const input = () =>
    view.root.findAll(
      (n) => ["input", "textarea"].includes(n.type) && "data-entry-editor" in n.props,
    )[0];
  const press = async (key, extra = {}) => {
    let prevented = false;
    const event = {
      key,
      nativeEvent: {},
      preventDefault() {
        prevented = true;
      },
      stopPropagation() {},
      ...extra,
    };
    await act(() => input().props.onKeyDown(event));
    return prevented;
  };
  const type = (value) => act(() => input().props.onChange({ currentTarget: { value } }));
  await act(() => view.root.findByProps({ "data-direct-entry-toggle": "" }).props.onClick());
  await act(() => button(parent.id, "name").props.onClick());
  assert.deepEqual(caret, [parent.name.length, parent.name.length]);
  assert.equal(await press("ArrowLeft"), false);
  assert.equal(await press("ArrowRight", { shiftKey: true }), false);
  for (const key of ["a", "c", "x", "v", "z"])
    assert.equal(
      await press(key, { ctrlKey: true }),
      false,
      "let the text field handle Ctrl+" + key,
    );

  assert.equal(await press("Backspace"), false);
  assert.equal(await press("Delete"), false);
  await type("Renamed");
  await press("Tab");
  assert.equal(saved[0].name, "Renamed");
  assert.equal(input().props["aria-label"], "p:count");
  await type("12");
  await press("Enter");
  assert.equal(saved[0].props[0].value, "12");
  assert.equal(input().props["aria-label"], "p:count", "property Enter stays in the same column");
  assert.equal(input().props.value, "");
  await type("4");
  await press("Enter");
  assert.equal(saved.find(({ id }) => id === tail.id).props[0].value, "4");
  assert.equal(saved.length, 3, "property Enter never adds an unnamed node");
  await act(() => button(parent.id, "name").props.onClick());
  await press("Enter");
  assert.equal(input().props.value, "", "opens a new row instead of editing the next row");
  assert.equal(input().props["aria-label"], "name");
  assert.equal(input().parent.props.className, "direct-entry-name");
  assert.equal(input().parent.findAllByProps({ className: "icon-button direct-entry-remove" }).length, 1);
  assert.equal(input().parent.parent.parent.props["data-depth"], 1);
  assert.equal(saved.length, 3);
  assert(button(child.id, "name"), "the closed branch opens");
  await press("ArrowDown");
  assert.equal(input().props.value, "Child");
  assert.equal(saved.length, 3, "arrows do not create a row");
  await press("ArrowUp");
  assert.equal(input().props.value, "");
  await press("ArrowDown", { shiftKey: true });
  assert.equal(input().props.value, "", "shift-arrow stays a native text selection");
  await type("First child");
  await press("Enter");
  assert.equal(saved.length, 4);
  assert.equal(saved[3].parentId, parent.id);
  assert.deepEqual(
    flatten(saved).map(({ node }) => node.name),
    ["Renamed", "First child", "Child", "Tail"],
  );
  assert.equal(input().parent.parent.parent.props["data-depth"], 1);
  assert.equal(await press("Backspace"), true);
  assert.equal(input().parent.parent.parent.props["data-depth"], 0);
  assert.equal(await press(" "), true, "Space on a blank name indents the draft");
  assert.equal(input().parent.parent.parent.props["data-depth"], 1);
  assert.equal(await press("Delete"), true);
  assert.equal(input().parent.parent.parent.props["data-depth"], 0);
  assert.equal(await press("Enter"), true);
  assert.equal(input().parent.parent.parent.props["data-depth"], 0, "root stays editable");
  assert.equal(saved.length, 4);
  await press("Escape");

  await act(() => button(tail.id, "name").props.onClick());
  await press("Enter");
  assert.equal(input().parent.parent.parent.props["data-depth"], 0, "an empty category is a leaf too");
  await type("New category");
  await press("Enter");
  assert.equal(saved.length, 5);
  assert.equal(saved[4].parentId, null);
  assert.equal(saved[4].kind, "category");
  assert.deepEqual(
    flatten(saved).map(({ node }) => node.name),
    ["Renamed", "First child", "Child", "Tail", "New category"],
  );
  await type("Commit on leaving");
  await act(() => input().props.onBlur({ relatedTarget: null }));
  assert.equal(saved.length, 6);
  assert.equal(saved[5].name, "Commit on leaving");
  assert.equal(input(), undefined);

  await act(() => button(parent.id, "name").props.onClick());
  await press("Enter");
  await type("Draft to cancel");
  const x = view.root
    .findAllByType("button")
    .find((button) => button.props.title === messages.directEntryRemoveOnly &&
      button.props["aria-label"] === messages.directEntryRemoveOnly);
  await act(() => x.props.onClick({ stopPropagation() {} }));
  assert.equal(saved.length, 6, "discarding the draft does not modify existing nodes");
  assert.equal(saved.find(({ id }) => id === child.id).parentId, parent.id);

  const removeParent = view.root
    .findAllByType("button")
    .find((button) => button.props["aria-label"] === messages.directEntryRemoveOnly + ": Renamed");
  await act(() => removeParent.props.onClick({ stopPropagation() {} }));
  assert.equal(saved.length, 6, "canceling leaves all rows alone");
  assert(prompts.at(-1)?.includes(messages.directEntryRemoveMixedOrderNotice));
  acceptRemoval = true;
  await act(() => removeParent.props.onClick({ stopPropagation() {} }));
  assert.equal(saved.length, 6, "a fallback structural parent preserves the children’s depth");
  assert(!saved.some(({ id }) => id === parent.id));
  const placeholder = saved.find(({ temporaryLevel }) => !!temporaryLevel);
  assert(placeholder);
  assert.equal(saved.find(({ id }) => id === child.id).parentId, placeholder.id);
  assert.equal(saved.find(({ id }) => id === child.id).kind, child.kind);
  // Reopen direct editing while the card drill-down still points at a leaf.
  const toggle = () => view.root.findByProps({ "data-direct-entry-toggle": "" }).props.onClick();
  await act(toggle);
  await act(() => view.root.findAllByType("button").find(({ props }) =>
    props.children === messages.directEntryKeepUnchanged).props.onClick());
  await act(toggle);
  await act(() => button(child.id, "name").props.onClick());
  await press("Enter");
  assert.equal(input().props.value, "", "reopening the editor still shows the new line");
  assert(button(tail.id, "name"), "existing rows outside the remembered scope remain visible");
  await press("Escape");
  assert.equal(saved.length, 6, "a canceled new line does not delete or save any row");
  await act(() => view.unmount());
});

test("column title moves only within its region and uses RTL-aware keys", async () => {
  const moved = [];
  let drag;
  const { slot } = columnSortableDom();
  const table = {
    querySelectorAll: () => ["a", "b", "c"].map((key, i) => slot({ columnKey: key }, {
      left: (2 - i) * 100, right: (3 - i) * 100, width: 100, top: 0, bottom: 40, height: 40,
    })),
  };
  const button = { setPointerCapture() {} };
  function Harness() {
    drag = useColumnHeaderDrag({ current: table }, ["a", "b", "c"], ["a"], "rtl", (...args) =>
      moved.push(args),
    );
    return null;
  }
  let view;
  await act(() => {
    view = create(h(Harness));
  });
  const e = {
    pointerId: 7,
    button: 0,
    isPrimary: true,
    currentTarget: button,
    clientX: 110,
    clientY: 10,
    preventDefault() {}, stopPropagation() {},
  };
  await act(() => drag.grip("b").onPointerDown(e));
  await act(() => drag.grip("b").onPointerMove({ ...e, clientX: 10 }));
  assert.equal(drag.target, "c");
  await act(() => drag.grip("b").onPointerUp({ ...e, clientX: 10 }));
  assert.deepEqual(moved, [["b", "c"]]);
  await act(() =>
    drag.grip("c").onKeyDown({ key: "ArrowRight", preventDefault() {}, stopPropagation() {} }),
  );
  assert.deepEqual(moved.at(-1), ["c", "b"]);
  await act(() => {
    drag.grip("b").onPointerDown(e);
    drag.grip("b").onPointerMove({ ...e, clientX: 210 });
    drag.grip("b").onPointerUp({ ...e, clientX: 210 });
  });
  assert.equal(moved.length, 2);
  await act(() => view.unmount());
});

test("outdenting a blank line keeps preorder and only changes following parent links on commit", () => {
  const branch = node("Branch", null, "category");
  const a = node("A", branch.id);
  const b = node("B", branch.id, "item", 1);
  const childOfB = node("B-child", b.id);
  const tail = node("Tail", null, "category", 1);
  const nodes = [branch, a, b, childOfB, tail];
  const tree = { nodes };
  const draft = {
    node: blankEntry(tree, branch.id, "draft", a.color),
    parentId: branch.id,
    afterId: a.id,
  };
  const next = outdentEntry(tree, draft);
  assert.equal(next.node.parentId, null);
  const opened = new Set([branch.id, b.id]);
  const rows = visibleOutline(nodes, null, opened);
  const preview = previewEntryRows(rows, nodes, opened, next);
  assert.deepEqual(
    preview.map(({ node }) => node.id),
    ["Branch", "A", "draft", "B", "B-child", "Tail"],
  );
  assert.equal(preview[2].depth, 0);
  assert.equal(b.parentId, branch.id, "the preview has not moved a stored row");
  const updated = materializeEntry(nodes, { ...next, node: { ...next.node, name: "Section" } });
  assert.deepEqual(
    flatten(updated).map(({ node }) => node.id),
    preview.map(({ node }) => node.id),
  );
  assert.equal(updated.find(({ id }) => id === a.id).parentId, branch.id);
  assert.equal(updated.find(({ id }) => id === b.id).parentId, "draft");
  assert.equal(updated.find(({ id }) => id === childOfB.id).parentId, b.id);
});

test("first child goes before existing categories rather than defaulting to an item", () => {
  const group = node("group", parent.id, "category");
  const nodes = [parent, child, group, tail];
  const draft = followingEntry({ ...tree, nodes }, parent, "draft", child.color);
  assert.equal(draft.node.kind, "category");
  assert.deepEqual(
    flatten(materializeEntry(nodes, draft)).map(({ node }) => node.id),
    [parent.id, "draft", group.id, child.id, tail.id],
  );
  assert.equal(followingEntry(tree, child, "sibling", child.color).afterId, child.id);
});

test("an empty draft reaches depth zero even if a repeated outdent crosses mixed node kinds", () => {
  const sub = node("sub", parent.id, "category");
  const trailingCategory = node("trailing-category", parent.id, "category", 1);
  const oldItem = node("old-item", sub.id);
  const nodes = [parent, sub, oldItem, trailingCategory, tail];
  const nested = followingEntry({ ...tree, nodes }, sub, "draft", child.color);
  const one = outdentEntry({ ...tree, nodes }, nested);
  assert.equal(one.node.parentId, parent.id);
  const zero = outdentEntry({ ...tree, nodes }, one);
  assert.equal(zero.node.parentId, null);
  const saved = materializeEntry(nodes, zero);
  assert.equal(saved.find(({ id }) => id === trailingCategory.id).parentId, zero.node.id);
  assert.equal(saved.find(({ id }) => id === oldItem.id).parentId, zero.gaps[0].node.id);
  assert.equal(flatten(saved).find(({ node }) => node.id === oldItem.id).depth, 2);
  assert.deepEqual(flatten(saved).filter(({ node }) => nodes.includes(node) || nodes.some(({ id }) => id === node.id)).map(({ node }) => node.id),
    flatten(nodes).map(({ node }) => node.id));
  assert.equal(indentEntry({ ...tree, nodes }, zero), one);
  assert.equal(indentEntry({ ...tree, nodes }, one), nested);
});

test("single-node removal is reversible through the editor history", async () => {
  const { useTreeEditor } = await import("../src/features/tree-editor/hooks/useTreeEditor.ts");
  const { deleteNodePromotingChildren } = await import("../src/domain/trees/delete-selection.ts");
  const initial = { ...tree, owner: "qa", nodes: [parent, child] };
  let editor, renderer;
  function Probe() {
    editor = useTreeEditor({ id: "qa" }, assert.fail, undefined, () => initial);
    return null;
  }
  await act(() => { renderer = create(React.createElement(Probe)); });
  await act(() => {
    assert(editor.commit(deleteNodePromotingChildren(initial.nodes, parent.id)));
  });
  assert.deepEqual(editor.tree.nodes.map(n => [n.id, n.parentId]), [[child.id, null]]);
  await act(() => editor.undo());
  assert.deepEqual(editor.tree.nodes, initial.nodes);
  await act(() => renderer.unmount());
});

test("repeated outdent inserts only missing levels, preserving stored descendants and their slot", async () => {
  const { missingDraftName, updateDraftNode } = await import("../src/features/tree-editor/direct-entry.ts");
  const a = node("A", null, "category");
  const b = node("B", a.id, "category");
  const c = node("C", b.id, "category");
  const d = node("D", c.id, "item");
  const e = node("E", d.id, "item");
  const nodes = [a, b, c, d, e];
  const t = { ...tree, nodes };
  const draft = followingEntry(t, c, "draft", child.color);
  const once = outdentEntry(t, draft);
  const twice = outdentEntry(t, once);
  const thrice = outdentEntry(t, twice);
  assert.equal(once.gaps, undefined);
  assert.equal(twice.gaps.length, 1);
  assert.equal(thrice.gaps.length, 2);
  assert.deepEqual(indentEntry(t, thrice).gaps.map(({ node }) => node.id), twice.gaps.map(({ node }) => node.id));
  assert.equal(indentEntry(t, twice).gaps, undefined);
  const opened = new Set(nodes.map(({ id }) => id));
  const preview = previewEntryRows(visibleOutline(nodes, null, opened), nodes, opened, thrice);
  const temporary = preview.filter(({ draft }) => draft);
  assert.deepEqual(temporary.map(({ depth }) => depth), [0, 1, 2]);
  assert.equal(preview.find(({ node }) => node.id === d.id).depth, 3);
  assert.equal(preview.find(({ node }) => node.id === e.id).depth, 4);
  assert.equal(missingDraftName(thrice).id, "draft");
  let ready = thrice;
  for (const [i, { node }] of temporary.entries())
    ready = updateDraftNode(ready, { ...node, name: "Named " + i });
  assert.equal(missingDraftName(ready), undefined);
  const saved = materializeEntry(nodes, ready);
  assert.equal(saved.find(({ id }) => id === d.id).parentId, temporary[2].node.id);
  assert.equal(saved.find(({ id }) => id === e.id).parentId, d.id);
  assert.deepEqual(flatten(saved).map(({ depth }) => depth), preview.map(({ depth }) => depth));
  assert.equal(nodes.find(({ id }) => id === d.id).parentId, c.id, "preview never writes to the original tree");
});

test("temporary rows stay editable until committing with Enter or closing the editor", async () => {
  const a = node("A", null, "category");
  const b = node("B", a.id, "category");
  const c = node("C", b.id);
  const fixture = [a, b, c];
  const commits = [], errors = [];
  const guard = { current: null };
  let api, setHarnessExpanded;
  function Rows() {
    api = useDirectEntry();
    return api.rows.map(({ node: n }) => h(EntryCell, { key: n.id, node: n, column: "name", columns: ["name"], label: "name" }));
  }
  function Harness() {
    const [nodes, set] = useState(fixture);
    const [expanded, setExpanded] = useState(new Set([a.id, b.id]));
    setHarnessExpanded = setExpanded;
    const rows = visibleOutline(nodes, null, expanded);
    return h(WorkspaceContext.Provider, { value: {
      tree: { ...tree, nodes }, view: "tree", canEdit: true, busy: false,
      scope: c.id, displayScope: null,
      outlineRows: rows, visibleRows: rows, definitions: [], displayLimit: 200,
      expanded, setExpanded, canvasRef: { current: null }, directEntryLeaveGuard: guard,
      activeType: { color: a.color }, $tr: (text) => text,
      setSelected() {}, setDisplayLimit() {}, setError: (error) => errors.push(error),
      commit(next) { commits.push(next); set(next); return true; },
    } }, h(AppPromptContext.Provider, { value: { confirmAction: async () => true } },
      h(DirectEntryProvider, null, h(DirectEntryToggle), h(Rows))));
  }
  let renderer;
  await act(() => { renderer = create(h(Harness)); });
  const button = (id) => renderer.root.findAllByType("button").find((e) => e.props["data-entry-node"] === id);
  const input = () => renderer.root.findByType("textarea");
  const key = (key) => act(() => input().props.onKeyDown({
    key, nativeEvent: {}, preventDefault() {}, stopPropagation() {},
  }));
  const type = (value) => act(() => input().props.onChange({ currentTarget: { value } }));
  await act(() => api.toggle());
  await act(() => button(b.id).props.onClick());
  await key("Enter"); await key("Backspace"); await key("Backspace");
  assert.equal(api.pending.gaps.length, 1);
  const blankRoot = api.pending.node.id;
  const nestedBlank = api.pending.gaps[0].node.id;
  assert(api.blankBranches.has(blankRoot));
  const gapRemove = renderer.root.findAllByType("button").find((el) =>
    el.props["data-entry-remove"] === nestedBlank);
  assert(gapRemove && !gapRemove.props.disabled, "a generated bridge can be deleted like any other row");
  assert(api.rows.some(({ node }) => node.id === c.id));

  await act(() => api.toggleBlankBranch(blankRoot));
  assert(!api.rows.some(({ node }) => node.id === nestedBlank));
  assert(api.rows.some(({ node }) => node.id === c.id));
  await act(() => api.toggleBlankBranch(blankRoot));
  assert(api.rows.some(({ node }) => node.id === nestedBlank));
  assert.equal(commits.length, 0);
  await act(() => { assert.equal(guard.current(), false); });
  assert.equal(api.active, true);
  assert.equal(errors.at(-1), messages.directEntryCompleteBeforeLeaving);
  await key(" ");
  assert.equal(api.pending.gaps, undefined, "restoring the level removes the empty bridge");
  assert.equal(guard.current("check"), true);
  await key("Backspace");
  await type("New root");
  await key("Enter");
  assert.equal(input().props["aria-label"], messages.directEntryGapName);
  assert.equal(commits.length, 0);
  const formerGap = api.pending.gaps[0].node.id;
  await key("Backspace");
  assert.equal(api.pending.gaps.length, 2, "outdenting a temporary node creates a replacement level");
  const raised = api.rows.find(({ node }) => node.id === formerGap);
  assert.equal(raised.depth, 0);
  await key(" ");
  assert.equal(api.pending.gaps.length, 1, "Space reverses the temporary outdent");
  assert.equal(api.rows.find(({ node }) => node.id === formerGap).depth, 1);
  await key("Backspace");
  await type("Raised");
  await key("Enter");
  assert.equal(input().props["aria-label"], messages.directEntryGapName, "Enter advances to the following required blank");
  await type("New level");
  await key("Enter");
  assert.equal(commits.length, 1);
  assert.equal(input().props.value, "", "Enter after the last required name starts a fresh blank");
  const saved = commits[0];
  const root = saved.find((n) => n.name === "New root");
  const level = saved.find((n) => n.name === "New level");
  const raisedNode = saved.find((n) => n.name === "Raised");
  assert.equal(root.parentId, null);
  assert.equal(raisedNode.parentId, null);
  assert.equal(level.parentId, raisedNode.id);
  assert.equal(saved.find((n) => n.id === c.id).parentId, level.id);
  assert.equal(guard.current("check"), true);
  await act(() => api.toggle());
  assert.equal(api.active, false);
  assert.equal(commits.length, 1, "an empty leaf draft does not dirty the tree");

  await act(() => api.toggle());
  await act(() => button(level.id).props.onClick());
  await key("Enter"); await key("Backspace"); await key("Backspace");
  assert.equal(api.pending.gaps.length, 1);
  await type("Keep this row");
  await act(() => api.toggle());
  assert.equal(api.decidingGaps, true, "the exit asks what to do with unnamed helpers");
  assert.equal(commits.length, 1, "opening the prompt does not save");
  await act(() => api.resolveGaps());
  assert.equal(api.decidingGaps, false);
  assert.equal(api.active, true, "cancel returns to the editor");
  await act(() => api.toggle());
  const drop = renderer.root.findAllByType("button").find((el) => el.props.children === messages.directEntryDropTemporary);
  assert(drop, "the dialog exposes a separate remove action");
  await act(() => drop.props.onClick());
  assert.equal(api.active, false, "closing does not require placeholder names");
  assert.equal(commits.length, 2, "cleaning and retaining the named row is one undoable edit");
  const kept = commits[1].find((n) => n.name === "Keep this row");
  assert.equal(commits[1].find((n) => n.id === c.id).parentId, kept.id);
  assert(commits[1].every((n) => n.name.trim()));

  await act(() => api.toggle());
  await act(() => button(root.id).props.onClick());
  await key("Enter");
  const blankOne = api.pending.node.id;
  await act(() => button(kept.id).props.onClick());
  await type("Edited elsewhere");
  await key("Enter");
  const blankTwo = api.editing.id;
  assert.notEqual(blankOne, blankTwo);
  assert(api.rows.some(({ node }) => node.id === blankOne && node.name === ""));
  assert(api.rows.some(({ node }) => node.id === blankTwo && node.name === ""));
  assert.equal(commits.at(-1).find(({ id }) => id === kept.id).name, "Edited elsewhere");
  await type("New row in other branch");
  await key("Enter");
  assert(api.rows.some(({ node }) => node.id === blankOne && node.name === ""));
  assert(api.rows.some(({ node }) => node.id === blankTwo && node.name === "New row in other branch"));
  await act(() => api.toggle());
  assert(!api.active);
  assert(commits.at(-1).some(({ id, name }) => id === blankTwo && name === "New row in other branch"));
  assert(!commits.at(-1).some(({ id }) => id === blankOne));

  await act(() => api.toggle());
  await act(() => button(raisedNode.id).props.onClick());
  await key("Enter"); await key("Backspace"); await key("Backspace");
  const pendingId = api.pending.node.id;
  await act(() => setHarnessExpanded((previous) => new Set([...previous].filter((id) => id !== raisedNode.id))));
  assert(api.rows.some(({ node }) => node.id === raisedNode.id));
  await act(() => setHarnessExpanded((previous) => new Set([...previous, raisedNode.id])));
  assert(api.rows.some(({ node }) => node.id === pendingId));
  const removable = api.rows.find(({ node }) => node.id === root.id).node;
  await act(() => api.removeRow(removable));
  assert(!commits.at(-1).some(({ id }) => id === removable.id), "remove a real node with pending rows");
  assert(api.rows.some(({ node }) => node.id === pendingId), "the other draft was not discarded");
  await act(() => button(kept.id).props.onClick());
  await key("Enter");
  const leafId = api.editing.id;
  const emptyLeaf = api.rows.find(({ node }) => node.id === leafId).node;
  assert(!api.draftParents.has(leafId));
  await act(() => api.removeRow(emptyLeaf));
  assert(!api.rows.some(({ node }) => node.id === leafId));
  const bridge = api.rows.find(({ node }) => node.id === pendingId).node;
  await act(() => api.removeRow(bridge));
  assert(!api.rows.some(({ node }) => node.id === pendingId), "the bridge and its empty levels can be removed");
  assert(api.rows.some(({ node }) => node.id === c.id), "a populated descendant is still present");
  await act(() => api.toggle());
  assert.equal(api.active, false);
  assert(commits.at(-1).some(({ id }) => id === c.id), "removing a temporary parent preserves descendants");


  // The actual key handler must leave Space in text alone away from the start.
  await act(() => api.toggle());
  await act(() => button(c.id).props.onClick());
  const namedKey = async (name, start, end = start) => {
    let intercepted = false;
    await act(() => input().props.onKeyDown({
      key: name, nativeEvent: {}, currentTarget: { selectionStart: start, selectionEnd: end },
      preventDefault() { intercepted = true; }, stopPropagation() {},
    }));
    return intercepted;
  };
  assert.equal(await namedKey(" ", 1), false);
  assert.equal(await namedKey("Backspace", 0, 1), false);
  assert.equal(await namedKey("Backspace", 0), true);
  assert.equal(commits.at(-1).find(({ id }) => id === c.id).parentId, null);
  assert.equal(api.editing.id, c.id);
  assert.equal(api.editing.value, c.name);
  assert.equal(await namedKey(" ", 0), true);
  assert.equal(commits.at(-1).find(({ id }) => id === c.id).parentId, kept.id);
  await act(() => renderer.unmount());
  await act(() => { renderer = create(h(Harness)); });
  await act(() => api.toggle());
  await act(() => button(b.id).props.onClick());
  await key("Enter"); await key("Backspace"); await key("Backspace");
  const helperId = api.pending.gaps[0].node.id;
  await type("Kept outline row");
  await act(() => api.toggle());
  const unchanged = renderer.root.findAllByType("button").find((el) => el.props.children === messages.directEntryKeepUnchanged);
  assert(unchanged, "the prompt exposes an independent third decision");
  await act(() => unchanged.props.onClick());
  assert.equal(api.active, false);
  assert.equal(commits.at(-1).find(({ id }) => id === helperId).temporaryLevel, 1);
  assert.equal(commits.at(-1).find(({ id }) => id === c.id).parentId, helperId);
  await act(() => api.toggle());
  await act(() => api.toggle());
  assert.equal(api.decidingGaps, true, "saved temporary nodes are included when the editor is reopened");
  await act(() => api.resolveGaps("keep"));
  assert.equal(api.active, false);
  assert.equal(commits.at(-1).find(({ id }) => id === helperId).temporaryLevel, undefined);
  assert.equal(commits.at(-1).find(({ id }) => id === c.id).parentId, helperId);
  await act(() => renderer.unmount());
});


test("dropping empty temporary levels selects the nearest ancestor compatible with each relationship", async () => {
  const { collapseBlankEntryRows, unnamedDraftWithContent } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const { validateNodeRelations } = await import("../src/domain/trees/node-relations.ts");
  const outer = { ...node("outer", null, "category"), allowedChildRelationTypeIds: ["linked"] };
  const existing = { ...node("linked child", outer.id), relationTypeId: "linked" };
  const span = node("ordinary child", outer.id);
  const descendant = node("descendant", span.id);
  const kept = { ...node("named row", outer.id, "category"), allowedChildRelationTypeIds: [] };
  const blank1 = { ...node("blank1", kept.id, "category"), name: "" };
  const blank2 = { ...node("blank2", blank1.id, "category"), name: " " };
  const relationTypes = [{ id: "linked", label: "Linked" }];
  const tree = { nodes: [outer, existing, span, descendant], relationTypes };
  const draft = { parentId: outer.id, afterId: null, node: kept, adoptIds: [blank1.id], gaps: [
    { node: blank1, adoptIds: [blank2.id] },
    { node: blank2, adoptIds: [existing.id, span.id] },
  ] };
  const result = collapseBlankEntryRows(tree, draft);
  assert.equal(result.some((node) => [blank1.id, blank2.id].includes(node.id)), false);
  assert.equal(result.find((node) => node.id === existing.id).parentId, outer.id, "skip the closest ancestor that rejects the existing relation");
  assert.equal(result.find((node) => node.id === span.id).parentId, kept.id, "choose the closest ancestor if it accepts this node");
  assert.equal(result.find((node) => node.id === descendant.id).parentId, span.id);
  validateNodeRelations(result, relationTypes);
  assert.equal(unnamedDraftWithContent(draft), undefined);
  const pendingText = { ...draft, gaps: [{ node: { ...blank1, description: "Keep my notes" }, adoptIds: [] }] };
  assert.equal(unnamedDraftWithContent(pendingText).id, blank1.id);
});


test("folding empty draft levels keeps named descendants, order and stored rows", () => {
  const root = { ...node("draft", null), name: "" };
  const blank = { ...node("gap", root.id), name: "" };
  const inner = { ...node("nested-gap", blank.id), name: "" };
  const named = node("Named", inner.id);
  const withData = { ...node("With data", blank.id), name: "", description: "Don't hide these notes" };
  const outside = node("Outside", null);
  const rows = [
    { node: root, draft: true, depth: 0 },
    { node: blank, draft: true, depth: 1 },
    { node: inner, draft: true, depth: 2 },
    { node: named, depth: 3 },
    { node: withData, draft: true, depth: 2 },
    { node: outside, depth: 0 },
  ];
  const folded = foldBlankEntryLevels(rows, new Set([root.id]));
  assert.deepEqual(folded.map(({ node, depth }) => [node.id, depth]), [
    ["draft", 0], ["Named", 1], ["With data", 1], ["Outside", 0],
  ]);
  assert.equal(named.parentId, inner.id, "folding never edits the draft or saved nodes");
  assert.equal(foldBlankEntryLevels(rows, new Set()), rows);
});

test("flat outdent preserves hidden descendants, neighboring branches, and a later text edit", async () => {
  const { collapseBlankEntryRows } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const branch = node("Branch", null, "category");
  const active = node("Active", branch.id);
  const hidden = node("Hidden", active.id);
  const unrelated = node("Unrelated", null, "category", 900);
  const unrelatedChild = node("Unrelated child", unrelated.id, "item", 91);
  const fixture = [branch, active, hidden, unrelated, unrelatedChild];
  const base = { ...tree, nodes: fixture };
  const draft = followingEntry(base, branch, "empty-line", branch.color);
  const raised = outdentEntry(base, draft);
  const edited = { ...unrelatedChild, name: "Edited while draft open" };
  const latest = { ...base, nodes: fixture.map((row) => row === unrelatedChild ? edited : row) };
  const projected = materializeEntry(latest.nodes, raised);
  assert.deepEqual(flatten(projected).map(({ node, depth }) => [node.id, depth]), [
    ["Branch", 0], ["empty-line", 0], ["Active", 1], ["Hidden", 2],
    ["Unrelated", 0], ["Unrelated child", 1],
  ]);
  assert.equal(projected.find(({ id }) => id === unrelatedChild.id), edited);
  assert.equal(projected.find(({ id }) => id === hidden.id), hidden);
  const saved = collapseBlankEntryRows(latest, raised);
  assert(!saved.some(({ id }) => id === draft.node.id));
  assert.equal(saved.find(({ id }) => id === hidden.id).parentId, active.id);
  assert.equal(saved.find(({ id }) => id === unrelatedChild.id), edited);
  assert.equal(fixture[1].parentId, branch.id);
});

test("flat structural draft does not let a neighboring branch adopt hidden rows", () => {
  const a = node("A", null, "category", 0);
  const b = node("B", a.id, "category", 0);
  const carried = node("Carried", b.id);
  const c = node("C", null, "category", 1);
  const cChild = node("C-child", c.id);
  const fixture = [a, b, carried, c, cChild];
  const base = { ...tree, nodes: fixture };
  const line = followingEntry(base, b, "placeholder", b.color);
  const zero = outdentEntry(base, outdentEntry(base, line));
  const result = materializeEntry(fixture, zero);
  assert.deepEqual(flatten(result).filter(({ node }) => fixture.some(({ id }) => id === node.id)).map(({ node }) => node.id),
    ["A", "B", "Carried", "C", "C-child"]);
  assert.equal(result.find(({ id }) => id === cChild.id), cChild);
  assert.equal(result.find(({ id }) => id === c.id).parentId, null);
});

test("indent an independent second blank while keeping the first blank and other branches", async () => {
  const { appendEntryDraft, indentTemporaryEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const a = node("A", null, "category");
  const b = node("B", a.id);
  const c = node("C", null, "category", 1);
  const fixture = [a, b, c];
  const base = { ...tree, nodes: fixture };
  const first = followingEntry(base, a, "one", a.color);
  const second = followingEntry(base, b, "two", a.color);
  const draft = appendEntryDraft(base, first, second);
  const indented = indentTemporaryEntry(base, draft, "two");
  assert(indented);
  const projection = materializeEntry(fixture, indented);
  assert.equal(projection.find(({ id }) => id === "one").parentId, a.id);
  assert.equal(projection.find(({ id }) => id === "two").parentId, b.id);
  assert.equal(projection.find(({ id }) => id === c.id), c);
});

test("level shortcuts require a collapsed caret at the start; named branches keep their children", async () => {
  const { moveNamedEntry, startsNameForLevelMove } = await import("../src/features/tree-editor/direct-entry.ts");
  assert(startsNameForLevelMove("Named", 0, 0));
  assert(!startsNameForLevelMove("Named", 1, 1));
  assert(!startsNameForLevelMove("Named", 0, 4));
  const group = node("Group", null, "category");
  const a = node("A", group.id, "item", 0);
  const aChild = node("Child of A", a.id);
  const b = node("B", group.id, "item", 1);
  const bChild = node("Child of B", b.id);
  const nodes = [group, a, aChild, b, bChild];
  const indented = moveNamedEntry({ ...tree, nodes }, b, true, null);
  assert.equal(indented.find(({ id }) => id === b.id).parentId, a.id);
  assert.equal(indented.find(({ id }) => id === bChild.id), bChild);
  assert.equal(indented.find(({ id }) => id === aChild.id).parentId, a.id);
  const merged = moveNamedEntry({ ...tree, nodes }, a, false, null);
  assert.deepEqual(flatten(merged).map(({ node, depth }) => [node.id, depth]), [
    [group.id, 0], [a.id, 0], [aChild.id, 1], [b.id, 1], [bChild.id, 2],
  ]);
  assert.equal(merged.find(({ id }) => id === b.id).parentId, a.id);
  assert.equal(merged.find(({ id }) => id === bChild.id), bChild);
  assert.equal(merged.find(({ id }) => id === aChild.id).parentId, a.id);
  const raised = moveNamedEntry({ ...tree, nodes }, b, false, null);
  assert.equal(raised.find(({ id }) => id === b.id).parentId, null);
  assert.equal(raised.find(({ id }) => id === bChild.id), bChild);
  assert.equal(raised.find(({ id }) => id === a.id).parentId, group.id);
  assert.deepEqual(flatten(raised).map(({ node }) => node.id), flatten(nodes).map(({ node }) => node.id));
});

test("discard unused helper chains immediately but leave independent blank rows alone", async () => {
  const { pruneEntryGaps } = await import("../src/features/tree-editor/direct-entry.ts");
  const owner = { ...node("owner", null, "category"), name: "" };
  const helper = { ...node("helper", owner.id, "category"), name: "" };
  const inner = { ...node("inner", helper.id, "category"), name: "" };
  const independent = { ...node("independent", null, "category"), name: "" };
  const populated = node("real row", inner.id);
  const draft = { node: owner, gapOwners: new Map([[helper.id, owner.id], [inner.id, owner.id]]),
    gaps: [{ node: helper }, { node: inner }, { node: independent, independent: true }] };
  const full = [owner, helper, inner, independent, populated];
  assert.equal(pruneEntryGaps({ ...tree, nodes: [] }, full, draft), full);
  const noChild = pruneEntryGaps({ ...tree, nodes: [] }, full.slice(0, -1), draft);
  assert.deepEqual(noChild.map(({ id }) => id), [owner.id, independent.id]);
  const noOwner = full.filter(({ id }) => id !== owner.id)
    .map((row) => row.id === helper.id ? { ...row, parentId: null } : row);
  const blocked = pruneEntryGaps({ ...tree, nodes: [] }, noOwner, draft);
  assert(blocked.some(({ id }) => id === helper.id), "do not move a populated row across a neighbor");
  const stable = noOwner.map((row) => row.id === independent.id ? { ...row, order: -1 } : row);
  const after = pruneEntryGaps({ ...tree, nodes: [] }, stable, draft);
  assert.deepEqual(after.map(({ id }) => id), [independent.id, populated.id]);
  assert.equal(after.find(({ id }) => id === populated.id).parentId, null);
});

test("indent takes over its helper after other draft rows have been added", async () => {
  const { replaceOwnedEntryGap, rebaseEntryDraft, materializeEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const origin = node("original parent", null, "category");
  const owner = { ...node("owner", null, "category"), order: 1 };
  const helper = { ...node("helper", owner.id, "category"), name: "" };
  const real = node("real row", helper.id);
  const other = { ...node("other blank", null, "category"), name: "", order: 2 };
  const preview = [origin, owner, helper, real, other];
  const draft = { node: owner, gapOwners: new Map([[helper.id, owner.id]]),
    gaps: [{ node: helper, adoptIds: [] }, { node: other, adoptIds: [], independent: true }] };
  const result = replaceOwnedEntryGap({ ...tree, nodes: [] }, preview, draft, owner);
  assert.equal(result.find(({ id }) => id === owner.id).parentId, origin.id);
  assert.equal(result.find(({ id }) => id === real.id).parentId, owner.id);
  assert(!result.some(({ id }) => id === helper.id));
  const rebased = rebaseEntryDraft([], result, draft);
  assert(!rebased.gapOwners.has(helper.id));
  assert(materializeEntry([], rebased).some(({ id }) => id === other.id));
});

test("keeping helpers names only unnamed generated levels and preserves their real children", async () => {
  const { entryGapNumbers, nameEntryGaps, collapseBlankEntryRows } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const { materializeEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const owner = node("owner", null, "category");
  const helper = { ...node("helper", owner.id, "category"), name: "", description: "keep these notes" };
  const named = { ...node("named-helper", helper.id, "category"), name: "My label" };
  const real = node("real row", named.id);
  const blank = { ...node("independent", named.id), name: "" };
  const context = { ...tree, nodes: [real] };
  const draft = { node: owner, afterId: null, gaps: [
    { node: helper, adoptIds: [] }, { node: named, adoptIds: [] }, { node: blank, adoptIds: [], independent: true },
  ] };
  assert.deepEqual([...entryGapNumbers(materializeEntry(context.nodes, draft), draft)], [[helper.id, 1], [named.id, 2]]);
  const kept = nameEntryGaps(context, draft, (number) => "Permanent node " + number);
  const result = collapseBlankEntryRows(context, kept);
  assert.equal(result.find(({ id }) => id === helper.id).name, "Permanent node 1");
  assert.equal(result.find(({ id }) => id === helper.id).description, helper.description);
  assert.equal(result.find(({ id }) => id === named.id).name, named.name);
  assert.equal(result.find(({ id }) => id === real.id).parentId, named.id);
  assert(!result.some(({ id }) => id === blank.id));
});

test("saved helper marker round-trips independently of the name and stays hidden until requested", async () => {
  const { entryField } = await import("../src/features/tree-editor/direct-entry.ts");
  const { validateNodes } = await import("../src/domain/trees/model.ts");
  const { normalizeColumns } = await import("../src/features/tree-editor/table-columns.ts");
  const { presentationMetadataColumns, temporaryLevelColumn } = await import("../src/domain/trees/presentation-columns.ts");
  const helper = { ...node("example", null, "category"), temporaryLevel: 2 };
  const existing = validateNodes(JSON.parse(JSON.stringify([helper])))[0];
  assert.equal(existing.temporaryLevel, 2);
  assert.equal(entryField(existing, "name", []).write(existing.name).temporaryLevel, 2);
  assert.equal(entryField(existing, "description", []).write("Note").temporaryLevel, 2);
  assert.equal(entryField(existing, "name", []).write("New name").temporaryLevel, undefined);
  const fields = presentationMetadataColumns({
    meta: false, showShortcutOriginal: false, translate: (key) => key,
    relationLabels: new Map(), typeIds: [], typeNames: new Map(), originalName: () => "",
  });
  const col = fields.byKey.get(temporaryLevelColumn);
  assert.equal(col.filterValue(existing), "temporary");
  assert.equal(col.filterValue({ ...existing, temporaryLevel: undefined }), "permanent");
  const keys = ["name", temporaryLevelColumn];
  const migrated = normalizeColumns({ freeOrder: ["name"], auditVisibilityVersion: 1 }, keys, [], [temporaryLevelColumn]);
  assert(migrated.hidden.includes(temporaryLevelColumn));
  const shown = normalizeColumns({ ...migrated, hidden: [] }, keys, [], [temporaryLevelColumn]);
  assert(!shown.hidden.includes(temporaryLevelColumn));
});

test("inline indent can propose a level change without jumping or mutating rows", async () => {
  const { moveNamedEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const source = [
    { ...parent, id: "it", parentId: null, kind: "item", order: 0, preserveSiblingOrder: true },
    { ...parent, id: "cat", parentId: null, kind: "category", order: 1, preserveSiblingOrder: true },
    { ...parent, id: "kid", parentId: "cat", kind: "category", order: 0 },
  ];
  const tree = { nodes: source };
  const proposal = moveNamedEntry(tree, source[1], true, null, true);
  assert.equal(moveNamedEntry(tree, source[1], true, null), undefined);
  assert.deepEqual(flatten(proposal).map(({node,depth})=>[node.id,node.kind,depth]),
    [["it","item",0],["cat","item",1],["kid","item",2]]);
  assert.equal(source[1].kind, "category");
  const quizCategory = {...source[1], quizPassMinimum:2};
  assert.throws(() => moveNamedEntry({nodes:[source[0],quizCategory,source[2]]}, quizCategory, true, null, true));
});

test("outdent adopts only the following siblings and checks any new relationship", async () => {
  const { moveNamedEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const root = node("root", null, "category");
  const before = node("before", root.id, "category");
  const a = { ...node("a", root.id, "item", 1), preserveSiblingOrder: true };
  const b = { ...node("b", root.id, "category", 2), preserveSiblingOrder: true };
  const nested = node("nested", b.id);
  const outside = node("outside", null, "category", 1);
  const nodes = [root, before, a, b, nested, outside];
  assert.equal(moveNamedEntry({ nodes }, a, false, null), undefined, "category cannot be adopted unchanged");
  const next = moveNamedEntry({ nodes }, a, false, null, true);
  assert.deepEqual(flatten(next).map(({ node, depth }) => [node.id, depth, node.kind]), [
    ["root", 0, "category"], ["before", 1, "category"], ["a", 0, "item"],
    ["b", 1, "item"], ["nested", 2, "item"], ["outside", 0, "category"],
  ]);
  assert.equal(next.find(({ id }) => id === b.id).parentId, a.id);
  assert.equal(nested, next.find(({ id }) => id === nested.id));
  const blocked = { ...a, allowedChildRelationTypeIds: [] };
  const linked = { ...b, relationTypeId: "contains" };
  assert.equal(moveNamedEntry({ nodes: [root, before, blocked, linked, nested, outside] },
    blocked, false, null, true), undefined);
  assert.equal(moveNamedEntry({ nodes }, a, false, root.id, true), undefined, "cannot leave open scope");
});

test("fullscreen keeps edit and selection controls visible when disabled", async (t) => {
  const priorDocument = globalThis.document;
  globalThis.document = {addEventListener() {}, removeEventListener() {}};
  t.after(() => {
    if (priorDocument) globalThis.document = priorDocument;
    else delete globalThis.document;
  });
  const {default: CanvasActions} =
    await import("../src/features/tree-editor/components/toolbar/CanvasActions.tsx");
  let changes = 0;
  let renderer,profileStore;
  const {TransientSettings,useSettings}=await import("../src/features/preferences/settings-store.tsx");
  const {defaultInterfaceProfiles,changeInterfaceFeature,interfaceProfileKey}=await import("../src/shared/preferences/interface-profiles.ts");
  function ProfileProbe(){profileStore=useSettings();return null;}
  const rows = visibleOutline(tree.nodes, null, new Set());
  const view = (fullscreen, canEdit, mode = "table") =>
    h(TransientSettings,{owner:"test"},h(ProfileProbe),h(WorkspaceContext.Provider, {
      value: {
        tree, canEdit, view: mode, expanded: new Set(), multiIds: new Set(),
        visibleRows: rows, outlineRows: rows, levelNodes: [parent, tail],
        $tr: (text) => text, setMultiIds: () => { changes++; },
      },
    }, h(AppPromptContext.Provider, {
      value: { confirmAction: async () => true, chooseConfirmation: async () => null },
    }, h(DirectEntryProvider, null, h(CanvasActions, { fullscreen })))));
  const entry = () => renderer.root.findAllByProps({ "data-direct-entry-toggle": "" })[0];
  const selection = () => renderer.root.findAllByProps({ "data-tree-select-all": true })[0];
  await act(() => { renderer = create(view(true, false)); });
  assert.equal(entry().props.disabled, true);
  assert.equal(selection().props.disabled, true);
  await act(() => selection().props.onChange());
  assert.equal(changes, 0);
  await act(() => renderer.update(view(true, true)));
  assert.equal(entry().props.disabled, false);
  assert.equal(selection().props.disabled, false);
  await act(() => entry().props.onClick());
  assert.equal(entry().props["aria-pressed"], true);
  assert.equal(selection().props.disabled, true);
  await act(()=>profileStore.set(interfaceProfileKey,changeInterfaceFeature(defaultInterfaceProfiles,"advanced","inlineEditing",false)));
  assert.equal(entry().props["aria-pressed"],true,"disabling the feature must not strand the active editor");
  await act(() => entry().props.onClick());
  assert.equal(entry(),undefined,"the entry control disappears once the active editor is closed");
  assert.equal(selection().props.disabled, false);
  await act(()=>profileStore.set(interfaceProfileKey,defaultInterfaceProfiles));
  assert.equal(entry().props.disabled,false);

  await act(() => renderer.update(view(true, true, "grid")));
  assert.equal(entry(), undefined, "cards have no inline direct editor");
  assert.equal(renderer.root.findAllByProps({ "data-card-expression-toggle": "" }).length,0,"expression definition manager belongs to settings, not the card toolbar");
  assert.equal(selection().props.disabled, false);
  await act(() => renderer.update(view(false, false)));
  assert.equal(entry(), undefined);
  assert.equal(selection(), undefined);
  await act(() => renderer.unmount());
});

test("Enter splits the name at the caret in tree and table, preserving siblings, data and focus", async () => {
  for (const mode of ["tree", "table"]) {
    const original = {...parent, name: "أول فقرة ثانية", description: "do not move"};
    const fixture = {...tree,nodes:[original, child, tail]};
    let ui, controller, saved = fixture.nodes;
    let caret = null;
    function Items() {
      controller = useDirectEntry();
      return controller.rows.map(({node}) => h(EntryCell, {key:node.id,node,column:"name",columns:cellKeys,label:"Name"}));
    }
    function Harness() {
      const [nodes, set] = useState(fixture.nodes);
      const [expanded, setExpanded] = useState(new Set());
      const rows = visibleOutline(nodes,null,expanded);
      return h(WorkspaceContext.Provider,{value:{
        tree:{...fixture,nodes},canEdit:true,busy:false,view:mode,visibleRows:rows,outlineRows:rows,
        definitions:defs,displayLimit:200,canvasRef:{current:null},activeType:{color:child.color},
        expanded,setExpanded,setSelected(){},setDisplayLimit(){},$tr:(value)=>value,setError:assert.fail,
        commit(next){saved=next;set(next);return true;},
      }},h(AppPromptContext.Provider,{value:{}},h(DirectEntryProvider,null,h(DirectEntryToggle),h(Items))));
    }
    await act(() => {ui=create(h(Harness),{createNodeMock(element){
      return element.props['data-entry-editor'] === "" ? {
        tagName:"INPUT",value:element.props.value,focus(){},setSelectionRange(a,b){caret=[a,b];},
      } : null;
    }});});
    const editor = () => ui.root.findAll((item) => "data-entry-editor" in item.props && typeof item.type === "string")[0];
    const clickName = (id) => ui.root.findAllByType('button').find((item)=>item.props['data-entry-node']===id).props.onClick();
    const enter = (start,end=start) => editor().props.onKeyDown({
      key:"Enter",currentTarget:{selectionStart:start,selectionEnd:end},nativeEvent:{},preventDefault(){},stopPropagation(){},
    });
    await act(() => ui.root.findByProps({'data-direct-entry-toggle':''}).props.onClick());
    await act(() => clickName(original.id));
    await act(() => enter(3));
    assert.deepEqual(flatten(saved).map(({node})=>node.name), ["أول","فقرة ثانية","Child","Tail"]);
    assert.equal(saved.find(({id})=>id===original.id).description,"do not move");
    assert.equal(saved.find(({name})=>name==="فقرة ثانية").parentId,original.id);
    assert.deepEqual(caret,[0,0]);
    const splitId=controller.editing.id;
    assert.equal(editor().props.value,"فقرة ثانية");
    await act(() => enter(0));
    assert.equal(saved.length,4,"a leading empty line is only a draft");
    assert.equal(editor().props.value,"فقرة ثانية");
    assert.equal(controller.editing.id,splitId,"leading break leaves metadata on the named row");
    assert.deepEqual(controller.rows.map(({node})=>node.name), ["أول","","فقرة ثانية","Child","Tail"]);
    const blankId = controller.pending.node.id;
    await act(() => clickName(blankId));
    await act(() => editor().props.onChange({currentTarget:{value:"A selected Z"}}));
    await act(() => enter(2,11));
    assert.deepEqual(flatten(saved).map(({node})=>node.name),["أول","A","Z","فقرة ثانية","Child","Tail"]);
    assert.equal(editor().props.value,"Z");
    assert.deepEqual(caret,[0,0]);
    await act(() => ui.unmount());
  }
  assert.deepEqual(namePartsAtCaret("🌳 Branch",2,3),{before:"🌳",after:"Branch"});
  assert.equal(namePartsAtCaret("No split  ",8,8),undefined);
});

test("direct-entry select options use localized presentation labels and commit canonical values", async () => {
  const {useTreeColumns}=await import("../src/features/tree-editor/hooks/useTreeColumns.ts");
  const {baseTypes}=await import("../src/domain/trees/model.ts");
  const {messages:m,dictionary}=await import("../src/shared/i18n/translations.ts");
  const yes={ar:"نعم",en:"Yes",de:"Ja"},no={ar:"لا",en:"No",de:"Nein"};
  const schema=[{id:"flag",name:"Flag",type:"select",children:[],options:["yes","no"],
    dataTranslations:[{source:"yes",values:yes},{source:"no",values:no}]}];
  const initial={...child,props:[{id:"flag",name:"Flag",value:"yes",children:[]}]};
  for(const language of ["ar","en","de"]) {
    let saved=[initial];
    function Rows() {
      const entry=useDirectEntry();
      return h(EntryCell,{node:entry.rows[0].node,column:"p:flag",columns:["p:flag"],label:"Flag"});
    }
    function Harness() {
      const [nodes,set]=useState([initial]);
      const model={...tree,nodes,propertyDefinitions:schema};
      const tr=s=>dictionary[s]?.[language]??s;
      const {fieldInfo}=useTreeColumns({tree:model,types:baseTypes,view:"table",viewerId:null,
        language,$tr:tr,settingsReady:false,settingsOwner:null,hasNodeShortcuts:false,
        shortcutMode:"all",shortcutTarget:()=>undefined,answerDictionaries:[]});
      const rows=nodes.map(node=>({node,depth:0}));
      return h(WorkspaceContext.Provider,{value:{
        tree:model,canEdit:true,busy:false,view:"table",scope:null,displayScope:null,visibleRows:rows,outlineRows:rows,
        definitions:schema,fieldInfo,displayLimit:200,canvasRef:{current:null},activeType:baseTypes[0],expanded:new Set(),
        setExpanded(){},setSelected(){},setDisplayLimit(){},setError(){},language,$tr:tr,
        commit(next){saved=next;set(next);return true;}
      }},h(AppPromptContext.Provider,{value:{confirmAction:async()=>true,chooseConfirmation:async()=>null}},
        h(DirectEntryProvider,null,h(DirectEntryToggle),h(Rows))));
    }
    let ui;
    const restorePopover=mockOpenPopoverDocument();
    await act(()=>{ui=create(h(Harness),{createNodeMock:element=>element.type==="input"?{tagName:"INPUT",value:yes[language],setSelectionRange(){},focus(){},scrollIntoView(){}}:null});});
    await act(()=>ui.root.findByProps({"data-direct-entry-toggle":""}).props.onClick());
    const cell=ui.root.findByProps({"data-entry-column":"p:flag"});
    assert.equal(cell.props["aria-label"],"Flag: "+yes[language]);
    await act(()=>cell.props.onClick());
    const input=()=>ui.root.findAllByType("input").find(n=>n.props["data-entry-editor"]==="");
    assert.equal(input().props.value,yes[language]);
    await act(()=>input().props.onChange({currentTarget:{value:"impossible"},nativeEvent:{}}));
    assert.equal(input().props.value,"impossible");
    await act(()=>input().props.onChange({currentTarget:{value:no[language].slice(0,1)},nativeEvent:{}}));
    const option=ui.root.findAllByProps({"data-choice-value":"no"}).find(x=>x.type==="button");
    assert(option,"typing matches the localized label");
    assert(!ui.root.findAllByProps({"data-choice-value":"yes"}).length);
    await act(()=>option.props.onClick());
    assert.equal(input().props.value,no[language]);
    await act(()=>input().props.onBlur({relatedTarget:null}));
    assert.equal(saved[0].props[0].value,"no");
    await act(()=>ui.unmount());
    restorePopover();
  }
});

test("multiline name paste adds ordered siblings atomically without intercepting text properties", async () => {
  let saved = tree.nodes;
  let commits = 0;
  let error;
  let blocked = false;
  function Rows() {
    const { rows } = useDirectEntry();
    return rows.flatMap(({ node: n }) => ["name", "description"].map((key) =>
      h(EntryCell, { key: n.id + key, node: n, column: key, columns: ["name", "description"], label: key })));
  }
  function Harness({ searchActive = false, canEdit = true }) {
    const [nodes, set] = useState(tree.nodes);
    const [expanded, setExpanded] = useState(new Set([parent.id]));
    const rows = visibleOutline(nodes, null, expanded);
    return h(WorkspaceContext.Provider, { value: {
      tree: { ...tree, nodes }, canEdit, busy: false, searchActive, view: "tree",
      scope: null, displayScope: null, visibleRows: rows, outlineRows: rows, definitions: defs,
      displayLimit: 200, canvasRef: { current: null }, activeType: { color: child.color },
      expanded, setExpanded, setSelected() {}, setDisplayLimit() {},
      setError(value) { error = value; }, $tr: (text) => text,
      commit(next) { if (blocked) return false; commits++; saved = next; set(next); return true; },
    } }, h(AppPromptContext.Provider, { value: {} },
      h(DirectEntryProvider, null, h(DirectEntryToggle), h(Rows))));
  }
  let view;
  await act(() => { view = create(h(Harness)); });
  const button = (id, key) => view.root.findAllByType("button").find((b) =>
    b.props["data-entry-node"] === id && b.props["data-entry-column"] === key);
  const input = () => view.root.findAll((n) => n.type === "textarea" && "data-entry-editor" in n.props)[0];
  const clickName = (id) => act(() => button(id, "name").props.onClick());
  const paste = async (value) => {
    let prevented = false;
    await act(() => input().props.onPaste?.({
      clipboardData: { getData: () => value },
      preventDefault() { prevented = true; }, stopPropagation() {},
    }));
    return prevented;
  };
  await act(() => view.root.findByProps({ "data-direct-entry-toggle": "" }).props.onClick());
  await clickName(parent.id);
  assert.equal(await paste("One"), false);
  assert.equal(await paste("One\n"), false);
  assert.equal(await paste("  One\r\n\r\n Two \rThree"), true);
  assert.equal(commits, 1);
  assert.deepEqual(flatten(saved).map(({ node }) => node.name), ["Parent", "One", "Two", "Three", "Child", "Tail"]);
  assert(saved.filter((n) => ["One", "Two", "Three"].includes(n.name)).every((n) => n.parentId === parent.id && n.kind === "item"));
  await clickName(tail.id);
  await act(() => input().props.onKeyDown({ key: "Enter", nativeEvent: {}, preventDefault() {}, stopPropagation() {} }));
  assert.equal(input().props.value, "");
  assert.equal(await paste("Four\nFive"), true);
  assert.equal(commits, 2);
  assert(saved.filter((n) => ["Four", "Five"].includes(n.name)).every((n) => n.parentId === null && n.kind === "category"));
  assert.deepEqual(flatten(saved).map(({ node }) => node.name), ["Parent", "One", "Two", "Three", "Child", "Tail", "Four", "Five"]);
  await clickName(parent.id);
  assert.equal(await paste("One\nSix"), true);
  assert.equal(error, messages.duplicateSiblingName);
  assert.equal(commits, 2, "duplicate must not add a partial batch");
  assert.equal(await paste("Seven\n" + "x".repeat(201)), true);
  assert.equal(error, messages.directEntryPasteNameTooLong);
  assert.equal(commits, 2);
  blocked = true;
  assert.equal(await paste("Eight\nNine"), true);
  assert.equal(commits, 2);
  assert.equal(input().props.value, "Parent", "rejected commit keeps the editor open");
  blocked = false;
  await act(() => view.update(h(Harness, { searchActive: true })));
  assert.equal(await paste("Ten\nEleven"), true);
  assert.equal(error, messages.directEntryCannotAdd);
  assert.equal(commits, 2);
  await act(() => view.update(h(Harness)));
  await act(() => button(parent.id, "description").props.onClick());
  assert.equal(input().props.onPaste, undefined);
  await act(() => input().props.onChange({ currentTarget: { value: "First\nSecond" } }));
  await act(() => input().props.onBlur({ relatedTarget: null }));
  assert.equal(saved.find(({ id }) => id === parent.id).description, "First\nSecond");
  assert.equal(saved.length, 8);
  await act(() => view.update(h(Harness, { canEdit: false })));
  assert.equal(input(), undefined);
  await act(() => view.unmount());
});
