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
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {applyPropertyTree, isCustomPropertyGroup, isPropertyTree, makePropertyTree, preparePropertyRows, propertyDefinitionsFromTree, propertyMeta, propertyRowKey, propertySourceId, propertyTreeDefinitions, propertyViewMeta, propertyViewNames} = await import('../src/domain/properties/property-tree.ts');
const {validateDefinitions, normalizeProperties, definitionColumns, definitionEntries, resolveProperties, propertyValue} = await import('../src/domain/properties/tree-properties.ts');
const {validateNodes} = await import('../src/domain/trees/model.ts');
const {entryField}=await import("../src/features/tree-editor/direct-entry.ts");
const {addPropertyViewValues,propertyViewChanges} = await import('../src/features/tree-editor/property-management/property-view-projection.ts');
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

test('property view cell labels are directly indexed and match the complete schema',()=> {
  const schema=propertyTreeDefinitions();
  assert.deepEqual(Object.keys(propertyViewNames).sort(),Object.values(propertyViewMeta).sort());
  for(const id of Object.values(propertyViewMeta)) assert.equal(propertyViewNames[id],schema.find(d=>d.id===id).name);
  // A property table renders hundreds of these cells. A lookup must not
  // rebuild the translated schema for every cell again.
  const source=readFileSync(new URL('../src/features/tree-editor/property-management/PropertyViewTableCell.tsx',import.meta.url),'utf8');
  assert(!source.includes('propertyTreeDefinitions'));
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
  await act(async()=>select('select').props.onValueChange('number'));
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
  // Heading only is a fifth property type, represented as an ordinary item without a value.
  await act(async()=>form.addNode(group(editor.tree),'item'));
  assert.equal(form.draft.kind,'item');
  assert.deepEqual(optionsOf(select('text')),['text','multiline','number','select','heading']);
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
  const newSchema=propertyDefinitionsFromTree(editor.tree,original);
  assert.equal(newSchema.find(d=>d.id===categoryId).type,'heading');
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
  const generated=['interface','operations','code','tests'].map(kind=>makeSystemTree(kind,t,normalizeManagementConfig(null)).tree);
  const meta={...original,id:'meta_u',propertyDefinitions:[],nodes:[]};
  for(const source of [canonical,...generated,meta]){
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
