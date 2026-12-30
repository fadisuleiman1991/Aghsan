import { mockMenuDocument, mockOpenPopoverDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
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
globalThis.document = menuDocument({documentElement:{lang:"ar",dir:"rtl",dataset:{}},title:""});
mockMenuDocument();
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.window={addEventListener(){},removeEventListener(){},dispatchEvent(){}};
globalThis.localStorage={getItem(){return null},setItem(){},removeItem(){}};
globalThis.fetch=async()=>({ok:true,json:async()=>({trees:[],folders:[],types:[],user:null,folderRevision:0})});
const {useWorkspaceController}=await import('../src/workspace/controller.tsx');
let controller;function Probe(){controller=useWorkspaceController();return null}
let instance;await act(async()=>{instance=create(withPrompts(React.createElement(Probe)))});
await act(async()=>{controller.setUser({id:'u',must_change:0});controller.setTree({id:'t',owner:'u',nodes,version:1,propertyDefinitions:[]})});
await act(async()=>controller.toggleMulti('b'));assert.deepEqual([...controller.multiIds].sort(),['b','kid']);
await act(async()=>controller.toggleMulti('b'));assert.deepEqual([...controller.multiIds],['b']);
await act(async()=>controller.toggleMulti('b'));assert.equal(controller.multiIds.size,0);
await act(async()=>controller.toggleMulti('a'));assert.deepEqual([...controller.multiIds],['a']);await act(async()=>controller.toggleMulti('a'));assert.equal(controller.multiIds.size,0);
await act(async()=>controller.setExpanded(new Set()));
const preview=controller.previewBranchMove('b','indentOnly');
assert.deepEqual(preview.destination.map(n=>n.id),['p','a']);
assert.equal(preview.adjusted,1);
assert.equal(controller.past.length,0);
await act(async()=>controller.performBranchMove('b','indentOnly'));
assert.deepEqual([...controller.expanded].sort(),['a','p']);
assert.equal(controller.selected,'b');
assert.equal(controller.recentBranchMove.node.parentId,'a');
assert.equal(controller.recentBranchMove.adjusted,1);
assert.deepEqual(controller.recentBranchMove.affectedIds,['b','kid'],'promoted children are highlighted, but not siblings merely renumbered');
await act(async()=>controller.undo());
assert.equal(controller.recentBranchMove,null);
await act(async()=>controller.performBranchMove('b','outdentMerge'));
assert.deepEqual(ids(controller.tree.nodes,'b'),['kid','c']);
assert.deepEqual(controller.recentBranchMove.destination,[]);
assert.deepEqual(controller.recentBranchMove.affectedIds,['b','c'],'adopted siblings are highlighted along with their new parent');
await act(async()=>controller.undo());assert.deepEqual(ids(controller.tree.nodes,'p'),['a','b','c']);
controller.canvasRef.current={contains:element=>!!element?.inside};
const originalNodes=controller.tree.nodes;controller.startNodeDrag('b');
await act(async()=>controller.drop({preventDefault(){},stopPropagation(){},currentTarget:{inside:false}},nodes[1]));assert.equal(controller.tree.nodes,originalNodes,'inspector and outside drop cannot modify nodes');
controller.startNodeDrag('b');await act(async()=>controller.drop({preventDefault(){},stopPropagation(){},currentTarget:{inside:true}},nodes[1],'before'));assert.deepEqual(ids(controller.tree.nodes,'p'),['b','a','c']);
await act(async()=>controller.undo());
await act(async()=>controller.setMultiIds(new Set(['b','kid','c'])));
const where = {preventDefault(){},stopPropagation(){},currentTarget:{inside:true}};
controller.startNodeDrag('c');
await act(async()=>controller.drop(where,nodes[1],'inside'));
assert.deepEqual(ids(controller.tree.nodes,'a'),['b','c']);
assert.deepEqual(ids(controller.tree.nodes,'b'),['kid']);
assert.deepEqual(controller.recentBranchMove.movedIds,['b','c']);
await act(async()=>controller.undo());
await act(async()=>controller.performBranchMove('c','indent'));
assert.deepEqual(ids(controller.tree.nodes,'a'),['b','c']);
await act(async()=>controller.performBranchMove('b','outdent'));
assert.deepEqual(ids(controller.tree.nodes,'p'),['a','b','c']);
controller.startNodeDrag('a');
await act(async()=>controller.drop(where,nodes.find(node=>node.id==='outer'),'inside'));
assert.deepEqual(ids(controller.tree.nodes,'p'),['b','c']);
assert.deepEqual(ids(controller.tree.nodes,'outer'),['a']);
await act(async()=>instance.unmount());console.log('PASS controller: three-state branch selection, leaf selection and undoable branch movement');

const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:NodeOperations}=await import('../src/features/tree-editor/components/node-actions/NodeOperations.tsx');
const {messages}=await import('../src/shared/i18n/translations.ts');
const {planSelectedDeletion}=await import('../src/domain/trees/delete-selection.ts');
const deletion=planSelectedDeletion(nodes,new Set(['b','kid','absent']));
assert.equal(deletion.selectedCount,2);
assert.deepEqual([...deletion.removed].sort(),['b','kid']);
assert.equal(deletion.survivingScope('kid'),'p');
assert.equal(deletion.survivingScope('outer'),'outer');
function BulkDeleteProbe(){
  controller=useWorkspaceController();
  return React.createElement(WorkspaceContext.Provider,{value:controller},React.createElement(NodeOperations));
}
await act(async()=>{instance=create(withPrompts(React.createElement(BulkDeleteProbe)))});
const deleteTree={id:'td',owner:'u',nodes,version:1,propertyDefinitions:[]};
await act(async()=>{controller.setUser({id:'u',must_change:0});controller.setTree(deleteTree)});
const buttonText=(text)=>instance.root.findAllByType('button').find(button=>button.children.includes(text));
assert.equal(instance.root.findAllByType('dialog').length,0);
await act(async()=>{controller.setExpanded(new Set(['p']));controller.setMultiIds(new Set(['b','a','absent']));controller.setSelected('kid',false);controller.setScope('kid')});
await act(async()=>controller.setOps('b'));
assert.equal(instance.root.findAllByProps({className:'bulk-delete-button'}).length,0,'delete has no standalone toolbar icon');
const enterDelete=()=>buttonText(messages.deleteSelected).props.onClick();
await act(async()=>enterDelete());
assert.equal(instance.root.findByType('dialog').findAllByType('p')[0].children.join(''),
  controller.$tr(messages.deleteSelectedWithDescendants,3,2));
await act(async()=>buttonText(messages.cancel).props.onClick());
assert.equal(controller.tree.nodes.length,6);
assert.equal(controller.past.length,0);
await act(async()=>enterDelete());
await act(async()=>controller.setTree({...controller.tree}));
assert.equal(buttonText(messages.confirmDeleteSelected).props.disabled,true);
await act(async()=>buttonText(messages.cancel).props.onClick());
await act(async()=>controller.setOps(null));
await act(async()=>controller.setOps('b'));
await act(async()=>enterDelete());
await act(async()=>buttonText(messages.confirmDeleteSelected).props.onClick());
assert.deepEqual(controller.tree.nodes.map(n=>n.id),['p','c','outer']);
assert.equal(controller.past.length,1);
assert.equal(controller.multiIds.size,0);
assert.equal(controller.selected,'p');
assert.equal(controller.scope,'p');
await act(async()=>controller.undo());
assert.deepEqual(controller.tree.nodes.map(n=>n.id),nodes.map(n=>n.id));
const metaNodes=[node('folder:1'),node('tree:2','folder:1',0,'item'),node('tree:3',null,0,'item')];
await act(async()=>controller.setTree({...deleteTree,id:'meta_u',nodes:metaNodes}));
await act(async()=>controller.setMultiIds(new Set(['folder:1'])));
await act(async()=>controller.setOps('folder:1'));
await act(async()=>enterDelete());
assert.equal(instance.root.findByType('dialog').findAllByType('p')[0].children.join(''),
  controller.$tr(messages.bulkDeleteLibraryCounts,1,1));
await act(async()=>buttonText(messages.confirmDeleteSelected).props.onClick());
assert.deepEqual(controller.tree.nodes.map(n=>n.id),['tree:3']);
await act(async()=>controller.undo());
assert.deepEqual(controller.tree.nodes.map(n=>n.id),metaNodes.map(n=>n.id));
await act(async()=>instance.unmount());

const {applyBulkEdits}=await import('../src/domain/trees/bulk-edits.ts');
const nestedDefs=validateDefinitions([{id:'group',name:'Group',type:'tree',children:[
  {id:'details',name:'Details',type:'multiline',children:[]},
  {id:'amount',name:'Amount',type:'number',children:[]},
]}]);
const inputNodes=[{...node('x',null,0,'item'),props:[{id:'group',name:'Group',value:'Keep',
  children:[{id:'amount',name:'Amount',value:'4',children:[]}]}]},node('y',null,1,'item')];
const bulkResult=applyBulkEdits({...deleteTree,nodes:inputNodes},new Set(['x']),
  {name:'Renamed',status:'blocked',properties:new Map([['details','First\nSecond']])},nestedDefs);
assert.equal(bulkResult[0].name,'Renamed');
assert.equal(bulkResult[0].status,'blocked');
assert.equal(bulkResult[0].props[0].value,'Keep');
assert.equal(bulkResult[0].props[0].children.find(p=>p.id==='amount').value,'4');
assert.equal(bulkResult[0].props[0].children.find(p=>p.id==='details').value,'First\nSecond');
assert.equal(bulkResult[1].name,'y');
assert.equal(bulkResult[1].props.length,0);
const quizResult=applyBulkEdits({...deleteTree,nodes:inputNodes},new Set(['x']),
  {quiz:{kind:'choice',choices:['Tea','Coffee','Water'],correct:'1,3'}},nestedDefs);
assert.equal(quizResult[0].quiz.correct,'0,2');
assert.equal(quizResult[1].quiz,undefined);
assert.throws(()=>applyBulkEdits({...deleteTree,nodes},new Set(['p']),{kind:'item'},[]));
console.log('PASS unified bulk actions: selective base/nested/quiz edits, counted library deletion, cancellation, stale checks and one-step undo');

const {default:NodeCard}=await import('../src/features/tree-editor/components/cards/NodeCard.tsx');
const {default:CardFacesEditor}=await import('../src/features/tree-editor/components/cards/CardFacesEditor.tsx');
const faces={front:[{key:'image',showName:false,expression:''},{key:'p:text',showName:true,expression:'{{name}}\n{{p:text}}'}],back:[{key:'description',showName:false,expression:''}]};
memory.set('tree:t:cardFaces',JSON.stringify(faces));
const cardContext={...controller,tree:{id:'t',nodes:[clean],propertyDefinitions:schema},view:'grid',owned:false,cardFace:'image',selected:null,multiIds:new Set(),$tr:x=>x,activeType:{semantics:'content'}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(NodeCard,{node:{...clean,image:'/image.jpg'}})))});
assert.equal(liveRoot(instance).findAllByType('img').length,1);assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findAllByType('bdi').at(-1).children[0],'translated\nمرحبا');assert.equal(liveRoot(instance).findAllByType('strong')[0].findByType('bdi').children[0],'Word');assert.equal(liveRoot(instance).findAllByType('h3').length,1);
await act(async()=>instance.root.findByType('article').props.onClick());
assert.equal(instance.root.findByType('article').props['data-card-face'],'front','clicking the card body does not flip it');
assert.equal(instance.root.findAllByProps({className:'card-face-toggle'}).length,0,'title is not a flip control');
await act(async()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));await finishCardFlip(instance);assert.equal(liveRoot(instance).findAllByType('img').length,0);await act(async()=>instance.unmount());
memory.set('tree:t:cardFaces',JSON.stringify({...faces,expressionLibrary:[{id:'value',name:'Value expression',expression:'Value:\n{{p:text}}'}]}));
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(CardFacesEditor,{section:'front',faceMode:'visibility'})))});
assert.equal(instance.root.findAllByProps({'data-card-expression-name':''}).length,0);
assert.equal(instance.root.findAllByProps({'data-add-card-expression':''}).length,0);
const selectedValue=instance.root.findByProps({'data-column-category-key':'card-expr:value'}).findByType('input');
assert.equal(selectedValue.props.checked,false);
await act(()=>selectedValue.props.onChange({target:{checked:true}}));
const configuredFaces=JSON.parse(memory.get('tree:t:cardFaces'));
assert.equal(configuredFaces.expressionLibrary[0].expression,'Value:\n{{p:text}}');
assert.equal(configuredFaces.front[1].expression,faces.front[1].expression,'legacy formatting remains as the fallback');
assert.ok(configuredFaces.front.some(f=>f.key==='card-expr:value'&&!f.hidden),'selecting saved expression places it without editing definition');
await act(async()=>instance.unmount());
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
assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findAllByType('bdi').at(-1).children[0],'Name in content: translated');
await act(async()=>instance.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));assert.equal(instance.root.findByType('article').props['data-card-face'],'front');assert(flipSurface(instance).props.className.includes('card-flip-out'));
let animationElement={};await act(async()=>flipSurface(instance).props.onAnimationEnd({target:animationElement,currentTarget:animationElement}));
assert.equal(instance.root.findByType('article').props['data-card-face'],'back');assert(flipSurface(instance).props.className.includes('card-flip-in'));assert.equal(liveRoot(instance).findAllByType('h3').length,0,'back title can be hidden');assert.equal(liveRoot(instance).findByProps({className:'card-face-content'}).findAllByType('bdi')[0].children[0],'translated','name remains in content when back title is hidden');
await act(async()=>flipSurface(instance).props.onAnimationEnd({target:animationElement,currentTarget:animationElement}));assert(flipSurface(instance).props.className.includes('card-flip-idle'));await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:cardContext},React.createElement(CardFacesEditor)))});
await act(async()=>instance.root.findByProps({'data-card-title-setting':'back'}).findByType('input').props.onChange({target:{checked:true}}));assert.equal(JSON.parse(memory.get('tree:t:cardFaces')).showBackTitle,true);assert.equal(JSON.parse(memory.get('tree:t:cardFaces')).front[0].expression,'Name in content: {{name}}');await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...cardContext,cardFace:'description'}},React.createElement(NodeCard,{node:clean})))});assert.equal(liveRoot(instance).findByType('h3').findByType('bdi').children[0],'translated');await act(async()=>instance.unmount());
console.log('PASS independent card titles: fixed front name, optional back title, repeated name in content, persisted setting and outgoing/midpoint/incoming flip phases');

// Visibility is a face-local preference and Studio remains a pure image face.
const childBranch={...clean,id:"nested-child",name:"Nested child",parentId:clean.id,kind:"category"};
const grandchild={...clean,id:"nested-grandchild",name:"Nested grandchild",parentId:childBranch.id,kind:"item"};
const childContext={...cardContext,tree:{...cardContext.tree,nodes:[clean,childBranch,grandchild]}};
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:childContext},React.createElement(CardFacesEditor,{section:"front",faceMode:"visibility"})))});
await act(async()=>instance.root.findByProps({"data-column-category-key":"nodeChildren"}).findByType("input").props.onChange({target:{checked:true}}));
assert.equal(JSON.parse(memory.get("tree:t:cardFaces")).front.some(f=>f.key==="nodeChildren"&&!f.hidden),true);
const nameRow=instance.root.findByProps({"data-column-category-key":"name"});
const {default:FieldMenu}=await import("../src/shared/ui/FieldMenu.tsx");
const {default:ColorField}=await import("../src/shared/ui/ColorField.tsx");
await act(async()=>nameRow.findByProps({"data-card-text-format":"bold"}).props.onClick());
await act(async()=>nameRow.findByProps({"data-card-text-format":"underline"}).props.onClick());
await act(async()=>nameRow.findByProps({"data-card-text-format":"italic"}).props.onClick());
await act(async()=>nameRow.findByProps({"data-card-text-format":"strike"}).props.onClick());
await act(async()=>nameRow.findByType(ColorField).props.onValueChange("#aabbcc"));
await act(async()=>nameRow.findAllByType(FieldMenu).find(menu=>menu.props.className==="card-font-size").props.onValueChange("18"));
await act(async()=>nameRow.findByProps({"data-card-align":"end"}).props.onClick());
// The grouped narrow controls edit the very same field as the wide buttons.
const compactAlign=nameRow.findAllByType(FieldMenu).find(menu=>menu.props.className.includes("card-compact-align-menu"));
assert.deepEqual(optionsOf(compactAlign),["start","center","end"]);
await act(async()=>compactAlign.props.onValueChange("center"));
assert.equal(JSON.parse(memory.get("tree:t:cardFaces")).front.find(f=>f.key==="name").format.align,"center");
await act(async()=>compactAlign.props.onValueChange("end"));
const {CardTypographyMenu}=await import("../src/features/tree-editor/components/cards/CardFacesEditor.tsx");
const {DropdownMenu}=await import("radix-ui");
const typography=()=>nameRow.findByType(CardTypographyMenu);
const menuRoot=()=>typography().findByType(DropdownMenu.Root);
const restoreMenuDoc=mockOpenPopoverDocument();
const previousTimers={setTimeout:window.setTimeout,clearTimeout:window.clearTimeout};
window.setTimeout=setTimeout;window.clearTimeout=clearTimeout;
try{
  await act(async()=>menuRoot().props.onOpenChange(true));
  assert.equal(menuRoot().props.open,true);
  const mark=key=>typography().findAllByType(DropdownMenu.CheckboxItem).find(item=>item.props["data-card-menu-mark"]===key);
  assert.equal(mark("bold").props.checked,true);
  let prevent=false;mark("bold").props.onSelect({preventDefault(){prevent=true;}});
  assert.equal(prevent,true,"a checkable text menu keeps open for multiple marks");
  await act(async()=>mark("bold").props.onCheckedChange(false));
  assert.equal(menuRoot().props.open,true);
  assert.equal(JSON.parse(memory.get("tree:t:cardFaces")).front.find(f=>f.key==="name").format.bold,false);
  assert.equal(mark("italic").props.checked,true);
  await act(async()=>mark("bold").props.onCheckedChange(true));
  await act(async()=>menuRoot().props.onOpenChange(false));
  assert.equal(menuRoot().props.open,false);
}finally{Object.assign(window,previousTimers);restoreMenuDoc();}
const nameStyle=JSON.parse(memory.get("tree:t:cardFaces")).front.find(f=>f.key==="name").format;
assert.deepEqual(nameStyle,{color:"#aabbcc",fontSize:18,align:"end",bold:true,italic:true,underline:true,strike:true});
await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:childContext},React.createElement(CardFacesEditor,{section:"front",faceMode:"order"})))});
assert.equal(instance.root.findAllByProps({"data-card-order-zone":"middle"}).length,1);
const orderRow=instance.root.findByProps({"data-card-order-key":"name"});
const zoneMenu=orderRow.findAllByType(FieldMenu).find(menu=>menu.props.className.includes("card-field-zone-menu"));
assert.equal(orderRow.findAllByProps({"data-card-list-style":"bullet"}).length,0);
const centerTools=instance.root.findByProps({"data-card-zone-tools":"middle"});
assert.equal(centerTools.findByProps({"data-card-list-style":"bullet"}).props["aria-pressed"],false);
await act(async()=>centerTools.findByProps({"data-card-list-style":"bullet"}).props.onClick());
await act(async()=>centerTools.findAllByType(FieldMenu).find(menu=>menu.props.className.includes("card-line-spacing")).props.onValueChange("2"));
assert.deepEqual(JSON.parse(memory.get("tree:t:cardFaces")).zoneFormats.front.middle,{listStyle:"bullet",lineSpacing:2});
assert.equal(JSON.parse(memory.get("tree:t:cardFaces")).front.find(f=>f.key==="name").format.listStyle,undefined);
const {AlignStartHorizontal,AlignCenterHorizontal,AlignEndHorizontal}=await import("lucide-react");
assert.deepEqual(optionsOf(zoneMenu),["top","middle","bottom"]);
assert.deepEqual(React.Children.toArray(zoneMenu.props.children).map(option=>option.props.children.props.children[0].type),[AlignStartHorizontal,AlignCenterHorizontal,AlignEndHorizontal]);
await act(async()=>zoneMenu.props.onValueChange("middle"));
assert.equal(JSON.parse(memory.get("tree:t:cardFaces")).front.find(f=>f.key==="name").zone,"middle");
await act(async()=>instance.unmount());
await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:childContext},React.createElement(NodeCard,{node:clean})))});
const center=liveRoot(instance).findByProps({"data-card-content-zone":"middle"});
const list=center.findByProps({"data-card-zone-list":"bullet"});
assert.equal(list.type,"ul");assert.equal(list.findAllByType("li").length,1);
assert.deepEqual(center.props.style,{lineHeight:2});
assert.deepEqual(liveRoot(instance).findAllByType("div").filter(el=>el.props["data-card-content-zone"]).map(el=>el.props["data-card-content-zone"]),["top","middle","bottom"]);
assert.equal(liveRoot(instance).findAllByProps({role:"region"}).length,1,"all three positions keep one card scroll region");
assert.equal(center.findByType("p").props.style.textAlign,"end");
assert.equal(center.findByType("p").props.style.fontWeight,700);
assert.equal(center.findByType("p").props.style.textDecorationLine,"underline line-through");
assert.equal(center.findByType("p").props.style.color,"#aabbcc");
assert.equal(center.findByType("p").props.style.fontSize,"18px");
assert.equal(center.findByType("p").props.style.fontStyle,"italic");
assert.equal(liveRoot(instance).findByProps({"data-card-child-id":childBranch.id}).props["data-card-child-depth"],0);
assert.equal(liveRoot(instance).findAllByProps({"data-card-child-id":grandchild.id}).length,0);
await act(async()=>liveRoot(instance).findByProps({"data-card-child-id":childBranch.id}).findByType("button").props.onClick({stopPropagation(){}}));
assert.equal(liveRoot(instance).findByProps({"data-card-child-id":grandchild.id}).props["data-card-child-depth"],1);
await act(async()=>instance.root.findByProps({className:"card-face-indicator"}).props.onClick({stopPropagation(){}}));
await finishCardFlip(instance);
assert.equal(liveRoot(instance).findAllByProps({className:"card-child-outline"}).length,0);
await act(async()=>instance.unmount());
// Group numbering counts only displayed property rows, including a child
// outline as one row; legacy field list settings remain stored but do not
// introduce extra bullet markers inside the group.
const groupFaces=JSON.parse(memory.get("tree:t:cardFaces"));
const rows=[{key:"name",showName:false,expression:"",zone:"middle",format:{listStyle:"bullet"}},
  {key:"description",showName:false,expression:"",zone:"middle"},
  {key:"image",showName:false,expression:"",zone:"middle",hidden:true},
  {key:"nodeChildren",showName:false,expression:"",zone:"middle"}];
const groupFace={...groupFaces,front:rows,back:rows,zoneFormats:{front:{middle:{listStyle:"number",lineSpacing:1.5}},back:{middle:{listStyle:"number",lineSpacing:2}}}};
memory.set("tree:t:cardFaces",JSON.stringify({...groupFace,slides:groupFace}));
for(const mode of ["grid","slides"])for(const face of ["name","description"]){
  await act(async()=>{instance=create(React.createElement(WorkspaceContext.Provider,{value:{...childContext,view:mode,cardFace:face}},React.createElement(NodeCard,{node:clean})))});
  const group=liveRoot(instance).findByProps({"data-card-zone-list":"number"});
  assert.equal(group.type,"ol");assert.equal(group.children.filter(child=>child.type==="li").length,3);
  assert.equal(group.findAllByProps({"data-list-style":"bullet"}).length,0);
  assert.equal(liveRoot(instance).findByProps({"data-card-content-zone":"middle"}).props.style.lineHeight,face==="name"?1.5:2);
  await act(async()=>instance.unmount());
}
memory.set("tree:t:cardFaces",JSON.stringify(groupFaces));

function liveRoot(instance){return instance.root.findAllByProps({className:"card-live-face"})[0]||instance.root;}

function flipSurface(instance){return instance.root.findAll(n=>typeof n.props.className==='string' && n.props.className.includes('card-fixed-faces'))[0];}

// A normal move keeps its type. An invalid hierarchy is planned without mutating
// the tree and becomes one undoable operation only after explicit acceptance.
let accepted = false, typedQuestions = [];
await act(async () => { instance = create(withPrompts(React.createElement(Probe), {
  confirmAction: async (question, destructive, details) => {
    typedQuestions.push({ question, details }); return accepted;
  },
})); });
const manual = { preserveSiblingOrder: true };
const parentItem = { ...node('item-parent', null, 0, 'item'), ...manual };
const changingCat = { ...node('moving-category', null, 1, 'category'), ...manual };
const subcategory = node('nested-category', changingCat.id);
const unaffected = node('unaffected', null, 2, 'item');
const forFit = [parentItem, changingCat, subcategory, unaffected];
await act(async () => { controller.setUser({id:'u',must_change:0}); controller.setTree({id:'f',owner:'u',nodes:forFit,version:1,propertyDefinitions:[]}); });
assert.equal(controller.performBranchMove(changingCat.id, 'indent', true), true);
assert.equal(typedQuestions.length, 0);
await act(async () => { controller.performBranchMove(changingCat.id, 'indent'); });
assert.equal(typedQuestions.length, 1);
assert(typedQuestions[0].question.startsWith(messages.moveRepresentationQuestion));
assert.equal(typedQuestions[0].question.split(messages.moveRepresentationDetail).length, 3);
assert.deepEqual(controller.tree.nodes, forFit);
assert.equal(controller.past.length, 0);
accepted = true;
await act(async () => { controller.performBranchMove(changingCat.id, 'indent'); });
assert.equal(controller.tree.nodes.find(n=>n.id===changingCat.id).kind, 'item');
assert.equal(controller.tree.nodes.find(n=>n.id===changingCat.id).parentId, parentItem.id);
assert.equal(controller.tree.nodes.find(n=>n.id===subcategory.id).kind, 'item');
assert.equal(controller.tree.nodes.find(n=>n.id===unaffected.id).kind, 'item');
assert.equal(controller.past.length, 1);
await act(async () => controller.undo());
assert.deepEqual(controller.tree.nodes, forFit);
const section = node('section');
const deepItem = { ...node('deep', section.id, 0, 'item'), levelId: 'deep' };
const shallowItem = node('shallow', section.id, 1, 'item');
await act(async () => controller.setTree({id:'o',owner:'u',nodes:[section,deepItem,shallowItem],version:1,propertyDefinitions:[],
  nodeLevels:[{id:'category'},{id:'item'},{id:'deep',label:'Deep item'}]}));
await act(async () => { controller.performBranchMove(deepItem.id, 'outdentMerge'); });
assert.equal(controller.tree.nodes.find(n=>n.id===deepItem.id).parentId, null);
assert.equal(controller.tree.nodes.find(n=>n.id===shallowItem.id).levelId, 'deep');
assert.equal(controller.tree.nodes.find(n=>n.id===shallowItem.id).parentId, deepItem.id);
await act(async () => instance.unmount());
console.log('PASS representation changes: preview, Cancel, Accept, descendant conversion, undo and outdent-merge');
