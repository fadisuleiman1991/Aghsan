import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import {renderToString} from 'react-dom/server';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const f=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(f,'utf8'),{fileName:f,compilerOptions:{target:99,module:99,jsx:4}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {useTreePresentation}=await import('../src/features/tree-editor/hooks/useTreePresentation.ts');
const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
const {MultiSortRepeat}=await import('../src/features/tree-editor/components/MultiSortRepeat.tsx');
const {dictionary}=await import('../src/shared/i18n/translations.ts');
const defs=[{id:'p',name:'Prices',type:'number',multiple:true,options:[],children:[]},{id:'state',name:'State',type:'text',multiple:true,options:[],children:[]}];
const prop=(id,values)=>({id,name:defs.find(d=>d.id===id).name,value:values[0]??'',values,children:[]});
const node=(id,prices,states,parentId=null,kind='item')=>({id,name:id,parentId,kind,order:0,image:'',description:'',color:'#123456',props:[prop('p',prices),prop('state',states)]});
const nodes=[node('a',['10','30'],['red','blue'],null,'category'),node('child',['20'],['green'],'a'),node('b',['20'],['blue']),node('blank',[],[])];
const tree={id:'multi-sort-projection',name:'Multi',owner:'u',type:'content',visibility:'private',nodes,propertyDefinitions:defs,folder:null,version:1,updated:1,pending:0};
test('multi-valued sorting projects distinct occurrence identities while preserving real nodes and hierarchy',async()=>{
 const initial=JSON.stringify(tree);
 let p;function Probe(){p=useTreePresentation(tree);return null;}
 let renderer;await act(async()=>{renderer=create(React.createElement(Probe))});
 await act(async()=>{p.setExpanded(new Set(['a']));p.setSort({key:'p:p',dir:1})});
 assert.equal(p.repeatedSortKey,'p:p');
 assert.deepEqual(p.tableOccurrenceRows.map(r=>[r.node.id,r.occurrence?.value??r.node.props[0].value]),[['a','10'],['child','20'],['b','20'],['a','30'],['blank','']]);
 const repeat=p.tableOccurrenceRows.filter(r=>r.node.id==='a');
 assert.notEqual(repeat[0].occurrence.id,repeat[1].occurrence.id);
 assert.deepEqual(repeat.map(r=>r.occurrence.otherValues),[['30'],['10']]);
 assert.equal(repeat[0].node,nodes[0]);assert.equal(repeat[1].node,nodes[0]);
 assert.deepEqual(p.outlineOccurrenceRows.map(r=>[r.node.id,r.depth,r.primary]),[['a',0,true],['child',0,true],['b',0,true],['a',0,false],['blank',0,true]]);
 assert.deepEqual(p.levelOccurrences.map(r=>r.node.id),['a','child','b','a','blank']);
 assert.equal(p.visibleRows.length,nodes.length);assert.equal(p.exportVisibleNodes().length,4);
 await act(async()=>p.setView('slides'));await act(async()=>p.setSlide(0));await act(async()=>p.setSlide(3));
 assert.equal(p.slide,3);assert.equal(p.selected,'a');assert.equal(p.levelOccurrences[p.slide].occurrence.value,'30');
 await act(async()=>p.setSort({key:'p:p',dir:1,pinned:[{key:'p:p',dir:1},{key:'p:state',dir:1}]}));
 assert.equal(p.tableOccurrenceRows.filter(r=>r.node.id==='a').length,2);
 assert.equal(JSON.stringify(tree),initial);
 await act(async()=>renderer.unmount());
});
test('multi-valued filters match any value and exclusions apply to the whole property',async()=>{
 let p;function Probe(){p=useTreePresentation(tree);return null;}
 let renderer;await act(async()=>{renderer=create(React.createElement(Probe))});
 const ids=()=>p.visibleRows.filter(r=>!p.filterContextIds?.has(r.node.id)).map(r=>r.node.id).sort();
 await act(async()=>p.setFilterRule('p:p',{...defaultRule('number'),operator:'equals',value:'30'}));assert.deepEqual(ids(),['a']);
 await act(async()=>p.setFilterRule('p:p',{...defaultRule('number'),operator:'equals',value:'30',exclude:true}));assert.deepEqual(ids(),['b','blank','child']);
 await act(async()=>p.setFilterRule('p:p',{...defaultRule('number'),operator:'empty'}));assert.deepEqual(ids(),['blank']);
 await act(async()=>{p.clearFilters();p.setSearchOptions({...defaultRule(),field:'p:state',operator:'equals'});p.setSearch('blue')});assert.deepEqual(ids(),['a','b']);
 await act(async()=>renderer.unmount());
});
test('repeat indicator is localized and identifies the sorted value',()=>{
 const occurrence={id:'occ',key:'p:p',index:0,value:'10',display:'10',otherValues:['30']};
 for(const locale of ['ar','de','en']){
  const t=m=>dictionary[m]?.[locale]??m;
  const html=renderToString(React.createElement(MultiSortRepeat,{occurrence,label:'Price',t,showValue:true}));
  assert(html.includes('multi-sort-repeat-trigger'));assert(html.includes('>10</bdi>'));assert(html.includes(t('القيم الأخرى للعقدة المكررة')));
 }
});
test('global search selects typed multi-valued fields and matches later values',async()=>{
 const {mockMenuDocument,makePromptWrapper}=await import('./helpers/ui-controls.mjs');mockMenuDocument();globalThis.document.documentElement={lang:'ar',dir:'rtl',dataset:{}};const withPrompts=await makePromptWrapper();
 const {WorkspaceContext}=await import('../src/workspace/context.tsx');
 const {default:SearchControl}=await import('../src/features/tree-editor/components/toolbar/SearchControl.tsx');
 const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
 const {default:DatePropertyInput}=await import('../src/shared/ui/DatePropertyInput.tsx');
 const {default:MultiSelectFilter}=await import('../src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx');
 const {Preferences}=await import('../src/features/preferences/preferences.tsx');
 const fileA='/api/media?id=11111111-1111-1111-1111-111111111111',fileB='/api/media?id=22222222-2222-2222-2222-222222222222';
 const schema=['text','multiline','number','select','selectText','date','file'].map(type=>({id:type,name:type,type,multiple:true,options:['select','selectText'].includes(type)?['A','B']:[],children:[]}));
 const a=['first','first','1','A','A','2026-01-01',fileA],b=['second','second','7','B','free','2026-02-01T10:30',fileB];
 const make=(id,arrays)=>({...nodes[3],id,name:id,props:schema.map((d,i)=>({id:d.id,name:d.name,value:arrays[i][0]??'',values:arrays[i],children:[]}))});
 const searchTree={...tree,id:'multi-search-test',propertyDefinitions:schema,nodes:[make('both',a.map((v,i)=>[v,b[i]])),make('first',a.map(v=>[v])),make('empty',a.map(()=>[]))]};
 let p;function Probe(){p=useTreePresentation(searchTree);return React.createElement(WorkspaceContext.Provider,{value:{...p,tree:searchTree,$tr:m=>m}},React.createElement(SearchControl));}
 for(const language of ['ar','de','en']){
  let r;await act(async()=>{r=create(React.createElement(Preferences,{initialLanguage:language},withPrompts(React.createElement(Probe))))});
  const select=type=>r.root.findAllByType(FieldMenu).find(x=>x.props.value===p.searchOptions.field&&x.props.children).props.onValueChange('p:'+type);
  const fields=type=>r.root.findByProps({className:'content-search workspace-search-field'}).findAllByType(type);
  const ids=()=>p.visibleRows.filter(r=>!p.filterContextIds?.has(r.node.id)).map(r=>r.node.id);
  for(const type of ['text','multiline','number','select','selectText','date','file']){
   await act(async()=>select(type));assert.equal(p.searchOptions.field,'p:'+type);assert.equal(p.search,'');assert.equal(p.searchOptions.values,undefined);assert.equal(p.searchActive,false);assert.equal(ids().length,3);
   if(type==='select'||type==='selectText'){
    const choice=fields(MultiSelectFilter)[0];assert.equal(choice.props.allowOther,type==='selectText');
    const options=choice.findAllByProps({className:'check-label multi-filter-option'});
    assert.equal(options.length,type==='select'?3:4,'all fixed values, empty, and optional other are labelled');
    const captions=options.map(o=>o.findByType('bdi').children.join(''));
    assert.equal(captions[0],'A');assert.equal(captions[1],'B');assert.ok(captions.every(Boolean));
    const option=options[type==='select'?1:3];
    assert.equal(option.findByType('input').props.type,'checkbox');
    await act(async()=>option.findByType('input').props.onChange());
    assert.equal(choice.findAllByProps({className:'check-label multi-filter-option'})[type==='select'?1:3].findByType('input').props.checked,true);
   }else if(type==='date'){
    const controls=fields(DatePropertyInput);assert.equal(controls.length,2);
    await act(async()=>controls[0].props.onValueChange('2026-02-01'));
   }else if(type==='number'){
    const inputs=fields('input');assert.equal(inputs.length,2);await act(async()=>inputs[0].props.onChange({target:{value:'7'}}));
   }else{
    await act(async()=>fields('input')[0].props.onChange({target:{value:type==='file'?'22222222':'second'}}));
   }
   assert.deepEqual(ids(),['both'],language+' '+type);assert.equal(p.searchActive,true);
  }
  await act(async()=>r.unmount());
 }
});

test('search popup checkboxes stay compact with visible labels outside toolbar input sizing',async()=>{
 const {default:postcss}=await import('postcss');
 for(const name of ['src/shared/styles/controls.css','src/shared/styles/compact.scss','src/shared/styles/responsive.css','src/workspace/styles/workspace.css']){
  const css=postcss.parse(readFileSync(name,'utf8').replace(/^\s*\/\/.*$/gm,''));
  css.walkRules(rule=>{
   for(const selector of rule.selectors??[]) if(selector.includes('.content-search')){
    assert.doesNotMatch(selector,/\.content-search\s+(?:input|:is\()/,'toolbar input widths must not apply across nested dialogs: '+name);
   }
  });
  assert.match(readFileSync(name,'utf8'),/\.content-search > input/);
  assert.match(readFileSync(name,'utf8'),/\.content-search > \.numeric-range-filter > input/);
 }
 const css=postcss.parse(readFileSync('src/features/tree-editor/styles/table-tools.css','utf8'));
 const declarations=selector=>{
  const result={};css.walkRules(r=>{if(r.selector===selector)r.walkDecls(d=>result[d.prop]=d.value)});return result;
 };
 const checkbox=declarations('.multi-filter-option > input[type="checkbox"]');
 assert.equal(checkbox['inline-size'],'17px');assert.equal(checkbox['block-size'],'17px');
 assert.equal(checkbox.flex,'0 0 17px');assert.equal(checkbox.padding,'0');
 const label=declarations('.multi-filter-option > bdi');
 assert.equal(label.flex,'1');assert.equal(label['min-inline-size'],'0');assert.equal(label['overflow-wrap'],'anywhere');
});

test('mixed text choices in general and table filters are individually selectable in every language',async()=>{
 const {mockMenuDocument,makePromptWrapper}=await import('./helpers/ui-controls.mjs');mockMenuDocument();globalThis.document.documentElement={lang:'ar',dir:'rtl',dataset:{}};const withPrompts=await makePromptWrapper();
 const {WorkspaceContext}=await import('../src/workspace/context.tsx');
 const {default:SearchControl}=await import('../src/features/tree-editor/components/toolbar/SearchControl.tsx');
 const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
 const {FilterValueInput}=await import('../src/features/tree-editor/components/toolbar/FilterControl.tsx');
 const {default:MultiSelectFilter}=await import('../src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx');
 const {Preferences}=await import('../src/features/preferences/preferences.tsx');
 const {messages}=await import('../src/shared/i18n/translations.ts');
 const fixedTranslations=[{source:'Open',values:{ar:'مفتوح',de:'Offen',en:'Open'}}];
 const schema=[{id:'single',name:'Single mix',type:'selectText',options:['Open','Closed'],children:[],dataTranslations:fixedTranslations},
  {id:'multi',name:'Multi mix',type:'selectText',multiple:true,options:['Open','Closed'],children:[],dataTranslations:fixedTranslations},
  {id:'strict',name:'Strict',type:'select',options:['Open','Closed'],children:[]}];
 const translations=[{source:'Red',values:{ar:'أحمر',de:'Rot',en:'Red'}},{source:'Blue',values:{ar:'أزرق',de:'Blau',en:'Blue'}}];
 const make=(id,single,multiple)=>({...nodes[3],id,name:id,props:[{id:'single',name:'Single mix',value:single,children:[]},
  {id:'multi',name:'Multi mix',value:multiple[0]??'',values:multiple,children:[]},{id:'strict',name:'Strict',value:'Open',children:[]}],dataTranslations:translations});
 const data=[make('fixed','Open',['Open','Red']),make('red','Red',['Blue']),make('blue','Blue',['Red','Blue']),make('other','Other values',['__proto__']),make('empty','',[])];
 const mixTree={...tree,id:'mixed-filter-all',propertyDefinitions:schema,nodes:data};
 let p;function Probe({current=mixTree,table=false}){p=useTreePresentation(current);const field=p.fieldInfo('p:multi');return React.createElement(WorkspaceContext.Provider,{value:{...p,tree:current,$tr:m=>dictionary[m]?.[document.documentElement.lang]??m}},table?React.createElement(FilterValueInput,{...field,rule:p.filterRule('p:multi'),label:'Table mixed',onChange:r=>p.setFilterRule('p:multi',r)}):React.createElement(SearchControl));}
 for(const language of ['ar','de','en']){
  let r;const wrap=(props={})=>React.createElement(Preferences,{initialLanguage:language},withPrompts(React.createElement(Probe,props)));
  await act(async()=>{r=create(wrap())});
  const searchField=()=>r.root.findByProps({className:'content-search workspace-search-field'}).findByType(MultiSelectFilter);
  const choice=()=>r.root.findAllByType(MultiSelectFilter)[0];
  const select=key=>r.root.findAllByType(FieldMenu).find(x=>x.props.value===p.searchOptions.field&&x.props.children).props.onValueChange('p:'+key);
  const open=()=>searchField().findByProps({className:'multi-filter-button'}).props.onClick();
  const row=(value,where=searchField())=>where.findByProps({'data-filter-choice-value':value});
  const click=(value,where)=>row(value,where).findByType('input').props.onChange();
  const query=(value,where=searchField())=>where.findAllByType('input').find(input=>input.props.type==='search').props.onChange({target:{value}});
  const ids=()=>p.visibleRows.filter(r=>!p.filterContextIds?.has(r.node.id)).map(r=>r.node.id).sort();
  for(const key of ['single','multi']){
   await act(async()=>select(key));
   await act(async()=>open());
   assert.deepEqual(p.fieldInfo('p:'+key).options,['Open','Closed'],'observed texts do not become configured options');
   assert.equal(row('Open').findByType('bdi').children.join(''),fixedTranslations[0].values[language]);
   assert.equal(row('Red').findByType('bdi').children.join(''),translations[0].values[language]);
   assert.equal(row('Blue').findByType('bdi').children.join(''),translations[1].values[language]);
   assert.equal(row('Red').props['data-filter-free-choice'],'');
   assert.equal(row('Open').props['data-filter-free-choice'],undefined);
   assert.ok(searchField().findByProps({role:'group','aria-label':dictionary[messages.filterEnteredTextValues][language]}));
   await act(async()=>query(translations[0].values[language]));
   assert.ok(row('Red'));assert.equal(searchField().findAllByProps({'data-filter-choice-value':'Blue'}).length,0);
   await act(async()=>click('Red'));
   assert.deepEqual(p.searchOptions.values,['Red']);assert.equal(p.searchOptions.otherValues,false);
   assert.deepEqual(ids(),key==='single'?['red']:['blue','fixed']);
   await act(async()=>query(''));
   // The list is based on the full tree, not the current matching subset.
   assert.ok(row('Blue'));assert.ok(row('Open'));
   await act(async()=>click('Open'));
   assert.deepEqual(p.searchOptions.values,['Red','Open']);
   assert.deepEqual(ids(),key==='single'?['fixed','red']:['blue','fixed']);
   const other=()=>searchField().findAllByProps({className:'check-label multi-filter-option'}).find(node=>node.findByType('bdi').children.join('')===dictionary[messages.filterOtherValues][language]);
   // In the single-value fixture an entered text is literally "Other values";
   // the aggregate is the label with a hint, not that exact-value row.
   const aggregate=()=>searchField().findByProps({title:dictionary[messages.filterAllOtherValuesHint][language]});
   await act(async()=>aggregate().findByType('input').props.onChange());
   assert.equal(p.searchOptions.otherValues,true);
   assert.deepEqual(ids(),['blue','fixed','other','red']);
   await act(async()=>aggregate().findByType('input').props.onChange());
   assert.equal(p.searchOptions.otherValues,false);
   assert.ok(other());
   await act(async()=>searchField().findAllByType('button').find(b=>b.children.includes(dictionary[messages.allValues][language])).props.onClick());
   assert.equal(ids().length,5);
  }
  await act(async()=>query('__proto__'));
  assert.ok(row('__proto__'));
  await act(async()=>click('__proto__'));
  assert.deepEqual(ids(),['other']);
  // A restored exact selection stays selectable even if the value disappears.
  const changed={...mixTree,nodes:data.filter(node=>node.id!=='other')};
  await act(async()=>r.update(wrap({current:changed})));
  assert.equal(row('__proto__').findByType('input').props.checked,true);
  assert.deepEqual(ids(),[]);
  await act(async()=>click('__proto__'));assert.equal(ids().length,4);
  await act(async()=>r.update(wrap({table:true})));
  await act(async()=>choice().findByProps({className:'multi-filter-button'}).props.onClick());
  await act(async()=>click('Blue',choice()));assert.deepEqual(p.filters['p:multi'].values,['Blue']);assert.deepEqual(ids(),['blue','red']);
  assert.ok(row('Red',choice()));
  await act(async()=>r.unmount());
 }
});

test('large mixed choice lists reveal more values without dropping restored selections',async()=>{
 const {default:MultiSelectFilter}=await import('../src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx');
 const observed=Array.from({length:450},(_,i)=>({value:'text '+i,label:'text '+i,searchLabels:[]}));
 let calls=0;
 const provider=()=>{calls++;return observed;};
 let rule;function Probe(){const [r,setRule]=React.useState({...defaultRule('selectText'),values:['text 449','missing']});rule=r;return React.createElement(MultiSelectFilter,{rule:r,options:['Fixed'],label:'Mixed',allowOther:true,freeChoices:provider,onChange:setRule});}
 let r;await act(async()=>{r=create(React.createElement(Probe))});
 const rows=()=>r.root.findAllByProps({'data-filter-free-choice':''});
 assert.equal(rows().length,202);
 assert.ok(r.root.findByProps({'data-filter-choice-value':'text 449'}).findByType('input').props.checked);
 assert.ok(r.root.findByProps({'data-filter-choice-value':'missing'}).findByType('input').props.checked);
 await act(async()=>r.root.findAllByType('button').find(b=>b.props.children?.[0]===dictionary['عرض المزيد'].ar).props.onClick());
 assert.equal(rows().length,402);
 await act(async()=>r.root.findAllByType('input').find(input=>input.props.type==='search').props.onChange({target:{value:'text 448'}}));
 assert.equal(rows().length,1);assert.equal(rows()[0].props['data-filter-choice-value'],'text 448');
 await act(async()=>rows()[0].findByType('input').props.onChange());
 assert.deepEqual(rule.values,['text 449','missing','text 448']);
 assert.ok(calls<=2,'selection and search reuse the observed value snapshot');
 await act(async()=>r.unmount());
});

test('property pickers use shared schema branches and retain exact search and source mapping keys',async()=>{
 const {mockMenuDocument,makePromptWrapper}=await import('./helpers/ui-controls.mjs');mockMenuDocument();const wrap=await makePromptWrapper();
 const {WorkspaceContext}=await import('../src/workspace/context.tsx');
 const {default:SearchControl}=await import('../src/features/tree-editor/components/toolbar/SearchControl.tsx');
 const {default:ImportOptions}=await import('../src/features/import/components/ImportOptions.tsx');
 const {default:FieldMenu}=await import('../src/shared/ui/FieldMenu.tsx');
 const {defaultImportSettings,detectMapping}=await import('../src/features/import/import-mapping.ts');
 const schema=[{id:'group',name:'Group',type:'heading',options:[],children:[{id:'parent',name:'Parent',type:'text',options:[],children:[{id:'leaf',name:'Leaf',type:'text',options:[],children:[]}]}]}];
 const local={...tree,propertyDefinitions:schema,nodes:[]};let p;
 function Probe(){p=useTreePresentation(local);return React.createElement(WorkspaceContext.Provider,{value:{...p,tree:local,$tr:m=>m}},React.createElement(SearchControl));}
 let r;await act(async()=>{r=create(wrap(React.createElement(Probe)))});
 const picker=r.root.findAllByType(FieldMenu).find(x=>x.props.propertyGroups);
 const group=picker.props.propertyGroups.find(g=>g.id==='custom').fields[0];
 assert.equal(group.name,'Group');assert.equal(group.field,undefined);
 assert.equal(group.children[0].field.key,'p:parent');assert.equal(group.children[0].children[0].field.key,'p:leaf');
 await act(async()=>picker.props.onValueChange('p:leaf'));assert.equal(p.searchOptions.field,'p:leaf');await act(async()=>r.unmount());
 const columns=['name','p:parent','p:leaf','Literal / Column'];const source={columns,definitions:schema,format:'excel',metadata:{}};
 const flow={importSettings:{...defaultImportSettings,mapping:detectMapping(columns)},setImportSettings(){},importSource:source,importFormat:'excel',importTarget:'new'};
 await act(async()=>{r=create(wrap(React.createElement(WorkspaceContext.Provider,{value:{$tr:m=>m,definitions:schema,importFlow:flow,tree:local}},React.createElement(ImportOptions))))});
 const mapping=r.root.findAllByType(FieldMenu).find(x=>x.props.propertyGroups);const fields=mapping.props.propertyGroups[0].fields;
 const nested=fields.find(n=>n.name==='Group');assert.equal(nested.children[0].children[0].field.key,'p:leaf');assert.equal(fields.find(n=>n.field?.key==='Literal / Column').children.length,0);
 await act(async()=>r.unmount());
});

// Both render paths receive projected matching rows, without changing filters,
// underlying parents or expansion preferences. Sort-only is not filtering.
{
 const make=(id,name,parentId=null,kind='item',order=0)=>({...node(id,[],[],parentId,kind),name,order});
 const source={...tree,id:'filtered-hierarchy-probe',nodes:[
   make('root','Match root',null,'category'),make('hidden','Gap','root','category'),
   make('child2','Match Z','hidden','item',1),make('child1','Match A','hidden','item',0),
   make('other','Other',null,'category',1),make('promoted','Match promoted','other'),
 ]};
 const initial=JSON.stringify(source); let p;
 function Probe({enabled}) {p=useTreePresentation(source,undefined,null,undefined,undefined,undefined,enabled,undefined,undefined,true);return null;}
 let ui; await act(()=>{ui=create(React.createElement(Probe,{enabled:true}));});
 const rows=r=>r.map(({node,depth,parentId})=>[node.id,depth,parentId]);
 await act(()=>{p.setView('table');p.setExpanded(new Set(['root']));});
 assert.equal(p.projectedFilteredHierarchy,false);
 await act(()=>p.setSort({key:'name',dir:1}));
 assert.equal(p.projectedFilteredHierarchy,true);
 await act(()=>{p.setSearchOptions({...defaultRule(),field:'name',operator:'contains'});p.setSearch('Match');});
 assert.equal(p.projectedFilteredHierarchy,true);
 assert.deepEqual(rows(p.visibleRows),[['root',0,null],['child1',1,'root'],['child2',1,'root'],['promoted',0,null]]);
 assert.equal(p.visibleRows[1].node,source.nodes[3]);
 await act(()=>p.setView('tree'));
 assert.deepEqual(rows(p.outlineRows),rows(p.visibleRows));
 assert.deepEqual([...p.expanded],['root']);
 await act(()=>ui.update(React.createElement(Probe,{enabled:false})));
 assert.equal(p.projectedFilteredHierarchy,true);
 assert.deepEqual([...p.filterContextIds].sort(),["hidden","other"]);
 assert.deepEqual([...p.filterEligibleIds].sort(),["child1","child2","promoted","root"]);
 assert.ok(p.outlineRows.some(r=>r.node.id==='hidden'));
 await act(()=>p.toggle('hidden'));
 assert.ok(!p.outlineRows.some(r=>r.node.id==='child1'));
 assert.ok(p.outlineRows.some(r=>r.node.id==='hidden'));
 await act(()=>p.toggle('hidden'));
 assert.ok(p.outlineRows.some(r=>r.node.id==='child1'));
 assert.deepEqual([...p.expanded],['root'],'context disclosure does not change ordinary expanded IDs');
 await act(()=>ui.update(React.createElement(Probe,{enabled:true})));
 await act(()=>p.setSearch('No matches'));
 assert.deepEqual(p.visibleRows,[]);assert.deepEqual(p.outlineRows,[]);
 await act(()=>{p.clearFilters();p.setFilterRule('name',{...defaultRule(),operator:'contains',value:'Match'});});
 assert.equal(p.projectedFilteredHierarchy,true);
 assert.deepEqual(rows(p.outlineRows),[['root',0,null],['child1',1,'root'],['child2',1,'root'],['promoted',0,null]]);
 await act(()=>p.setView('grid'));assert.equal(p.projectedFilteredHierarchy,false);
 assert.equal(JSON.stringify(source),initial);
 await act(()=>ui.unmount());
}

test('sort within the tree orders only canonical sibling sets in table outline filters and exports',async()=>{
 const make=(id,name,parentId=null,kind='item',order=0)=>({...node(id,[],[],parentId,kind),name,order});
 const source={...tree,id:'sibling-sort-probe',nodes:[
   make('z','Zulu',null,'category',0),make('za','Match A','z','item',0),make('zz','Match Z','z','item',1),
   make('a','Alpha',null,'category',1),make('ay','Match Y','a','item',0),make('ab','Match B','a','item',1),
 ]};
 const initial=JSON.stringify(source);let p;
 function Probe({enabled,hide=false,flat=false}){p=useTreePresentation(source,undefined,null,flat?()=>true:undefined,undefined,undefined,hide,undefined,undefined,enabled);return null;}
 let ui;await act(()=>{ui=create(React.createElement(Probe,{enabled:false}));});
 const ids=rows=>rows.map(r=>r.node.id);
 await act(()=>{p.setView('table');p.setSort({key:'name',dir:1});});
 assert.deepEqual(ids(p.visibleRows),['a','za','ab','ay','zz','z'],'default remains flat sorting');
 await act(()=>p.setView('tree'));
 assert.deepEqual(ids(p.outlineRows),['a','za','ab','ay','zz','z'],'tree applies ordinary global sorting');
 await act(()=>{p.setView('grid');p.setScope(null);});
 assert.deepEqual(ids(p.levelOccurrences),['a','za','ab','ay','zz','z']);
 assert.deepEqual(p.levelNodes.map(n=>n.id),['a','za','ab','ay','zz','z'],'ordinary sort is flat across all depths in grid');
 await act(()=>{p.setView('slides');p.setScope('a');});
 assert.deepEqual(p.levelNodes.map(n=>n.id),['a','za','ab','ay','zz','z'],'ordinary sort is flat across all depths in slides even with a saved branch');
 assert.equal(p.scope,null);
 assert.equal(p.displayScope,null);
 assert.deepEqual(p.previewGridLevel('a',true).nodes.map(n=>n.id),['a','za','ab','ay','zz','z']);
 await act(()=>p.setSort(null));
 assert.equal(p.scope,'a');
 assert.deepEqual(p.levelNodes.map(n=>n.id),['ay','ab'],'clearing sort restores the saved branch');
 await act(()=>p.setSort({key:'name',dir:1}));
 await act(()=>p.setView('table'));

 await act(()=>ui.update(React.createElement(Probe,{enabled:true})));
 assert.deepEqual(ids(p.visibleRows),['a','ab','ay','z','za','zz']);
 assert.deepEqual(p.visibleRows.map(r=>r.depth),[0,1,1,0,1,1]);
 assert.equal(p.projectedFilteredHierarchy,true);
 await act(()=>p.setView('tree'));
 assert.deepEqual(ids(p.outlineRows),['a','ab','ay','z','za','zz']);
 await act(()=>p.toggle('a'));
 assert.deepEqual(ids(p.outlineRows),['a','z','za','zz']);
 await act(()=>p.toggle('a'));
 await act(()=>{p.setSearchOptions({...defaultRule(),field:'name',operator:'contains'});p.setSearch('Match');});
 await act(()=>ui.update(React.createElement(Probe,{enabled:true,hide:true})));
 assert.deepEqual(ids(p.outlineRows),['ab','ay','za','zz'],'hiding nonmatching parents must not sort unrelated groups together');
 assert.deepEqual(p.outlineRows.map(r=>r.parentId),[null,null,null,null]);
 await act(()=>{p.clearFilters();p.setSort({key:'name',dir:-1});p.setView('grid');p.setScope('a');});
 assert.deepEqual(ids(p.levelOccurrences),['ay','ab'],'sorting a selected branch stays in scope');
 assert.deepEqual(p.previewGridLevel('a',true).nodes.map(n=>n.id),['ay','ab'],'grid previews share the comparator');
 await act(()=>ui.update(React.createElement(Probe,{enabled:true,hide:true,flat:true})));
 await act(()=>{p.setScope(null);p.setSort({key:'name',dir:1});p.setFilterRule('name',{...defaultRule(),operator:'contains',value:'Match'});});
 assert.deepEqual(p.levelNodes.map(n=>n.id),['ab','ay','za','zz'],'canonical sibling order survives a flat column-filter result');
 await act(()=>p.setView('slides'));assert.deepEqual(p.levelNodes.map(n=>n.id),['ab','ay','za','zz']);
 await act(()=>ui.update(React.createElement(Probe,{enabled:false,hide:true,flat:true})));
 assert.deepEqual(p.levelNodes.map(n=>n.id),['za','ab','ay','zz'],'ordinary sort is global in flat slide results');
 await act(()=>p.setView('grid'));assert.deepEqual(p.levelNodes.map(n=>n.id),['za','ab','ay','zz']);
 await act(()=>p.setView('tree'));assert.deepEqual(ids(p.outlineRows),['za','ab','ay','zz']);
 await act(()=>p.setView('table'));assert.deepEqual(ids(p.visibleRows),['za','ab','ay','zz']);

 const {projectExportScope}=await import('../src/features/export/export-scope.ts');
 const projected=projectExportScope(source,'filtered',{
   visible:[],matches:n=>n.kind==='item',selected:new Set(),favorites:new Set(),sortWithinTree:true,
   compare:(a,b)=>a.name.localeCompare(b.name),
 });
 assert.deepEqual(projected.tree.nodes.map(n=>n.id),['ab','ay','za','zz']);
 assert.deepEqual(source.nodes.map(n=>n.parentId),[null,'z','z',null,'a','a']);
 assert.equal(JSON.stringify(source),initial);
 await act(()=>ui.unmount());
});
