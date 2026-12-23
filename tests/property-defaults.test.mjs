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
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {validateDefinitions,normalizeProperties,propertyValue,mergePropertySchemas}=await import('../src/domain/properties/tree-properties.ts');
const {parsePropertyExpression}=await import('../src/domain/properties/property-expressions.ts');
const {libraryGroups}=await import('../src/features/library/library-view.ts');
const d=(id,name,type='number',extra={})=>({id,name,type,options:[],children:[],...extra});
const node={id:'n',parentId:null,kind:'item',name:'Notebook',color:'#abcdef',image:'',description:'',order:0,props:[]};
const schema=validateDefinitions([
 d('price','السعر','number',{defaultMode:'constant',defaultValue:'10'}),
 d('quantity','الكمية','number',{defaultMode:'constant',defaultValue:'2'}),
 d('total','الإجمالي','number',{defaultMode:'expression',defaultValue:'{{p:price}} * {{الكمية}}',readOnly:true}),
 d('tax','بالضريبة','number',{defaultMode:'expression',defaultValue:'{{p:total}} * 1.2',readOnly:true}),
 d('label','الاسم الكامل','text',{defaultMode:'expression',defaultValue:'{{name}} + " - " + {{p:total}}',readOnly:true}),
 d('editable','مقترح','number',{defaultMode:'expression',defaultValue:'{{p:total}} + 1'})
]);
let filled=normalizeProperties([node],schema)[0];
assert.equal(propertyValue(filled.props,'total'),'20');assert.equal(propertyValue(filled.props,'tax'),'24');assert.equal(propertyValue(filled.props,'label'),'Notebook - 20');assert.equal(propertyValue(filled.props,'editable'),'21');
filled=normalizeProperties([{...filled,props:filled.props.map(p=>({...p,value:p.id==='price'?'7':p.id==='total'?'999':p.value}))}],schema)[0];
assert.equal(propertyValue(filled.props,'total'),'14','server normalization recomputes forged read-only results');assert.equal(propertyValue(filled.props,'editable'),'21','editable default is an initial value, not a live formula');
filled=normalizeProperties([{...filled,props:filled.props.map(p=>({...p,value:p.id==='editable'?'':p.value}))}],schema)[0];
assert.equal(propertyValue(filled.props,'editable'),'','explicit empty user edits stay empty');
assert.equal(propertyValue(normalizeProperties([{...node,props:[{id:'price',name:'السعر',value:'0',children:[]}]}],schema)[0].props,'total'),'0');
assert.throws(()=>validateDefinitions([d('cycle','Cycle','number',{defaultMode:'expression',defaultValue:'{{p:cycle}}'})]),/حلقة/);
assert.throws(()=>validateDefinitions([d('a','A','number',{defaultMode:'expression',defaultValue:'{{p:b}}'}),d('b','B','number',{defaultMode:'expression',defaultValue:'{{p:a}}'})]),/حلقة/);
assert.throws(()=>validateDefinitions([d('a','A','number',{defaultMode:'expression',defaultValue:'{{missing}}'})]),/مرجع/);
for(const value of ['globalThis.fetch("https://x")','1; alert(1)','constructor.constructor("return 1")()','{{p:price}}.toString()','('.repeat(80)+'1'+')'.repeat(80)])assert.throws(()=>parsePropertyExpression(value));
assert.throws(()=>parsePropertyExpression('1 / 0').evaluate(()=>0));
assert.throws(()=>validateDefinitions([d('state','State','select',{options:['A'],defaultMode:'constant',defaultValue:'B'})]));
assert.throws(()=>validateDefinitions([d('a','A','number',{readOnly:true})]));
// Type checks are static, even before a tree has nodes. Numeric expressions
// use the bounded arithmetic grammar without implicit coercion/concatenation.
const formula=(type,defaultValue,extra={})=>d('formula','Formula',type,{defaultMode:'expression',defaultValue,...extra});
const refs=[d('a','Amount','number'),d('txt','Text','text'),d('choice','Choice','select',{options:['1']}),d('group','Group','tree',{children:[d('nestedNum','Nested number','number')]})];
for(const value of ['"1" + 2','"1" * 2','{{name}} + 2','{{p:txt}} * 2','{{p:choice}}','{{p:group}}','1 < 2','1 && 2','1 == 2','1e999','2 +','1 ** 2']) assert.throws(()=>validateDefinitions([...refs,formula('number',value)]),undefined,value);
const arithmetic=validateDefinitions([...refs,formula('number','-(2 + +3) * .5e2 % 7 + {{p:nestedNum}}')]);
assert.equal(propertyValue(normalizeProperties([node],arithmetic)[0].props,'formula'),'-5');
const invalidRuntime=validateDefinitions([formula('number','1 / 0')]);
assert.throws(()=>normalizeProperties([node],invalidRuntime));
assert.throws(()=>validateDefinitions([formula('select','"1"',{options:['1']})]));
assert.throws(()=>validateDefinitions([formula('category','"1"')]));
assert.equal(validateDefinitions([formula('tree','"1"')])[0].type,'text');
assert.equal(propertyValue(normalizeProperties([node],validateDefinitions([formula('multiline','{{name}} + "!"')]))[0].props,'formula'),'Notebook!');
const legacy=validateDefinitions([...refs,formula('number','{{p:txt}} * 2')],true);
assert.deepEqual(validateDefinitions(legacy,legacy),legacy,'existing legacy definition remains intact');
assert.throws(()=>validateDefinitions([...refs,formula('number','{{p:txt}} * 3')],legacy),'changed invalid formula must be rejected');
const priorValid=validateDefinitions([d('a','Amount','number'),formula('number','{{p:a}} * 2')]);
assert.throws(()=>validateDefinitions([d('a','Amount','text'),formula('number','{{p:a}} * 2')],priorValid),'changing referenced field type cannot bypass validation');
const legacySelect=validateDefinitions([formula('select','"1"',{options:['1']})],true);
assert.deepEqual(validateDefinitions(legacySelect,legacySelect),legacySelect);
const nested=validateDefinitions([d('group','Group','tree',{children:[d('nested','Nested','text',{defaultMode:'constant',defaultValue:'Ready'})]})]);
assert.equal(propertyValue(normalizeProperties([node],nested)[0].props,'nested'),'Ready');
const transferred=mergePropertySchemas([],schema,[filled]);
const total=transferred.propertyDefinitions.find(p=>p.name==='الإجمالي'),price=transferred.propertyDefinitions.find(p=>p.name==='السعر');
assert(total.defaultValue.includes('{{p:'+price.id+'}}'));assert.equal(propertyValue(transferred.nodes[0].props,total.id),'14');
assert.throws(()=>mergePropertySchemas([d('other','السعر','number')],schema,[filled]),/غير متوافقة/);
const trees=[{id:'mine',owner:'u',visibility:'private',type:'content',name:'Private',folder:'f'},{id:'pub',owner:'u',visibility:'public',type:'tasks',name:'Published',folder:null},{id:'other',owner:'v',visibility:'public',type:'custom',name:'Other',folder:null},{id:'secret',owner:'v',visibility:'private',type:'content',name:'Secret',folder:null}];
const groups=libraryGroups(trees,'visibility',[],'u');assert.deepEqual(groups.map(g=>g.trees.map(t=>t.id)),[['pub'],['mine'],['other']]);
assert.equal(libraryGroups(trees,'type',[],'u').flatMap(g=>g.trees).length,3);assert.equal(libraryGroups(trees,'visibility',[],undefined).flatMap(g=>g.trees).length,2);
const {PropertyValueFields}=await import('../src/features/tree-editor/components/fields/properties.tsx');
const html=renderToString(React.createElement(PropertyValueFields,{definitions:schema,value:filled.props,onChange(){}}));assert(html.includes('fieldset class="typed-property" disabled=""'));
console.log('PASS defaults: constants, safe expressions, chaining, numeric zero, editable/empty overrides, server read-only enforcement, nested fields, cycle/missing-reference/type errors, injection/size limits, import ID remapping; library grouping excludes inaccessible private trees');
const {useTreeEditor}=await import('../src/features/tree-editor/hooks/useTreeEditor.ts');
let editor,editError='';function EditorProbe(){editor=useTreeEditor({id:'u',must_change:0},e=>editError=e);return null;}
let instance;await act(async()=>{instance=create(React.createElement(EditorProbe))});
await act(async()=>editor.setTree({id:'t',owner:'u',nodes:[filled],propertyDefinitions:schema,version:1,name:'Test',type:'content',folder:null,visibility:'private',pending:0,updated:1}));
await act(async()=>editor.commit(editor.tree.nodes.map(n=>({...n,props:n.props.map(p=>p.id==='price'?{...p,value:'30'}:p)}))));
assert.equal(editError,'');assert.equal(propertyValue(editor.tree.nodes[0].props,'total'),'60');
await act(async()=>editor.undo());assert.equal(propertyValue(editor.tree.nodes[0].props,'total'),'14');
await act(async()=>editor.redo());assert.equal(propertyValue(editor.tree.nodes[0].props,'total'),'60');
await act(async()=>instance.unmount());
const {useLibraryView}=await import('../src/features/library/hooks/useLibraryView.ts');
const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
let preference;function ViewProbe({identity}){preference=useLibraryView(identity);return null;}
await act(async()=>{instance=create(React.createElement(ViewProbe,{identity:'u'}))});
await act(async()=>preference.setLibraryView('type'));assert.equal(preference.libraryView,'type');
await act(async()=>instance.update(React.createElement(ViewProbe,{identity:'v'})));assert.equal(preference.libraryView,'folders');
await act(async()=>instance.update(React.createElement(ViewProbe,{identity:'u'})));assert.equal(preference.libraryView,'type');
await act(async()=>instance.unmount());delete globalThis.localStorage;
console.log('PASS editor/default integration: source edits recalculate results, undo/redo restore them; library grouping preference persists and is isolated by user');
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:PropertySchemaDialog}=await import('../src/features/tree-editor/components/tree-settings/PropertySchemaDialog.tsx');
const {messages,dictionary}=await import('../src/shared/i18n/translations.ts');
for(const key of ['numericPropertyExpressionOnly','unsupportedPropertyExpressionType','invalidDefaultValueExpression','theExpressionResultDoesNotMatchThe']) {
 const localized=dictionary[messages[key]];
 assert(localized.ar && localized.en && localized.de);
 assert.equal(new Set(Object.values(localized)).size,3);
}

let applied;
const schemaContext={tree:{nodes:[node]},definitions:[],owned:true,busy:false,$tr:v=>v,clearFilters(){},setModal(){},commitSchema:v=>(applied=v,true)};
await act(async()=>{instance=create(withPrompts(React.createElement(WorkspaceContext.Provider,{value:schemaContext},React.createElement(PropertySchemaDialog))))});
await act(async()=>instance.root.findAllByType('button').find(b=>b.children.includes('إضافة خاصية للشجرة')).props.onClick());
await act(async()=>instance.root.findAllByType('input')[0].props.onChange({target:{value:'Greeting'}}));
await act(async()=>instance.root.findAllByType(FieldMenu).find(s=>s.props.value==='none').props.onValueChange('constant'));
await act(async()=>instance.root.findAllByType('input').find(i=>i.props.maxLength===10000).props.onChange({target:{value:'Hi'}}));
await act(async()=>instance.root.findAllByType('label').find(l=>l.children.includes(messages.readOnlyValueUpdatesAutomatically)).findByType('input').props.onChange({target:{checked:true}}));
await act(async()=>instance.root.findByType('form').props.onSubmit({preventDefault(){}}));
assert.equal(applied[0].defaultMode,'constant');assert.equal(applied[0].defaultValue,'Hi');assert.equal(applied[0].readOnly,true);
await act(async()=>instance.unmount());
console.log('PASS schema dialog interaction: create property, select constant fill, type default, enable read-only, apply validated configuration');
const {planLibraryDrop,readLibraryDrag}=await import('../src/features/library/library-drag.ts');
const dragFolders=[{id:'a',owner:'u',parent:null,name:'A',color:'#abcdef',sort_order:0},{id:'b',owner:'u',parent:'a',name:'B',color:'#abcdef',sort_order:0},{id:'c',owner:'u',parent:null,name:'C',color:'#abcdef',sort_order:1},{id:'foreign',owner:'v',parent:null,name:'Foreign',color:'#abcdef',sort_order:0}];
assert.equal(planLibraryDrop({kind:'folder',id:'a'},null,dragFolders,trees,'u'),null);
assert.throws(()=>planLibraryDrop({kind:'folder',id:'a'},'b',dragFolders,trees,'u'));
assert.throws(()=>planLibraryDrop({kind:'folder',id:'a'},'a',dragFolders,trees,'u'));
assert.equal(planLibraryDrop({kind:'tree',id:'other'},'a',dragFolders,trees,'u').action,'placeSharedTree');
assert.throws(()=>planLibraryDrop({kind:'tree',id:'mine'},'foreign',dragFolders,trees,'u'));
assert.deepEqual(planLibraryDrop({kind:'tree',id:'mine'},'a',dragFolders,trees,'u'),{action:'moveFolder',id:'mine',folder:'a'});
assert.equal(planLibraryDrop({kind:'folder',id:'b'},'c',dragFolders,trees,'u').parent,'c');
assert.equal(readLibraryDrag('{invalid'),null);assert.equal(readLibraryDrag(JSON.stringify({kind:'node',id:'x'})),null);assert.deepEqual(readLibraryDrag(JSON.stringify({kind:'folder',id:'a'})),{kind:'folder',id:'a'});
assert.equal(libraryGroups(trees.filter(t=>t.id==='other'),'visibility',[],'u').length,1);
assert.equal(libraryGroups(trees.filter(t=>t.id==='other'),'visibility',[],'u')[0].name,'مشتركة');
assert.equal(libraryGroups(trees.filter(t=>t.id==='other'),'type',[{id:'empty',name:'Empty',icon:'',color:''}],'u').length,1);
console.log('PASS library drag planner: tree/folder moves, no-op destinations, cycles, owner isolation, invalid payloads and empty group suppression');

await act(async()=>{instance=create(withPrompts(React.createElement(WorkspaceContext.Provider,{value:schemaContext},React.createElement(PropertySchemaDialog))))});
await act(async()=>instance.root.findAllByType('button').find(b=>b.children.includes('إضافة خاصية للشجرة')).props.onClick());
await act(async()=>instance.root.findAllByType(FieldMenu).find(s=>s.props.value==='none').props.onValueChange('expression'));
const expressionArea=instance.root.findByProps({'aria-label':'تعبير القيمة الافتراضية'});assert.equal(expressionArea.type,'textarea');assert.equal(expressionArea.props.rows,5);
await act(async()=>expressionArea.props.onChange({target:{value:'{{name}} + "\n" + "Text"'}}));
assert(instance.root.findByProps({'aria-label':'تعبير القيمة الافتراضية'}).props.value.includes('Text'));
assert(instance.root.findAllByType('button').some(b=>b.props.className?.includes('schema-remove')));
const changeType=type=>instance.root.findAllByType(FieldMenu).find(s=>s.props.value===type);
await act(async()=>changeType('text').props.onValueChange('select'));
const modesSelect=instance.root.findAllByType(FieldMenu).find(s=>s.props.value==='none');
assert(modesSelect);
assert.equal(optionsOf(modesSelect).includes('expression'),false);
await act(async()=>changeType('select').props.onValueChange('number'));
assert(optionsOf(instance.root.findAllByType(FieldMenu).find(s=>s.props.value==='none')).includes('expression'));

await act(async()=>instance.unmount());
console.log('PASS schema layout controls: multiline expression textarea retains text, delete button has a dedicated field-alignment class');
// Deliberate touch movement and cancellation are covered in library-touch.test.mjs.
