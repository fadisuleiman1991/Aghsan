import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

registerHooks({resolve(s,c,next) {
  if(s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s + ".ts", c.parentURL);
    if(existsSync(fileURLToPath(file))) return {url:file.href,shortCircuit:true};
  }
  return next(s,c);
}});
const {makeSystemTree} = await import("../src/features/app-management/system-tree-model.ts");
const {defaultManagementConfig} = await import("../src/shared/preferences/management-config.ts");
const {messages:m} = await import("../src/shared/i18n/translations.ts");
const {viewTabNames} = await import("../src/features/app-management/catalog.ts");
const {treeShortcuts} = await import("../src/features/tree-editor/editor-shortcuts.ts");
const {codePaths} = await import("../src/features/app-management/generated-code-tree.ts");
const config = defaultManagementConfig();
const make = kind => makeSystemTree(kind, s=>s, config, {}, true);
const source = path => readFileSync(new URL("../"+path, import.meta.url),"utf8");
const menuPath = "src/workspace/components/DesktopApplicationMenu.tsx";
const parse = (path, code=source(path))=>ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
function prop(node,name) {
  return node.attributes.properties.find(p=>ts.isJsxAttribute(p)&&p.name.getText()===name)?.initializer?.expression;
}
// Extract the actual menu surface, unioning conditional branches. Branch descendants
// are intentionally represented as choices under their documented parent operation.
function desktopSurface(code=source(menuPath)) {
  const file=parse(menuPath,code);
  const surface=new Map();
  function label(expr) {
    if(ts.isPropertyAccessExpression(expr)&&expr.expression.getText()==="m") {
      assert.ok(m[expr.name.text], "Unknown message: "+expr.getText());
      return [expr.name.text];
    }
    if(ts.isConditionalExpression(expr)) return [...label(expr.whenTrue),...label(expr.whenFalse)];
    if(ts.isCallExpression(expr)&&expr.expression.getText()==="t") return label(expr.arguments[0]);
    if(ts.isIdentifier(expr)&&["results","levelAction"].includes(expr.text)) {
      let init;
      function find(n){if(ts.isVariableDeclaration(n)&&n.name.getText()===expr.text)init=n.initializer;else ts.forEachChild(n,find);}
      find(file); assert.ok(init); return label(init);
    }
    if(expr.getText()==="viewTabNames[id]") return Object.keys(viewTabNames).map(id=>Object.keys(m).find(k=>m[k]===viewTabNames[id]));
    // Dynamic record keys are accepted only in the explicitly reviewed nested branches.
    return ["dynamic:"+expr.getText()];
  }
  function visit(n, section, branches=[]) {
    if(ts.isJsxElement(n)) {
      const o=n.openingElement, tag=o.tagName.getText();
      if(tag==="MenuSection") {
        const spread=o.attributes.properties.find(ts.isJsxSpreadAttribute);
        assert.ok(spread && ts.isCallExpression(spread.expression) && spread.expression.expression.getText()==="section");
        const id=spread.expression.arguments[0]; assert.ok(ts.isStringLiteral(id));
        section=id.text;
      }
      if(tag==="MenuBranch") {
        const labels=label(prop(o,"label")); assert.equal(labels.length,1);
        add(section,branches,labels[0]);
        branches=[...branches,labels[0]];
      }
      for(const child of n.children) visit(child,section,branches);
      return;
    }
    if(ts.isCallExpression(n)&&n.expression.getText()==="item"&&section) {
      for(const key of label(n.arguments[0])) add(section,branches,key);
    }
    if(ts.isJsxSelfClosingElement(n)&&n.tagName.getText()==="MenuItem"&&section) {
      for(const key of label(prop(n,"label"))) add(section,branches,key);
    }
    ts.forEachChild(n, child=>visit(child,section,branches));
  }
  function add(section,branches,key) {
    assert.ok(section,"Menu item outside named section");
    const location=[section,...branches].join("/");
    if(!surface.has(location))surface.set(location,new Set());
    surface.get(location).add(key);
  }
  visit(file);
  return surface;
}
const nested = {
  "view/desktopViewFormat/formatGridView/frontFace":["cardFormatStyle","cardFormatVisibility","cardFormatOrder"],
  "view/desktopViewFormat/formatGridView/backFace":["cardFormatStyle","cardFormatVisibility","cardFormatOrder"],
  "view/desktopViewFormat/formatSlideView/frontFace":["cardFormatStyle","cardFormatVisibility","cardFormatOrder"],
  "view/desktopViewFormat/formatSlideView/backFace":["cardFormatStyle","cardFormatVisibility","cardFormatOrder"],

  "view/desktopViewFormat":["formatOutlineView","formatTableView","formatGridView","formatSlideView"],
  "view/desktopViewFormat/formatTableView":["tableColumnFormatOptions","tableColumnVisibilityOptions","tableColumnOrderOptions","tableColumnFilterSortOptions","propertyOperationsTable"],
  "view/desktopViewFormat/formatGridView":["formatGeneralSettings","frontFace","backFace"],
  "view/desktopViewFormat/formatSlideView":["formatGeneralSettings","frontFace","backFace"],
  "file/desktopOpen":["browseTrees","dynamic:libraryName(entry, activeLanguage)","noRecentTrees"],
  "file/export":["dynamic:label"],
  "file/folderOperations":["dynamic:folderPath(app.folders,folder.id,activeLanguage)"],
  "file/import":["importAsANewTree","desktopImportIntoTree"],
  "view/dataTranslationReview":["dynamic:name","dataTranslationReviewReport","dataTranslationReviewOff"],
  "view/nodeShortcutDisplay":["dynamic:shortcutModeLabels[mode]"],
  "tools/advancedManagementTrees":["dynamic:label"],
  "settings/interfaceTheme":["dynamic:themeOptions[theme].label"],
  "settings/languageSettings":["dynamic:locales[code].name","dynamic:pack.name","languageSettings"],
  "settings/interfaceAnimations":["automaticFollowingDeviceSettings","turnAnimationsOff"],
  "settings/groupTreesBy":["folders","type","visibility"],
};
// Alternate labels of one operation, not separate operations.
const equivalents = {
  "file": {collaborationSubmit:"saveChanges",makePrivate:"requestPublication",publishPublicly:"requestPublication"},
  "view": {favoriteNodes:"manageFavorites",previousLevel:"desktopExpandCollapse",nodeOperations:"manageOperationMenu"},
  "edit": {nodeOperations:"manageOperationMenu"},
  "tools": {quizResult:"manageResults",taskProgress:"manageResults"},
};
const sorted=values=>[...new Set(values)].sort();
function checkDesktop(surface,nodes) {
  const actualLocations=sorted(surface.keys());
  const sections=sorted(nodes.filter(n=>n.parentId==="interface-desktop-menu").map(n=>n.id.slice("desktop-menu-".length)));
  assert.deepEqual(actualLocations.filter(x=>!x.includes("/")),sections,"desktop sections differ");
  assert.deepEqual(actualLocations.filter(x=>x.includes("/")),sorted(Object.keys(nested)),"desktop branch locations differ");
  for(const [location,keys] of surface) {
    if(location.includes("/")) {
      assert.deepEqual(sorted(keys),sorted(nested[location]),"Nested choices drift: "+location);
      continue;
    }
    const actual=sorted([...keys].map(key=>{
      const normalized=equivalents[location]?.[key]??key;
      assert.ok(m[normalized],"Unknown menu label "+location+"/"+key);
      return m[normalized];
    }));
    const documented=nodes.filter(n=>n.parentId==="desktop-menu-"+location);
    assert.deepEqual(actual,sorted(documented.map(n=>n.name)),"Missing, invented, or misplaced operation: "+location);
    assert.equal(documented.length,new Set(documented.map(n=>n.name)).size,"Duplicate documentation: "+location);
  }
}

test("desktop menu operations match interface tree locations in both directions",async()=>{
  const {systemTreeOptions}=await import("../src/features/app-management/system-tree-options.ts");
  const {tree}=make("interface");
  checkDesktop(desktopSurface(),tree.nodes);
  assert.equal(tree.nodes.find(n=>n.id==="operation-type-delete")?.parentId,"dialog-tree-ops");
  assert(!tree.nodes.some(n=>n.id==="tree-actions-type-delete"),"no duplicate delete operation");
  assert(!tree.nodes.some(n=>n.parentId==="dialog-tree-types"&&n.name===m.deleteTreeType),"no direct delete in type management");
  const picker=parse("src/features/app-management/SystemTreePicker.tsx");
  let rendersOptions=false;
  function scan(n){
    if(ts.isCallExpression(n)&&n.expression.getText()==="group.items.map")rendersOptions=true;
    ts.forEachChild(n,scan);
  }
  scan(picker);assert.ok(rendersOptions,"Picker no longer renders registered options");
  const canonical=tree.nodes.filter(n=>n.parentId?.startsWith("system-picker-section-"));
  const aliases=tree.nodes.filter(n=>n.parentId?.startsWith("menu-tools-system-section-"));
  assert.deepEqual(sorted(canonical.map(n=>n.id)),sorted(systemTreeOptions.map(o=>"system-picker-"+o.id)));
  assert.deepEqual(sorted(aliases.map(n=>n.shortcutTo)),sorted(canonical.map(n=>n.id)));
  for(const {id,label,section} of systemTreeOptions){
    assert.equal(canonical.find(n=>n.id==="system-picker-"+id)?.name,label);
    assert.equal(aliases.find(n=>n.id==="menu-tools-system-"+id)?.name,label);
    const sidebarAlias=tree.nodes.find(n=>n.id==="sidebar-origin-"+id);
    assert.equal(sidebarAlias?.parentId,"sidebar-origin-section-"+section);
    assert.equal(canonical.find(n=>n.id==="system-picker-"+id)?.parentId,"system-picker-section-"+section);
    assert.equal(aliases.find(n=>n.id==="menu-tools-system-"+id)?.parentId,"menu-tools-system-section-"+section);
    assert.equal(sidebarAlias?.shortcutTo,"system-picker-"+id);
    assert.equal(sidebarAlias?.name,label);
  }
});
test("parity rejects omitted, invented and misplaced menu operations",()=>{
  const surface=desktopSurface(), nodes=make("interface").tree.nodes;
  const target=nodes.find(n=>n.id==="menu-file-new-tree");
  assert.throws(()=>checkDesktop(surface,nodes.filter(n=>n!==target)),/misplaced operation: file/);
  assert.throws(()=>checkDesktop(surface,nodes.map(n=>n===target?{...n,parentId:"desktop-menu-edit"}:n)),/misplaced operation/);
  assert.throws(()=>checkDesktop(surface,[...nodes,{...target,id:"invented",name:"invented"}]),/misplaced operation/);
});
test("registered tree keyboard commands all have a documented operations node",()=>{
  const {tree,entries}=make("operations");
  const documented=tree.nodes.filter(n=>n.id.startsWith("op-"));
  assert.deepEqual(sorted(documented.map(n=>n.id.slice(3))),sorted(Object.keys(treeShortcuts)));
  for(const n of documented) assert.ok(entries.get(n.id).path,n.id);
});
test("code tree files exactly match generated allowlisted source inventory",()=>{
  const {tree,entries}=make("code");
  assert.deepEqual(sorted(tree.nodes.filter(n=>n.id.startsWith("file-")).map(n=>entries.get(n.id).path)),sorted(codePaths));
  assert.equal(tree.nodes.filter(n=>n.id.startsWith("file-")).length,codePaths.length);
});

// Inspect actual visible JSX button children, not tooltip labels or callbacks.
function actionButtonKeys(root) {
  const keys=[];
  function label(expr){
    if(ts.isPropertyAccessExpression(expr)&&expr.expression.getText()==="messages")return [expr.name.text];
    if(ts.isCallExpression(expr)&&expr.expression.getText()==="$tr")return label(expr.arguments[0]);
    if(ts.isConditionalExpression(expr))return [...label(expr.whenTrue),...label(expr.whenFalse)];
    if(expr.getText()==="resultsLabel")return ["quizResult","taskProgress"];
    // The canonical schema has no literal original tree. Its Back label
    // and ordinary property-tree return are the same registered operation.
    if(ts.isCallExpression(expr)&&expr.expression.getText()==="propertyTreeBackLabel"){
      const implementation=parse("src/domain/properties/property-tree.ts").getText();
      assert.match(implementation,/source\.id === canonicalPropertySourceId \? messages\.propertyTreeBack : messages\.propertyTreeReturn/);
      return ["propertyTreeReturn"];
    }
    assert.fail("Unclassified action label: "+expr.getText());
  }
  function visit(n){
    if(ts.isJsxElement(n)&&["ActionButton","button"].includes(n.openingElement.tagName.getText())){
      for(const child of n.children)if(ts.isJsxExpression(child)&&child.expression) {
        const expr=child.expression;
        if(ts.isConditionalExpression(expr)&&ts.isJsxSelfClosingElement(expr.whenTrue))continue;
        if(ts.isStringLiteral(expr))continue;
        keys.push(...label(expr));
      }
      return;
    }
    ts.forEachChild(n,visit);
  }
  visit(root);return keys;
}
function checkButtons(keys,nodes,parent,equivalent,only) {
  const actual=sorted(keys.map(k=>m[equivalent[k]??k]));
  assert.ok(actual.every(Boolean),"Unknown operation label");
  const documented=nodes.filter(n=>n.parentId===parent&&(!only||only.test(n.id)));
  assert.deepEqual(actual,sorted(documented.map(n=>n.name)),"Missing/invented operation in "+parent);
}
test("fullscreen action popover matches the corresponding shortcut branch",()=>{
  const file=parse("src/features/tree-editor/components/toolbar/FullscreenMoreActions.tsx");
  let branch;
  function find(n){if(ts.isConditionalExpression(n)&&n.condition.getText()==='screen === "actions"')branch=n.whenTrue;else ts.forEachChild(n,find);}
  find(file); assert.ok(branch,"Fullscreen actions branch moved");
  checkButtons(actionButtonKeys(branch),make("interface").tree.nodes,"fullscreen-more",{
    favoriteNodes:"manageFavorites",quizResult:"manageResults",taskProgress:"manageResults",
    saving:"saveChanges",collaborationSubmit:"saveChanges",
  });
});
test("tree actions dialog matches actual action buttons including conditional permissions",()=>{
  const file=parse("src/features/tree-editor/components/tree-settings/TreeOpsDialog.tsx");
  const keys=actionButtonKeys(file);
  // The canonical labeled ShareTreeButton is itself the visible action.
  function scan(n){if(ts.isJsxSelfClosingElement(n)&&n.tagName.getText()==="ShareTreeButton"&&prop(n,"tree")?.getText()==="tree")keys.push("shareTree");ts.forEachChild(n,scan);}
  scan(file);
  checkButtons(keys,make("interface").tree.nodes,"dialog-tree-ops",{
    libraryUnarchiveItem:"libraryArchiveItem",publishPublicly:"requestPublication",
    makePrivate:"requestPublication",awaitingAdministratorApproval:"requestPublication",
  },/^(?:tree-actions-|operation-type-delete$)/);
});
test("library metadata columns use projected model fields and their tree-type group",async()=>{
  const {presentationMetadataColumns}=await import("../src/domain/trees/presentation-columns.ts");
  const {tableColumnGroup}=await import("../src/features/tree-editor/table-column-groups.ts");
  const ctx={meta:true,showShortcutOriginal:false,relationLabels:new Map(),typeIds:[],typeNames:new Map(),translate:s=>s,originalName:()=>""};
  const api= presentationMetadataColumns(ctx);
  const fields = api.afterKindKeys.filter(key=>key.startsWith("meta"));
  const {librarySummaryKeys,librarySummaryType}=await import("../src/domain/meta/library-tree-metadata.ts");
  const expected=["metaNodeCount","metaVisibility","metaType","metaArchived","metaPermissionGiven","metaPermissionReceived",...librarySummaryKeys];
  assert.deepEqual(sorted(fields),sorted(expected));
  const model = parse("src/domain/trees/model.ts");
  const declared = new Set();
  function visit(n) {
    if(ts.isPropertySignature(n))declared.add(n.name.getText());
    ts.forEachChild(n,visit);
  }
  visit(model);
  const projection = ["src/application/meta-tree-service.ts","src/application/management-collaboration-projection.ts"].map(path=>parse(path));
  const produced=new Set();
  function collect(n) {
    if(ts.isPropertyAssignment(n))produced.add(n.name.getText());
    ts.forEachChild(n,collect);
  }
  projection.forEach(collect);
  for(const key of fields){
    const summary=librarySummaryKeys.includes(key);
    assert.equal(tableColumnGroup(key),summary && (librarySummaryType(key)!=="number"||key==="metaVersion")?"metadata":"treeType",key);
    assert.ok(declared.has(summary?"metaSummary":key),"Column absent in Node model: "+key);
    assert.ok(produced.has(summary?"metaSummary":key),"Column absent in server projection: "+key);
    assert.ok(api.byKey.has(key),"Column without value renderer: "+key);
  }
  assert.ok(presentationMetadataColumns({...ctx,meta:false}).afterKindKeys.every(key=>!key.startsWith("meta")));
});

test("action bar registered controls and utility slots match interface tree",()=>{
  const {tree}=make("interface");
  const controls=[];
  for(const path of ["TreeActions.tsx","CanvasActions.tsx"]) {
    const file=parse("src/features/tree-editor/components/toolbar/"+path);
    function walk(n) {
      if(ts.isCallExpression(n)&&n.expression.getText()==="managedShortcutProps") {
        assert.ok(ts.isStringLiteral(n.arguments[1]),"Dynamic toolbar command needs review");
        controls.push(n.arguments[1].text);
      }
      ts.forEachChild(n,walk);
    }
    walk(file);
  }
  // nodeMenu is a keyboard operation; search is rendered by SearchControl.
  const registered=tree.nodes.filter(n=>n.id.startsWith("toolbar-")&&["group-edit","group-selection"].includes(n.parentId)&&!n.shortcutTo)
    .map(n=>n.id.slice(8)).filter(id=>id!=="nodeMenu"&&id!=="tree-operations");
  assert.deepEqual(sorted(controls),sorted(registered),"Toolbar shortcut action drift");
  const toolbar=parse("src/workspace/components/WorkspaceToolbar.tsx");
  let utilities;
  function walk(n){
    if(ts.isVariableDeclaration(n)&&n.name.getText()==="utilityControls") {
      assert.ok(ts.isObjectLiteralExpression(n.initializer));
      utilities=n.initializer.properties.map(p=>p.name.getText());
    }
    ts.forEachChild(n,walk);
  }
  walk(toolbar);
  assert.ok(utilities);
  assert.deepEqual(sorted(utilities),sorted(tree.nodes.filter(n=>n.id.startsWith("utility-")).map(n=>n.id.slice(8))),"Toolbar utility drift");
  assert.equal(tree.nodes.find(n=>n.id==="dialog-tree-ops")?.parentId,"toolbar-tree-operations");
});

test("interface semantic representations keep dialogs beneath operations and verify audited messages", async()=>{
  const {interfaceNotices}=await import("../src/features/app-management/system-interface-notices.ts");
  const {validateNodes}=await import("../src/domain/trees/model.ts");
  const {dictionary}=await import("../src/shared/i18n/translations.ts");
  const expected=["part","operation","dialog-operation","dialog-confirmation","dialog-information","dialog-selection","message-success","message-error","message-warning","message-info"];
  for(const language of ["ar","de","en"]){
    const t=s=>dictionary[s]?.[language]??s;
    const {tree,entries}=makeSystemTree("interface",t,config,{},true,"desktop",language);
    const byId=new Map(tree.nodes.map(n=>[n.id,n]));
    assert.deepEqual(tree.nodeLevels.map(l=>l.id),expected);
    assert.deepEqual(tree.nodes.filter(n=>n.parentId==="system-app").map(n=>n.id),["interface-header","interface-sidebar","interface-workspace"]);
    validateNodes(tree.nodes.map(n=>({...n,image:""}))); // System source refs are virtual, not user uploads.
    for(const id of ["dialog-results","dialog-tree-creation-info","dialog-import-info","dialog-export-info","dialog-account-settings-info","dialog-community-info","dialog-full-details","dialog-interface-mode","dialog-system-trees"]){
      const node=byId.get(id);
      assert.ok(node,id);assert.notEqual(node.description,t(m.systemDescriptionAdvanced),"Unrelated library description: "+id);
    }
    for(const level of tree.nodeLevels){
      assert.ok(level.label);
      assert.equal(level.localizedName.variants[language],level.label);
      assert.ok(tree.nodes.some(n=>n.levelId===level.id),level.id);
    }
    for(const node of tree.nodes){
      assert.ok(expected.includes(node.levelId),node.id);
      if(node.levelId.startsWith("dialog-")){
        assert.equal(byId.get(node.parentId)?.levelId,"operation",node.id);
        if(node.shortcutTo)assert.equal(byId.get(node.shortcutTo)?.levelId,node.levelId,node.id);
      }
    }
    for(const [name,parent,kind,label,path] of interfaceNotices){
      const id="interface-notice-"+name;
      const n=byId.get(id);
      assert.equal(n.parentId,parent,id);
      assert.equal(n.levelId,kind,id);
      assert.equal(n.name,t(label),id);
      assert.equal(entries.get(id).path,path,id);
    }
  }
  // Inspect syntax, not the existence of files alone: each audited notice must
  // still reference its actual translated message in the original UI code.
  for(const [name,, , label,path] of interfaceNotices){
    const file=parse(path);
    let used=false;
    function scan(n){
      if(ts.isPropertyAccessExpression(n)&&["m","messages"].includes(n.expression.getText())&&m[n.name.text]===label)used=true;
      ts.forEachChild(n,scan);
    }
    scan(file);
    assert.ok(used,"Missing audited message in "+path+": "+name);
  }
  for(const kind of ["operations","code","tests"])assert.equal(make(kind).tree.nodeLevels,undefined);
});

test("five scoped interface visibility and activation fields preserve audited rules",async()=>{
  const {interfaceConditions,interfaceConditionFor,addInterfaceConditions,interfaceConditionRule,interfaceConditionColumnValues,interfaceVisibilityClassification,interfaceConditionCell}=await import("../src/features/app-management/interface-conditions.ts");
  const {interfaceVisibilityProperty,visibilityKindProperty,visibilityDescriptionProperty,activationKindProperty,activationDescriptionProperty,interfaceConditionProperties,retiredInterfaceConditionColumns}=await import("../src/features/app-management/interface-condition-keys.ts");
  const {localizedPropertyValue}=await import("../src/domain/properties/localized-tree-properties.ts");
  const {conditionKinds,interfaceConditionKinds}=await import("../src/features/app-management/interface-condition-kinds.ts");
  const {dictionary}=await import("../src/shared/i18n/translations.ts");
  const {desktopConditions}=await import("../src/features/app-management/interface-desktop-conditions.ts");
  const compact=s=>s.replace(/\s+/g,"");
  const astText=new Map();
  function tokens(path){
    if(!astText.has(path)){
      const file=parse(path), nodes=new Set();
      function scan(n){nodes.add(compact(n.getText(file)));ts.forEachChild(n,scan);}
      scan(file);astText.set(path,nodes);
    }
    return astText.get(path);
  }
  for(const [id,pair] of Object.entries(interfaceConditions)){
    assert.equal(pair.length,2,id);
    for(const c of pair){
      assert.ok(c.key && c.ar && c.en && c.de,id);
      for(const [path,expression] of c.evidence)
        assert.ok(tokens(path).has(compact(expression)), "Stale condition evidence: "+id+" / "+path+" / "+expression);
    }
  }
  for(const language of ["ar","en","de"]){
    const tr=s=>dictionary[s]?.[language]??s;
    const {tree}=makeSystemTree("interface",tr,config,{},true,"desktop",language);
    const byId=new Map(tree.nodes.map(n=>[n.id,n]));
    for(const id of Object.keys(desktopConditions))assert.ok(byId.has(id),"Undocumented desktop condition: "+id);
    for(const node of tree.nodes){
      const pair=interfaceConditionFor(node);
      if(node.levelId==="operation") assert.ok(interfaceConditions[node.id],"Operation condition needs audit: "+node.id);
      for(const [i,scope] of ["visibility","activation"].entries()){
        const rule=interfaceConditionRule(node,scope);
        assert.equal(rule.condition,pair[i]);
        assert.ok(Object.hasOwn(conditionKinds,pair[i].key), "Unclassified audited rule "+pair[i].key);
        assert.ok(rule.kinds.length&&rule.kinds.every(kind=>interfaceConditionKinds.includes(kind)));
        const description=i===0?visibilityDescriptionProperty:activationDescriptionProperty;
        const kind=i===0?visibilityKindProperty:activationKindProperty;
        assert.equal(interfaceConditionCell(node,"p:"+description,language,tr),pair[i][language]);
        assert.deepEqual(interfaceConditionColumnValues(node,"p:"+kind,language),[...rule.kinds]);
      }
      for(const id of interfaceConditionProperties){
        const definition=tree.propertyDefinitions.find(p=>p.id===id);
        const description=[visibilityDescriptionProperty,activationDescriptionProperty].includes(id);
        assert.equal(definition.type,description?"multiline":"select");
        assert.equal(definition.readOnly,true);
        const property=node.props.find(p=>p.id===id);
        const value=property?.value;
        assert.equal(typeof value,"string");
        assert.equal(property.translations[language],interfaceConditionCell(node,"p:"+id,language,tr));
        assert.equal(localizedPropertyValue(node,property,language,definition.type,undefined,definition),interfaceConditionCell(node,"p:"+id,language,tr));
        assert.equal(node.props.filter(p=>p.id===id).length,1);
        if(!description){
          assert.ok(!value||value.split(",").every(v=>definition.options.includes(v)));
          assert.ok(definition.options.every(v=>definition.dataTranslations.find(t=>t.source===v).values[language]));
        }
      }
    }
    assert.deepEqual(tree.propertyDefinitions.filter(p=>interfaceConditionProperties.includes(p.id)).map(p=>p.id),[...interfaceConditionProperties]);
    assert.ok(tree.propertyDefinitions.every(p=>!retiredInterfaceConditionColumns.includes("p:"+p.id)));
    assert.deepEqual(tree.propertyDefinitions.find(p=>p.id===interfaceVisibilityProperty).options,["visible","hidden"]);
    for(const id of [visibilityKindProperty,activationKindProperty])assert.equal(tree.propertyDefinitions.find(p=>p.id===id).options.length,interfaceConditionKinds.length);
    for(const id of [visibilityDescriptionProperty,activationDescriptionProperty])assert.deepEqual(tree.propertyDefinitions.find(p=>p.id===id).options,[]);
    assert.equal(interfaceVisibilityClassification(byId.get("system-app")),"","Unaudited root is not inferred visible");
    assert.equal(interfaceVisibilityClassification(byId.get("toolbar-save")),"visible");
    assert.equal(interfaceConditionCell(byId.get("toolbar-save"),"p:"+interfaceVisibilityProperty,language,tr),tr(m.conditionVisibilityVisible));
    const hiddenConfig={...config,hiddenHeader:["help"]};
    const hiddenTree=makeSystemTree("interface",tr,hiddenConfig,{},true,"desktop",language).tree;
    const hiddenHelp=hiddenTree.nodes.find(n=>n.id==="header-help");
    assert.equal(interfaceVisibilityClassification(hiddenHelp),"hidden","Explicit saved layout hides help");
    assert.equal(interfaceConditionCell(hiddenHelp,"p:"+interfaceVisibilityProperty,language,tr),tr(m.conditionVisibilityHidden));
    assert.equal(hiddenTree.propertyDefinitions.filter(p=>p.id===interfaceVisibilityProperty).length,1,"Reuse layout property rather than create a sixth column");
    assert.equal(hiddenHelp.props.filter(p=>p.id===interfaceVisibilityProperty).length,1);
    assert.equal(interfaceConditionCell(hiddenHelp,"p:"+visibilityDescriptionProperty,language,tr),interfaceConditionFor(hiddenHelp)[0][language],"Retain the audited guard even when explicitly hidden");
    const saveIds=["toolbar-save","fullscreen-save","menu-file-save"];
    const saveRules=saveIds.map(id=>interfaceConditionFor(byId.get(id)));
    assert.equal(new Set(saveRules.map(p=>p[1].key)).size,1,"Same save guard across entry points");
    assert.equal(new Set(saveRules.map(p=>p[0].key)).size,3,"Different visibility for toolbar, fullscreen and menu");
    assert.notEqual(saveRules[0][0].key,saveRules[0][1].key);
    assert.ok(byId.get("menu-file-save").shortcutTo,"Check the occurrence itself, not just its canonical target");
  }
  const actionSource=parse("src/features/tree-editor/hooks/useTreeCommandActions.ts");
  const expected={
    add:"!canEdit || busy",
    save:"layoutHistory ? busy || !layoutHistory.canSave : !canEdit || busy || !dirty",
    undo:"layoutHistory ? busy || !layoutHistory.canUndo : !canEdit || busy || !past?.length",
    redo:"layoutHistory ? busy || !layoutHistory.canRedo : !canEdit || busy || !future?.length",
  };
  const actual={};
  function scan(n){
    if(ts.isPropertyAssignment(n)&&Object.hasOwn(expected,n.name.getText())&&ts.isObjectLiteralExpression(n.initializer)){
      const disabled=n.initializer.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText()==="disabled");
      if(disabled)actual[n.name.getText()]=compact(disabled.initializer.getText());
    }
    ts.forEachChild(n,scan);
  }
  scan(actionSource);
  assert.deepEqual(actual,Object.fromEntries(Object.entries(expected).map(([k,v])=>[k,compact(v)])));
  const toolbarSource=parse("src/features/tree-editor/components/toolbar/TreeActions.tsx");
  let saveGuard=false;
  function scanToolbar(n){
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.AmpersandAmpersandToken&&
      compact(n.left.getText())===compact("showEditing && (canEdit || layoutHistory)")&&n.right.getText().includes("commands.save.disabled"))
      saveGuard=true;
    ts.forEachChild(n,scanToolbar);
  }
  scanToolbar(toolbarSource);assert.ok(saveGuard,"Toolbar save visibility changed");
  for(const kind of ["operations","code","tests"]){
    const tree=make(kind).tree;
    assert.equal(addInterfaceConditions(tree,s=>s),tree);
    assert.ok(tree.propertyDefinitions.every(p=>!interfaceConditionProperties.includes(p.id)));
  }
});
