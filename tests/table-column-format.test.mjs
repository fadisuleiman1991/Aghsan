import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {renderToString} from 'react-dom/server';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import {useWorkspaceController} from '../src/workspace/controller.tsx';
import {Preferences} from '../src/features/preferences/preferences.tsx';
import {TransientSettings,useSettings} from '../src/features/preferences/settings-store.tsx';
import {useTableColumns} from '../src/features/tree-editor/hooks/useTableColumns.ts';
import {ViewFormatDialog} from '../src/features/tree-editor/components/toolbar/ViewFormatControl.tsx';
import TableView from '../src/features/tree-editor/components/table/TableView.tsx';
import FieldTextControls,{CardTypographyMenu} from '../src/features/tree-editor/components/FieldTextControls.tsx';
import FieldMenu from '../src/shared/ui/FieldMenu.tsx';
import ColorField from '../src/shared/ui/ColorField.tsx';
import {normalizeColumns,normalizeColumnFormats,updateColumnFormat} from '../src/features/tree-editor/table-columns.ts';
import {fieldTextStyle} from '../src/domain/trees/card-faces.ts';
import {extractPortableSettings,parsePortableSettings,portablePreferenceChanges} from '../src/shared/preferences/portable-settings.ts';
import {adaptTreeSettings} from '../src/features/import/tree-settings.ts';
import {propertyOperationsKeys} from '../src/features/tree-editor/property-management/property-operation-columns.ts';
import {catalog,messages as m} from '../src/shared/i18n/translations.ts';
import {makeSystemTree} from '../src/features/app-management/system-tree-model.ts';
import {defaultManagementConfig} from '../src/shared/preferences/management-config.ts';
import {useViewFormatting} from '../src/features/tree-editor/hooks/useViewFormatting.ts';
import {useTableColumnLayout} from '../src/features/tree-editor/hooks/useTableColumnLayout.ts';
import {flatten} from '../src/domain/trees/model.ts';
import {mockMenuDocument,optionsOf,makePromptWrapper,mockOpenPopoverDocument} from './helpers/ui-controls.mjs';
import {DropdownMenu} from 'radix-ui';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID="2026-12-19T07:00:00.000Z";
mockMenuDocument();
globalThis.document.documentElement={lang:"ar",dir:"rtl",dataset:{}};
const h=React.createElement;
const definition={id:'custom',name:'Custom',type:'text',options:[],children:[]};
const n={id:'one',name:'Named node',kind:'item',parentId:null,description:'Description data',color:'#123456',image:'',props:[{id:'custom',name:'Custom',value:'Property data',children:[]}],order:0};
const tree={id:'columns-probe',owner:'u',name:'Probe',type:'content',nodes:[n],propertyDefinitions:[definition]};
const keys=['name','description','p:custom'];
const complete={color:'#aabbcc',fontSize:18,align:'end',bold:true,italic:true,underline:true,strike:true,listStyle:"number",lineSpacing:1.5};
const tr=locale=>(s,...args)=>{const entry=Object.values(catalog).find(v=>v.ar===s);return args.reduce((str,x,i)=>str.replace('{'+i+'}',String(x)),entry?.[locale]??s);};

test('actual Table Visibility dialog reuses card formatting controls, separately persists columns and leaves pinning/order/hidden unchanged in all three languages',async()=>{
 for(const locale of ['ar','en','de']){
  let columns,store,ui;
  function Probe(){store=useSettings();columns=useTableColumns(keys,'u:'+tree.id,[]);
    const value={...useViewFormatting(tree.id),tree,definitions:[definition],keys,tableSettingsKeys:keys,tableColumns:columns,view:'table',label:key=>key,$tr:tr(locale)};
    return h(WorkspaceContext.Provider,{value},h(ViewFormatDialog,{open:true,mode:'table',section:'categories',onClose(){}}));
  }
  await act(()=>{ui=create(h(Preferences,{initialLanguage:locale},h(TransientSettings,{owner:'u'},h(Probe))));});
  try{
   const row=()=>ui.root.findByProps({'data-column-category-key':'p:custom'});
   assert(row().findByType(FieldTextControls));
   assert(row().findByType(CardTypographyMenu));
   const initial={pinned:[...columns.pinnedKeys],hidden:[...columns.hidden],ordered:[...columns.ordered]};
   assert.equal(row().findByType(ColorField).props['aria-label'],catalog.textColor[locale]+': p:custom');
   assert.equal(row().findByType(ColorField).props.value,'#000000');
   await act(()=>row().findByType(ColorField).props.onValueChange('#aabbcc'));
   const font=()=>row().findAllByType(FieldMenu).find(x=>x.props.className==='card-font-size');
   assert.equal(font().props['aria-label'],catalog.cardFieldFontSize[locale]+': p:custom');
   await act(()=>font().props.onValueChange('18'));
   for(const mark of ['bold','italic','underline','strike'])await act(()=>row().findByProps({'data-card-text-format':mark}).props.onClick());
   await act(()=>row().findByProps({'data-card-align':'end'}).props.onClick());
   const align=()=>row().findAllByType(FieldMenu).find(x=>x.props.className.includes('card-compact-align-menu'));
   assert.deepEqual(optionsOf(align()),['start','center','end']);
   assert.equal(align().props['aria-label'],catalog.cardFieldAlignMenu[locale]+': p:custom');
   await act(()=>align().props.onValueChange('center'));assert.equal(columns.formats['p:custom'].align,'center');
   await act(()=>align().props.onValueChange('end'));
   const bullet=row().findByProps({'data-card-list-style':'bullet'});
   assert.equal(bullet.props['aria-label'],catalog.cardFieldBulletList[locale]+': p:custom');
   await act(()=>bullet.props.onClick());assert.equal(columns.formats['p:custom'].listStyle,'bullet');
   const numbered=row().findByProps({'data-card-list-style':'number'});
   assert.equal(numbered.props['aria-label'],catalog.cardFieldNumberedList[locale]+': p:custom');
   await act(()=>numbered.props.onClick());assert.equal(columns.formats['p:custom'].listStyle,'number');
   const spacing=row().findAllByType(FieldMenu).find(x=>x.props.className.includes('card-line-spacing'));
   assert.equal(spacing.props['aria-label'],catalog.cardFieldLineSpacing[locale]+': p:custom');
   assert.deepEqual(optionsOf(spacing),['','1','1.15','1.5','2']);
   await act(()=>spacing.props.onValueChange('1.5'));
   assert.deepEqual(columns.formats['p:custom'],complete);
   assert.deepEqual(store.values['tree:'+tree.id+':columns'].formats['p:custom'],complete);
   assert.deepEqual({pinned:columns.pinnedKeys,hidden:columns.hidden,ordered:columns.ordered},initial);
   const pin=()=>row().findByProps({className:'icon-button column-settings-pin'});
   await act(()=>pin().props.onClick());assert(columns.pinnedKeys.includes('p:custom'));
   await act(()=>row().findByType('input').props.onChange());assert(columns.hidden.includes('p:custom'));
   assert(row().findByType(FieldTextControls).props.disabled);
   assert.deepEqual(columns.formats['p:custom'],complete);
   await act(()=>row().findByType('input').props.onChange());
   assert.equal(row().findByType(FieldTextControls).props.disabled,false);
   const reset=row().findAllByType('button').find(btn=>btn.props['aria-label']===catalog.cardFieldResetStyle[locale]+': p:custom');
   await act(()=>reset.props.onClick());assert.equal(columns.formats['p:custom'],undefined);assert.equal(row().findByType(ColorField).props.value,'#000000');
   assert(columns.pinnedKeys.includes('p:custom'));
  }finally{await act(()=>ui.unmount());}
 }
});

test('operations table visibility uses its independent text styles and never styles action-only controls',async()=>{
 let regular,ops,store,ui;
 function Probe(){store=useSettings();regular=useTableColumns(keys,'u:'+tree.id,[]);ops=useTableColumns(propertyOperationsKeys,'u:'+tree.id,[],true);
  const value={...useViewFormatting(tree.id),tree,propertySource:{...tree,id:'property-source'},definitions:[],keys,tableSettingsKeys:keys,tableColumns:{...regular,operationsTable:true},propertyOperationsColumns:ops,view:'table',label:key=>key,$tr:tr('en')};
  return h(WorkspaceContext.Provider,{value},h(ViewFormatDialog,{open:true,mode:'table',section:'categories',onClose(){}}));
 }
 await act(()=>{ui=create(h(TransientSettings,{owner:'u'},h(Probe)));});
 try{
  const row=key=>ui.root.findByProps({'data-column-category-key':key});
  const name=row('name').findByType(FieldTextControls);
  await act(()=>name.props.change(complete));
  assert.deepEqual(ops.formats.name,complete);assert.equal(regular.formats.name,undefined);assert.deepEqual(store.values['tree:'+tree.id+':operationsColumns'].formats.name,complete);
  assert(row('ops:filter').findByType(FieldTextControls).props.disabled);
 }finally{await act(()=>ui.unmount());}
});

test('actual TableView styles name/property/description cells but not headers or fixed actions',async()=>{
 const withPrompts=await makePromptWrapper();
 const style=fieldTextStyle(complete);
 const multipleDefinition={...definition,multiple:true};
 const multipleNode={...n,props:[{...n.props[0],values:['Property data','Second · value']}]};
 const multipleTree={...tree,nodes:[multipleNode],propertyDefinitions:[multipleDefinition]};
 function Probe(){
  const base=useWorkspaceController();
  const tableColumns={...useTableColumns(keys,'guest:'+tree.id),formats:{name:complete,description:complete,'p:custom':complete}};
  const value={...base,tableColumns,tree:multipleTree,definitions:[multipleDefinition],current:multipleNode,selected:n.id,owned:false,canEdit:false,loading:false,view:'table',visibleRows:flatten(multipleTree.nodes),levelNodes:multipleTree.nodes,expanded:new Set(),trees:[multipleTree],appliesTo:()=>true,cell:(node,key)=>key==='description'?node.description:key==='p:custom'?node.props[0].value:node.name,label:key=>key,fieldInfo:()=>({type:'text',options:[]})};
  return h(WorkspaceContext.Provider,{value},h(TableView,{desktop:true}));
 }
 const html=renderToString(h(Preferences,{initialLanguage:'ar'},withPrompts(h(Probe))));
 assert.match(html,/<td[^>]*data-column-key="name"[^>]*style="[^"]*inset-inline-start:[^"]*color:#aabbcc[^"]*font-size:18px[^"]*text-align:end/);
 assert.match(html,/<button[^>]*class="node-name"[^>]*style="[^"]*font-weight:700[^"]*text-decoration-line:underline line-through/);
 for(const key of ['description','p:custom'])assert(new RegExp('<td[^>]*data-column-key="'+key+'"[^>]*style="[^"]*color:#aabbcc[^"]*font-size:18px[^"]*text-align:end').test(html),key);
 assert.match(html,/Property data/);assert.match(html,/Description data/);assert.match(html,/Second · value/);
 assert.match(html,/role="list" data-list-style="number" style="line-height:1.5"/);
 for(const header of html.matchAll(/<th[^>]*>/g))assert(!header[0].includes('#aabbcc'),'headers stay untouched');
 assert(!/<td[^>]*class="table-pinned table-actions"[^>]*style="[^"]*#aabbcc/.test(html));
 assert.equal(style.textDecorationLine,'underline line-through');
});

test('formats survive column normalization, hidden fields, portable settings, remapping and saved view validation',()=>{
 let state=updateColumnFormat(normalizeColumns(null,keys),'p:custom',complete);
 assert.deepEqual(normalizeColumns(JSON.parse(JSON.stringify(state)),['name']).formats['p:custom'],complete);
 assert.deepEqual(normalizeColumnFormats({bad:{color:'url(bad)',fontSize:900,align:'left',bold:'yes'},good:complete}),{good:complete});
 const source={format:'aghsan-settings-v1',scope:'tree',values:{columns:state,operationsColumns:{formats:{name:complete}},views:[{id:'v',name:'Saved',view:'table',search:'',searchOptions:{field:'all',value:'',operator:'contains',exclude:false,caseSensitive:false},filters:{},sort:null,columns:state}]}};
 assert.deepEqual(parsePortableSettings(source),source);
 const remapped=adaptTreeSettings(source,{nodes:[],propertyDefinitions:[{...definition,id:'new'}]},new Map(),new Map([['custom','new']]));
 assert.deepEqual(remapped.values.columns.formats['p:new'],complete);assert.deepEqual(remapped.values.views[0].columns.formats['p:new'],complete);
 const prior={'tree:x:columns':{formats:{name:{bold:true},'p:custom':complete}}};
 const partial={...source,values:{columns:{formats:{name:{italic:true}}}}};
 assert.deepEqual(portablePreferenceChanges(prior,partial,'merge','x')['tree:x:columns'].formats,{name:{bold:true,italic:true},'p:custom':complete});
 assert.deepEqual(portablePreferenceChanges(prior,partial,'replace','x')['tree:x:columns'].formats,partial.values.columns.formats);
 assert.throws(()=>parsePortableSettings({...source,values:{columns:{formats:{name:{fontSize:999}}}}}));
 assert.deepEqual(extractPortableSettings({'tree:x:columns':state},'x').values.columns,state);
 state=updateColumnFormat(state,'p:custom',undefined);assert.equal(state.formats,undefined);
});

test('interface tree lists the shared formatting controls under column visibility in Arabic English and German',()=>{
 const keys=['field-color','field-size','field-align-menu','field-typography-menu','field-align-start','field-align-center','field-align-end','field-bold','field-italic','field-underline','field-strike','field-bullet-list','field-numbered-list','field-line-spacing','field-reset'];
 const labels=['textColor','cardFieldFontSize','cardFieldAlignMenu','cardFieldTypographyMenu','cardFieldAlignStart','cardFieldAlignCenter','cardFieldAlignEnd','cardFieldBold','cardFieldItalic','cardFieldUnderline','cardFieldStrike','cardFieldBulletList','cardFieldNumberedList','cardFieldLineSpacing','cardFieldResetStyle'];
 for(const lang of ['ar','en','de']){
  const {tree}=makeSystemTree('interface',tr(lang),defaultManagementConfig(),{},true);
  keys.forEach((key,i)=>{
   const node=tree.nodes.find(n=>n.id==='column-settings-display-'+key);
   assert(node,key);assert.equal(node.parentId,'column-settings-display');
   assert.equal(node.name,catalog[labels[i]][lang]);
  });
 }
});

test('list presentation preserves literal middle dots and separates true values and line breaks without changing default text',async()=>{
 const {default:FieldValueText}=await import('../src/features/tree-editor/components/FieldValueText.tsx');
 const plain=renderToString(h(FieldValueText,{text:'one · two\nthree'}));
 assert(!plain.includes('role="list"'));assert(plain.includes('one · two'));
 const listed=renderToString(h(FieldValueText,{text:'one · two · three',values:['one · two','three\nfour'],format:{listStyle:'bullet',lineSpacing:2}}));
 assert.match(listed,/data-list-style="bullet" style="line-height:2"/);
 assert.equal((listed.match(/role="listitem"/g)||[]).length,3);assert(listed.includes('one · two'));
 assert(!renderToString(h(FieldValueText,{text:'',format:{listStyle:'number'}})).includes('role="list"'));
});

test('numeric cell defaults center in Arabic and German without centering mixed text, identifiers or links',async()=>{
 const {numericTableValue,tableValueFormat}=await import('../src/features/tree-editor/table-columns.ts');
 const withPrompts=await makePromptWrapper();
 const numericDefinitions=[
  {id:'amount',name:'Amount',type:'number',children:[],options:[]},
  {id:'quantity',name:'Quantity',type:'text',children:[],options:[]},
  {id:'code',name:'Code',type:'text',children:[],options:[]},
  {id:'link',name:'Link',type:'link',children:[],options:[]},
 ];
 const quantities=['12','3 Stück','١٢٫٥','12,5'];
 const numericNodes=quantities.map((quantity,index)=>({...n,id:'numeric-'+index,name:'123',description:'123',order:index,
   props:[{id:'amount',name:'Amount',value:'10.5',children:[]},
     {id:'quantity',name:'Quantity',value:quantity,children:[]},
     {id:'code',name:'Code',value:'0007',children:[]},
     {id:'link',name:'Link',value:'https://example.org/123',children:[]}]}));
 const numericTree={...tree,id:'numeric-probe',nodes:numericNodes,propertyDefinitions:numericDefinitions};
 const numericKeys=['name','description','depth','p:amount','p:quantity','p:code','p:link'];
 const plain=(node,key)=>key==='name'?node.name:key==='description'?node.description:key==='depth'?'1':node.props.find(p=>'p:'+p.id===key)?.value??'';
 function probe(format){
  return function Probe(){
   const base=useWorkspaceController();
   const tableColumns={...useTableColumns(numericKeys,'guest:'+numericTree.id),formats:format};
   return h(WorkspaceContext.Provider,{value:{...base,tableColumns,tree:numericTree,definitions:numericDefinitions,current:numericNodes[0],selected:null,
     owned:false,canEdit:false,loading:false,view:'table',visibleRows:flatten(numericNodes),levelNodes:numericNodes,expanded:new Set(),trees:[numericTree],
     appliesTo:()=>true,cell:plain,label:key=>key,fieldInfo:key=>({type:key==='depth'||key==='p:amount'?'number':'text',options:[]})}},h(TableView,{desktop:true}));
  };
 }
 function cells(html,key){
   return [...html.matchAll(/<td[^>]*>/g)].map(m=>m[0]).filter(tag=>tag.includes('data-column-key="'+key+'"'));
 }
 for(const locale of ['ar','de']){
  const render=formats=>renderToString(h(Preferences,{initialLanguage:locale},withPrompts(h(probe(formats)))));
  const html=render({'p:amount':{bold:true,color:'#123456'}});
  for(const key of ['depth','p:amount'])assert(cells(html,key).every(tag=>tag.includes('text-align:center')));
  assert(cells(html,'p:amount').every(tag=>tag.includes('color:#123456')&&tag.includes('font-weight:700')));
  assert.deepEqual(cells(html,'p:quantity').map(tag=>tag.includes('text-align:center')),[true,false,true,true]);
  for(const key of ['name','description','p:code','p:link'])assert(cells(html,key).every(tag=>!tag.includes('text-align:center')),key);
  assert([...html.matchAll(/<th[^>]*>/g)].every(m=>!m[0].includes('text-align:center')));
  const overridden=render({'p:amount':{align:'end',italic:true},'p:quantity':{align:'start'}});
  assert(cells(overridden,'p:amount').every(tag=>tag.includes('text-align:end')&&tag.includes('font-style:italic')));
  assert(cells(overridden,'p:quantity').every(tag=>tag.includes('text-align:start')));
 }
 for(const key of ['depth','descendantCount','quizPoints','quizGrade','quizPassMinimum','metaNodeCount','metaVersion'])
   assert.equal(tableValueFormat(undefined,key,undefined)?.align,'center',key);
 for(const value of ['0','+12','-12.5','١٢٫٥','۱۲,۵','12,5'])assert(numericTableValue('p:quantity','text',value),value);
 for(const value of ['','0007','12345abc','12 Stück','https://example.org/123','2026-03-01','1234567890123456'])assert(!numericTableValue('p:quantity','text',value),value);
 assert.equal(tableValueFormat({align:'start'},'depth','number').align,'start');
});

test('numeric default indicator in shared table controls stays derived and reset restores center',async()=>{
 const numeric={id:'amount',name:'Amount',type:'number',options:[],children:[]};
 for(const locale of ['ar','de']){
  let columns,ui;
  function Probe(){columns=useTableColumns(['name','p:amount'],'u:'+tree.id,[]);
    const value={...useViewFormatting(tree.id),tree:{...tree,propertyDefinitions:[numeric]},definitions:[numeric],keys:['name','p:amount'],
      tableSettingsKeys:['name','p:amount'],tableColumns:columns,view:'table',label:key=>key,$tr:tr(locale)};
    return h(WorkspaceContext.Provider,{value},h(ViewFormatDialog,{open:true,mode:'table',section:'categories',onClose(){}}));
  }
  await act(()=>{ui=create(h(Preferences,{initialLanguage:locale},h(TransientSettings,{owner:'u'},h(Probe))));});
  try{
   const row=()=>ui.root.findByProps({'data-column-category-key':'p:amount'});
   const alignment=()=>row().findAllByType(FieldMenu).find(x=>x.props.className.includes('card-compact-align-menu'));
   assert.equal(alignment().props.value,'center');
   assert.equal(columns.formats['p:amount'],undefined);
   await act(()=>row().findByType(ColorField).props.onValueChange('#123456'));
   assert.deepEqual(columns.formats['p:amount'],{color:'#123456'});
   assert.equal(alignment().props.value,'center');
   await act(()=>alignment().props.onValueChange('start'));
   assert.equal(columns.formats['p:amount'].align,'start');
   const reset=row().findAllByType('button').find(btn=>btn.props['aria-label']===catalog.cardFieldResetStyle[locale]+': p:amount');
   await act(()=>reset.props.onClick());
   assert.equal(columns.formats['p:amount'],undefined);
   assert.equal(alignment().props.value,'center');
  }finally{await act(()=>ui.unmount());}
 }
});

test('Excel numeric alignment matches rendered table defaults and preserves text typing and explicit alignments',async()=>{
 const {createExcel}=await import('../src/features/export/excel.ts');
 const {default:ExcelJS}=await import('exceljs');
 const definitions=[
  {id:'amount',name:'Amount',type:'number',options:[],children:[]},
  {id:'quantity',name:'Quantity',type:'text',options:[],children:[]},
  {id:'code',name:'Code',type:'text',options:[],children:[]},
 ];
 const nodes=['12','3 Stück','١٢٫٥'].map((value,index)=>({...n,id:'n-'+index,name:'123',description:'123',parentId:null,order:index,
   props:[{id:'amount',name:'Amount',value:'10.5',children:[]},{id:'quantity',name:'Quantity',value,children:[]},{id:'code',name:'Code',value:'0007',children:[]}]}));
 const source={...tree,nodes,propertyDefinitions:definitions};
 const columns=['name','description','depth','p:amount','p:quantity','p:code'];
 for(const locale of ['ar','de']){
  const exportBook=async(formats={})=>{
   const layout=normalizeColumns({freeOrder:columns,formats},columns);
   const blob=await createExcel(source,columns,true,locale,{excelColumns:layout,excelStyled:false});
   const book=new ExcelJS.Workbook();await book.xlsx.load(await blob.arrayBuffer());return book.worksheets[0];
  };
  const sheet=await exportBook({'p:amount':{bold:true,color:'#123456'}});
  const index=key=>columns.indexOf(key)+1;
  for(const row of [2,3,4]){
   assert.equal(sheet.getCell(row,index('depth')).alignment.horizontal,'center');
   assert.equal(sheet.getCell(row,index('p:amount')).alignment.horizontal,'center');
   assert.equal(sheet.getCell(row,index('p:amount')).value,10.5);
   assert.equal(sheet.getCell(row,index('p:amount')).font.bold,true);
   assert.equal(sheet.getCell(row,index('p:code')).value,'0007');
   assert.notEqual(sheet.getCell(row,index('p:code')).alignment?.horizontal,'center');
   assert.notEqual(sheet.getCell(row,index('name')).alignment?.horizontal,'center');
  }
  assert.equal(sheet.getCell(2,index('p:quantity')).value,'12','text numeric cell is never coerced');
  assert.equal(sheet.getCell(4,index('p:quantity')).value,'١٢٫٥');
  assert.equal(sheet.getCell(2,index('p:quantity')).alignment.horizontal,'center');
  assert.notEqual(sheet.getCell(3,index('p:quantity')).alignment?.horizontal,'center');
  assert.equal(sheet.getCell(4,index('p:quantity')).alignment.horizontal,'center');
  assert.equal(sheet.getCell(5,index('p:amount')).alignment.horizontal,'center');
  assert.notEqual(sheet.getCell(1,index('p:amount')).alignment?.horizontal,'center');
  const custom=await exportBook({'p:amount':{align:'end'},'p:quantity':{align:'start'}});
  assert.equal(custom.getCell(2,index('p:amount')).alignment.horizontal,locale==='ar'?'left':'right');
  assert.equal(custom.getCell(2,index('p:quantity')).alignment.horizontal,locale==='ar'?'right':'left');
 }
});
