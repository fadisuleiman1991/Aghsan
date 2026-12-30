import {test} from 'node:test';
import assert from 'node:assert/strict';
import { mockMenuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const f=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(f,'utf8'),{fileName:f,compilerOptions:{target:99,module:99,jsx:4}}).outputText,shortCircuit:true}}return next(url,c)}});
mockMenuDocument();
globalThis.document.documentElement={lang:"ar",dir:"rtl",dataset:{}};
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {applyPropertyTree, isCustomPropertyGroup, isPropertyTree, makePropertyTree, preparePropertyRows, propertyDefinitionsFromTree, propertyMeta, propertyRowKey, propertySourceId, propertyTreeDefinitions, propertyViewMeta, propertyViewNames} = await import('../src/domain/properties/property-tree.ts');
const {validateDefinitions, normalizeProperties, definitionColumns, definitionEntries, resolveProperties, propertyValue} = await import('../src/domain/properties/tree-properties.ts');
const {validateNodes} = await import('../src/domain/trees/model.ts');
const {entryField}=await import("../src/features/tree-editor/direct-entry.ts");
const {addPropertyViewValues,propertyViewChanges,stagePropertyOperation} = await import('../src/features/tree-editor/property-management/property-view-projection.ts');
const {defaultCardFaces,cardFacesForView,setCardViewsLinked} = await import('../src/domain/trees/card-faces.ts');
const {validTreeAddressId} = await import('../src/workspace/navigation/tree-address.ts');
const {validPreferenceKey} = await import('../src/shared/preferences/preference-keys.ts');
const t=s=>s;
const def=(id,type='text',children=[])=>({id,name:id,type,options:[],children});
const prop=(id,value,children=[])=>({id,name:id,value,children});
const schema=[def('size','tree',[def('height','number')]),def('price','number'),def('unused')];
const original={id:'original-1',owner:'u',folder:null,name:'Example',type:'content',visibility:'private',pending:0,version:4,updated:1,propertyDefinitions:schema,nodes:[{id:'row',parentId:null,kind:'item',name:'Row',description:'Original text',image:'',color:'#abcdef',props:[prop('size','large',[prop('height','9')]),prop('price','10'),prop('unused','keep')],order:0}]};
function setValue(n,id,value){return {...n,props:[...n.props.filter(p=>p.id!==id),{id,name:propertyTreeDefinitions().find(d=>d.id===id).name,value,children:[]}]};}
const virtual=()=>makePropertyTree(original,'content',true,t);
const group=tree=>tree.nodes.find(isCustomPropertyGroup).id;

test('property view cell labels are directly indexed and match the complete schema',async()=> {
  const schema=propertyTreeDefinitions();
  assert.deepEqual(Object.keys(propertyViewNames).sort(),Object.values(propertyViewMeta).sort());
  for(const id of Object.values(propertyViewMeta)) assert.equal(propertyViewNames[id],schema.find(d=>d.id===id).name);
  // A property table renders hundreds of these cells. A lookup must not
  // rebuild the translated schema for every cell again.
  const source=readFileSync(new URL('../src/features/tree-editor/property-management/PropertyViewTableCell.tsx',import.meta.url),'utf8');
  assert(!source.includes('propertyTreeDefinitions'));
  const { propertyOperationColumnGroups, propertyOperationColumnKeys } = await import('../src/features/tree-editor/property-management/PropertyOperationsTable.tsx');
  assert.equal(propertyOperationColumnKeys.length,7);
  assert.deepEqual(propertyOperationColumnGroups.slice(0,5).flatMap(g=>g.ids).sort(),Object.values(propertyViewMeta).sort());
  assert.equal(propertyOperationColumnGroups[5].ids.length,0);
  assert.equal(propertyOperationColumnGroups[6].ids.length,0);
  const {useTreeFilterSession}=await import('../src/features/tree-editor/hooks/useTreeFilterSession.ts');
  const {useTreePresentation}=await import('../src/features/tree-editor/hooks/useTreePresentation.ts');
  const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
  const {baseTypes}=await import('../src/domain/trees/model.ts');
  const sourceTree={...original, nodes:[
    {...original.nodes[0],id:'low',props:[prop('price','-2')]},
    {...original.nodes[0],id:'high',props:[prop('price','10')]},
  ]};
  const projection=addPropertyViewValues(virtual(),original,{},false,false);
  let session,sourceView,propertyView;
  function ScopedProbe(){
    session=useTreeFilterSession('u');
    sourceView=useTreePresentation(sourceTree,baseTypes,'u',undefined,undefined,session);
    propertyView=useTreePresentation(projection,baseTypes,'u',undefined,undefined,session);
    return null;
  }
  let ui;await act(async()=>{ui=create(React.createElement(ScopedProbe));});
  await act(async()=>session.forTree(original.id).setFilters({'p:price':{...defaultRule('number'),value:'0'}}));
  assert.deepEqual(sourceView.visibleRows.map(r=>r.node.id),['high']);
  assert.deepEqual(propertyView.filters,{});
  await act(async()=>propertyView.setFilterRule('name',{...defaultRule(),value:'price'}));
  assert.equal(sourceView.filters['p:price'].value,'0');
  await act(async()=>session.forTree(original.id).setSort({key:'p:price',dir:-1}));
  assert.equal(sourceView.sort.key,'p:price');assert.equal(propertyView.sort,null);
  const ops=()=>propertyView.propertyOperationsColumns;
  assert.deepEqual(ops().pinnedKeys,[],'operations mode name is not initially pinned');
  assert.equal(ops().ordered.length,8);
  for(const key of ["p:pt-type","p:pt-options"]) { assert(!ops().ordered.includes(key)); assert(normalLayoutSafe(key)); }
  function normalLayoutSafe(key){ return propertyView.tableColumns.ordered.includes(key); }
  const normalLayout=propertyView.tableColumns.ordered.slice();
  await act(async()=>ops().toggleVisibility('name'));
  assert(!ops().ordered.includes('name'));
  await act(async()=>ops().toggleVisibility('name'));
  await act(async()=>ops().togglePin('ops:filter'));
  assert(ops().pinnedKeys.includes('ops:filter'));
  await act(async()=>ops().move('name','ops:grid:front'));
  assert(ops().ordered.indexOf('name')>ops().ordered.indexOf('ops:grid:front'));
  assert.deepEqual(propertyView.tableColumns.ordered,normalLayout,'changing operations layout preserves ordinary column layout');
  assert(validPreferenceKey(`tree:${projection.id}:operationsColumns`));
  const {migratePropertyOperationsColumns}=await import('../src/features/tree-editor/table-columns.ts');
  const migrated=migratePropertyOperationsColumns({ pinned:['ops:filter-sort'],hidden: ['ops:filter-sort'],pinnedOrder:['name','ops:filter-sort'],freeOrder:['ops:grid:front','ops:filter-sort','name'],widths:{'ops:filter-sort':340}});
  assert.deepEqual(migrated.pinned,['ops:filter','ops:sort']);
  assert.deepEqual(migrated.hidden,['ops:filter','ops:sort']);
  assert.deepEqual(migrated.freeOrder,['ops:grid:front','ops:filter','ops:sort','name']);
  assert(!ops().ordered.includes('p:pt-type'));
  assert(propertyView.tableColumns.ordered.includes('p:pt-type'));
  assert.equal(migrated.widths['ops:filter'],250); assert.equal(migrated.widths['ops:sort'],90);
  await act(async()=>propertyView.clearFilters());
  assert.equal(sourceView.filters['p:price'].value,'0','discarding property view filters does not clear underlying filter');
  await act(async()=>ui.unmount());

});

test('property projection uses regular node roles and a separate draft and preference identity',()=>{
  const projected=virtual();assert.equal(isPropertyTree(projected),true);assert.equal(propertySourceId(projected.id),original.id);assert.equal(projected.type,'properties');assert.equal(projected.version,4);
  assert.equal(validTreeAddressId(projected.id),false);assert.equal(validPreferenceKey(`tree:${projected.id}:view`),true);
  assert.equal(projected.nodes.filter(n=>n.parentId===null).length,4);
  assert(projected.nodes.filter(n=>n.parentId===null).every(n=>n.kind==='category'));
  assert.equal(projected.nodes.find(n=>n.id==='size').kind,'item');assert.equal(projected.nodes.find(n=>n.id==='height').parentId,'size');
  validateNodes(projected.nodes);validateDefinitions(projected.propertyDefinitions);normalizeProperties(projected.nodes,projected.propertyDefinitions);
  assert.deepEqual(propertyDefinitionsFromTree(projected,original),validateDefinitions(schema));
  const groupedSchema=validateDefinitions([def('measurements','category',[def('price','number',[def('currency','text')])])]);
  assert.deepEqual(definitionColumns(groupedSchema).map(x=>x.key),['p:price','p:currency']);
  assert.deepEqual(definitionEntries(groupedSchema).map(x=>x.key),['p:measurements','p:price','p:currency']);
  const groupedNode={...original.nodes[0],props:[prop('measurements','',[prop('price','9',[prop('currency','EUR')])])]};
  const grouped={...original,propertyDefinitions:groupedSchema,nodes:normalizeProperties([groupedNode],groupedSchema)};
  const projectedGroup=makePropertyTree(grouped,'content',true,t);
  assert.equal(groupedSchema[0].type,'heading');
  assert.equal(projectedGroup.nodes.find(x=>x.id==='measurements').kind,'item');
  assert.equal(projectedGroup.nodes.find(x=>x.id==='measurements').props.find(p=>p.id===propertyMeta.type).value,'heading');
  assert.equal(projectedGroup.nodes.find(x=>x.id==='price').kind,'item');
  assert.equal(projectedGroup.nodes.find(x=>x.id==='currency').parentId,'price');
  assert.equal(propertyRowKey(projectedGroup.nodes.find(x=>x.id==='measurements')),null);
  assert.equal(entryField(groupedNode,'p:measurements',groupedSchema),undefined);
  assert.equal(entryField(groupedNode,'p:price',groupedSchema).write('12').props[0].children[0].children[0].value,'EUR');
  assert.deepEqual(applyPropertyTree(grouped,projectedGroup).propertyDefinitions,groupedSchema);
  assert.throws(()=>normalizeProperties([{...groupedNode,props:[prop('measurements','must not disappear')]}],groupedSchema));
  assert.throws(()=>validateDefinitions([{...def('invalid','category'),defaultMode:'constant',defaultValue:'value'}]));
  const legacy=resolveProperties({property_schema:JSON.stringify(schema)},original.nodes);
  assert.equal(legacy.propertyDefinitions[0].type,'text');
  assert.equal(propertyValue(legacy.nodes[0].props,'size'),'large');
  assert.equal(propertyValue(legacy.nodes[0].props,'height'),'9');
  assert.throws(()=>applyPropertyTree(original,{...projected,nodes:projected.nodes.map(n=>n.id==='size'?setValue(n,propertyMeta.type,'heading'):n)}),'conversion must not discard the old populated own value');

  const price=projected.nodes.find(n=>n.id==='price');
  const modeKey='p:'+propertyMeta.defaultMode, typeKey='p:'+propertyMeta.type;
  assert(entryField(price,modeKey,projected.propertyDefinitions).options.includes('expression'));
  const withExpression=setValue(setValue(setValue(price,propertyMeta.defaultMode,'expression'),propertyMeta.defaultValue,'1+2'),propertyMeta.readonly,'yes');
  const changed=entryField(withExpression,typeKey,projected.propertyDefinitions).write('select');
  assert.equal(entryField(changed,modeKey,projected.propertyDefinitions).options.includes('expression'),false);
  assert.equal(entryField(changed,modeKey,projected.propertyDefinitions).value,'');
  assert.equal(changed.props.find(p=>p.id===propertyMeta.defaultValue).value,'');
  assert.equal(changed.props.find(p=>p.id===propertyMeta.readonly).value,'no');
  const heading=entryField(withExpression,typeKey,projected.propertyDefinitions).write('heading');
  assert.equal(entryField(heading,modeKey,projected.propertyDefinitions),undefined);
  assert.equal(heading.props.find(p=>p.id===propertyMeta.defaultValue).value,'');
  assert.equal(heading.kind,'item');


});
test('property schema moves preserve stable IDs and original nested values while deleting only selected definitions',()=>{
  const v=virtual();const modified=v.nodes.map(n=>n.id==='height'?{...n,parentId:group(v),order:5}:n.id==='price'?{...n,parentId:'size',name:'New price',order:0}:n).filter(n=>n.id!=='unused');
  const prepared=preparePropertyRows(v.nodes,modified);const applied=applyPropertyTree(original,{...v,nodes:prepared});
  assert.equal(applied.id,original.id);assert.equal(applied.nodes[0].name,'Row');assert.equal(applied.nodes[0].description,'Original text');
  const size=applied.nodes[0].props.find(p=>p.id==='size');assert.equal(size.value,'large');assert.equal(size.children.find(p=>p.id==='price').value,'10');assert.equal(size.children[0].name,'New price');
  assert.equal(applied.nodes[0].props.find(p=>p.id==='height').value,'9');assert.equal(applied.nodes[0].props.some(p=>p.id==='unused'),false);
  assert.equal(original.nodes[0].props.find(p=>p.id==='size').children[0].value,'9');
});
test('property groups protect built-in definitions and permit same-tree custom additions and nesting',()=>{
  const v=virtual();const heading=v.nodes.find(n=>n.kind==='category'&&n.id!==group(v));const builtin=v.nodes.find(n=>propertyRowKey(n)==='name');
  assert.throws(()=>preparePropertyRows(v.nodes,v.nodes.filter(n=>n.id!==heading.id)));
  assert.throws(()=>preparePropertyRows(v.nodes,v.nodes.map(n=>n.id===builtin.id?{...n,name:'Changed'}:n)));
  assert.throws(()=>preparePropertyRows(v.nodes,v.nodes.map(n=>n.id==='height'?{...n,parentId:builtin.id}:n)));
  const fresh={...v.nodes.find(n=>n.id==='price'),id:'new',name:'new property',parentId:null,props:[],order:99};
  const prepared=preparePropertyRows(v.nodes,[...v.nodes,fresh]);assert.equal(prepared.find(n=>n.id==='new').parentId,group(v));assert.equal(prepared.find(n=>n.id==='new').kind,'item');
  assert(propertyDefinitionsFromTree({...v,nodes:prepared},original).some(d=>d.id==='new'&&d.type==='text'));
});
test('property view operations stage real table and card preferences without touching unedited linked faces',()=>{
  const prefs={'tree:original-1:cardFaces':{...defaultCardFaces,front:[{key:'p:price',showName:true,expression:'keep'}]},'tree:original-1:columns':{pinned:['name'],hidden:[],pinnedOrder:['name'],freeOrder:['name','p:price','p:size']}};
  const v=addPropertyViewValues(virtual(),original,prefs,false,false);
  assert.deepEqual(propertyViewChanges(v,original,prefs,false,false),{});
  const baseRank = id=>Number(v.nodes.find(n=>n.id===id).props.find(p=>p.id===propertyViewMeta.tableOrder).value);
  const originalOrder = v.nodes.filter(propertyRowKey).map(n=>n.props.find(p=>p.id===propertyViewMeta.tableOrder).value);
  const staged={...v,nodes:stagePropertyOperation(v,original,prefs,false,false,'price',propertyViewMeta.tableOrder,String(baseRank('price')+1))};
  const movedRank=Number(staged.nodes.find(n=>n.id==='price').props.find(p=>p.id===propertyViewMeta.tableOrder).value);
  assert.equal(movedRank,baseRank('price')+1);
  const ranks=staged.nodes.filter(propertyRowKey).map(n=>n.props.find(p=>p.id===propertyViewMeta.tableOrder).value);
  assert.equal(new Set(ranks).size,ranks.length,'all displayed table ranks stay unique after an operation');
  const savedPrefs={...prefs,...propertyViewChanges(staged,original,prefs,false,false)};
  const savedProjection=addPropertyViewValues(v,original,savedPrefs,false,false);
  assert.deepEqual(savedProjection.nodes.filter(propertyRowKey).map(n=>n.props.find(p=>p.id===propertyViewMeta.tableOrder).value),ranks);
  assert.deepEqual(v.nodes.filter(propertyRowKey).map(n=>n.props.find(p=>p.id===propertyViewMeta.tableOrder).value),originalOrder,'saved baseline unchanged before save');

  const changed={...v,nodes:v.nodes.map(n=>n.id==='price'?setValue(setValue(setValue(n,propertyViewMeta.tableVisible,'no'),propertyViewMeta.tablePinned,'yes'),propertyViewMeta.gridFrontName,'no'):n)};
  const out=propertyViewChanges(changed,original,prefs,false,false);
  assert(out['tree:original-1:columns'].hidden.includes('p:price'));assert(out['tree:original-1:columns'].pinned.includes('p:price'));
  const f=cardFacesForView(out['tree:original-1:cardFaces'],'grid').front.find(f=>f.key==='p:price');assert.equal(f.showName,false);assert.equal(f.expression,'keep');
  assert.equal(prefs['tree:original-1:cardFaces'].front[0].showName,true);
  const linked={...prefs,'tree:original-1:cardFaces':setCardViewsLinked(prefs['tree:original-1:cardFaces'],'grid',true)};
  assert.throws(()=>propertyViewChanges(changed,original,linked,false,false));
});
test('property node edit stages values and view flags until save and keeps protected definitions fixed', async()=>{
  const {default:PropertyNodeDialog}=await import('../src/features/tree-editor/property-management/PropertyNodeDialog.tsx');
  const {default:PropertyViewTableCell}=await import('../src/features/tree-editor/property-management/PropertyViewTableCell.tsx');
  const {isPropertyViewToggleColumn}=await import('../src/features/tree-editor/property-management/PropertyViewToggle.tsx');
  assert.equal(Object.values(propertyViewMeta).filter(id=>isPropertyViewToggleColumn('p:'+id)).length,10);
  const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
  const {useTreeEditor}=await import('../src/features/tree-editor/hooks/useTreeEditor.ts');
  const {useNodeForm}=await import('../src/features/tree-editor/node-form/useNodeForm.ts');
  const {WorkspaceContext}=await import('../src/workspace/context.tsx');
  const {messages:m}=await import('../src/shared/i18n/translations.ts');
  const withPrompts=await makePromptWrapper();
  const prefs={'tree:original-1:cardFaces':setCardViewsLinked(defaultCardFaces,'grid',true)};
  const baseline=addPropertyViewValues(virtual(),original,prefs,false,false);
  let editor,form,modal,error='';
  const noop=()=>{};
  function Harness(){
    editor=useTreeEditor({id:'u',must_change:0},e=>error=e,undefined,()=>baseline);
    const [active,setModal]=React.useState(null);modal=active;
    form=useNodeForm({
      tree:editor.tree,owned:editor.owned,commit:nodes=>editor.commit(preparePropertyRows(editor.tree.nodes,nodes)),
      busy:false,activeColor:'#abcdef',run:async fn=>fn(),selected:null,scope:null,
      setSelected:noop,setScope:noop,setExpanded:noop,ops:null,setOps:noop,setModal,openChildModal:setModal,
      setError:e=>error=e,$tr:t,
    });
    return React.createElement(WorkspaceContext.Provider,{value:{
      ...form,tree:editor.tree,propertySource:original,modal:active,busy:false,$tr:t,types:[],
      preferences:{values:prefs},canEdit:editor.canEdit,
      commit:nodes=>editor.commit(preparePropertyRows(editor.tree.nodes,nodes)),
    }},active ? React.createElement(PropertyNodeDialog) : React.createElement('div',null,
      [propertyViewMeta.tableVisible,propertyViewMeta.gridFront,propertyViewMeta.gridFrontName].map(id=>
        React.createElement(PropertyViewTableCell,{key:id,node:editor.tree.nodes.find(n=>n.id==='price'),column:'p:'+id})),
      React.createElement(PropertyViewTableCell,{node:editor.tree.nodes.find(n=>propertyRowKey(n)==='name'),column:'p:'+propertyViewMeta.tableVisible,editing:false}),
    ));
  }
  let instance;await act(async()=>{instance=create(withPrompts(React.createElement(Harness)))});
  const label=text=>instance.root.findAllByType('label').find(l=>l.children.includes(text)||l.findAllByType('span').some(span=>span.children.includes(text)));
  const select=value=>instance.root.findAllByType(FieldMenu).find(s=>s.props.value===value);
  const edit=id=>act(async()=>form.editNode(editor.tree.nodes.find(n=>n.id===id)));
  const cells=()=>instance.root.findAllByType('button').filter(b=>b.props.className==='icon-button property-view-toggle');
  assert.equal(cells().length,4);
  assert.equal(cells()[0].props['aria-pressed'],true);
  assert(cells()[1].props.disabled && cells()[2].props.disabled && cells()[3].props.disabled);
  await act(async()=>cells()[0].props.onClick({stopPropagation:noop}));
  assert.equal(cells()[0].props['aria-pressed'],false);
  assert(editor.dirty);
  assert(propertyViewChanges(editor.tree,original,prefs,false,false)['tree:original-1:columns'].hidden.includes('p:price'));
  await act(async()=>editor.undo());
  assert.equal(cells()[0].props['aria-pressed'],true);
  await act(async()=>editor.redo());
  assert.equal(cells()[0].props['aria-pressed'],false);
  await act(async()=>editor.undo());
  await edit('price');
  assert(optionsOf(select('')).includes('expression'));
  assert.equal(optionsOf(select('number')).includes('tree'),false);
  await act(async()=>select('number').props.onValueChange('select'));
  assert.equal(optionsOf(select('')).includes('expression'),false);
  const valueInput=()=>label(m.allowedValuesOnePerLine).findByType('textarea');
  const applyNode=()=>instance.root.findAllByType('button').find(b=>b.children.includes(m.applyNode));
  for(const type of ['select','selectText']){
    if(type==='selectText') await act(async()=>select('select').props.onValueChange(type));
    const prior=editor.tree.nodes.find(n=>n.id==='price');
    await act(async()=>valueInput().props.onChange({target:{value:'A\n A \nB'}}));
    assert.equal(valueInput().props['aria-invalid'],true);
    assert.equal(instance.root.findByProps({role:'alert'}).children.join(''),m.allowedValuesMustBeUnique);
    assert.equal(applyNode().props.disabled,true);
    await act(async()=>instance.root.findByType('form').props.onSubmit({preventDefault(){}}));
    assert.equal(editor.tree.nodes.find(n=>n.id==='price'),prior,'duplicate never becomes an edited property row');
    await act(async()=>valueInput().props.onChange({target:{value:'A\nB\n'}}));
    assert.equal(valueInput().props['aria-invalid'],undefined);
    assert.equal(applyNode().props.disabled,false);
  }
  await act(async()=>select('selectText').props.onValueChange('number'));
  const nameLabel=label(m.propertyName);
  assert(nameLabel.findAllByType('span').some(span=>span.children.includes(m.propertyName)&&span.findAllByProps({className:'required-mark'}).length===1), 'required mark shares the name label line');
  assert.equal(nameLabel.findByType('input').props.required,true);
  await act(async()=>select('').props.onValueChange('constant'));
  await act(async()=>label(m.defaultValue).findByType('input').props.onChange({target:{value:'17'}}));
  await act(async()=>label(m.readOnlyValueUpdatesAutomatically).findByType('input').props.onChange({target:{checked:true}}));
  const viewToggle=name=>instance.root.findByProps({'aria-label':name,className:'icon-button property-view-toggle'});
  await act(async()=>viewToggle(m.propertyViewTableVisible).props.onClick());
  // Linked grid face is immutable, even though its effective settings remain visible.
  const rows=instance.root.findAllByProps({className:'property-view-row'});
  assert.deepEqual(rows.map(row=>row.props['aria-label']),[m.table,m.propertyViewGridFront,m.propertyViewGridBack,m.propertyViewSlidesFront,m.propertyViewSlidesBack]);
  assert(rows.every(row=>row.findAllByType('button').length===2 && row.findByType('input').props.type==='number'));
  assert(rows.slice(1,3).every(row=>row.findAllByType('button').every(b=>b.props.disabled)&&row.findByType('input').props.disabled));
  assert.equal(viewToggle(m.propertyViewTableVisible).props['aria-pressed'],false);
  await act(async()=>viewToggle(m.propertyViewTablePinned).props.onClick());
  assert.equal(viewToggle(m.propertyViewTablePinned).props['aria-pressed'],true);
  await act(async()=>rows[0].findByType('input').props.onChange({target:{value:'2'}}));
  assert.equal(rows[0].findByType('input').props.value,'2');
  const slideVisible=viewToggle(m.propertyViewSlidesFront);
  if(!slideVisible.props['aria-pressed']) await act(async()=>slideVisible.props.onClick());
  const slideName=viewToggle(m.propertyViewSlidesFrontName);
  assert.equal(slideName.props.disabled,false);
  if(!slideName.props['aria-pressed']) await act(async()=>slideName.props.onClick());
  assert.equal(slideName.props['aria-pressed'],true);
  assert.equal(slideName.findByType('svg').props['data-property-name-icon'],'shown');
  await act(async()=>slideName.props.onClick());
  assert.equal(slideName.findByType('svg').props['data-property-name-icon'],'hidden');
  assert.equal(slideName.findAllByType('path').filter(p=>p.props['data-property-name-slash']==='').length,1);
  await act(async()=>slideName.props.onClick());
  await act(async()=>rows[3].findByType('input').props.onChange({target:{value:'1'}}));
  assert.equal(rows[3].findByType('input').props.value,'1');
  await act(async()=>instance.root.findByType('form').props.onSubmit({preventDefault:noop}));
  assert.equal(error,'');assert.equal(modal,null);assert(editor.dirty);
  assert.equal(original.nodes[0].props.find(p=>p.id==='price').value,'10');
  assert.equal(original.propertyDefinitions.find(p=>p.id==='price').defaultMode,undefined);
  await act(async()=>editor.undo());
  assert.equal(editor.tree.nodes.find(n=>n.id==='price').props.find(p=>p.id===propertyMeta.defaultValue).value,'');
  await act(async()=>editor.redo());
  // Recovery retains the exact staged definition + view baseline, while discard retains the source.
  const recovered=JSON.parse(JSON.stringify(editor.tree));
  recovered.nodes=preparePropertyRows(baseline.nodes,recovered.nodes);
  assert.equal(applyPropertyTree(original,baseline).nodes[0].props.find(p=>p.id==='price').value,'10');
  const saved=applyPropertyTree(original,recovered);
  assert.equal(saved.nodes[0].props.find(p=>p.id==='price').value,'17');
  assert.equal(saved.propertyDefinitions.find(p=>p.id==='price').readOnly,true);
  assert(propertyViewChanges(recovered,original,prefs,false,false)['tree:original-1:columns'].hidden.includes('p:price'));
  // Core properties expose only view settings and cannot change their names or definitions.
  const builtin=baseline.nodes.find(n=>propertyRowKey(n)==='description');
  await edit(builtin.id);
  assert.equal(label(m.propertyName),undefined);
  assert.equal(label(m.propertyType),undefined);
  await act(async()=>viewToggle(m.propertyViewTableVisible).props.onClick());
  await act(async()=>instance.root.findByType('form').props.onSubmit({preventDefault:noop}));
  assert.equal(error,'');assert.equal(editor.tree.nodes.find(n=>n.id===builtin.id).name,builtin.name);
  assert(propertyViewChanges(editor.tree,original,prefs,false,false)['tree:original-1:columns'].hidden.includes('description'));
  // Heading only is a structural property type, represented as an ordinary item without a value.
  await act(async()=>form.addNode(group(editor.tree),'item'));
  assert.equal(form.draft.kind,'item');
  assert.deepEqual(optionsOf(select('text')),['heading','text','multiline','number','date','select','selectText','file','link']);
  assert.equal(label(m.representation),undefined);
  await act(async()=>select('text').props.onValueChange('heading'));
  assert.equal(label(m.defaultFill),undefined);
  await act(async()=>label(m.propertyName).findByType('input').props.onChange({target:{value:'Grouping'}}));
  const categoryId=form.draft.id;
  await act(async()=>instance.root.findByType('form').props.onSubmit({preventDefault:noop}));
  assert.equal(editor.tree.nodes.find(n=>n.id===categoryId).kind,'item');
  await act(async()=>form.addNode(categoryId,'item'));
  assert.equal(optionsOf(select('text')).includes('tree'),false);
  await act(async()=>label(m.propertyName).findByType('input').props.onChange({target:{value:'Nested numeric'}}));
  await act(async()=>select('text').props.onValueChange('number'));
  await act(async()=>instance.root.findByType('form').props.onSubmit({preventDefault:noop}));
  await act(async()=>form.addNode(group(editor.tree),'item'));
  await act(async()=>label(m.propertyName).findByType('input').props.onChange({target:{value:'Hybrid'}}));
  await act(async()=>select('text').props.onValueChange('selectText'));
  assert.equal(optionsOf(select('')).includes('expression'),false);
  await act(async()=>label(m.allowedValuesOnePerLine).findByType('textarea').props.onChange({target:{value:'Open\nClosed'}}));
  const hybridId=form.draft.id;
  await act(async()=>instance.root.findByType('form').props.onSubmit({preventDefault:noop}));
  const newSchema=propertyDefinitionsFromTree(editor.tree,original);
  assert.equal(newSchema.find(d=>d.id===categoryId).type,'heading');
  assert.equal(newSchema.find(d=>d.id===hybridId).type,'selectText');
  assert.deepEqual(newSchema.find(d=>d.id===hybridId).options,['Open','Closed']);
  assert.equal(newSchema.find(d=>d.id===categoryId).children[0].type,'number');
  await act(async()=>instance.unmount());
});
test('property tree order edits reorder hidden fields without exposing them',()=>{
  const prefs={'tree:original-1:columns':{pinned:[],hidden:['p:price'],pinnedOrder:[],freeOrder:['name','p:price','p:size']}};
  const v=addPropertyViewValues(virtual(),original,prefs,false,false);
  const changed={...v,nodes:v.nodes.map(n=>n.id==='price'?setValue(n,propertyViewMeta.tableOrder,'1'):n)};
  const out=propertyViewChanges(changed,original,prefs,false,false)['tree:original-1:columns'];
  assert.equal(out.freeOrder[0],'p:price');assert(out.hidden.includes('p:price'));
});
test('advanced property projections expose protected schemas and canonical presentation defaults',async()=>{
  const {canonicalPropertySource,canonicalPropertySourceId,generatedPropertySourceIds,propertyPresentationPreference,isLockedPropertySource,restoreLockedPropertyRows}=await import('../src/domain/properties/property-tree.ts');
  const {makeSystemTree}=await import('../src/features/app-management/system-tree-model.ts');
  const {normalizeManagementConfig}=await import('../src/shared/preferences/management-config.ts');
  const {groupedPropertyFields}=await import('../src/features/tree-editor/property-field-tree.ts');
  const {messages:m,dictionary}=await import('../src/shared/i18n/translations.ts');
  const {systemTreeOptions}=await import('../src/features/app-management/system-tree-options.ts');
  const {openSystemTreeDestination}=await import('../src/features/app-management/useSystemTreeNavigation.ts');
  assert(systemTreeOptions.some(o=>o.id==='properties'&&o.label===m.systemPropertiesOfProperties));
  let opened=false;openSystemTreeDestination('properties',null,()=>{},()=>{},fn=>fn(),()=>{},()=>assert.fail(),()=>opened=true);assert(opened);
  const canonical=canonicalPropertySource();
  const generated=['interface','operations','code','tests'].map(kind=>makeSystemTree(kind,t,normalizeManagementConfig(null),{},kind==="code").tree);
  const permissions=makeSystemTree('permissions',t,normalizeManagementConfig(null)).tree;
  assert(isLockedPropertySource(permissions));
  const permissionProperties=makePropertyTree(permissions,'content',false,t);
  assert.equal(permissionProperties.id,'property_tree_system-permissions');
  for(const key of ['permission-users','permission-owner','permission-scope']) {
    const row=permissionProperties.nodes.find(n=>propertyRowKey(n)==='p:'+key);
    assert(row, 'permission schema must expose '+key);
    assert(row.metaSource, 'permission schema must protect '+key);
  }
  const meta={...original,id:'meta_u',propertyDefinitions:[],nodes:[]};
  for(const source of [canonical,...generated]){
    assert(isLockedPropertySource(source));
    const tree=addPropertyViewValues(makePropertyTree(source,'content',false,t),source,{},false,false);
    const group=tree.nodes.find(n=>n.metaSource==='property-group:treeType');
    const custom=tree.nodes.find(n=>n.metaSource==='property-group:custom');
    assert(!tree.nodes.some(n=>n.parentId===custom.id));
    for(const d of source.propertyDefinitions){
      const row=tree.nodes.find(n=>propertyRowKey(n)==='p:'+d.id);
      const display = tree.nodes.find(n=>n.metaSource==='property-group:property-view-display');
      const nested = source.id===canonicalPropertySourceId && Object.values(propertyViewMeta).includes(d.id);
      assert.equal(row.parentId,nested?display.id:group.id);
      assert.throws(()=>preparePropertyRows(tree.nodes,tree.nodes.map(n=>n.id===row.id?setValue(n,propertyMeta.type,'number'):n)));
    }
    const row=tree.nodes.find(n=>propertyRowKey(n)==='kind');
    const modified={...tree,nodes:tree.nodes.map(n=>n.id===row.id?setValue(n,propertyViewMeta.tableVisible,'no'):n)};
    preparePropertyRows(tree.nodes,modified.nodes);
    const oldLanguage={...modified,nodes:modified.nodes.map(n=>({...n,name:'old label'}))};
    const recovered=restoreLockedPropertyRows(tree,oldLanguage);
    assert.equal(recovered.find(n=>n.id===row.id).name,row.name);
    assert.equal(recovered.find(n=>n.id===row.id).props.find(p=>p.id===propertyViewMeta.tableVisible).value,'no');
    const changes=propertyViewChanges(modified,source,{},false,false);
    assert(changes['tree:'+source.id+':columns'].hidden.includes('kind'));
    assert.equal(source.nodes.some(n=>n.metaSource?.startsWith('property-builtin:')),false);
  }
  assert(!isLockedPropertySource(meta));
  const customMeta={...meta,propertyDefinitions:[{id:'tag',name:'Tag',type:'text',options:[],children:[]}]};
  const metaProjection=addPropertyViewValues(makePropertyTree(customMeta,'content',false,t),customMeta,{},false,false);
  const ownCustom=metaProjection.nodes.find(n=>n.metaSource==='property-group:custom');
  const customRow=metaProjection.nodes.find(n=>propertyRowKey(n)==='p:tag');
  assert.equal(customRow.parentId,ownCustom.id);assert.equal(customRow.metaSource,undefined);
  const newMetaSchema={...metaProjection,nodes:metaProjection.nodes.map(n=>n.id===customRow.id?{...n,name:'New tag'}:n)};
  preparePropertyRows(metaProjection.nodes,newMetaSchema.nodes);
  assert.equal(propertyDefinitionsFromTree(newMetaSchema,customMeta)[0].name,'New tag');
  const actual=makePropertyTree(canonical,'content',false,t);
  const row=actual.nodes.find(n=>propertyRowKey(n)==='p:'+propertyMeta.type);
  assert(row);
  const defs=propertyTreeDefinitions();
  const fields=defs.map(d=>({key:'p:'+d.id,label:d.name}));
  const groups=groupedPropertyFields(fields,defs,t,true,'en');
  assert.equal(groups.find(g=>g.id==='custom').fields.length,0);
  const treeType=groups.find(g=>g.id==='treeType').fields;
  assert.equal(treeType.length,defs.length-15+1);
  const display=treeType.find(g=>g.key==='ancestor:property-view-display');
  assert.equal(display.name,'Show properties');
  assert.equal(display.field,undefined);
  assert.deepEqual(display.children.map(child=>child.key),Object.values(propertyViewMeta).map(id=>'p:'+id));
  // Older drafts without the structural heading still recover every field.
  const projectedBase=addPropertyViewValues(actual,canonical,{},false,false);
  const displayRow=projectedBase.nodes.find(n=>n.metaSource==='property-group:property-view-display');
  const oldDraft={...projectedBase,nodes:projectedBase.nodes.filter(n=>n.id!==displayRow.id)
    .map(n=>n.parentId===displayRow.id?{...n,parentId:displayRow.parentId}:n)};
  assert.equal(restoreLockedPropertyRows(projectedBase,oldDraft).length,projectedBase.nodes.length);

  const defaults={hidden:['p:'+propertyMeta.type]};
  const specific='tree:property_tree_original-1:columns';
  const base='tree:'+canonicalPropertySourceId+':columns';
  assert.equal(propertyPresentationPreference({[base]:defaults},specific),defaults);
  assert.equal(propertyPresentationPreference({[base]:defaults,[specific]:null},specific),null);
  assert.equal(propertyPresentationPreference({[base]:defaults},'tree:original-1:columns'),undefined);
  for(const lang of ['ar','en','de']) {
    const translate = s=>dictionary[s]?.[lang]??s;
    assert.equal(makePropertyTree(canonical,'content',false,translate).name,dictionary[m.systemPropertiesOfProperties][lang]);
    assert.equal(makePropertyTree(meta,'content',false,translate).name,translate(m.treeProperties)+' · '+translate(m.systemLibraryTree));
  }
});


test('type schemas reuse protected property projections and expose semantics while keeping custom definitions editable',async()=>{
  const {baseTypes}=await import('../src/domain/trees/model.ts');
  const {makeTypePropertySource,isLockedPropertySource,isTypePropertySource,typePropertySourceId,propertyTreeBackLabel,migrateTypeTemplateRows}=await import('../src/domain/properties/property-tree.ts');
  const {messages}=await import('../src/shared/i18n/translations.ts');
  for(const type of baseTypes){
    const source=makeTypePropertySource(type,type.name);
    assert.equal(isTypePropertySource(source),true);
    assert.equal(typePropertySourceId(source.id),type.id);
    assert.equal(propertyTreeBackLabel(source),messages.returnToTreeTypes);
    assert.equal(isLockedPropertySource(source),true);
    assert.notEqual(source.owner,'u');
    const projected=makePropertyTree(source,type.semantics,false,t);
    assert(!projected.nodes.some(n=>['name','kind','directChildCount'].includes(propertyRowKey(n))));
    assert(!projected.nodes.some(n=>['property-group:general','property-group:metadata'].includes(n.metaSource)));
    if(type.id==='properties') assert(projected.nodes.some(n=>n.id===propertyMeta.type&&n.metaSource?.startsWith('property-builtin:')));
    if(type.id==='tasks') assert(projected.nodes.some(n=>propertyRowKey(n)==='status'));
    if(type.id==='quiz') assert(projected.nodes.some(n=>n.metaSource?.startsWith('property-builtin:')&&n.parentId===projected.nodes.find(node=>node.metaSource==='property-group:treeType')?.id));
  }
  const custom={id:'inventory',name:'Inventory',semantics:'tasks',owner:'u',propertyDefinitions:[def('quantity','number')],schemaVersion:3};
  const source=makeTypePropertySource(custom,custom.name),view=makePropertyTree(source,custom.semantics,true,t);
  assert.equal(isLockedPropertySource(source),false);assert.equal(view.owner,'u');assert.equal(view.version,3);
  assert(!view.nodes.some(n=>['property-group:general','property-group:metadata'].includes(n.metaSource)));
  const revised=view.nodes.map(n=>n.id==='quantity'?{...n,name:'Amount'}:n);
  assert.deepEqual(view.nodes.map(n=>[n.id,n.parentId]),[['quantity',null]]);
  const saved=applyPropertyTree(source,{...view,nodes:preparePropertyRows(view.nodes,revised,true)});
  assert.equal(saved.propertyDefinitions[0].name,'Amount');
  const freshSource=makeTypePropertySource({...custom,propertyDefinitions:[]},custom.name);
  const empty=makePropertyTree(freshSource,'tasks',true,t);
  assert.deepEqual(empty.nodes,[],'new type starts empty despite inherited task behavior');
  const added=preparePropertyRows(empty.nodes,[{...view.nodes[0],id:'first'}],true);
  assert.equal(added[0].parentId,null);
  assert.equal(applyPropertyTree(freshSource,{...empty,nodes:added}).propertyDefinitions[0].id,'first');
  assert.throws(()=>preparePropertyRows(view.nodes,[{...view.nodes[0],parentId:'quantity'}],true));
  const groupRow={...view.nodes[0],id:'old-custom',kind:'category',metaSource:'property-group:custom'};
  const oldDraft=[groupRow,{...view.nodes[0],parentId:groupRow.id}];
  const migrated=migrateTypeTemplateRows(oldDraft);
  assert.deepEqual(migrated,view.nodes);
  assert.equal(applyPropertyTree(source,{...view,nodes:migrated}).propertyDefinitions[0].id,'quantity');
});

test('new property dialog keeps translation beside multiple values and folds display settings without losing changes',async()=>{
  const {default:PropertyNodeDialog}=await import('../src/features/tree-editor/property-management/PropertyNodeDialog.tsx');
  const {default:Dialog}=await import('../src/shared/ui/Dialog.tsx');
  const {WorkspaceContext}=await import('../src/workspace/context.tsx');
  const {messages:m}=await import('../src/shared/i18n/translations.ts');
  const projected=addPropertyViewValues(virtual(),original,{},false,false);
  const initial={...original.nodes[0],id:'new-property',parentId:group(projected),name:'New',props:[]};
  let draft,submitted,ui;
  function Probe(){
    const [value,setDraft]=React.useState(initial);draft=value;
    return React.createElement(WorkspaceContext.Provider,{value:{
      tree:projected,propertySource:original,draft:value,setDraft,submitNode:e=>{e.preventDefault();submitted=value;},
      modal:'node',busy:false,$tr:t,types:[],preferences:{values:{}}
    }},React.createElement(Dialog,{open:true,expandable:true,title:'Property'},React.createElement(PropertyNodeDialog)));
  }
  await act(()=>{ui=create(React.createElement(Probe));});
  const advanced=()=>ui.root.findByProps({className:'dialog-advanced-section'});
  const toggle=()=>ui.root.findByProps({'data-dialog-advanced-toggle':''});
  const checkLabels=ui.root.findAllByType('label').filter(l=>l.props.className==='check-label');
  const multi=checkLabels.findIndex(l=>l.children.includes(m.propertyMultipleValues));
  assert.ok(multi>=0);
  assert.ok(checkLabels[multi+1].children.includes(m.propertyTreeTranslatable));
  assert.ok(!advanced().findAllByType('label').some(l=>l.children.includes(m.propertyTreeTranslatable)));
  const {CompactField,CompactFieldGroup}=await import('../src/shared/ui/CompactField.tsx');
  const fieldGroup=ui.root.findByType(CompactFieldGroup);
  assert.equal(fieldGroup.props.className,'node-identity-fields property-definition-fields');
  const fields=fieldGroup.findAllByType(CompactField);
  assert.equal(fields.length,4,'name, type, default fill and applies to share one common field group');
  assert.equal(fields[1].props.label,m.propertyType);
  const fillIndex=fields.findIndex(f=>f.props.label===m.defaultFill);
  const appliesIndex=fields.findIndex(f=>f.props.label===m.propertyAppliesTo);
  assert.ok(fillIndex>=0 && appliesIndex>fillIndex);
  assert.ok(!advanced().findAllByType(CompactField).some(f=>f.props.label===m.propertyAppliesTo));
  const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
  await act(()=>fields[appliesIndex].findByType(FieldMenu).props.onValueChange('selected'));
  assert.equal(draft.props.find(p=>p.id===propertyMeta.levels).value,'category\nitem');
  assert.equal(advanced().props.hidden,true);
  assert.equal(advanced().findAllByProps({className:'property-view-row'}).length,5);
  await act(()=>checkLabels[multi+1].findByType('input').props.onChange({target:{checked:true}}));
  await act(()=>toggle().props.onClick({currentTarget:{}}));
  assert.equal(advanced().props.hidden,false);
  const pinned=ui.root.findByProps({'aria-label':m.propertyViewTablePinned,className:'icon-button property-view-toggle'});
  await act(()=>pinned.props.onClick());
  assert.equal(draft.props.find(p=>p.id===propertyViewMeta.tablePinned).value,'yes');
  await act(()=>toggle().props.onClick({currentTarget:{}}));
  assert.equal(advanced().props.hidden,true);
  await act(()=>ui.root.findByType('form').props.onSubmit({preventDefault(){}}));
  assert.equal(submitted.props.find(p=>p.id===propertyViewMeta.tablePinned).value,'yes');
  assert.equal(submitted.props.find(p=>p.id===propertyMeta.translatable).value,'yes');
  await act(()=>ui.unmount());
});

test('property metadata uses short localized captions and restores legacy drafts without changing values',async()=>{
  const {messages:m,catalog}=await import('../src/shared/i18n/translations.ts');
  const {definitionColumns}=await import('../src/domain/properties/tree-properties.ts');
  for(const locale of ['ar','de','en']){
    const fields=definitionColumns(propertyTreeDefinitions(),"",locale);
    assert.equal(fields.find(f=>f.key==='p:'+propertyMeta.options).label,catalog.propertyAllowedValuesShort[locale]);
    assert.equal(fields.find(f=>f.key==='p:'+propertyMeta.readonly).label,catalog.systemReadOnly[locale]);
  }
  const fresh=virtual();
  const originalCaption=p=>p.id===propertyMeta.options?m.allowedValuesOnePerLine:p.id===propertyMeta.readonly?m.readOnlyValueUpdatesAutomatically:p.name;
  const legacy=fresh.nodes.map(n=>({...n,props:n.props.map(p=>({...p,name:originalCaption(p)}))}));
  const restored=preparePropertyRows(fresh.nodes,legacy);
  assert.deepEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(JSON.stringify(fresh.nodes)));
  const fixed=legacy.find(n=>n.metaSource?.startsWith('property-builtin:')&&n.props.some(p=>p.id===propertyMeta.options));
  assert.ok(fixed);
  const invalid=legacy.map(n=>n.id===fixed.id?{...n,props:n.props.map(p=>p.id===propertyMeta.options?{...p,value:'tampered'}:p)}:n);
  assert.throws(()=>preparePropertyRows(fresh.nodes,invalid),{message:m.propertyTreeFixedRows});
});

test('operation groups format the source table and four card faces independently using shared controls', async()=>{
  const {PropertyOperationsProvider,PropertyOperationsCell,propertyOperationColumnGroups}=await import('../src/features/tree-editor/property-management/PropertyOperationsTable.tsx');
  const {default:FieldTextControls,CardTypographyMenu}=await import('../src/features/tree-editor/components/FieldTextControls.tsx');
  const {WorkspaceContext}=await import('../src/workspace/context.tsx');
  const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
  const {Preferences}=await import('../src/features/preferences/preferences.tsx');
  const {baseTypes}=await import('../src/domain/trees/model.ts');
  const {cardFacesPreferenceKey}=await import('../src/domain/trees/card-faces.ts');
  const h=React.createElement, field={key:'p:price',showName:true,expression:'',zone:'bottom'};
  const cardKey=cardFacesPreferenceKey(original.id),tableKey='tree:'+original.id+':columns';
  const face={...defaultCardFaces,front:[field],back:[field]};
  const {dictionary,catalog}=await import('../src/shared/i18n/translations.ts');
  for(const locale of ['ar','en','de']){
  let store,ui;
  const translate=s=>dictionary[s]?.[locale]??s;
  function Probe(){
    store=useSettings();
    const projection=addPropertyViewValues(virtual(),original,store.values,false,false);
    const row=projection.nodes.find(n=>propertyRowKey(n)==='p:price');
    const value={tree:projection,propertySource:original,preferences:store,types:baseTypes,user:{id:'u'},canEdit:true,busy:false,$tr:translate,commit:()=>true,setError:()=>{}};
    return h(WorkspaceContext.Provider,{value},h(PropertyOperationsProvider,null,propertyOperationColumnGroups.slice(0,5).map(g=>h(PropertyOperationsCell,{key:g.key,node:row,column:g.key}))));
  }
  await act(()=>{ui=create(h(Preferences,{initialLanguage:locale},h(TransientSettings,{owner:'u'},h(Probe))));});
  try{
    await act(()=>store.set(cardKey,{...face,slides:face}));
    const controls=()=>ui.root.findAllByType(FieldTextControls);
    const formats=[{color:'#112233',bold:true},{fontSize:18,italic:true},{align:'end',strike:true},{color:'#445566',underline:true},{fontSize:22,align:'center'}];
    assert.equal(controls().length,5);
    for(const control of controls()){
      assert.equal(control.props.compact,true);
      assert.equal(control.findAllByProps({"data-card-list-style":"bullet"}).length,0);
      assert.equal(control.findAllByProps({"data-card-text-format":"bold"}).length,0);
      assert(control.findByType(CardTypographyMenu));
      assert(control.findAllByType('button').some(b=>b.props["aria-label"]?.startsWith(catalog.cardFieldTypographyMenu[locale])));
      assert(control.findAllByType('button').some(b=>b.props.className?.includes("card-compact-align-menu")));
    }
    for(let i=0;i<5;i++){assert.equal(controls()[i].props.disabled,false);await act(()=>controls()[i].props.change(formats[i]));}
    assert.deepEqual(store.values[tableKey].formats['p:price'],formats[0]);
    assert.deepEqual(cardFacesForView(store.values[cardKey],'grid').front[0].format,formats[1]);
    assert.deepEqual(cardFacesForView(store.values[cardKey],'grid').back[0].format,formats[2]);
    assert.deepEqual(cardFacesForView(store.values[cardKey],'slides').front[0].format,formats[3]);
    assert.deepEqual(cardFacesForView(store.values[cardKey],'slides').back[0].format,formats[4]);
    assert.equal(cardFacesForView(store.values[cardKey],'grid').front[0].zone,'bottom');
    assert.equal(cardFacesForView(store.values[cardKey],'grid').front[0].showName,true);
    assert.deepEqual(controls().map(x=>x.props.value),formats);
    await act(()=>controls()[2].props.change(undefined));
    assert.equal(cardFacesForView(store.values[cardKey],'grid').back[0].format,undefined);
    assert.deepEqual(cardFacesForView(store.values[cardKey],'grid').front[0].format,formats[1]);
    await act(()=>store.set(cardKey,old=>({...old,linkedTo:'grid'})));
    assert.equal(controls()[3].props.disabled,true);assert.equal(controls()[4].props.disabled,true);
    await act(()=>store.set(tableKey,old=>({...old,hidden:['p:price']})));
    assert.equal(controls()[0].props.disabled,true);
  }finally{await act(()=>ui.unmount());}
  }
});


test('new standalone link property saves without requiring an address until a value is supplied',()=>{
  const projected=virtual();
  const row=setValue({...original.nodes[0],id:'website-new',name:'Website',parentId:group(projected),props:[],description:'',order:20},propertyMeta.type,'link');
  const prepared=preparePropertyRows(projected.nodes,[...projected.nodes,row]);
  normalizeProperties(prepared,projected.propertyDefinitions);
  const result=applyPropertyTree(original,{...projected,nodes:prepared});
  assert.equal(result.propertyDefinitions.find(d=>d.id==='website-new').type,'link');
  assert.equal(result.nodes[0].props.some(p=>p.id==='website-new'),false);
  const rowWithDefault=setValue(setValue(row,propertyMeta.defaultMode,'constant'),propertyMeta.defaultValue,'');
  const resultWithDefault=applyPropertyTree(original,{...projected,nodes:preparePropertyRows(projected.nodes,[...projected.nodes,rowWithDefault])});
  assert.equal(propertyValue(resultWithDefault.nodes[0].props,'website-new'),'');
  const emptyPair=JSON.stringify({url:'',label:''});
  const withBlank=normalizeProperties([{...result.nodes[0],props:[...result.nodes[0].props,prop('website-new',emptyPair)]}],result.propertyDefinitions);
  assert.equal(propertyValue(withBlank[0].props,'website-new'),'');
  const multiple=result.propertyDefinitions.map(d=>d.id==='website-new'?{...d,multiple:true}:d);
  const blankMultiple=normalizeProperties([{...result.nodes[0],props:[...result.nodes[0].props,{...prop('website-new',emptyPair),values:[emptyPair,'www.example.com']}]}],multiple);
  assert.deepEqual(blankMultiple[0].props.find(p=>p.id==='website-new').values,['www.example.com']);
  assert.equal(blankMultiple[0].props.find(p=>p.id==='website-new').value,'www.example.com');
  assert.equal(validateDefinitions([{...def('optional','link'),defaultMode:'constant',defaultValue:emptyPair}])[0].defaultValue,'');
  const withValue=normalizeProperties([{...result.nodes[0],props:[...result.nodes[0].props,prop('website-new','www.example.com')]}],result.propertyDefinitions);
  assert.equal(propertyValue(withValue[0].props,'website-new'),'www.example.com');
  assert.throws(()=>normalizeProperties([{...result.nodes[0],props:[...result.nodes[0].props,prop('website-new','javascript:alert(1)')]}],result.propertyDefinitions));
});
