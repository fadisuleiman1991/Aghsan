import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
import test from 'node:test';
import {mockMenuDocument} from './helpers/ui-controls.mjs';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);let source=readFileSync(file,'utf8');/* Test renderer has no DOM portal host. Mount the real editor inline for interaction tests. */if(file.endsWith('/LogicFilterEditor.tsx'))source=source.replace('import { createPortal } from "react-dom";','const createPortal=(child:React.ReactNode)=>child;');return {format:'module',source:ts.transpileModule(source,{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
mockMenuDocument();globalThis.document.body={nodeType:1};
globalThis.document.querySelectorAll=()=>[];
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement;
const {logicExpressionNameConflict,logicExpressionLibraryConflict,compileLogicFilter}=await import('../src/domain/filtering/advanced-filter.ts');
const {defaultCardFaces,cardExpressionNameConflict,normalizeSharedCardExpressions}=await import('../src/domain/trees/card-faces.ts');
const {default:LogicFilterEditor}=await import('../src/features/tree-editor/components/toolbar/LogicFilterEditor.tsx');
const {CardExpressionManager}=await import('../src/features/tree-editor/components/cards/CardExpressionManager.tsx');
const {default:LabelTranslations}=await import('../src/shared/ui/LabelTranslations.tsx');
const {default:SavedViews}=await import('../src/features/tree-editor/components/toolbar/SavedViews.tsx');
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {TransientSettings,useSettings}=await import('../src/features/preferences/settings-store.tsx');
const {messages}=await import('../src/shared/i18n/translations.ts');
const named={name:'Café',expression:'TRUE',localizedName:{source:'Café',variants:{de:'Gruppe','fr-CA':'Groupe'}}};
const card={...named,id:'first',expression:'{{name}}'};
const candidate={name:'Other',expression:'FALSE',localizedName:{source:'Other',variants:{'fr-CA':' GROUPE '}}};
test('named expression libraries reject canonical and localized collisions without altering reference identities',()=>{
 assert.equal(logicExpressionNameConflict([named],[],{name:' CAFe\u0301 ',expression:'FALSE'},-1),'duplicate');
 assert.equal(logicExpressionNameConflict([named],['Node'],{name:' node ',expression:'TRUE'},-1),'field');
 assert.equal(logicExpressionNameConflict([named],[],candidate,-1),'duplicate');
 assert.equal(logicExpressionNameConflict([named],[],named,0),undefined);
 assert(compileLogicFilter({expressions:[named],result:'{{CAFe\u0301}}'},[]).test(()=> ''));
 assert(logicExpressionLibraryConflict([named,candidate],[named]));
 assert(cardExpressionNameConflict([card],{name:' cafe\u0301 '}));
 assert(cardExpressionNameConflict([card],candidate));
 assert(!cardExpressionNameConflict([card],card));
 const legacy=[card,{...card,id:'second'}];
 assert(!cardExpressionNameConflict(legacy,{...card,expression:'Updated'}));
 assert(cardExpressionNameConflict(legacy,{name:' café '}));
 const migrated=normalizeSharedCardExpressions({
   ...defaultCardFaces,templates:{front:"First",back:"Second"},
   slides:{front:[],back:[],templates:{front:"Third",back:"Fourth"}},
 });
 assert.equal(migrated.expressionLibrary.length,4);
 assert.equal(new Set(migrated.expressionLibrary.map(item=>item.name)).size,4);
 assert.equal(new Set(migrated.expressionLibrary.map(item=>item.localizedName.variants.de)).size,4);
 const same=normalizeSharedCardExpressions({...defaultCardFaces,templates:{front:"First"}});
 assert.equal(same.expressionLibrary.length,1,"identical migrated legacy content remains one shared entry");

});
test('card expression creation and rename show duplicate errors before any persisted edit',async()=>{
 let store,ui;
 const initial={...defaultCardFaces,expressionLibrary:[card,{id:'second',name:'Other',expression:'{{name}}'}]};
 function Probe(){store=useSettings();const [ready,setReady]=React.useState(false);React.useEffect(()=>{store.set('tree:expressions:cardFaces',initial);setReady(true);},[]);
  return ready?h(WorkspaceContext.Provider,{value:{tree:{id:'expressions',type:'content'},$tr:s=>s,cardColumnKeys:['name'],label:s=>s}},h(CardExpressionManager)):null;}
 await act(()=>{ui=create(h(TransientSettings,{owner:'test'},h(Probe)));});
 const name=()=>ui.root.findByProps({'data-card-expression-name':''});
 const save=()=>ui.root.findByProps({'data-save-card-expression':''});
 const existing=()=>store.values['tree:expressions:richExpressions']??store.values['tree:expressions:cardFaces'].expressionLibrary;
 assert.equal(ui.root.findAllByProps({'data-card-expression-name':''}).length,0);
 await act(()=>ui.root.findByProps({'data-add-card-expression':''}).props.onClick());
 await act(()=>name().props.onChange({target:{value:' CAFE\u0301 '}}));
 assert.equal(name().props['aria-invalid'],true);assert.equal(save().props.disabled,true);
 assert(ui.root.findByProps({'data-card-expression-error':''}).children.includes(messages.duplicateNamedEntry));
 await act(()=>save().props.onClick());assert.deepEqual(existing(),initial.expressionLibrary);
 await act(()=>name().props.onChange({target:{value:'New'}}));
 const translation=()=>ui.root.findByType(LabelTranslations);
 assert.equal(translation().props.validateUpdates((_id,source)=>({source,variants:{de:' GRUPPE '}})),messages.duplicateNamedEntry);
 assert.equal(translation().props.validateUpdates((_id,source)=>({source,variants:{de:'Neu'}})),undefined);
 await act(()=>ui.root.findByProps({'data-cancel-card-expression':''}).props.onClick());
 assert.deepEqual(existing(),initial.expressionLibrary,'canceling add does not change library');
 const row=ui.root.findAllByProps({'data-card-expression-id':'second'}).find(x=>x.type==='div');
 await act(()=>row.findAllByType('button')[0].props.onClick());
 await act(()=>name().props.onChange({target:{value:'café'}}));assert.equal(save().props.disabled,true);
 await act(()=>name().props.onChange({target:{value:'Renamed'}}));assert.equal(save().props.disabled,false);
 await act(()=>save().props.onClick());assert.equal(existing()[1].name,'Renamed');assert.equal(existing()[1].id,'second');
 assert.equal(existing()[0].id,card.id);assert.equal(existing()[0].expression,card.expression);assert.deepEqual(existing()[0].localizedName,card.localizedName);
 await act(()=>ui.unmount());
});
test('logical expression editor rejects duplicate source or translated names immediately while preserving aliases',async()=>{
 let ui,store;
 const key='tree:logic:logicExpressions';
 function Probe(){store=useSettings();return h(LogicFilterEditor,{treeId:'logic',current:{expressions:[named],result:'TRUE'},fields:[{key:'node',label:'Node'}],onApply(){}});}
 await act(()=>{ui=create(h(TransientSettings,{owner:'test'},h(Probe)));});
 const open=()=>ui.root.findAllByType('button').find(b=>b.children.includes(messages.logicFilterSaveCurrent));
 await act(()=>open().props.onClick({currentTarget:{ownerDocument:globalThis.document}}));
 const name=()=>ui.root.findByProps({'data-logic-expression-name':''});
 const save=()=>ui.root.findByProps({'data-save-logic-expression':''});
 await act(()=>name().props.onChange({target:{value:' café '}}));
 assert.equal(name().props['aria-invalid'],true);assert.equal(save().props.disabled,true);
 assert(ui.root.findByProps({'data-logic-expression-error':''}).children.includes(messages.duplicateNamedEntry));
 await act(()=>save().props.onClick());assert.equal(store.values[key],undefined);
 await act(()=>name().props.onChange({target:{value:'NODE'}}));assert.equal(save().props.disabled,true);
 await act(()=>name().props.onChange({target:{value:'Second'}}));assert.equal(save().props.disabled,false);
 assert.equal(ui.root.findByType(LabelTranslations).props.validateUpdates((_id,source)=>({source,variants:{de:' GRUPPE '}})),messages.duplicateNamedEntry);
 await act(()=>save().props.onClick());assert.equal(store.values[key][0].name,named.name);assert.equal(store.values[key][1].name,'Second');
 await act(()=>ui.unmount());
});
test('removing a legacy duplicate logical alias keeps the surviving record and its dependent references',async()=>{
 const first={name:'Check',expression:'TRUE'},duplicate={name:' check ',expression:'FALSE'},dependent={name:'Result',expression:'{{Check}}'};
 const key='tree:legacy:logicExpressions',initial={expressions:[first,duplicate,dependent],result:'{{Result}}'};
 let store,active,ui;
 function Probe(){
   store=useSettings();const [ready,setReady]=React.useState(false),[current,setCurrent]=React.useState(initial);active=current;
   React.useEffect(()=>{store.set(key,initial.expressions);setReady(true);},[]);
   return ready?h(LogicFilterEditor,{treeId:'legacy',fields:[],current,onApply:setCurrent}):null;
 }
 await act(()=>{ui=create(h(TransientSettings,{owner:'test'},h(Probe)));});
 const rows=()=>ui.root.findAllByType('div').filter(el=>el.props['data-logic-saved-expression']);
 assert.equal(rows().length,3);
 await act(async()=>rows()[1].findAllByType('button')[1].props.onClick());
 assert.deepEqual(store.values[key],[first,dependent]);
 assert.deepEqual(active,{...initial,expressions:[first,dependent]});
 assert.equal(rows().length,2);
 assert(compileLogicFilter(active,[]).test(()=> ''));
 await act(()=>ui.unmount());
});
test('restoring legacy saved layouts refuses new expression-name collisions before changing any view state',async()=>{
 let ui,store,mutations=0;
 const legacy={id:'old',name:'Old',view:'grid',search:'',searchOptions:{},filters:{},sort:null,formats:{outline:{},slides:{},gridColumns:1,taskBoardLayout:'auto',cardFaces:{...defaultCardFaces,expressionLibrary:[{id:'collision',name:' CAFE\u0301 ',expression:'old'}]},gridFlipOnClick:false,slideFlipOnClick:false}};
 const logicLegacy={...legacy,id:'logic-old',name:'Old logic',formats:undefined,searchOptions:{logic:{expressions:[named,{name:' café ',expression:'FALSE'}],result:'TRUE'}}};
 function Probe(){store=useSettings();const [ready,setReady]=React.useState(false);React.useEffect(()=>{store.set('tree:restore:views',[legacy,logicLegacy]);store.set('tree:restore:cardFaces',{...defaultCardFaces,expressionLibrary:[card]});setReady(true);},[]);
  return ready?h(WorkspaceContext.Provider,{value:{tree:{id:'restore'},$tr:s=>s,setView(){mutations++;},setSearch(){mutations++;},setSearchOptions(){mutations++;},setFilters(){mutations++;},setSort(){mutations++;},setOutlineFormat(){mutations++;},setSlideFormat(){mutations++;},setGridColumns(){mutations++;},setTaskBoardLayout(){mutations++;}}},h(SavedViews,{onClose(){}})):null;}
 await act(()=>{ui=create(h(TransientSettings,{owner:'test'},h(Probe)));});
 const old=ui.root.findAllByType('button').find(b=>b.children.includes('Old'));
 await act(()=>old.props.onClick());assert.equal(mutations,0);
 assert(ui.root.findAllByProps({role:'alert'}).some(p=>p.children.includes(messages.duplicateNamedEntry)));
 assert.deepEqual(store.values['tree:restore:cardFaces'].expressionLibrary,[card]);
 const oldLogic=ui.root.findAllByType('button').find(b=>b.children.includes('Old logic'));
 await act(()=>oldLogic.props.onClick());assert.equal(mutations,0);
 assert(ui.root.findAllByProps({role:'alert'}).some(p=>p.children.includes(messages.duplicateNamedEntry)));
 assert.deepEqual(store.values['tree:restore:views'],[legacy,logicLegacy]);
 await act(()=>ui.unmount());
});
