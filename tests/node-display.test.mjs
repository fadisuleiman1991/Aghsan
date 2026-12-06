import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:CanvasActions}=await import('../src/features/tree-editor/components/CanvasActions.tsx');
const {default:GridView}=await import('../src/features/tree-editor/components/GridView.tsx');
let columns=0,instance;
function Harness(){const [count,setCount]=React.useState(columns);columns=count;return React.createElement(WorkspaceContext.Provider,{value:{$tr:x=>x,gridColumns:count,setGridColumns:setCount,view:'grid',tree:{nodes:[]},levelNodes:[],multiIds:new Set(),owned:false,expanded:new Set(),displayLimit:50}},React.createElement(React.Fragment,null,React.createElement(CanvasActions),React.createElement(GridView)))}
await act(async()=>{instance=create(React.createElement(Harness))});
assert.equal(instance.root.findByProps({className:'grid-view'}).props.style,undefined);
await act(async()=>instance.root.findByProps({'aria-label':'عدد البطاقات في السطر'}).props.onChange({target:{value:'4'}}));
assert.equal(columns,4);assert.equal(instance.root.findByProps({className:'grid-view'}).props.style.gridTemplateColumns,'repeat(4, minmax(0, 1fr))');
await act(async()=>instance.root.findByProps({'aria-label':'عدد البطاقات في السطر'}).props.onChange({target:{value:'0'}}));
assert.equal(instance.root.findByProps({className:'grid-view'}).props.style,undefined);
await act(async()=>instance.unmount());
console.log('PASS grid count switches between exact columns and automatic layout');

// Bulk selection follows rendered rows, including ancestor context in tree view.
const nodes = ['parent', 'match', 'hidden', 'unloaded'].map(id => ({id, parentId:null}));
let selection = new Set(['hidden']);
let selectionContext;
function SelectionHarness({view, limit = 2, slide = 0}) {
  const [ids, setIds] = React.useState(selection);
  selection = ids;
  selectionContext = {view, owned:true, tree:{nodes}, multiIds:ids, setMultiIds:setIds,
    expanded:new Set(), outlineRows:nodes.slice(0,2).map(node=>({node})),
    visibleRows:[{node:nodes[1]}, {node:nodes[3]}],
    levelNodes:[nodes[1], nodes[3]], displayLimit:limit, slide, $tr:x=>x};
  return React.createElement(WorkspaceContext.Provider,{value:selectionContext},React.createElement(CanvasActions));
}
for (const [view, limit, slide, expected] of [
  ['tree', 2, 0, ['parent','match']],
  ['table', 1, 0, ['match']],
  ['grid', 1, 0, ['match']],
  ['slides', 2, 1, ['unloaded']],
]) {
  selection = new Set(['hidden']);
  await act(async()=>{instance=create(React.createElement(SelectionHarness,{view,limit,slide}))});
  await act(async()=>instance.root.findByProps({'aria-label':'تحديد الكل'}).props.onChange());
  assert.deepEqual([...selection], expected, view+' selects only displayed nodes and clears hidden selection');
  assert.equal(instance.root.findByProps({'aria-label':'تحديد الكل'}).props.checked, true);
  await act(async()=>instance.root.findByProps({'aria-label':'تحديد الكل'}).props.onChange());
  assert.equal(selection.size, 0);
  await act(async()=>instance.unmount());
}
console.log('PASS select all respects collapsed/filtered rows, load limit and current slide');
