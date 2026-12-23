import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteNodePromotingChildren } from "../src/domain/trees/delete-selection.ts";
import { children, flatten } from "../src/domain/trees/model.ts";
import { messages } from "../src/shared/i18n/translations.ts";

const row = (id, parentId, order, changes = {}) => ({
  id, parentId, order, kind: "item", name: id, props: [], description: "", image: "", color: "#123456", ...changes,
});
test("promotes immediate children in place while preserving descendants and independent aliases", () => {
  const source = [
    row("root", null, 0), row("before", "root", 0), row("after", "root", 2),
    row("remove", "root", 1, { description: "original", props: [{ id: "p", name: "Field", value: "value", children: [] }] }),
    row("first", "remove", 0), row("second", "remove", 1), row("grandchild", "first", 0),
    row("shortcut", null, 1, { shortcutTo: "remove", name: "my shortcut" }),
  ];
  const result = deleteNodePromotingChildren(source, "remove");
  assert.equal(result.length, source.length - 1);
  assert.deepEqual(children(result, "root").map(({ id }) => id), ["before", "first", "second", "after"]);
  assert.strictEqual(result.find(({id}) => id === "grandchild"), source[6]);
  const alias = result.find(({id}) => id === "shortcut");
  assert.equal(alias.shortcutTo, undefined);
  assert.equal(alias.description, "original");
  assert.equal(alias.name, "my shortcut");
  assert.deepEqual(alias.props, source[3].props);
  assert.notStrictEqual(alias.props, source[3].props);
  assert.equal(source[4].parentId, "remove");
});
test("clears root edge type but rejects a non-root parent that disallows it", () => {
  const parent = row("p", null, 0, { allowedChildRelationTypeIds: [] });
  const remove = row("r", "p", 0);
  const promoted = row("c", "r", 0, { relationTypeId: "t" });
  const types = [{ id: "t", label: "Type" }];
  assert.throws(() => deleteNodePromotingChildren([parent, remove, promoted], "r", types),
    { message: messages.parentRejectsRelation });
  const result = deleteNodePromotingChildren([{...remove, parentId: null}, promoted], "r", types);
  assert.equal(result[0].relationTypeId, undefined);
  assert.equal(result[0].parentId, null);
});

const nameFor = (rank) => "Temporary " + rank;
const shape = (nodes, omit = []) => flatten(nodes)
  .filter(({ node }) => !omit.includes(node.id))
  .map(({ node, depth }) => [node.id, depth]);

test("outline order and depths determine the new parent, keeping compatible links", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const parent = row("p", null, 0);
  const predecessor = row("above", parent.id, 0, { allowedChildRelationTypeIds: ["permitted"] });
  const marked = row("r", parent.id, 1, { temporaryLevel: 1 });
  const good = row("keep-link", "r", 0, { levelId: "subtask", relationTypeId: "permitted" });
  const deep = row("grandchild", "keep-link", 0);
  const source = [parent, predecessor, marked, good, deep];
  const plan = planEntryRemoval({ nodes: source, nodeLevels: [{ id: "category" }, { id: "item" }, { id: "subtask" }] }, null, "r", nameFor);
  assert(!plan.insertedBridge);
  assert.deepEqual(shape(plan.next), shape(source, ["r"]));
  assert.deepEqual(children(plan.next, "above").map((n) => [n.id, n.kind, n.levelId, n.relationTypeId]), [
    ["keep-link", "item", "subtask", "permitted"],
  ]);
  assert.equal(plan.next.find((n) => n.id === deep.id), deep);
});

test("incompatible receiving parents keep the original layout and all incoming links via a bridge", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const root = row("root", null, 0);
  const rejects = row("rejects", root.id, 0, { allowedChildRelationTypeIds: [] });
  const deleted = row("delete", root.id, 1, { description: "only this content is removed" });
  const child = row("child", deleted.id, 0, { relationTypeId: "t" });
  const alias = row("alias", null, 1, { shortcutTo: deleted.id });
  const source = [root, rejects, deleted, child, alias];
  const plan = planEntryRemoval({ nodes: source }, null, deleted.id, nameFor, new Set([root.id, deleted.id]));
  assert(plan.insertedBridge);
  const bridge = plan.next.find((n) => n.temporaryLevel);
  assert.equal(plan.openedReceiver, bridge.id);
  assert.equal(bridge.description, "");
  assert.equal(plan.next.find((n) => n.id === child.id).parentId, bridge.id);
  assert.equal(plan.next.find((n) => n.id === child.id).relationTypeId, "t");
  assert.equal(plan.next.find((n) => n.id === alias.id).shortcutTo, undefined);
  assert.deepEqual(shape(plan.next, [bridge.id]), shape(source, [deleted.id]));
});

test("deleting an empty bridge closes the gap without shuffling its subtree or other drafts", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const { materializeEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const root = row("root", null, 0);
  const child = row("child", root.id, 0);
  const grandchild = row("grandchild", child.id, 0);
  const bridge = row("gap", root.id, 0, { name: "" });
  const unrelated = row("blank", null, 1, { name: "" });
  const draft = { node: bridge, parentId: root.id, afterId: null, primaryGap: true,
    adoptIds: [child.id], gaps: [{ node: unrelated, independent: true, adoptIds: [] }] };
  const nodes = [root, child, grandchild];
  const plan = planEntryRemoval({ nodes }, draft, bridge.id, nameFor);
  assert(plan.isDraft && !plan.insertedBridge);
  assert(!plan.changed);
  assert.deepEqual(shape(materializeEntry(plan.next, plan.pending)), [
    [root.id, 0], [child.id, 1], [grandchild.id, 2], [unrelated.id, 0],
  ]);
});

test("category grouping cannot reposition rows, even when deleting the first root", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const group = row("group", null, 0, { kind: "category" });
  const item = row("child", group.id, 0);
  const other = row("other", null, 1, { kind: "category" });
  const source = [group, item, other];
  const plan = planEntryRemoval({ nodes: source }, null, group.id, nameFor);
  assert(plan.insertedBridge);
  assert.deepEqual(plan.conflicts, ["order"]);
  const bridge = plan.next.find((n) => n.temporaryLevel);
  assert.equal(bridge.kind, "category");
  assert.deepEqual(shape(plan.next, [bridge.id]), shape(source, [group.id]));
});

test("an incompatible level keeps the exact order and calls for a choice", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const prior = row("prior", null, 0, { kind: "category", levelId: "section" });
  const removed = row("removed", null, 1, { kind: "category" });
  const child = row("child", removed.id, 0, { kind: "category" });
  const nodeLevels = [{ id: "category" }, { id: "section", label: "Section" }, { id: "item" }];
  const source = [prior, removed, child];
  const plan = planEntryRemoval({ nodes: source, nodeLevels }, null, removed.id, nameFor);
  const replacement = plan.next.find((n) => n.temporaryLevel);
  assert.deepEqual(plan.conflicts, ["level"]);
  assert.deepEqual(shape(plan.next, [replacement.id]), shape(source, [removed.id]));
});

test("deleting a saved branch while another new row is being edited preserves both outlines", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const { materializeEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const root = row("root", null, 0);
  const target = row("target", root.id, 0);
  const survivor = row("survivor", target.id, 0);
  const sibling = row("sibling", root.id, 1);
  const newcomer = row("newcomer", sibling.id, 0, { name: "Uncommitted name" });
  const draft = { node: newcomer, parentId: sibling.id, afterId: null };
  const nodes = [root, target, survivor, sibling];
  const plan = planEntryRemoval({ nodes }, draft, target.id, nameFor);
  assert(plan.changed && plan.pending && !plan.insertedBridge);
  assert.deepEqual(shape(plan.next), [[root.id, 0], [survivor.id, 1], [sibling.id, 1]]);
  assert(!plan.next.some((n) => n.id === newcomer.id));
  const edited = materializeEntry(plan.next, plan.pending);
  assert.deepEqual(shape(edited), [[root.id, 0], [survivor.id, 1], [sibling.id, 1], [newcomer.id, 2]]);
  assert.equal(edited.find((n) => n.id === newcomer.id).name, newcomer.name);
});

test("deleting a plain leaf introduces no placeholder, even when it is first", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const source = [row("first", null, 0), row("second", null, 1)];
  const plan = planEntryRemoval({ nodes: source }, null, "first", nameFor);
  assert(!plan.insertedBridge);
  assert.deepEqual(shape(plan.next), shape(source, ["first"]));
});

test("deleting the first root closes a one-level gap across all descendants and keeps later roots in place", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const root = row("root", null, 0, { kind: "category" });
  const category = row("category", root.id, 0, { kind: "category" });
  const leaf = row("leaf", category.id, 0);
  const another = row("another", null, 1);
  const plan = planEntryRemoval({ nodes: [root, category, leaf, another] }, null, root.id, nameFor);
  assert(!plan.insertedBridge);
  assert.deepEqual(shape(plan.next), [[category.id, 0], [leaf.id, 1], [another.id, 0]]);
});

test("choosing row order over category grouping outdents in place and survives storage validation", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const { insertEntry } = await import("../src/features/tree-editor/direct-entry.ts");
  const { validateNodes } = await import("../src/domain/trees/model.ts");
  const group = row("group", null, 0, { kind: "category" });
  const item = row("child", group.id, 0);
  const grandchild = row("grandchild", item.id, 0);
  const other = row("other", null, 1, { kind: "category" });
  const unrelated = row("nested", other.id, 0);
  const tree = { nodes: [group, item, grandchild, other, unrelated] };
  const expected = [[item.id, 0], [grandchild.id, 1], [other.id, 0], [unrelated.id, 1]];
  const plan = planEntryRemoval(tree, null, group.id, nameFor, undefined, undefined, true);
  assert(!plan.insertedBridge);
  assert.deepEqual(shape(plan.next), expected);
  assert.deepEqual(shape(validateNodes(structuredClone(plan.next))), expected);
  assert.strictEqual(plan.next.find((node) => node.id === unrelated.id), unrelated);
  const edited = insertEntry(plan.next, row("next", null, 99), item.id);
  assert.deepEqual(children(edited, null).map((node) => node.id), [item.id, "next", other.id]);
});

test("choosing row order does not bypass invalid parent levels or relation types", async () => {
  const { planEntryRemoval } = await import("../src/features/tree-editor/direct-entry-cleanup.ts");
  const group = row("group", null, 0, { kind: "category" });
  const child = row("child", group.id, 0, { relationTypeId: "t" });
  const other = row("other", null, 1, { kind: "category" });
  const plan = planEntryRemoval({ nodes: [group, child, other] }, null, group.id, nameFor, undefined, undefined, true);
  assert(plan.insertedBridge);
  assert.deepEqual(plan.conflicts, ["relation"]);
});
