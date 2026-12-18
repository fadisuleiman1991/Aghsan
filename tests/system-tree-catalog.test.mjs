import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";

registerHooks({ resolve(s, c, next) {
  if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s + ".ts", c.parentURL);
    if (existsSync(fileURLToPath(file))) return { url: file.href, shortCircuit: true };
  }
  return next(s, c);
} });
const { makeSystemTree, knownSystemCodePath } = await import("../src/features/app-management/system-tree-model.ts");
const { systemSourcePath } = await import("../src/features/app-management/system-source-ref.ts");
const { defaultManagementConfig } = await import("../src/shared/preferences/management-config.ts");
const t = s => s;
const config = defaultManagementConfig();

test("every interface and operation node corresponds to a real allowlisted file", () => {
  for (const kind of ["interface", "operations"]) {
    const admin = makeSystemTree(kind, t, config, {}, true);
    const ordinary = makeSystemTree(kind, t, config);
    const validIds = new Set(admin.tree.nodes.map(node => node.id));
    assert.equal(validIds.size, admin.tree.nodes.length);
    for (const node of admin.tree.nodes) {
      assert.ok(node.parentId === null || validIds.has(node.parentId), node.id);
      const path = admin.entries.get(node.id).path;
      assert.ok(path && knownSystemCodePath(path), node.id);
      assert.equal(systemSourcePath(node.image), path, node.id);
      assert.equal(node.props.find(({ id }) => id === "sys-path")?.value, path, node.id);
    }
    assert.ok(ordinary.tree.nodes.every(node => !node.image));
  }
});

test("dialogs describe nested visible content; operations classify actions independently", () => {
  const ui = makeSystemTree("interface", t, config);
  function node(id) { return ui.tree.nodes.find(n => n.id === id); }
  assert.equal(node("dialog-tree").parentId, "interface-dialogs");
  assert.equal(node("tree-field-type").parentId, "dialog-tree");
  assert.equal(node("node-field-attachment").parentId, "dialog-node");
  assert.equal(node("export-field-language").parentId, "dialog-export");
  assert.equal(ui.entries.get("toolbar-save").binding.id, "save");
  assert.equal(ui.entries.get("group-utilities").binding.kind, "group");
  const actions = makeSystemTree("operations", t, config);
  assert.equal(actions.tree.nodes.find(n => n.id === "op-save").parentId, "operation-history");
  assert.equal(actions.tree.nodes.find(n => n.id === "op-copy").parentId, "operation-organize");
  assert.equal(actions.tree.nodes.find(n => n.id === "op-search").parentId, "operation-find");
  assert.equal(actions.entries.get("op-save").binding.id, "save");
  assert.notEqual(actions.entries.get("op-save").path, ui.entries.get("toolbar-save").path);
  assert.equal(actions.tree.nodes.filter(n => n.id.startsWith("dialog-")).length, 0);
});

test("system trees reuse the regular workspace controls without exposing content mutations", () => {
  const source = readFileSync(new URL("../src/features/app-management/SystemTreeWorkspace.tsx", import.meta.url), "utf8");
  for (const component of ["WorkspaceHeader", "TreeHeading", "WorkspaceToolbar", "TreeFullscreen", "TreeCanvas", "Breadcrumb"]) {
    assert.ok(source.includes("<" + component), component);
  }
  assert.match(source, /owned\s*:\s*false/);
  assert.match(source, /shortcuts\s*=\s*\{\s*editLayout\s*\}/);
  assert.match(source, /const\s+editLayout\s*=\s*kind\s*!==\s*"code"/);
  assert.match(source, /readOnlySystem/);
  assert.doesNotMatch(source, /<LibrarySidebar/);
});

test("the Interface Tree uses the real desktop menu labels and icons", async () => {
  const { desktopMenuIcons, desktopMenuSections } = await import("../src/workspace/components/desktop-menu-icons.ts");
  const { systemGlyphs } = await import("../src/features/app-management/system-glyphs.ts");
  const { entries, tree } = makeSystemTree("interface", t, config);
  for (const [section, title] of Object.entries(desktopMenuSections)) {
    const id = "desktop-menu-" + section;
    assert.equal(tree.nodes.find(node => node.id === id)?.name, title);
    const icon = systemGlyphs[entries.get(id)?.glyph];
    assert.ok(icon, id);
    assert.equal(icon, desktopMenuIcons[title], id);
  }
  assert.equal(new Set(Object.keys(desktopMenuSections).map(id => systemGlyphs["desktop-menu-" + id])).size, 6);
});

test("card faces use separate preferences and expose each advanced tree's own fields", async () => {
  const { cardFacesPreferenceKey, cardFields } = await import("../src/domain/trees/card-faces.ts");
  const { validPreferenceKey } = await import("../src/shared/preferences/preference-keys.ts");
  const keys = new Set();
  for (const [kind, field] of [["interface", "sys-capabilities"], ["operations", "sys-shortcut"], ["code", "sys-extension"]]) {
    const { tree } = makeSystemTree(kind, t, config, {}, true);
    const key = cardFacesPreferenceKey(tree.id);
    assert.ok(validPreferenceKey(key));
    keys.add(key);
    assert.ok(cardFields(tree.propertyDefinitions).some(option => option.key === "p:" + field));
  }
  assert.equal(keys.size, 3);
});

test("interface positions are complete, distinct, and reflected in the system tree", async () => {
  const { normalizeManagementConfig, interfacePositionsMatch, resetInterfacePositions } = await import("../src/shared/preferences/management-config.ts");
  const defaultConfig = defaultManagementConfig();
  const custom = normalizeManagementConfig({
    headerControls: ["home", "home", "nonsense"],
    viewTabs: ["slides", "table", "slides", "wrong"],
    groups: ["utilities", "views"],
    utilities: {desktop:["savedViews","results"],compact:["translation","results"]},
    hidden:{desktop:["translation"],compact:["results"]},
    shortcuts:{save:"digit2"},
  });
  assert.deepEqual(custom.headerControls, ["home","language","theme","help"]);
  assert.deepEqual(custom.viewTabs, ["slides","table","tree","grid"]);
  assert.equal(interfacePositionsMatch(custom,defaultConfig),false);
  const {tree}=makeSystemTree("interface", t, custom);
  const beneath = id=>tree.nodes.filter(n=>n.parentId===id).map(n=>n.id);
  assert.deepEqual(beneath("interface-header"), ["header-home","header-locale","header-theme","header-help","interface-desktop-menu"]);
  assert.deepEqual(beneath("interface-desktop-menu"),
    ["file","edit","view","tools","settings","help"].map(id => "desktop-menu-" + id));
  assert.deepEqual(beneath("group-views"), ["toolbar-slides","toolbar-table","toolbar-tree","toolbar-grid"]);
  assert.equal(beneath("interface-toolbar")[0],"group-utilities");
  const reset = resetInterfacePositions(custom);
  assert.equal(interfacePositionsMatch(reset,defaultConfig),true);
  assert.deepEqual(reset.hidden,custom.hidden);
  assert.deepEqual(reset.shortcuts,custom.shortcuts);
  assert.equal(custom.headerControls[0],"home");
});

test("selected interface nodes move together only to supported positions", async()=>{
  const {moveInterfaceItems, secondaryUtilityNode, placedUtilities} = await import("../src/features/app-management/interface-layout.ts");
  const defaultConfig=defaultManagementConfig();
  const header=moveInterfaceItems(defaultConfig,["header-locale","header-theme"],"header-home","after","desktop");
  assert.deepEqual(header.headerControls,["help","home","language","theme"]);
  assert.deepEqual(defaultConfig.headerControls,["language","theme","help","home"]);
  for(const [ids,target] of [
    [["dialog-node"],"dialog-tree"],
    [["header-help"],"toolbar-tree"],
    [["header-help","toolbar-grid"],"header-locale"],
    [["utility-translation"],"interface-sidebar"],
    [["group-edit"],"group-edit"],
  ]) assert.equal(moveInterfaceItems(defaultConfig,ids,target,"before","desktop"),null);
  const moved=moveInterfaceItems(defaultConfig,["utility-favorites","utility-translation"],secondaryUtilityNode,"inside","compact");
  assert.deepEqual(placedUtilities(moved,"compact","secondary"),["favorites","translation"]);
  assert.deepEqual(placedUtilities(moved,"desktop","secondary"),[]);
  const merged=moveInterfaceItems(moved,["utility-results"],"utility-translation","before","compact");
  assert.deepEqual(placedUtilities(merged,"compact","secondary"),["favorites","results","translation"]);
  const {tree}=makeSystemTree("interface", t, merged, {}, false, "compact");
  const parentOf=id=>tree.nodes.find(node=>node.id===id).parentId;
  assert.equal(parentOf("utility-translation"),secondaryUtilityNode);
  assert.equal(parentOf("utility-results"),secondaryUtilityNode);
  assert.equal(parentOf("utility-savedViews"),"group-utilities");
});

test("layout visibility cannot hide recovery controls, restores positions and keeps shortcuts",async()=>{
  const {interfaceItemHidden,toggleInterfaceHidden,placedUtilities}=await import("../src/features/app-management/interface-layout.ts");
  const {normalizeManagementConfig,resetInterfaceLayout,interfaceLayoutMatches,applyInterfaceLayout}=await import("../src/shared/preferences/management-config.ts");
  const defaultConfig=defaultManagementConfig();
  assert.strictEqual(toggleInterfaceHidden(defaultConfig,"header-home","desktop"),defaultConfig);
  assert.strictEqual(toggleInterfaceHidden(defaultConfig,"header-locale","desktop"),defaultConfig);
  assert.strictEqual(toggleInterfaceHidden(defaultConfig,"toolbar-tree","desktop"),defaultConfig);
  const noHelp=toggleInterfaceHidden(defaultConfig,"header-help","desktop");
  assert.equal(interfaceItemHidden(noHelp,"header-help","compact"),true);
  const hidden=toggleInterfaceHidden(noHelp,"utility-favorites","desktop");
  assert.ok(!placedUtilities(hidden,"desktop","primary",true).includes("favorites"));
  assert.ok(placedUtilities(hidden,"compact","primary",true).includes("favorites"));
  const persisted=applyInterfaceLayout({shortcuts:{save:"digit3"}},hidden);
  assert.equal(persisted.shortcuts.save,"digit3");
  assert.equal(interfaceLayoutMatches(hidden,persisted),true);
  const restored=resetInterfaceLayout(persisted);
  assert.equal(interfaceLayoutMatches(restored,defaultConfig),true);
  assert.equal(restored.shortcuts.save,"digit3");
  assert.deepEqual(normalizeManagementConfig({hiddenHeader:["language","home","help"]}).hiddenHeader,["help"]);
});

test("code file extensions are read-only node properties and never assigned to folders", () => {
  const {tree}=makeSystemTree("code",t,config);
  const extension=node=>node.props.find(prop=>prop.id==="sys-extension")?.value;
  const definition=tree.propertyDefinitions.find(prop=>prop.id==="sys-extension");
  assert.equal(definition.type,"select");
  assert.ok(definition.options.includes(".tsx"));
  assert.ok(definition.options.includes(".scss"));
  assert.equal(new Set(definition.options).size,definition.options.length);
  assert.equal(definition.readOnly,true);
  assert.equal(extension(tree.nodes.find(node=>node.id==="file-app/page.tsx")),".tsx");
  assert.equal(extension(tree.nodes.find(node=>node.id==="file-src/shared/styles/globals.scss")),".scss");
  assert.equal(extension(tree.nodes.find(node=>node.id==="file-docs/APP-MANAGEMENT.md")),".md");
  assert.ok(tree.nodes.filter(node=>node.kind==="category").every(node=>!extension(node)));
  for(const kind of ["interface","operations"]){
    assert.ok(!makeSystemTree(kind,t,config).tree.propertyDefinitions.some(prop=>prop.id==="sys-extension"));
  }
  assert.ok(tree.nodes.every(node=>!node.image),"file extension must not grant access to the code");
});

test("code file roles are separate from extensions; only file nodes receive a role", () => {
  const {tree}=makeSystemTree("code",t,config);
  const fields=(path)=>Object.fromEntries(tree.nodes.find(node=>node.id==="file-"+path).props.map(prop=>[prop.id,prop.value]));
  assert.equal(fields("app/page.tsx")["sys-file-role"],"interface");
  assert.equal(fields("app/api/code-file/route.ts")["sys-file-role"],"server");
  assert.equal(fields("src/infrastructure/cloudflare/server.ts")["sys-file-role"],"infrastructure");
  assert.equal(fields("src/shared/styles/globals.scss")["sys-file-role"],"shared");
  assert.equal(fields("package.json")["sys-file-role"],"settings");
  assert.equal(fields("public/favicon.svg")["sys-file-role"],"assets");
  const role=tree.propertyDefinitions.find(prop=>prop.id==="sys-file-role");
  assert.equal(role.type,"select");
  assert.equal(role.readOnly,true);
  assert.ok(role.options.includes("infrastructure"));
  assert.deepEqual(role.dataTranslations.find(row=>row.source==="infrastructure").values,{
    ar:"بنية تحتية", en:"Infrastructure", de:"Infrastruktur",
  });
  assert.ok(tree.nodes.filter(node=>node.kind==="category").every(node=>!node.props.some(prop=>prop.id==="sys-file-role")));
});

test("code tree keeps private source access separate from its structural catalog", () => {
  const ordinary = makeSystemTree("code", t, config, {}, false);
  const admin = makeSystemTree("code", t, config, {}, true);
  assert.deepEqual(ordinary.tree, {
    ...admin.tree,
    nodes: admin.tree.nodes.map(node => ({ ...node, image: "" })),
  });
  assert.deepEqual(ordinary.entries, admin.entries);
  assert.deepEqual(admin.sourceReview.missing, []);
  const file = admin.tree.nodes.find(node => node.id === "file-src/features/app-management/system-code-tree.ts");
  assert.equal(file.parentId, "dir-src/features/app-management");
  assert.equal(systemSourcePath(file.image), "src/features/app-management/system-code-tree.ts");
});
