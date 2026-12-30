import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.document={addEventListener(){},removeEventListener(){}};
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:CanvasActions}=await import('../src/features/tree-editor/components/toolbar/CanvasActions.tsx');
const {default:GridView}=await import('../src/features/tree-editor/components/cards/GridView.tsx');
let columns=0,instance,chooseColumns;
const {resolvedGridTracks,outlineIndentStep}=await import("../src/features/tree-editor/hooks/useViewFormatting.ts");
assert.equal(resolvedGridTracks("217px 217px 217px"),3);
assert.equal(resolvedGridTracks("none"),undefined);
assert.deepEqual(["narrow","normal","wide"].map(outlineIndentStep),[14,22,30]);
function Harness(){const [count,setCount]=React.useState(columns);columns=count;chooseColumns=setCount;return React.createElement(WorkspaceContext.Provider,{value:{$tr:x=>x,gridColumns:count,autoGridColumns:3,setGridColumns:setCount,view:'grid',tree:{nodes:[]},levelNodes:[],multiIds:new Set(),owned:false,expanded:new Set(),displayLimit:50}},React.createElement(React.Fragment,null,React.createElement(CanvasActions),React.createElement(GridView)))}
await act(async()=>{instance=create(React.createElement(Harness))});
assert.equal(instance.root.findByProps({className:'grid-view'}).props.style.gridTemplateColumns,undefined);
assert.equal(instance.root.findByProps({className:'grid-view'}).props.style['--ui-grid-card-count'],3);
const gridTrigger=()=>instance.root.findAllByType('button').find(button=>button.props.className==='icon-button grid-columns-control');
assert.match(gridTrigger().props['aria-label'], /3/,'automatic count remains accessible');
assert.equal(gridTrigger().findAllByType('span').length,0,'no visible count badge');
await act(async()=>chooseColumns(4));
assert.match(gridTrigger().props['aria-label'], /4/,'chosen count remains accessible');
assert.equal(gridTrigger().findAllByType('span').length,0,'no visible count badge');
assert.equal(columns,4);assert.equal(instance.root.findByProps({className:'grid-view'}).props.style.gridTemplateColumns,'repeat(4, minmax(0, 1fr))');
assert.equal(instance.root.findByProps({className:'grid-view'}).props.style['--ui-grid-card-count'],4);
await act(async()=>chooseColumns(0));
assert.equal(instance.root.findByProps({className:'grid-view'}).props.style.gridTemplateColumns,undefined);
assert.equal(instance.root.findByProps({className:'grid-view'}).props.style['--ui-grid-card-count'],3);
await act(async()=>instance.unmount());
console.log('PASS grid count switches between exact columns and automatic layout');

// Bulk selection follows all view results, including results outside the rendered page.
const nodes = ['parent', 'match', 'hidden', 'unloaded'].map(id => ({id, parentId:null}));
let selection = new Set(['hidden']);
let selectionContext;
function SelectionHarness({view, limit = 2, slide = 0, grouped = false, selectionOnly = false}) {
  const [ids, setIds] = React.useState(selection);
  selection = ids;
  selectionContext = {view, owned:!selectionOnly,selectionOnly, tree:{nodes}, multiIds:ids, setMultiIds:setIds,
    flatShortcutView:grouped, groupedShortcutView:grouped, shortcutGroupParents:new Set(), closedShortcutGroups:new Set(),
    expanded:new Set(), outlineRows:nodes.slice(0,2).map(node=>({node})),
    visibleRows:[{node:nodes[1]}, {node:nodes[3]}],
    levelNodes:[nodes[1], nodes[3]], displayLimit:limit, slide, $tr:x=>x};
  return React.createElement(WorkspaceContext.Provider,{value:selectionContext},React.createElement(CanvasActions));
}
for (const [view, limit, slide, expected] of [
  ['tree', 2, 0, ['parent','match']],
  ['table', 1, 0, ['match','unloaded']],
  ['grid', 1, 0, ['match','unloaded']],
  ['slides', 2, 1, ['match','unloaded']],
]) {
  selection = new Set(['hidden']);
  await act(async()=>{instance=create(React.createElement(SelectionHarness,{view,limit,slide}))});
  await act(async()=>instance.root.findByProps({'aria-label':'تحديد الكل'}).props.onChange());
  assert.deepEqual([...selection], expected, view+' selects all current results and clears old hidden selection');
  assert.equal(instance.root.findByProps({'aria-label':'تحديد الكل'}).props.checked, true);
  await act(async()=>instance.root.findByProps({'aria-label':'تحديد الكل'}).props.onChange());
  assert.equal(selection.size, 0);
  await act(async()=>instance.unmount());
}
console.log('PASS select all follows collapsed/filtered rows, ignoring pagination and selecting the current slide level');
for (const view of ["tree","table","grid","slides"]) {
  selection = new Set(["hidden"]);
  await act(async()=>{instance=create(React.createElement(SelectionHarness,{view,grouped:true}))});
  await act(async()=>instance.root.findByProps({'aria-label':'تحديد الكل'}).props.onChange());
  assert.deepEqual([...selection],view==="tree"?["parent","match"]:["match","unloaded"]);
  assert.ok(!selection.has("hidden"));
  await act(async()=>instance.unmount());
}
console.log("PASS select all in grouped shortcut views retains only projected row IDs");

for(const view of ["tree","table","grid","slides"]){
 selection=new Set();
 await act(async()=>{instance=create(React.createElement(SelectionHarness,{view,selectionOnly:true}));});
 const selectAll=instance.root.findByProps({"data-tree-select-all":true});
 assert.equal(selectAll.props.disabled,false);
 await act(async()=>selectAll.props.onChange());
 assert.deepEqual([...selection],view==="tree"?["parent","match"]:["match","unloaded"]);
 assert.equal(selectionContext.owned,false);
 await act(async()=>instance.unmount());
}
console.log("PASS permission selection uses standard select-all in four views without content edit ownership");
