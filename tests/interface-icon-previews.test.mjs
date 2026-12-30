import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mockMenuDocument, makePromptWrapper } from "./helpers/ui-controls.mjs";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
registerHooks({
  resolve(s,c,next) {
    if(s.startsWith(".")&&!/\.[a-z]+$/i.test(s)) for(const ext of [".tsx",".ts"]){
      const f=new URL(s+ext,c.parentURL);
      if(existsSync(fileURLToPath(f)))return {url:f.href,shortCircuit:true};
    }
    return next(s,c);
  },
  load(url,c,next) {
    if(url.startsWith("file:")&&/\.tsx?$/.test(url)&&!url.includes("node_modules")){
      const file=fileURLToPath(url);
      return {format:"module",source:ts.transpileModule(readFileSync(file,"utf8"),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true};
    }
    return next(url,c);
  }
});
mockMenuDocument();
const h=React.createElement;
const {makeSystemTree}=await import("../src/features/app-management/system-tree-model.ts");
const {systemGlyphs}=await import("../src/features/app-management/system-glyphs.ts");
const {SystemNodeContext,SystemIconValue}=await import("../src/features/app-management/SystemNodeContext.tsx");
const {interfaceIconProperty,isInterfaceIconColumn}=await import("../src/features/app-management/interface-condition-keys.ts");
const {defaultManagementConfig}=await import("../src/shared/preferences/management-config.ts");
const {desktopMenuIcons}=await import("../src/workspace/components/desktop-menu-icons.ts");
const {messages}=await import("../src/shared/i18n/translations.ts");
const {translateText}=await import("../src/shared/i18n/i18n.ts");
const {baseTypes}=await import("../src/domain/trees/model.ts");
const {useTreeColumns}=await import("../src/features/tree-editor/hooks/useTreeColumns.ts");
const {Preferences}=await import("../src/features/preferences/preferences.tsx");
const {useWorkspaceController}=await import("../src/workspace/controller.tsx");
const {WorkspaceContext}=await import("../src/workspace/context.tsx");
const {useTableColumns}=await import("../src/features/tree-editor/hooks/useTableColumns.ts");
const {default:TableView}=await import("../src/features/tree-editor/components/table/TableView.tsx");
const {default:TreeOutline}=await import("../src/features/tree-editor/components/outline/TreeOutline.tsx");
const {default:NodeCard}=await import("../src/features/tree-editor/components/cards/NodeCard.tsx");
const {GalleryHorizontal,Presentation,ClipboardList,Settings2,SquareCheckBig,Eye,Rows3,FlipHorizontal}=await import("lucide-react");
const withPrompts=await makePromptWrapper();
const key="p:"+interfaceIconProperty;
const config=defaultManagementConfig();
test("interface icon identifiers and SVG previews match real controls in each language",()=>{
 for(const language of ["ar","en","de"]){
  const {tree,entries}=makeSystemTree("interface",s=>translateText(s,language),config);
  for(const node of tree.nodes){
    const value=node.props.find(p=>p.id===interfaceIconProperty)?.value;
    assert.equal(value,entries.get(node.id).glyph,node.id);
    assert.ok(systemGlyphs[value],node.id+" / "+value);
    assert.equal(value,systemGlyphs[value].displayName,node.id);
  }
  const glyph=id=>systemGlyphs[entries.get(id).glyph];
  assert.equal(glyph("toolbar-slides"),GalleryHorizontal);
  assert.equal(glyph("menu-view-slides"),Presentation);
  assert.equal(glyph("menu-view-select-all"),SquareCheckBig);
  assert.equal(glyph("operation-quiz-exam"),ClipboardList);
  assert.equal(glyph("column-settings-size-alignment"),Settings2);
  assert.equal(glyph("column-settings-display"),Eye);
  assert.equal(glyph("format-grid-export-cards-per-row"),Rows3);
  assert.equal(glyph("format-grid-export-faces"),FlipHorizontal);
  assert.equal(tree.nodes.find(n=>n.id==="format-grid-export").parentId,"menu-file-export-current-view");
  for(const id of ["format-outline-export","format-table-export","format-slides-export"])assert(!entries.has(id),id);
  for(const [id,message] of [
    ["menu-file-home",messages.home],["menu-file-filtered-copy",messages.saveACopyUsingCurrentFilters],
    ["menu-edit-paste",messages.desktopPaste],["menu-settings-application-settings",messages.applicationSettings],
  ])assert.equal(glyph(id),desktopMenuIcons[message],id);
  const node=tree.nodes.find(n=>n.id==="menu-view-slides");
  const value=entries.get(node.id).glyph;
  const context={showIconProperty:true,iconFor:id=>glyph(id)};
  const html=renderToStaticMarkup(h(SystemNodeContext.Provider,{value:context},h(SystemIconValue,{node,value})));
  assert.match(html,/data-system-icon-value="Presentation"[^>]*><svg[^>]*class="lucide lucide-presentation"/);
  assert.match(html,/<bdi dir="ltr">Presentation<\/bdi>/);
  assert.doesNotMatch(renderToStaticMarkup(h(SystemIconValue,{node,value})),/<svg/);
 }
});
test("interface icon metadata belongs to its occurrence, including shortcut rows",()=>{
  const {tree,entries}=makeSystemTree("interface",s=>s,config);
  const node=tree.nodes.find(n=>n.shortcutTo&&n.props.some(p=>p.id===interfaceIconProperty));
  assert.ok(node?.shortcutTo);
  function Probe(){
    const columns=useTreeColumns({
      tree,types:baseTypes,view:"table",viewerId:null,language:"en",answerDictionaries:[],
      $tr:s=>s,settingsReady:false,settingsOwner:null,hasNodeShortcuts:true,shortcutMode:"all",
      shortcutTarget:n=>tree.nodes.find(x=>x.id===n.shortcutTo),
    });
    assert.ok(columns.appliesTo(node,key));
    assert.equal(columns.cell(node,key),entries.get(node.id).glyph);
    assert.equal(columns.filterValue(node,key),entries.get(node.id).glyph);
    assert.ok(columns.propsFor(node).some(p=>p.id===interfaceIconProperty));
    return null;
  }
  renderToStaticMarkup(h(Probe));
  assert.ok(isInterfaceIconColumn(tree.id,key));
  assert.ok(!isInterfaceIconColumn("ordinary",key));
});
test("outline, table and full details render interface icon SVG without duplicate name glyphs",()=>{
  const {tree:source,entries}=makeSystemTree("interface",s=>s,config);
  const node={...source.nodes.find(n=>n.id==="menu-view-slides"),parentId:null};
  const tree={...source,nodes:[node]};
  const system={showIconProperty:true,iconFor:id=>systemGlyphs[entries.get(id)?.glyph]};
  function Harness({view,component}){
    const base=useWorkspaceController();
    const columns=useTreeColumns({
      tree,types:baseTypes,view,viewerId:null,language:"en",answerDictionaries:[],
      $tr:s=>s,settingsReady:false,settingsOwner:null,hasNodeShortcuts:true,shortcutMode:"all",
      shortcutTarget:()=>undefined,
    });
    const keys=["name",key];
    const tableColumns=useTableColumns(keys,"guest:"+tree.id,keys);
    const value={...base,...columns,tree,view,keys,cardColumnKeys:keys,tableColumns,selected:node.id,
      current:node,owned:false,canEdit:false,visibleRows:[{node,depth:0}],expanded:new Set(),multiIds:new Set(),
      levelNodes:[node],outlineRows:[{node,depth:0}],activeType:baseTypes.find(t=>t.id==="stem"),
      shortcutTarget:()=>undefined};
    return h(WorkspaceContext.Provider,{value},h(SystemNodeContext.Provider,{value:system},
      component==="table"?h(TableView):component==="outline"?h(TreeOutline):h(NodeCard,{node,staticDetails:true,inspector:true})));
  }
  for(const [component,view] of [["outline","tree"],["table","table"],["details","grid"]]){
    const html=renderToStaticMarkup(h(Preferences,{initialLanguage:"en"},withPrompts(h(Harness,{view,component}))));
    if(component==="outline") assert.match(html,/class="lucide lucide-presentation system-node-icon"/,component);
    else {
      assert.match(html,/data-system-icon-value="Presentation"[^>]*><svg[^>]*class="lucide lucide-presentation"/,component);
      assert.doesNotMatch(html,/class="lucide lucide-presentation system-node-icon"/,component);
    }
  }
});
test("configured grid and slide card faces render icon field previews",async()=>{
  const {create,act}=await import("react-test-renderer");
  const {TransientSettings,useSettings}=await import("../src/features/preferences/settings-store.tsx");
  const {tree,entries}=makeSystemTree("interface",s=>s,config);
  const node=tree.nodes.find(n=>n.id==="menu-view-slides");
  const system={showIconProperty:true,iconFor:id=>systemGlyphs[entries.get(id)?.glyph]};
  const field={key,showName:true,expression:""};
  function Probe({view}){
    const settings=useSettings();
    React.useEffect(()=>settings.set("tree:"+tree.id+":cardFaces",{front:[field],back:[],slides:{front:[field],back:[]}}),[]);
    const columns=useTreeColumns({
      tree,types:baseTypes,view,viewerId:null,language:"en",answerDictionaries:[],
      $tr:s=>s,settingsReady:true,settingsOwner:"test",hasNodeShortcuts:true,shortcutMode:"all",
      shortcutTarget:n=>tree.nodes.find(x=>x.id===n.shortcutTo),
    });
    const value={...columns,tree,view,multiIds:new Set(),selected:node.id,activeType:{semantics:"content"},
      owned:false,canEdit:false,cardFace:"image",$tr:s=>s,shortcutTarget:n=>tree.nodes.find(x=>x.id===n.shortcutTo),
      setSelected(){},setOps(){}};
    return h(WorkspaceContext.Provider,{value},h(SystemNodeContext.Provider,{value:system},h(NodeCard,{node})));
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  for(const view of ["grid","slides"]){
    let instance;
    await act(async()=>{instance=create(h(TransientSettings,{owner:"test"},h(Probe,{view})))});
    const preview=instance.root.findByProps({"data-system-icon-value":"Presentation"});
    assert.match(preview.findByType("svg").props.className,/lucide-presentation/);
    assert.equal(instance.root.findAllByType("svg").filter(svg=>svg.props.className?.includes("lucide-presentation")).length,1);
    await act(async()=>instance.unmount());
  }
});

test("mobile input-only multiline clipboard creates nodes in the actual outline and mobile table",async()=>{
 const {create,act}=await import("react-test-renderer");
 const {DirectEntryProvider,DirectEntryToggle}=await import("../src/features/tree-editor/components/DirectEntry.tsx");
 const {TransientSettings}=await import("../src/features/preferences/settings-store.tsx");
 const {visibleOutline}=await import("../src/domain/trees/model.ts");
 const type=baseTypes.find(t=>t.id==="stem")??baseTypes[0];
 const parent={id:"parent",parentId:null,kind:"category",name:"Parent",props:[],description:"",color:"#123456",image:"",order:0};
 const startTree={id:"test-mobile-paste",name:"Test",type:type.id,nodes:[parent]};
 const priorWindow=globalThis.window; globalThis.window={addEventListener(){},removeEventListener(){}};
 const priorDocument=globalThis.document; globalThis.document=Object.assign(new EventTarget(),priorDocument,{documentElement:{lang:"ar",dir:"rtl",dataset:{}},title:"",querySelector(){return null;}});
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 globalThis.requestAnimationFrame=(fn)=>{fn();return 1;};
 let base;
 function Capture(){base=useWorkspaceController();return null;}
 renderToStaticMarkup(h(Preferences,{initialLanguage:"en"},withPrompts(h(Capture))));
 for (const view of ["tree","table"]) {
  let commits=0,saved,error,instance;
  function Probe(){
   const [nodes,setNodes]=React.useState(startTree.nodes);
   const [expanded,setExpanded]=React.useState(new Set([parent.id]));
   const tree={...startTree,nodes};
   const columns=useTreeColumns({tree,types:baseTypes,view,viewerId:null,language:"en",answerDictionaries:[],$tr:s=>s,settingsReady:false,settingsOwner:null,hasNodeShortcuts:false,shortcutMode:"all",shortcutTarget:()=>undefined});
   const keys=["name","description"];
   const tableColumns=useTableColumns(keys,"guest:"+tree.id,keys);
   const rows=visibleOutline(nodes,null,expanded);
   const value={...base,...columns,tree,view,keys,cardColumnKeys:keys,tableColumns,selected:parent.id,current:parent,owned:true,canEdit:true,visibleRows:rows,expanded,multiIds:new Set(),levelNodes:nodes,outlineRows:rows,activeType:type,displayLimit:200,scope:null,displayScope:null,sortActive:false,searchActive:false,shortcutTarget:()=>undefined,setExpanded,setSelected(){},setError(e){error=e;},commit(next){commits++;saved=next;setNodes(next);return true;}};
   return h(WorkspaceContext.Provider,{value},h(DirectEntryProvider,null,h(DirectEntryToggle),view==="tree"?h(TreeOutline):h(TableView,{desktop:false})));
  }
  await act(async()=>{instance=create(h(TransientSettings,{owner:"test"},withPrompts(h(Probe))))});
  const field=()=>instance.root.findAllByType("textarea").find(t=>t.props["data-entry-editor"]!==undefined);
  await act(()=>instance.root.findByProps({"data-direct-entry-toggle":""}).props.onClick());
  const anchor=instance.root.findAllByType("button").find(b=>b.props["data-entry-node"]===parent.id&&b.props["data-entry-column"]==="name");
  await act(()=>anchor.props.onClick());
  // An input event, not a paste event, is intentionally the only delivery.
  // Some Android IMEs supply no payload. More than 200 combined characters
  // must not be truncated just because each individual name has that limit.
  const text="A".repeat(150)+"\n"+"B".repeat(150);
  assert.equal(field().props.maxLength,undefined);
  await act(()=>field().props.onChange({currentTarget:{value:"Parent"+text},nativeEvent:{inputType:"insertText",data:null}}));
  assert.equal(error,undefined);
  assert.equal(commits,1);
  assert.deepEqual(saved.map(n=>n.name),["Parent","A".repeat(150),"B".repeat(150)]);
  await act(()=>instance.unmount());
 }
 globalThis.window=priorWindow;globalThis.document=priorDocument;
});
