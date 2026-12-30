import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeColumns,columnRegions,toggleColumn,moveColumn,bulkColumnVisibility,bulkColumnPinning} from '../src/features/tree-editor/table-columns.ts';
const keys=['name','kind','description','color','image'];
let state=normalizeColumns(null,keys);
assert.deepEqual(columnRegions(state,keys,false),{pinned:['name'],free:keys.slice(1)});
assert.deepEqual(columnRegions(state,keys,true),{pinned:[],free:keys});
state=toggleColumn(state,'description',keys,false);
assert.deepEqual(columnRegions(state,keys,false).pinned,['name','description']);
state=moveColumn(state,'description','name',keys,false);
assert.deepEqual(columnRegions(state,keys,false).pinned,['description','name']);
const rememberedPinned=[...state.pinnedOrder];
state=toggleColumn(state,'description',keys,false);
assert.deepEqual(columnRegions(state,keys,false).free,['kind','description','color','image']);
state=moveColumn(state,'description','image',keys,false);
assert.deepEqual(columnRegions(state,keys,false).free,['kind','color','image','description']);
const rememberedFree=[...state.freeOrder];
state=toggleColumn(state,'description',keys,false);
assert.deepEqual(columnRegions(state,keys,false).pinned,['description','name']);
assert.deepEqual(state.freeOrder,rememberedFree);assert.deepEqual(state.pinnedOrder,rememberedPinned);
state=toggleColumn(state,'description',keys,false);
assert.deepEqual(columnRegions(state,keys,false).free,['kind','color','image','description']);
state=toggleColumn(state,'name',keys,false);
assert.deepEqual(columnRegions(state,keys,false).free,['name','kind','color','image','description']);
state=toggleColumn(state,'name',keys,false);
assert.deepEqual(columnRegions(state,keys,true).pinned,['name'],'manual pins remain explicit on phones');
assert.deepEqual(moveColumn(state,'name','kind',keys,false),state,'cross-region drag does not silently change pin state');
const recovered=normalizeColumns(JSON.parse(JSON.stringify(state)),[...keys,'p:new']);
assert.deepEqual(columnRegions(recovered,[...keys,'p:new'],false).free,['kind','color','image','description','p:new']);
assert.deepEqual(columnRegions(normalizeColumns(recovered,keys.filter(k=>k!=='color')),keys.filter(k=>k!=='color'),false).free,['kind','image','description']);
assert.deepEqual(columnRegions(normalizeColumns(recovered,keys),keys,false).free,['kind','color','image','description']);
const dirty=normalizeColumns({pinned:['name','name',null],freeOrder:['name','name',7]},keys);
assert.deepEqual(dirty.pinned,['name']);assert.equal(new Set(dirty.freeOrder).size,keys.length);
console.log('PASS columns: responsive defaults, automatic region grouping, independent remembered ranks, reordering within each region, stable pin/unpin round trips, serialization, schema changes, corrupt preference normalization');

const hidden=normalizeColumns({...state,hidden:['name','description','name',null]},keys);
assert.deepEqual(hidden.hidden,['name','description']);
assert(!columnRegions(hidden,keys,false).pinned.includes('name'));
assert(!columnRegions(hidden,keys,false).free.includes('description'));
assert.deepEqual(columnRegions({...hidden,hidden:[]},keys,false),columnRegions(state,keys,false));
assert(columnRegions(normalizeColumns(hidden,[...keys,'p:new']),[...keys,'p:new'],false).free.includes('p:new'));
console.log('PASS column visibility: hides pinned/free columns, restores remembered order and pinning, new properties remain visible');

const {columnResizeWidth, normalizeColumnWidths, contentColumnWidths, fullColumnHeaderMinWidth} = await import('../src/features/tree-editor/table-columns.ts');
assert.equal(columnResizeWidth(180, 34, 'ltr'), 214);
assert.equal(columnResizeWidth(180, -34, 'rtl'), 214);
assert.equal(columnResizeWidth(180, 90, 'rtl'), 90);
assert.equal(columnResizeWidth(180, 500, 'rtl'), 48);
assert.equal(fullColumnHeaderMinWidth,144);
assert.equal(columnResizeWidth(180, 5000, 'ltr'), 1000);
assert.deepEqual(normalizeColumnWidths({name: 240.8, status: -5, image: Infinity, description: "100"}), {name: 241, status: 48});
const sized = normalizeColumns({ widths: {name: 180, description: 260} }, keys);
assert.deepEqual(moveColumn(sized, 'description', 'image', keys, false).widths, sized.widths);
assert.deepEqual(toggleColumn(sized, 'description', keys, false).widths, sized.widths);

const auditKeys = ['nodeCreatedAt', 'nodeUpdatedAt', 'nodeCreatedBy', 'nodeUpdatedBy'];
const auditTableKeys = [...keys, ...auditKeys];
const auditDefaults = normalizeColumns({ hidden: ['image'] }, auditTableKeys, auditKeys);
assert.deepEqual(auditDefaults.hidden, ['image', ...auditKeys]);
const shownAuditDate = normalizeColumns({ ...auditDefaults, hidden: auditDefaults.hidden.filter(k => k !== 'nodeCreatedAt') }, auditTableKeys, auditKeys);
assert(columnRegions(shownAuditDate, auditTableKeys, false).free.includes('nodeCreatedAt'));
assert(!columnRegions(shownAuditDate, auditTableKeys, false).free.includes('nodeCreatedBy'));

{
  const columns = ['name', 'kind', 'description'];
  const original = normalizeColumns({ hidden: ['old', 'kind'], widths: { kind: 200 } }, columns);
  const hidden = bulkColumnVisibility(original, columns, ['name'], false);
  assert.deepEqual(hidden.hidden, ['old', 'kind', 'description']);
  const pinned = bulkColumnPinning(hidden, columns, true, true);
  assert.deepEqual(columnRegions(pinned, columns, true), { pinned: ['name'], free: [] });
  const visible = bulkColumnVisibility(pinned, columns, ['name'], true);
  assert.deepEqual(visible.hidden, ['old']);
  assert.deepEqual(columnRegions(visible, columns, true), { pinned: columns, free: [] });
  const reordered = moveColumn(visible, 'description', 'name', columns, true);
  assert.deepEqual(columnRegions(reordered, columns, true).pinned, ['description', 'name', 'kind']);
  const unpinned = bulkColumnPinning(reordered, columns, false, false);
  assert.deepEqual(columnRegions(unpinned, columns, false), { pinned: [], free: columns });
  assert.equal(unpinned.widths.kind, 200);
}

const fitted = contentColumnWidths(['name','count','description','image'], [
  { name:'A', count:'1', description:'short', image:'' },
  { name:'Long name', count:'300', description:'a much longer line\nsmall', image:'' },
], (row,key)=>({text:row[key],extra:key==='name'?80:key==='image'?50:14}), text=>text.length*8);
assert.deepEqual(fitted, {name:152,count:48,description:158,image:50});
assert.equal(normalizeColumns({fitContent:true,simpleHeader:true},keys).fitContent,true);
assert.equal(normalizeColumns({fitContent:true,simpleHeader:true},keys).simpleHeader,true);
assert.equal(normalizeColumns({fitContent:'yes',simpleHeader:'yes'},keys).simpleHeader,undefined);
assert.equal(moveColumn(normalizeColumns({fitContent:true,simpleHeader:true},keys),'description','image',keys,false).fitContent,true);


// Layout updates are not data changes: fitting is a one-shot request.
test("column fitting scans once per content change and reuses measured text",async()=>{
  const {default: React}=await import('react');
  const {act,create}=await import('react-test-renderer');
  const {useTableColumnLayout}=await import('../src/features/tree-editor/hooks/useTableColumnLayout.ts');
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const previousObserver=globalThis.ResizeObserver, previousStyle=globalThis.getComputedStyle;
  let canvases=0, measured=0, scans=0, layout;
  globalThis.ResizeObserver=class {observe(){} disconnect(){}};
  globalThis.getComputedStyle=()=>({font:'14px sans-serif'});
  const table={ownerDocument:{createElement(){canvases++; return {getContext(){return {measureText(s){measured++;return {width:s.length*8}}}}}}},querySelectorAll(){return []},querySelector(){return null}};
  let fitRequest;
  const scan=text=>measure=>{scans++;return {name:measure(text)+measure(text)+40}};
  function Probe({measure}) {
    const [state,setState]=React.useState({widths:{},fitContent:true});
    fitRequest=()=>setState(previous=>({...previous,fitContent:true}));
    const columns={ordered:['name'],pinned:[],...state,setWidths:widths=>setState({widths,fitContent:false})};
    layout=useTableColumnLayout(columns,'table','example',true,measure);
    return React.createElement('table',{ref:layout.tableRef});
  }
  let ui;
  try {
    const first=scan('abcdefghij');
    await act(async()=>{ui=create(React.createElement(Probe,{measure:first}),{createNodeMock:()=>table})});
    assert.equal(layout.renderedWidth('name'),200);
    assert.equal(scans,1); assert.equal(measured,1); assert.equal(canvases,1);
    await act(async()=>layout.previewWidth('name',150));
    assert.equal(scans,1,'resize preview does not rescan all content');
    await act(async()=>layout.previewWidth('name',undefined));
    await act(async()=>ui.update(React.createElement(Probe,{measure:scan('longer example')})));
    assert.equal(scans,1); assert.equal(layout.renderedWidth('name'),200);
    await act(async()=>layout.adjustWidth('name',150));
    assert.equal(layout.renderedWidth('name'),150);
    assert.equal(scans,1);
    await act(async()=>fitRequest());
    assert.equal(scans,2); assert.equal(measured,2); assert.equal(canvases,1);
    assert.equal(layout.renderedWidth('name'),264);
  } finally {
    if(ui) await act(async()=>ui.unmount());
    globalThis.ResizeObserver=previousObserver;
    globalThis.getComputedStyle=previousStyle;
  }
});

test("mobile table pinch zoom is bounded and does not change logical column widths", async()=>{
  const {tablePinchScale,tablePresentationScale}=await import("../src/features/tree-editor/hooks/useTablePinchZoom.ts");
  assert.equal(tablePinchScale(1,100,150),1);
  assert.equal(tablePinchScale(1,100,50),.5);
  assert.equal(tablePinchScale(.1,12,120),1);
  assert.equal(tablePinchScale(1,100,500),1);
  assert.equal(tablePinchScale(1,100,1),.1);
  assert.equal(tablePinchScale(1,0,500),1);
  assert.equal(tablePresentationScale({dataset:{tableZoom:"1.5"}}),1.5);
  assert.equal(tablePresentationScale(null),1);
});
