import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import {renderToString} from 'react-dom/server';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const f=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(f,'utf8'),{fileName:f,compilerOptions:{target:99,module:99,jsx:4}}).outputText,shortCircuit:true}}return next(url,c)}});
mockMenuDocument();
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {compileFilter,defaultRule}=await import('../src/domain/filtering/filtering.ts');
const {validateDefinitions,normalizeProperties,resolveProperties}=await import('../src/domain/properties/tree-properties.ts');
const {useTreePresentation}=await import('../src/features/tree-editor/hooks/useTreePresentation.ts');
const {useTreeEditor}=await import('../src/features/tree-editor/hooks/useTreeEditor.ts');
const {PropertyValueFields}=await import('../src/features/tree-editor/components/fields/properties.tsx');
const {FilterValueInput}=await import('../src/features/tree-editor/components/toolbar/FilterControl.tsx');
const schema=validateDefinitions([{id:'cost',name:'التكلفة',type:'number',options:[],children:[]},{id:'state',name:'الحالة',type:'select',options:['Open','Closed'],children:[]}]);
const prop=(id,value)=>({id,name:schema.find(d=>d.id===id).name,value,children:[]});
const node=(id,name,cost,state)=>({id,name,parentId:id==='root'?null:'root',kind:id==='root'?'category':'item',description:'',image:'',color:'#73dcc5',props:[...(cost===null?[]:[prop('cost',cost)]),...(state?[prop('state',state)]:[])],order:0});
const nodes=[node('root','الأصل',null,null),node('java','Java','10','Open'),node('js','javascript','2','Closed'),node('upper','JAVA','0','Open'),node('negative','علم البيانات','-3','Closed'),node('blank','معلم',null,'Open')];
const tree={id:'t',owner:'u',name:'Typed',folder:null,type:'content',visibility:'private',pending:0,version:1,updated:1,nodes,propertyDefinitions:schema};
let presentation;function Probe(){presentation=useTreePresentation(tree);return null}let renderer;await act(async()=>{renderer=create(React.createElement(Probe))});
const ids=()=>presentation.visibleRows.map(r=>r.node.id);
await act(async()=>presentation.setExpanded(new Set(['root'])));assert.equal(ids().length,6);
await act(async()=>presentation.setFilterRule('p:cost',{...defaultRule('number'),operator:'gt',value:'2'}));assert.deepEqual(ids(),['java']);assert.deepEqual(presentation.outlineRows.map(r=>r.node.id),['root','java']);assert.deepEqual(presentation.levelNodes,[]);
await act(async()=>presentation.setSort({key:'p:cost',dir:1}));await act(async()=>presentation.setFilterRule('p:cost',defaultRule('number')));assert.deepEqual(ids().slice(0,4),['negative','upper','js','java']);assert.ok(['root','blank'].includes(ids().at(-1)));
await act(async()=>{presentation.clearFilters();presentation.setFilterRule('p:state',{...defaultRule('select'),value:'Open',exclude:true})});assert.deepEqual(ids().sort(),['js','negative','root']);
await act(async()=>{presentation.clearFilters();presentation.setSearch('java');presentation.setSearchOptions({...defaultRule(),field:'name',operator:'wholeWord'})});assert.deepEqual(ids().sort(),['java','upper']);
await act(async()=>presentation.setSearchOptions({...defaultRule(),field:'name',operator:'wholeWord',caseSensitive:true}));assert.deepEqual(ids(),[]);
await act(async()=>presentation.setSearch('Java'));assert.deepEqual(ids(),['java']);
await act(async()=>{presentation.setSearch('علم');presentation.setSearchOptions({...defaultRule(),field:'name',operator:'wholeWord'})});assert.deepEqual(ids(),['negative']);
await act(async()=>{presentation.setSearch('Java');presentation.setSearchOptions({...defaultRule(),field:'all',exclude:true})});assert.ok(!ids().includes('java'));assert.ok(!ids().includes('js'));assert.ok(ids().includes('negative'));
await act(async()=>{presentation.setSearch('2');presentation.setSearchOptions({...defaultRule('number'),field:'p:cost',operator:'lte'})});assert.deepEqual(ids().sort(),['js','negative','upper']);
await act(async()=>{presentation.setSearch('[');presentation.setSearchOptions({...defaultRule(),field:'name',operator:'regex'})});assert.equal(ids().length,0);assert.equal(presentation.filterErrors.length,1);
await act(async()=>{presentation.setSearch('^(Java|JAVA)$')});assert.deepEqual(ids().sort(),['java','upper']);
await act(async()=>presentation.clearFilters());assert.equal(presentation.filterErrors.length,0);assert.equal(presentation.searchActive,false);await act(async()=>renderer.unmount());
for(const [operator,v,expected]of [['startsWith','JavaScript',true],['endsWith','MyJava',true],['wholeWord','JavaScript',false],['equals','java',true]])assert.equal(compileFilter({...defaultRule(),value:'Java',operator}).test(v),expected);
assert.equal(compileFilter({...defaultRule('number'),value:'0'} ,'number').test(''),false);assert.equal(compileFilter({...defaultRule('number'),value:'0'},'number').test('0'),true);
assert.equal(compileFilter({...defaultRule('select'),value:'Open'},'select').test('open'),false);
assert.equal(compileFilter({...defaultRule(),operator:'regex',value:'(a+)+$'}).test('a'.repeat(20000)+'!'),false);
assert.ok(compileFilter({...defaultRule(),operator:'regex',value:'(a)\\1'}).error);
let editor,error='';function EditorProbe(){editor=useTreeEditor({id:'u',must_change:0},e=>error=e);return null}await act(async()=>{renderer=create(React.createElement(EditorProbe))});await act(async()=>editor.setTree(tree));
await act(async()=>editor.commitSchema(schema.map(d=>d.id==='cost'?{...d,name:'السعر'}:d)));assert.equal(editor.tree.nodes[1].props[0].name,'السعر');assert.equal(editor.tree.nodes[1].props[0].value,'10');assert.equal(editor.dirty,true);
await act(async()=>editor.undo());assert.equal(editor.tree.propertyDefinitions[0].name,'التكلفة');assert.equal(editor.tree.nodes[1].props[0].name,'التكلفة');await act(async()=>editor.redo());assert.equal(editor.tree.propertyDefinitions[0].name,'السعر');
await act(async()=>editor.commitSchema([]));assert.ok(editor.tree.nodes.every(n=>n.props.length===0));await act(async()=>editor.undo());assert.equal(editor.tree.nodes[1].props[0].value,'10');
const before=editor.tree;await act(async()=>editor.commit([{...nodes[1],parentId:null,props:[prop('cost','NaN')]}]));assert.equal(editor.tree,before);assert.ok(error);await act(async()=>renderer.unmount());
const legacy=resolveProperties({property_schema:null},[{...nodes[1],parentId:null,props:[{id:'a',name:'Repeated',value:'one',children:[]},{id:'b',name:'Repeated',value:'two',children:[]}]}]);assert.equal(legacy.propertyDefinitions.length,2);assert.equal(legacy.nodes[0].props[1].value,'two');
assert.throws(()=>validateDefinitions([{...schema[1],options:['Open',' Open ']}]));assert.throws(()=>normalizeProperties([{...nodes[1],props:[prop('state','Unknown')]}],schema));
const html=renderToString(React.createElement(PropertyValueFields,{definitions:schema,value:nodes[1].props,onChange:()=>{}}));assert.ok(html.includes('type="number"'));assert.ok(html.includes('field-menu-trigger'));assert.ok(!html.includes('إضافة خاصية'));
assert.ok(renderToString(React.createElement(FilterValueInput,{rule:defaultRule('number'),type:'number',options:[],label:'Cost',onChange:()=>{}})).includes('type="number"'));
console.log('PASS properties/filtering: real hook interactions, numeric comparison and sort with zero/empty values, include/exclude enums, Unicode whole words, case sensitivity, safe regex and errors, same advanced search, ancestor paths, schema and values undo/redo, legacy duplicates, typed controls without node-level definitions');
const {default:MultiSelectFilter}=await import('../src/features/tree-editor/components/toolbar/MultiSelectFilter.tsx');
let multiRule;function MultiFilterProbe(){const [rule,setRule]=React.useState({...defaultRule('select'),values:[]});multiRule=rule;return React.createElement(MultiSelectFilter,{rule,type:'select',options:['Open','Closed'],label:'States',onChange:setRule})}
await act(async()=>{renderer=create(React.createElement(MultiFilterProbe))});
const checkboxes=()=>renderer.root.findAllByType('input');
await act(async()=>checkboxes()[0].props.onChange());await act(async()=>checkboxes()[1].props.onChange());
assert.deepEqual(multiRule.values,['Open','Closed']);assert.equal(multiRule.exclude,false);assert.equal(multiRule.operator,'equals');
let multiple=compileFilter(multiRule,'select');assert(multiple.test('Open'));assert(multiple.test('Closed'));assert(!multiple.test('Other'));
await act(async()=>renderer.root.findAllByType('button').find(b=>b.children.includes('كل القيم')).props.onClick());assert.deepEqual(multiRule.values,[]);assert(compileFilter(multiRule,'select').test('Other'));
await act(async()=>renderer.unmount());
let multiPresentation;const colorNodes=nodes.map((n,i)=>({...n,color:i%2?'#abcdef':'#123456'}));
function MultiPresentationProbe(){multiPresentation=useTreePresentation({...tree,nodes:colorNodes});return null;}
await act(async()=>{renderer=create(React.createElement(MultiPresentationProbe))});
assert.deepEqual(multiPresentation.fieldInfo('color').options,['#123456','#abcdef']);assert.equal(multiPresentation.fieldInfo('color').type,'select');
await act(async()=>multiPresentation.setFilterRule('p:state',{...defaultRule('select'),values:['Open','Closed']}));assert.equal(multiPresentation.visibleRows.length,5);
await act(async()=>multiPresentation.setFilterRule('color',{...defaultRule('select'),values:['#abcdef']}));assert(multiPresentation.visibleRows.every(r=>r.node.color==='#abcdef'));
await act(async()=>{multiPresentation.clearFilters();multiPresentation.setSearchOptions({...defaultRule('select'),field:'p:state',values:['Closed']})});assert.deepEqual(multiPresentation.visibleRows.map(r=>r.node.id),['js','negative']);
await act(async()=>renderer.unmount());
const palettePicker=renderToString(React.createElement(MultiSelectFilter,{rule:{...defaultRule('select'),values:['#abcdef']},options:['#123456','#abcdef'],swatches:true,label:'Colors',onChange(){}}));assert(palettePicker.includes('filter-color-swatch'));assert(!palettePicker.includes('بدون قيمة'));
console.log('PASS multiple-value filters: checkbox selection, OR membership, clear-all, actual color palette, combined columns and field-specific search without comparison settings');

const {messages}=await import('../src/shared/i18n/translations.ts');
const {default:PropertySchemaDialog}=await import('../src/features/tree-editor/components/tree-settings/PropertySchemaDialog.tsx');
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {definitionTranslationFields,nodeTranslationFields}=await import('../src/domain/trees/manual-data-translations.ts');
const {localizeExport}=await import('../src/features/export/localize-export.ts');
const {exportObject}=await import('../src/features/export/export-data.ts');
const {readImportSource,previewImport}=await import('../src/features/import/import-source.ts');
const {defaultImportSettings}=await import('../src/features/import/import-mapping.ts');
const multiDefault='Default first\nDefault second', multiText='First line\nSecond line', multiTranslated='Erste Zeile\nZweite Zeile';
const multiSchema=validateDefinitions([{id:'notes',name:'Notes',type:'multiline',options:[],children:[],
  defaultMode:'constant',defaultValue:multiDefault,
  dataTranslations:[{source:multiDefault,values:{de:'Standardtext\nNoch eine Zeile'}}]}]);
const multiNode={...node('notes-node','Multi-line example',null,null),parentId:null};
const defaulted=normalizeProperties([multiNode],multiSchema)[0];
assert.equal(defaulted.props[0].value,multiDefault);
const multilineTree={...tree,propertyDefinitions:multiSchema,nodes:[{
  ...multiNode,props:[{id:'notes',name:'Notes',value:multiText,children:[]}],
  dataTranslations:[{source:multiText,values:{de:multiTranslated}}]
}]};
const multiEditor=renderToString(withPrompts(React.createElement(WorkspaceContext.Provider,{value:{
  tree:multilineTree,definitions:multiSchema,owned:true,busy:false,$tr:text=>text,
}},React.createElement(PropertySchemaDialog))));
assert.ok(multiEditor.includes(messages.multilineTextField));
assert.ok(multiEditor.includes('<textarea'));
const requiredValueRow = multiEditor.match(/<label class="check-label inline-preference-check">(<input[^>]*>)(<span>[^<]+<\/span>)<\/label>/);
assert.ok(requiredValueRow, 'required value uses the shared inline checkbox row');
assert.match(requiredValueRow[1], /type="checkbox"/);
assert.equal(requiredValueRow[2], '<span>' + messages.propertyRequiredValue + '</span>');
let multiEdited;
await act(async()=>{renderer=create(React.createElement(PropertyValueFields,{
  definitions:multiSchema,value:multilineTree.nodes[0].props,onChange:props=>{multiEdited=props;},
}));});
const textarea=renderer.root.findByType('textarea');
assert.equal(textarea.props.value,multiText);
await act(async()=>textarea.props.onChange({target:{value:'More\nLines'}}));
assert.equal(multiEdited[0].value,'More\nLines');
await act(async()=>renderer.unmount());
let multilinePresentation;
function MultilineProbe(){multilinePresentation=useTreePresentation(multilineTree);return null;}
await act(async()=>{renderer=create(React.createElement(MultilineProbe));});
assert.equal(multilinePresentation.fieldInfo('p:notes').type,'text');
assert.equal(multilinePresentation.cell(multilineTree.nodes[0],'p:notes'),multiText);
await act(async()=>renderer.unmount());
assert.equal(nodeTranslationFields(multilineTree.nodes[0], multiSchema).find(x=>x.key==='property.notes').source,multiText);
assert.ok(definitionTranslationFields(multiSchema).some(x=>x.source===multiDefault));
const germanTree=localizeExport(multilineTree,{code:'de',direction:'ltr',base:'de'},true);
assert.equal(germanTree.nodes[0].props[0].value,multiTranslated);
assert.equal(germanTree.propertyDefinitions[0].defaultValue,'Standardtext\nNoch eine Zeile');
const packed=exportObject(multilineTree);
const parsed=await readImportSource(new File([JSON.stringify(packed)],'multiline.json'),'json',defaultImportSettings);
const preview=previewImport(parsed,{...defaultImportSettings,useMetadata:true});
assert.equal(preview.definitions[0].type,'multiline');
assert.equal(preview.nodes[0].props[0].value,multiText);
console.log('PASS multiline property: schema chooser, text area, constant default, text filter, translation, and JSON import/export');
// Categories are structural, while a numeric property with children keeps its
// own value editable, filterable, sortable and present in structured transfers.
const grouping=validateDefinitions([{id:'group',name:'Group',type:'category',children:[{id:'amount',name:'Amount',type:'number',children:[{id:'unit',name:'Unit',type:'text',children:[],options:[]}],options:[]}],options:[]}]);
assert.equal(grouping[0].type,'heading');
const groupedNodes=normalizeProperties([10,2].map((v,i)=>({...multiNode,id:'group-'+i,name:'Group row '+i,props:[{id:'group',name:'Group',value:'',children:[{id:'amount',name:'Amount',value:String(v),children:[{id:'unit',name:'Unit',value:'EUR',children:[]}]}]}]})),grouping);
const groupedTree={...tree,propertyDefinitions:grouping,nodes:groupedNodes};
let groupedPresentation;function GroupedProbe(){groupedPresentation=useTreePresentation(groupedTree);return null;}
await act(async()=>{renderer=create(React.createElement(GroupedProbe))});
assert.equal(groupedPresentation.keys.includes('p:group'),false);
assert(groupedPresentation.keys.includes('p:amount') && groupedPresentation.keys.includes('p:unit'));
assert.equal(groupedPresentation.fieldInfo('p:amount').type,'number');
await act(async()=>groupedPresentation.setSort({key:'p:amount',dir:1}));
assert.deepEqual(groupedPresentation.visibleRows.map(r=>r.node.id),['group-1','group-0']);
await act(async()=>groupedPresentation.setFilterRule('p:amount',{...defaultRule('number'),operator:'gt',value:'2'}));
assert.deepEqual(groupedPresentation.visibleRows.map(r=>r.node.id),['group-0']);
await act(async()=>renderer.unmount());
await act(async()=>{renderer=create(React.createElement(PropertyValueFields,{definitions:grouping,value:groupedNodes[0].props,onChange(){}}))});
assert.deepEqual(renderer.root.findAllByType('input').map(n=>n.props['aria-label']),['Amount','Unit']);
await act(async()=>renderer.unmount());
const packet=exportObject(groupedTree);
const parsedGroup=await readImportSource(new File([JSON.stringify(packet)],'grouping.json'),'json',defaultImportSettings);
const importedGroup=previewImport(parsedGroup,{...defaultImportSettings,useMetadata:true});
assert.deepEqual(importedGroup.definitions,grouping);
assert.deepEqual(importedGroup.nodes.map(n=>n.props),groupedNodes.map(n=>n.props));
const oldPacket={...packet,propertyDefinitions:packet.propertyDefinitions.map(d=>({...d,type:"category"}))};
const migrated=previewImport(await readImportSource(new File([JSON.stringify(oldPacket)],'legacy-category.json'),'json',defaultImportSettings),{...defaultImportSettings,useMetadata:true});
assert.deepEqual(migrated.definitions,grouping);assert.deepEqual(migrated.nodes.map(n=>n.props),groupedNodes.map(n=>n.props));
const {dictionary}=await import('../src/shared/i18n/translations.ts');
assert.deepEqual(dictionary[messages.propertyHeadingOnly],{ar:"مجرد عنوان",en:"Heading only",de:"Nur Überschrift"});



const auditActor={primaryName:'Example owner',arabicName:'صاحب الشجرة'};
const trackedTree={...tree,owner:'u',propertyDefinitions:[],nodes:[
  {id:'legacy',parentId:null,kind:'item',name:'Legacy',color:'#73dcc5',image:'',description:'',props:[],order:0}
],nodeAudit:{}};
let draftEditor,draftPresentation;
function DraftAuditProbe(){
  draftEditor=useTreeEditor({id:'u',must_change:0},e=>{throw Error(e)},auditActor);
  draftPresentation=useTreePresentation(draftEditor.tree,undefined,'u');
  return null;
}
await act(async()=>{renderer=create(React.createElement(DraftAuditProbe));});
await act(async()=>draftEditor.setTree(trackedTree));
await act(async()=>draftPresentation.setView('table'));
const legacyNode=trackedTree.nodes[0];
const freshNode={...legacyNode,id:'draft-added',name:'New node',order:1};
await act(async()=>draftEditor.commit([legacyNode,freshNode]));
assert(draftEditor.tree.draftNodeAudit['draft-added'].createdAt>0);
assert.deepEqual(draftEditor.tree.draftNodeAudit['draft-added'].createdBy,auditActor);
assert.equal(draftPresentation.cell(legacyNode,'nodeCreatedAt'),'');
assert(draftPresentation.cell(freshNode,'nodeCreatedAt').length>0);
assert(['Example owner','صاحب الشجرة'].includes(draftPresentation.cell(freshNode,'nodeCreatedBy')));
const initialDraftDate=draftEditor.tree.draftNodeAudit['draft-added'].createdAt;
await act(async()=>draftEditor.undo());
assert.equal(draftEditor.tree.draftNodeAudit,undefined);
await act(async()=>draftEditor.redo());
assert.equal(draftEditor.tree.draftNodeAudit['draft-added'].createdAt,initialDraftDate);
const savedAt=Date.UTC(2020,0,1);
const savedUpdated=Date.UTC(2020,0,5);
await act(async()=>draftEditor.setTree({...trackedTree,nodeAudit:{legacy:{createdAt:savedAt,createdBy:{primaryName:'Initial creator'},updatedAt:savedUpdated,updatedBy:{primaryName:'Previous editor'}}}}));
const oldDate=draftPresentation.cell(legacyNode,'nodeUpdatedAt');
const oldCreated=draftPresentation.cell(legacyNode,'nodeCreatedAt');
const edited={...legacyNode,name:'Edited, not yet saved'};
await act(async()=>draftEditor.commit([edited]));
assert(draftEditor.tree.draftNodeAudit.legacy.updatedAt>savedUpdated);
assert.deepEqual(draftEditor.tree.draftNodeAudit.legacy.updatedBy,auditActor);
assert.equal(draftPresentation.cell(edited,'nodeCreatedAt'),oldCreated);
assert.notEqual(draftPresentation.cell(edited,'nodeUpdatedAt'),oldDate);
assert(['Example owner','صاحب الشجرة'].includes(draftPresentation.cell(edited,'nodeUpdatedBy')));
await act(async()=>draftEditor.undo());
assert.equal(draftPresentation.cell(legacyNode,'nodeUpdatedAt'),oldDate);
assert.equal(draftPresentation.cell(legacyNode,'nodeUpdatedBy'),'Previous editor');
await act(async()=>draftEditor.redo());
assert.notEqual(draftPresentation.cell(edited,'nodeUpdatedAt'),oldDate);
assert.equal(draftPresentation.cell(edited,'nodeCreatedAt'),oldCreated);
await act(async()=>renderer.unmount());
console.log('PASS audit columns: immediate creation and edit, authoritative creation preserved, and undo/redo restores display');
