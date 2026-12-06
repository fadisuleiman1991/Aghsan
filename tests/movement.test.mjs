import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
const {relocate,branchMove}=await import('../src/domain/trees/node-movement.ts');
const {children,validateNodes}=await import('../src/domain/trees/model.ts');
const {libraryNodes}=await import('../src/domain/library/library-movement.ts');
const {normalizeProperties,validateDefinitions}=await import('../src/domain/properties/tree-properties.ts');
const {cardExpression,cardValue,defaultCardFaces}=await import('../src/domain/trees/card-faces.ts');
const node=(id,parentId=null,order=0,kind='category')=>({id,parentId,order,kind,name:id,description:'',image:'',color:'#abcdef',props:[]});
const nodes=[node('p'),node('a','p'),node('b','p',1),node('c','p',2),node('kid','b'),node('outer',null,1)];
const ids=(ns,parent)=>children(ns,parent).map(n=>n.id);
let next=branchMove(nodes,'b','indent');assert.equal(next.find(n=>n.id==='b').parentId,'a');assert.equal(next.find(n=>n.id==='kid').parentId,'b');
next=branchMove(nodes,'b','indentOnly');assert.equal(next.find(n=>n.id==='kid').parentId,'a');assert.deepEqual(ids(next,'p'),['a','c']);assert.deepEqual(ids(next,'a'),['b','kid']);
next=branchMove(nodes,'b','outdent');assert.deepEqual(ids(next,null),['p','b','outer']);assert.deepEqual(ids(next,'p'),['a','c']);assert.deepEqual(ids(next,'b'),['kid']);
next=branchMove(nodes,'b','outdentMerge');assert.deepEqual(ids(next,'p'),['a']);assert.deepEqual(ids(next,'b'),['kid','c']);
next=branchMove(nodes,'b','outdentOnly');assert.deepEqual(ids(next,'p'),['a','kid','c']);assert.deepEqual(ids(next,'b'),[]);
next=relocate(nodes,'c','p','a');assert.deepEqual(ids(next,'p'),['c','a','b']);next=relocate(next,'c','p');assert.deepEqual(ids(next,'p'),['a','b','c']);
assert.throws(()=>relocate(nodes,'p','kid'));assert.throws(()=>branchMove(nodes,'p','outdent'));assert.throws(()=>branchMove(nodes,'a','indent'));
const mixed=[node('p'),node('item','p',0,'item'),node('cat','p',0)];assert.throws(()=>relocate(mixed,'cat','item'));
assert.equal(nodes.find(n=>n.id==='b').parentId,'p');assert.equal(nodes.length,next.length);
const lib=libraryNodes([{id:'f',name:'Folder',parent:null,sort_order:0},{id:'g',name:'Folder2',parent:null,sort_order:1}],[{id:'t',name:'Tree',folder:'f'}]);
next=branchMove(lib,'folder:g','indent');assert.equal(next.find(n=>n.id==='folder:g').parentId,'folder:f');assert.throws(()=>relocate(lib,'folder:g','tree:t'));
const schema=validateDefinitions([{id:'text',name:'Word',type:'text',options:[],children:[],translatable:true}]);
const translated={...node('translated'),props:[{id:'text',name:'Word',value:'مرحبا',translations:{en:'Hello',de:'Hallo'},children:[]}]};
const clean=normalizeProperties(validateNodes([translated]),schema)[0];assert.equal(cardValue(clean,'p:text','de'),'Hallo');assert.equal(cardExpression('{{name}}\n{{p:text}}',clean,'en'),'translated\nHello');assert.equal(cardValue(clean,'p:text','ar'),'مرحبا');
assert.equal(normalizeProperties([translated],[{...schema[0],translatable:false}])[0].props[0].translations,undefined);
assert.throws(()=>validateNodes([{...translated,props:[{...translated.props[0],translations:{en:42}}]}]));
assert.deepEqual(defaultCardFaces.front.map(f=>f.key),['image']);assert.deepEqual(defaultCardFaces.back.map(f=>f.key),['description']);
console.log('PASS branch movement: five modes, stable sibling positions, child promotion/merge, cycles/category validation, library parity, input immutability and translated multiline card fields');
globalThis.location={hash:""};
globalThis.document={documentElement:{lang:"ar",dir:"rtl",dataset:{}},title:""};
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.window={addEventListener(){},removeEventListener(){},dispatchEvent(){}};
globalThis.localStorage={getItem(){return null},setItem(){},removeItem(){}};
globalThis.fetch=async()=>({ok:true,json:async()=>({trees:[],folders:[],types:[],user:null,folderRevision:0})});
const {useWorkspaceController}=await import('../src/workspace/controller.tsx');
let controller;function Probe(){controller=useWorkspaceController();return null}
let instance;await act(async()=>{instance=create(React.createElement(Probe))});
await act(async()=>{controller.setUser({id:'u',must_change:0});controller.setTree({id:'t',owner:'u',nodes,version:1,propertyDefinitions:[]})});
await act(async()=>controller.toggleMulti('b'));assert.deepEqual([...controller.multiIds].sort(),['b','kid']);
await act(async()=>controller.toggleMulti('b'));assert.deepEqual([...controller.multiIds],['b']);
await act(async()=>controller.toggleMulti('b'));assert.equal(controller.multiIds.size,0);
await act(async()=>controller.toggleMulti('a'));assert.deepEqual([...controller.multiIds],['a']);await act(async()=>controller.toggleMulti('a'));assert.equal(controller.multiIds.size,0);
await act(async()=>controller.performBranchMove('b','outdentMerge'));assert.deepEqual(ids(controller.tree.nodes,'b'),['kid','c']);await act(async()=>controller.undo());assert.deepEqual(ids(controller.tree.nodes,'p'),['a','b','c']);
controller.canvasRef.current={contains:element=>!!element?.inside};
const originalNodes=controller.tree.nodes;controller.drag.current='b';
await act(async()=>controller.drop({preventDefault(){},stopPropagation(){},currentTarget:{inside:false}},nodes[1]));assert.equal(controller.tree.nodes,originalNodes,'inspector and outside drop cannot modify nodes');
controller.drag.current='b';await act(async()=>controller.drop({preventDefault(){},stopPropagation(){},currentTarget:{inside:true}},nodes[1],'before'));assert.deepEqual(ids(controller.tree.nodes,'p'),['b','a','c']);
await act(async()=>instance.unmount());console.log('PASS controller: three-state branch selection, leaf selection and undoable branch movement');

const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:NodeCard}=await import('../src/features/tree-editor/components/NodeCard.tsx');
const {default:CardFacesEditor}=await import('../src/features/tree-editor/components/CardFacesEditor.tsx');
const faces={front:[{key:'image',showName:false,expression:''},{key:'p:text',showName:true,expression:'{{name}}\n{{p:text}}'}],back:[{key:'description',showName:false,expression:''}]};
memory.set('tree:t:cardFaces',JSON.stringify(faces));
const cardContext={...controller,tree:{id:'t',nodes:[clean],propertyDefinitions:schema},view:'grid',owned:false,cardFace:'image',selected:null,multiIds:new Set(),$tr:x=>x,activeType:{semantics:'content'}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(NodeCard,{node:{...clean,image:'/image.jpg'}})))});
assert.equal(liveRoot(instance).findAllByType('img').length,1);assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findByType('bdi').children[0],'translated\nمرحبا');assert.equal(liveRoot(instance).findAllByType('strong')[0].children[0],'Word');assert.equal(liveRoot(instance).findAllByType('h3').length,1);
await act(async()=>instance.root.findByType('article').props.onClick());await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,0);await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(CardFacesEditor)))});
const field=instance.root.findAllByType('textarea').find(t=>t.props.value==='{{name}}\n{{p:text}}');
await act(async()=>field.props.onChange({target:{value:'Value:\n{{p:text}}'}}));assert.equal(JSON.parse(memory.get('tree:t:cardFaces')).front[1].expression,'Value:\n{{p:text}}');await act(async()=>instance.unmount());
console.log('PASS card UI: persisted front/back fields, hidden name, image presence per face, labels, multiline template rendering and editing');
const inspectorDrag={current:null};const inspectorContext={...cardContext,owned:true,drag:inspectorDrag};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:inspectorContext},React.createElement(NodeCard,{node:{...clean,image:'/image.jpg'},inspector:true})))});
let prevented=false;instance.root.findByType('article').props.onDragStart({preventDefault(){prevented=true},stopPropagation(){}});assert.equal(prevented,true);assert.equal(inspectorDrag.current,null);assert.equal(instance.root.findByType('article').props['data-node-id'],undefined);assert.equal(liveRoot(instance).findByType('img').props.draggable,false);await act(async()=>instance.unmount());
console.log('PASS inspector boundary: no node drop target or image/native node drag can originate in the inspector');

async function finishCardFlip(instance){for(let i=0;i<2;i++){const element={};await act(async()=>flipSurface(instance).props.onAnimationEnd({target:element,currentTarget:element}));}}

const separateTitles={showBackTitle:false,front:[{key:'name',showName:true,expression:'Name in content: {{name}}'}],back:[{key:'name',showName:false,expression:''},{key:'description',showName:false,expression:''}]};
memory.set('tree:t:cardFaces',JSON.stringify(separateTitles));
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(NodeCard,{node:clean})))});
assert.equal(liveRoot(instance).findByType('h3').findByType('bdi').children[0],'translated','front title is the actual node name');
assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findByType('bdi').children[0],'Name in content: translated');
await act(async()=>instance.root.findByType('article').props.onClick());assert.equal(instance.root.findByType('article').props['data-card-face'],'front');assert(flipSurface(instance).props.className.includes('card-flip-out'));
let animationElement={};await act(async()=>flipSurface(instance).props.onAnimationEnd({target:animationElement,currentTarget:animationElement}));
assert.equal(instance.root.findByType('article').props['data-card-face'],'back');assert(flipSurface(instance).props.className.includes('card-flip-in'));assert.equal(liveRoot(instance).findAllByType('h3').length,0,'back title can be hidden');assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findAllByType('bdi')[0].children[0],'translated','name remains in content when back title is hidden');
await act(async()=>flipSurface(instance).props.onAnimationEnd({target:animationElement,currentTarget:animationElement}));assert(flipSurface(instance).props.className.includes('card-flip-idle'));await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(CardFacesEditor)))});
await act(async()=>instance.root.findAllByType('input')[0].props.onChange({target:{checked:true}}));assert.equal(JSON.parse(memory.get('tree:t:cardFaces')).showBackTitle,true);assert.equal(JSON.parse(memory.get('tree:t:cardFaces')).front[0].expression,'Name in content: {{name}}');await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...cardContext,cardFace:'description'}},React.createElement(NodeCard,{node:clean})))});assert.equal(liveRoot(instance).findByType('h3').findByType('bdi').children[0],'translated');await act(async()=>instance.unmount());
console.log('PASS independent card titles: fixed front name, optional back title, repeated name in content, persisted setting and outgoing/midpoint/incoming flip phases');

function liveRoot(instance){return instance.root.findAllByProps({className:"card-live-face"})[0]||instance.root;}

function flipSurface(instance){return instance.root.findAll(n=>typeof n.props.className==='string' && n.props.className.includes('card-fixed-faces'))[0];}
