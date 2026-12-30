import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier)){const resolved=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(resolved)))return {url:resolved.href,shortCircuit:true};}return next(specifier,context)}});
const {planStructuralPatches,parseStructuralPatches,effectiveStructuralOperation,canReadWholeStructure}=await import('../src/domain/permissions/structural-patch.ts');
const {validateTreeCandidate}=await import('../src/domain/trees/validate-tree-candidate.ts');
const node=(id,parentId=null,kind='item',order=0,extra={})=>({id,parentId,kind,order,name:id,color:'#333333',description:'Original text',image:'',props:[],done:false,...extra});
const baseline=validateTreeCandidate({nodes:[node('root',null,'category'),node('a','root','item',0),node('b','root','item',1),node('other',null,'category',1)]}).nodes;
const matrix=(overrides={})=>({read:'direct',add:'none',edit:'none',delete:'none',...overrides});
const group=(overrides={},extra={})=>({groupId:'g',wholeRole:'none',scopeMode:'whole',fields:{},matrix:{tree:matrix(overrides),fields:{}},...extra});
const add={op:'add',id:'new',parentId:'root',kind:'item',name:'New item'};
const move={op:'move',id:'a',parentId:'other'};
const del={op:'delete',id:'b'};
const plan=(groups,patches,intent='edit',input={})=>planStructuralPatches({baseline,definitions:[],groups,patches,intent,...input});
test('whole operation modes gate independent direct adds, moves and deletes',()=>{
 for(const [operation,patch] of [['add',add],['edit',move],['delete',del]]){
   for(const different of ['add','edit','delete'])if(different!==operation)
    assert.throws(()=>plan([group({[different]:'direct'})],[patch]));
   assert.throws(()=>plan([group({[operation]:'propose'})],[patch]));
   assert.doesNotThrow(()=>plan([group({[operation]:'propose'})],[patch],'propose'));
   assert.doesNotThrow(()=>plan([group({[operation]:'direct'})],[patch]));
 }
});
test('explicit mixed operations require all grants and leave original snapshot unchanged',()=>{
 const copy=structuredClone(baseline);
 const gs=[group({add:'direct'}),group({edit:'direct'}, {groupId:'edit'}),group({delete:'direct'}, {groupId:'del'})];
 assert.throws(()=>plan(gs.slice(0,2),[add,move,del]));
 const result=plan(gs,[add,move,del]).nodes;
 assert.deepEqual(baseline,copy);
 assert.ok(result.find(n=>n.id==='new'));
 assert.equal(result.find(n=>n.id==='a').parentId,'other');
 assert.equal(result.find(n=>n.id==='a').description,'Original text');
 assert.equal(result.find(n=>n.id==='b'),undefined);
 assert.ok(result.find(n=>n.id==='root'));
});
test('a scoped grant or an unapproved whole read cannot grant structural writes',()=>{
 const scoped=group({add:'direct'},{scopeMode:'scoped'});
 const restricted=group({add:'direct'},{matrix:{tree:matrix({add:'direct'}),fields:{'builtin:description':matrix({read:'none'})}}});
 assert.equal(canReadWholeStructure([scoped,restricted]),false);
 assert.equal(effectiveStructuralOperation([scoped,restricted],'add'),'none');
 assert.throws(()=>plan([group(),scoped,restricted],[add]));
 assert.throws(()=>plan([group({read:'none',add:'direct'}),group()],[add]));
 assert.throws(()=>plan([group({read:'propose',add:'direct'})],[add]));
 assert.doesNotThrow(()=>plan([group({read:'propose',add:'direct'},{readApproved:true})],[add]));
});
test('deletion preserves descendants unless explicitly deleted or moved by an authorized edit',()=>{
 const removeRoot={op:'delete',id:'root'};
 const deleteOnly=[group({delete:'direct'})];
 assert.throws(()=>plan(deleteOnly,[removeRoot]));
 const promote=[removeRoot,{op:'move',id:'a',parentId:'other'},{op:'delete',id:'b'}];
 assert.throws(()=>plan(deleteOnly,promote));
 assert.deepEqual(plan([group({delete:'direct',edit:'direct'})],promote).nodes.map(n=>n.id),['a','other']);
 assert.deepEqual(plan(deleteOnly,[removeRoot,{op:'delete',id:'a'},{op:'delete',id:'b'}]).nodes.map(n=>n.id),['other']);
});
test('no surviving shortcuts to deleted targets and no automatic copying of their contents',()=>{
 const source=validateTreeCandidate({nodes:[...baseline,node('alias','other','item',0,{shortcutTo:'b'})]}).nodes;
 assert.throws(()=>plan([group({delete:'direct'})],[del],'edit',{baseline:source}));
 assert.doesNotThrow(()=>plan([group({delete:'direct'})],[del,{op:'delete',id:'alias'}],'edit',{baseline:source}));
});
test('rejects unknown operation, fields, replayed IDs, duplicates, malformed positions and cycles',()=>{
 for(const bad of [{...add,owner:'self'},{...add,props:[]},{...move,name:'Edited'},{...move,parentId:'a'},
  {...move,parentId:'missing'},{...move,beforeId:'b'},{op:'delete',id:'missing'},{...add,id:'a'},
  {op:'replace',id:'a'},{op:'move',id:'root',parentId:'a'}])
   assert.throws(()=>plan([group({add:'direct',edit:'direct',delete:'direct'})],[bad]));
 assert.throws(()=>parseStructuralPatches([move,move]));
 assert.throws(()=>parseStructuralPatches([]));
});
test('add and reorder within existing branch use displayed order, without changing node properties',()=>{
 const before={...add,beforeId:'b'};
 const result=plan([group({add:'direct'})],[before]).nodes;
 assert.deepEqual(result.filter(n=>n.parentId==='root').sort((a,b)=>a.order-b.order).map(n=>n.id),['a','new','b']);
 const moved=plan([group({edit:'direct'})],[{op:'move',id:'b',parentId:'root',beforeId:'a'}]).nodes;
 assert.deepEqual(moved.filter(n=>n.parentId==='root').sort((a,b)=>a.order-b.order).map(n=>n.id),['b','a']);
});
test('rejects duplicate sibling names, invalid category parent and mixed proposal direct bypass',()=>{
 assert.throws(()=>plan([group({add:'direct'})],[{...add,name:'a'}]));
 assert.throws(()=>plan([group({add:'direct'})],[{...add,kind:'category',parentId:'a'}]));
 const gs=[group({add:'direct',delete:'propose'})];
 assert.throws(()=>plan(gs,[add,del]));
 assert.doesNotThrow(()=>plan(gs,[add,del],'propose'));
});
test('does not silently alter existing custom or builtin fields',()=>{
 const definitions=[{id:'secret',name:'Secret',type:'text',options:[],children:[]}];
 const source=validateTreeCandidate({nodes:baseline.map(n=>n.id==='a'?{...n,props:[{id:'secret',name:'Secret',value:'Keep this',children:[]}]}:n),definitions});
 const result=plan([group({edit:'direct'})],[move],'edit',{baseline:source.nodes,definitions:source.propertyDefinitions});
 assert.equal(result.nodes.find(n=>n.id==='a').props[0].value,'Keep this');
});
test('add-only or delete-only cannot reorder surviving mixed-kind siblings',()=>{
 const source=validateTreeCandidate({nodes:[node('root',null,'category'),node('item-first','root','item',0),node('category-second','root','category',1),node('item-last','root','item',2)]}).nodes;
 const afterAdd=plan([group({add:'direct'})],[add],'edit',{baseline:source}).nodes;
 assert.deepEqual(afterAdd.filter(n=>n.parentId==='root'&&n.id!=='new').sort((a,b)=>a.order-b.order).map(n=>n.id),['item-first','category-second','item-last']);
 const afterDelete=plan([group({delete:'direct'})],[{op:'delete',id:'item-last'}],'edit',{baseline:source}).nodes;
 assert.deepEqual(afterDelete.filter(n=>n.parentId==='root').sort((a,b)=>a.order-b.order).map(n=>n.id),['item-first','category-second']);
});
test('computed aggregate changes are not silently authorized by a structural operation',()=>{
 const amount={id:'amount',name:'Amount',type:'number',defaultMode:'childrenSum',options:[],children:[]};
 const source=validateTreeCandidate({nodes:baseline.map(n=>n.id==='a'?{...n,props:[{id:'amount',name:'Amount',value:'5',children:[]}]}:n),definitions:[amount]});
 assert.throws(()=>plan([group({edit:'direct'})],[move],'edit',{baseline:source.nodes,definitions:source.propertyDefinitions}));
});
