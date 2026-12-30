import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({resolve(s, c, next) {
  if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s + ".ts", c.parentURL);
    if (existsSync(fileURLToPath(file))) return {url: file.href, shortCircuit: true};
  }
  return next(s, c);
}});
const { validateDefinitions, normalizeProperties, definitionColumns } = await import("../src/domain/properties/tree-properties.ts");
const { applicableDefinitions, visibleProperties, missingRequiredProperties,
  validateRequiredPropertyChanges, validatePropertyLevels } = await import("../src/domain/properties/property-applicability.ts");
const { validateNodes } = await import("../src/domain/trees/model.ts");
const { cloneSelectedBranches } = await import("../src/domain/trees/bulk-branches.ts");
const { partitionLevelCards } = await import("../src/domain/trees/node-levels.ts");
const { exportObject } = await import("../src/features/export/export-data.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const def = (id, opts = {}) => ({id, name:id, type:"text", options:[], children:[], ...opts});
const prop = (id, value, children=[]) => ({id, name:id, value, children});
const node = (id, opts={}) => ({id,parentId:null, kind:"item", name:id, description:"", image:"", props:[], order:0, ...opts});

const schema = validateDefinitions([
  def("budget", {type:"number", required:true, levelIds:["project"]}),
  def("owner", {required:true, levelIds:["item","project"]}),
  def("group", {type:"tree", levelIds:["project"], children:[def("tag",{required:true})]}),
]);
const project = node("p", {kind:"category", levelId:"project"});
const task = node("task");
const levels=[{id:"category"}, {id:"project",label:"Project"}, {id:"item"}];
const raw = {...project, props:[prop("budget", "0"),prop("owner","Fadi"),prop("group","",[prop("tag","one")])]};
test("definitions round trip; level IDs are validated including nested scope", () => {
  assert.deepEqual(validateDefinitions(JSON.parse(JSON.stringify(schema))), schema);
  validatePropertyLevels(schema, levels);
  assert.throws(() => validatePropertyLevels(schema), {message: messages.invalidPropertyLevels});
  assert.throws(() => validatePropertyLevels(validateDefinitions([def("parent",{type:"tree",levelIds:["project"],children:[def("child",{levelIds:["item"]})]})]),levels));
  assert.deepEqual(applicableDefinitions(schema,[task]).map(d=>d.id), ["owner"]);
  assert.deepEqual(applicableDefinitions(schema,[project]).map(d=>d.id), ["budget","owner","group"]);
  assert.deepEqual(definitionColumns(schema).find(c=>c.definition.id==="tag").definition.levelIds, ["project"]);
});
test("level changes do not discard stored data; only applicable properties appear", () => {
  const values = normalizeProperties([{...raw,kind:"item",levelId:undefined}],schema)[0];
  assert.equal(values.props[0].value,"0");
  assert.deepEqual(visibleProperties(values.props,new Map(definitionColumns(schema).map(c=>[c.definition.id,c.definition])),task),[prop("owner","Fadi")]);
  assert.deepEqual(missingRequiredProperties(values,schema),[]);
  assert.deepEqual(missingRequiredProperties({...values,levelId:"project",kind:"category"},schema),[]);
});
test("required values accept zero/defaults but reject whitespace and new gaps", () => {
  assert.deepEqual(missingRequiredProperties(raw,schema),[]);
  assert.deepEqual(missingRequiredProperties({...task,props:[prop("owner","   ")]},schema).map(f=>f.id), ["owner"]);
  assert.throws(() => validateRequiredPropertyChanges([task],[],schema),{message:messages.requiredPropertiesMissing});
  validateRequiredPropertyChanges([task],[task],schema);
  assert.throws(() => validateRequiredPropertyChanges([{...raw,props:[]}],[raw],schema));
  assert.throws(() => validateRequiredPropertyChanges([{...task,kind:"category",levelId:"project"}],[task],schema));
  const defs=validateDefinitions([def("number",{type:"number",required:true,levelIds:["item"],defaultMode:"constant",defaultValue:"0"})]);
  const normalized=normalizeProperties([task, project],defs);
  assert.equal(normalized[0].props[0].value,"0");
  assert.deepEqual(normalized[1].props,[]);
  validateRequiredPropertyChanges(normalized,[],defs);
});
test("temporary structural parents need required values only when made permanent", () => {
  const marker = { ...project, temporaryLevel: 1 };
  validateRequiredPropertyChanges([marker], [], schema);
  assert.throws(() => validateRequiredPropertyChanges([project], [marker], schema),
    { message: messages.requiredPropertiesMissing });
  validateRequiredPropertyChanges([raw], [marker], schema);
});
test("a shortcut stores no node data, accepts no children, and stays after the original is removed", () => {
  const link=node("link",{shortcutTo:task.id,props:[prop("owner","copy")]});
  const normalized = validateNodes([task,link]);
  assert.equal(normalized[1].shortcutTo,task.id);
  assert.deepEqual(normalized[1].props,[]);
  assert.deepEqual(missingRequiredProperties(normalized[1],schema),[]);
  assert.throws(()=>validateNodes([task,link,node("child",{parentId:"link"})]), {message:messages.nodeShortcutNoChildren});
  assert.throws(()=>validateNodes([node("self",{shortcutTo:"self"})]),{message:messages.invalidNodeShortcut});
  assert.equal(validateNodes([link])[0].shortcutTo,task.id);
  assert.deepEqual(partitionLevelCards(normalized,true).board.map(n=>n.id),["task"]);
  assert.equal(exportObject({nodes:normalized},["id"]).nodes.find(n=>n.id==="link").shortcutTo,"task");
});
test("copy remaps same-branch originals and never creates a cross-tree link", () => {
  const link=node("link",{shortcutTo:"task"});
  const source=[task,link];
  let index=0;
  let copied=cloneSelectedBranches(source,source,[],()=>null,false,false,()=>String(++index),false);
  assert.equal(copied.nodes.find(n=>n.name==="link").shortcutTo,copied.nodes.find(n=>n.name==="task").id);
  copied=cloneSelectedBranches(source,[link],[],()=>null,false,false,()=>String(++index),false);
  assert.notEqual(copied.nodes[0].shortcutTo,"task");
  copied=cloneSelectedBranches(source,[link],source,()=>null,false,false,()=>String(++index),true);
  assert.equal(copied.nodes.at(-1).shortcutTo,"task");
});

test("searches 10,000 candidates by full or localized names and pages without rendering them all", async () => {
  const { searchShortcutNodes, shortcutPage, shortcutsTo } = await import("../src/domain/trees/node-shortcuts.ts");
  const large = Array.from({length: 10000}, (_, i) => node("n" + i, {name:"Project " + i}));
  const just = searchShortcutNodes(large, "anleger 9999", n => n.id === "n9999" ? "Änleger 9999" : "");
  assert.deepEqual(just.map(n => n.id), ["n9999"]);
  assert.equal(shortcutPage(large, 0).visible.length, 30);
  assert.equal(shortcutPage(large, 333).visible.at(-1).id, "n9999");
  const withLinks = [...large, node("shortcut", {shortcutTo:"n9999"}), node("unrelated", {shortcutTo:"n9900"})];
  assert.deepEqual(shortcutsTo(withLinks, "n9999").map(n => n.id), ["shortcut"]);
  assert.deepEqual(shortcutsTo(withLinks.filter(n => n.id !== "shortcut"), "n9999"), []);
});

test("shortcut display migrates old preferences and supports both kinds of temporary reveal", async () => {
  const { nodeShortcutIsVisible, shortcutDisplayMode } = await import("../src/domain/trees/node-shortcuts.ts");
  const links = [task, node("alias", { shortcutTo: task.id }), node("broken", { shortcutTo: "missing" })];
  const visible = (mode, revealed) => links.filter(n => nodeShortcutIsVisible(n, mode, revealed)).map(n => n.id);
  assert.equal(shortcutDisplayMode(true), "without");
  assert.equal(shortcutDisplayMode(false), "all");
  assert.equal(shortcutDisplayMode(undefined), "all");
  assert.equal(shortcutDisplayMode("only"), "only");
  assert.deepEqual(visible("all"), ["task", "alias", "broken"]);
  assert.deepEqual(visible("without"), ["task"]);
  assert.deepEqual(visible("only"), ["alias", "broken"]);
  assert.deepEqual(visible("without", "alias"), ["task", "alias"]);
  assert.deepEqual(visible("only", "task"), ["task", "alias", "broken"]);
});

test("view tools use the new default order while retaining a different custom order", async () => {
  const { normalizeManagementConfig } = await import("../src/shared/preferences/management-config.ts");
  const old = { desktop: ["favorites", "savedViews", "translation", "results"], compact: ["translation", "savedViews", "favorites", "results"] };
  const expected = ["savedViews", "favorites", "translation", "results"];
  assert.deepEqual(normalizeManagementConfig({ utilities: old }).utilities, { desktop: expected, compact: expected });
  const custom = ["results", "savedViews", "translation", "favorites"];
  assert.deepEqual(normalizeManagementConfig({ utilities: {desktop: custom} }).utilities.desktop, custom);
});

test("linked mode excludes unrelated nodes and includes each existing original once", async () => {
  const { nodeShortcutIsVisible, shortcutDisplayMode, shortcutOriginalIds } = await import("../src/domain/trees/node-shortcuts.ts");
  const rows = [task, node("other"), node("alias1", {shortcutTo:task.id}), node("alias2", {shortcutTo:task.id}),
    node("broken", {shortcutTo:"missing"}), node("invalid-chain", {shortcutTo:"alias1"})];
  const originals = shortcutOriginalIds(rows);
  assert.deepEqual([...originals], [task.id]);
  assert.equal(shortcutDisplayMode("linked"), "linked");
  assert.deepEqual(rows.filter(n => nodeShortcutIsVisible(n, "linked", undefined, originals)).map(n => n.id),
    [task.id, "alias1", "alias2", "broken", "invalid-chain"]);
});

test("detachment warns for working links crossing either way, not internal or already broken links", async () => {
  const { detachedShortcutBoundary } = await import("../src/domain/trees/branch-detach.ts");
  const rows = [node("branch", {kind:"category"}), node("inside", {parentId:"branch"}), node("outside"),
    node("local", {parentId:"branch", shortcutTo:"inside"}),
    node("outgoing", {parentId:"branch", shortcutTo:"outside"}),
    node("incoming", {shortcutTo:"inside"}),
    node("broken", {parentId:"branch", shortcutTo:"missing"})];
  assert.equal(detachedShortcutBoundary(rows, "branch"), 2);
  assert.equal(detachedShortcutBoundary(rows, "broken"), 0);
});

test("linked projection groups aliases under exactly one original without changing stored parents", async () => {
  const { groupShortcutRows } = await import("../src/domain/trees/node-shortcuts.ts");
  const original = node("original", {parentId:"existing-parent"});
  const alias = node("alias", {parentId:"different-parent", shortcutTo:original.id});
  const alias2 = node("alias2", {shortcutTo:original.id});
  const broken = node("broken", {shortcutTo:"missing"});
  const rows = groupShortcutRows([alias, original, broken, alias2], [alias, broken, alias2]);
  assert.deepEqual(rows.map(({node, depth, parentId}) => [node.id, depth, parentId]),
    [["original",0,null],["alias",1,"original"],["alias2",1,"original"],["broken",0,null]]);
  assert.equal(rows[1].node.parentId, "different-parent");
  assert.equal(rows[0].node.parentId, "existing-parent");
  const sorted = groupShortcutRows([alias, original, broken, alias2], [alias, broken, alias2],
    (a,b) => a.name.localeCompare(b.name));
  assert.deepEqual(sorted.map(({node}) => node.id), ["broken","original","alias","alias2"]);
});

test("shortcut target picker keeps the real tree order and search retains ancestor rows", async () => {
  const { shortcutPickerRows, searchShortcutNodes } = await import("../src/domain/trees/node-shortcuts.ts");
  const source = [
    node("deep", { parentId: "nested", name: "Original", order: 10 }),
    node("end", { order: 1 }),
    node("nested", { parentId: "branch", kind: "category" }),
    node("alias", { parentId: "branch", shortcutTo: "end", order: 2 }),
    node("branch", { kind: "category", order: 5 }),
  ];
  const targets = source.filter((entry) => !entry.shortcutTo);
  const projected = (matches, expanded, searching) =>
    shortcutPickerRows(source, targets, matches, new Set(expanded), searching)
      .map(({ node, depth }) => [node.id, depth]);

  assert.deepEqual(projected(targets, [], false), [["branch", 0], ["end", 0]]);
  assert.deepEqual(projected(targets, ["branch", "nested"], false), [
    ["branch", 0], ["nested", 1], ["deep", 2], ["end", 0],
  ]);
  const matches = searchShortcutNodes(targets, "riginal", (entry) => entry.name);
  assert.deepEqual(projected(matches, [], true), [["branch", 0], ["nested", 1], ["deep", 2]]);
});


test("grouped shortcut selection preserves distinct IDs and excludes hidden descendants", async () => {
  const { toggleNodeSelection, nodeActionTargets, selectedTargets } = await import("../src/domain/trees/bulk-branches.ts");
  const rows = [
    node("original", {kind: "category"}),
    node("hidden-child", {parentId: "original"}),
    node("alias", {shortcutTo: "original"}),
    node("other"),
  ];
  let selected = toggleNodeSelection(rows, new Set(), "original", false);
  assert.deepEqual([...selected], ["original"]);
  selected = toggleNodeSelection(rows, selected, "alias", false);
  assert.deepEqual([...selected], ["original", "alias"]);
  assert.deepEqual([...nodeActionTargets(rows, selected, "alias")], ["original", "alias"]);
  assert.equal(selectedTargets(rows, selected, new Set(["original", "alias"])).hidden, 0);
  selected = toggleNodeSelection(rows, selected, "original", false);
  assert.deepEqual([...selected], ["alias"]);
  assert.deepEqual([...toggleNodeSelection(rows, new Set(), "original", true)].sort(), ["hidden-child", "original"]);
  assert.deepEqual([...toggleNodeSelection(rows,new Set(["hidden-child"]),"original",true,new Set(["original"]))],["original"]);
  assert.deepEqual([...toggleNodeSelection(rows,new Set(["original"]),"hidden-child",true,new Set(["original"]))],["original"]);
});
