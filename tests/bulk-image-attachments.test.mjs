import test from 'node:test';
import assert from 'node:assert/strict';
import {imageTargets,proposeImageSelection,planImageAssignments,applyUploadedImages} from '../src/features/tree-editor/node-form/bulk-image-attachments.ts';
import {validateDefinitions,normalizeProperties} from '../src/domain/properties/tree-properties.ts';
const file=name=>new File(['image'],name,{type:'image/png'});
const media=n=>'/api/media?id=01234567-0123-0123-0123-0123456789'+String(n).padStart(2,'0');
const node=(id,name,parentId=null,image='')=>({id,name,parentId,kind:'category',image,color:'#123456',description:'description',props:[],order:0});
const nodes=[node('a','المطبخ'),node('b','الأثاث','a',media(1)),node('c','غرفة النوم'),node('d','الأثاث','c'),{...node('s','اختصار','c'),shortcutTo:'b'}];
test('bulk image matching requires unique existing node paths and excludes shortcuts',()=>{
 const t=imageTargets(nodes);assert.equal(t.length,4);
 const a=proposeImageSelection(file('المطبخ__الأثاث.png'),t);assert.equal(a.target,'المطبخ › الأثاث');
 const ambiguous=proposeImageSelection(file('الأثاث.png'),t);assert.equal(planImageAssignments([ambiguous],t,true).problems.size,1);
 assert.equal(planImageAssignments([a],t,false).problems.size,1);
 assert.equal(planImageAssignments([a],t,true).assigned[0].nodeId,'b');
 assert.equal(planImageAssignments([a,a],t,true).problems.size,1);
 const extra=proposeImageSelection(file('المطبخ__الأثاث__extra.png'),t);assert.ok(extra.extra);assert.equal(planImageAssignments([extra],t,false).assigned[0].extra,true);
 assert.equal(planImageAssignments([proposeImageSelection(file('اختصار.png'),t)],t,true).problems.size,1);
});
test('bulk image application keeps node identities order and all existing values with optional extra images',()=>{
 const prior=structuredClone(nodes);
 const data=applyUploadedImages(nodes,[],[{nodeId:'b',url:media(2),extra:false},{nodeId:'b',url:media(3),extra:true},{nodeId:'b',url:media(4),extra:true},{nodeId:'d',url:media(5),extra:false}],'صور إضافية');
 assert.equal(data.nodes.length,prior.length);assert.deepEqual(nodes,prior);
 assert.deepEqual(data.nodes.map(n=>[n.id,n.parentId,n.name,n.order,n.description,n.color]),prior.map(n=>[n.id,n.parentId,n.name,n.order,n.description,n.color]));
 assert.equal(data.nodes[1].image,media(2));assert.equal(data.nodes[1].props[0].value,media(3));assert.deepEqual(data.nodes[1].props[0].values,[media(3),media(4)]);assert.equal(data.nodes[3].image,media(5));
 const defs=validateDefinitions(data.definitions);assert.equal(defs[0].type,'file');assert.ok(defs[0].multiple);assert.deepEqual(normalizeProperties(data.nodes,defs)[1].props[0].values,[media(3),media(4)]);
 const extra=applyUploadedImages(data.nodes,defs,[{nodeId:'b',url:media(6),extra:true}],'Zusätzliche Bilder');assert.equal(extra.definitions.length,1);assert.deepEqual(extra.nodes[1].props[0].values,[media(3),media(4),media(6)]);
 assert.throws(()=>applyUploadedImages(nodes,[],[{nodeId:'missing',url:media(7),extra:false}],'extra'));assert.throws(()=>applyUploadedImages(nodes,[],[{nodeId:'b',url:'https://example.com/image.jpg',extra:false}],'extra'));
 assert.throws(()=>applyUploadedImages(nodes,[],[{nodeId:'b',url:media(1),extra:false},{nodeId:'b',url:media(2),extra:false}],'extra'));
});
import React from 'react';
import {act,create} from 'react-test-renderer';
import BulkImagesDialog from '../src/features/tree-editor/components/tree-settings/BulkImagesDialog.tsx';
import {WorkspaceContext} from '../src/workspace/context.tsx';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
test('bulk image dialog previews matches and commits only after every upload succeeds',async()=>{
 let UI,commits=[],closed=false,error='',attempt=0;const orig=globalThis.fetch;
 const tree={id:'t',name:'Home',type:'content',nodes,propertyDefinitions:[]};
 const value={tree,owned:true,canEdit:true,busy:false,run:async fn=>{try{await fn();return true;}catch(e){error=e.message;return false;}},commit:(...a)=>{commits.push(a);return true;},setModal:()=>{closed=true;},setError:e=>{error=e;},$tr:(s,...v)=>v.reduce((r,x,i)=>r.replace('{'+i+'}',String(x)),s)};
 try{
  await act(async()=>{UI=create(React.createElement(WorkspaceContext.Provider,{value},React.createElement(BulkImagesDialog)));});
  const inputs=()=>UI.root.findAllByType('input');const btn=()=>UI.root.findAllByType('button').find(b=>b.children.includes('اعتماد ربط الملفات'));
  const files=[file('المطبخ__الأثاث.png'),file('غرفة النوم__الأثاث.png')];
  await act(async()=>inputs().find(x=>x.props.type==='file').props.onChange({target:{files}}));
  assert.equal(btn().props.disabled,true);assert.equal(commits.length,0);
  await act(async()=>inputs().find(x=>x.props.type==='checkbox').props.onChange({target:{checked:true}}));
  assert.equal(btn().props.disabled,false);
  globalThis.fetch=async()=>{attempt++;if(attempt===2)return new Response('fail',{status:500});return Response.json({url:media(10+attempt)});};
  await act(async()=>{btn().props.onClick();await new Promise(r=>setTimeout(r,20));});
  assert.equal(commits.length,0);assert.equal(closed,false);assert.ok(error);
  globalThis.fetch=async()=>Response.json({url:media(20+attempt++)});
  await act(async()=>{btn().props.onClick();await new Promise(r=>setTimeout(r,20));});
  assert.equal(commits.length,1);assert.equal(closed,true);assert.equal(commits[0][0].length,nodes.length);assert.equal(commits[0][0][1].id,'b');assert.equal(commits[0][0][3].id,'d');assert.notEqual(commits[0][0][1].image,nodes[1].image);
 }finally{globalThis.fetch=orig;if(UI)await act(async()=>UI.unmount());}
});
import {parseBulkUpdates,planPropertyUpdates,updateFields} from '../src/features/tree-editor/node-form/bulk-property-updates.ts';
import BulkPropertyUpdates from '../src/features/tree-editor/components/tree-settings/BulkPropertyUpdates.tsx';
import {mockMenuDocument} from './helpers/ui-controls.mjs';
mockMenuDocument();
const schema=[{id:'sku',name:'SKU',type:'text',options:[],children:[]},{id:'costs',name:'Costs',type:'heading',options:[],children:[{id:'price',name:'Price',type:'number',options:[],children:[]}]},{id:'state',name:'State',type:'select',options:['new','used'],children:[]},{id:'notes',name:'Notes',type:'text',options:[],children:[],multiple:true}];
const prop=(id,name,value,children=[])=>({id,name,value,children});
const dataTree={id:'t',name:'Home',type:'content',nodes:nodes.map(n=>n.id==='b'?{...n,props:[prop('sku','SKU','X'),prop('costs','Costs','',[prop('price','Price','12')]),prop('state','State','new')]}:n.id==='d'?{...n,props:[prop('sku','SKU','Y'),prop('costs','Costs','',[prop('price','Price','24')])]}:n),propertyDefinitions:schema};
test('bulk property updates match full paths only and preserve omitted values',()=>{
 const m=[{column:'price',field:'p:price'}];const original=structuredClone(dataTree);
 assert.ok(planPropertyUpdates(dataTree,[{key:'b',price:35}],'key',m).errors.size);
 assert.ok(planPropertyUpdates(dataTree,[{key:'X',price:35}],'key',m).errors.size);
 for(const marker of ['المطبخ › الأثاث','المطبخ / الأثاث']){
  const result=planPropertyUpdates(dataTree,[{key:marker,price:35}],'key',m);assert.equal(result.errors.size,0);assert.equal(result.previews.length,1);assert.equal(result.nodes.find(n=>n.id==='b').props.find(p=>p.id==='costs').children[0].value,'35');assert.equal(result.nodes.find(n=>n.id==='b').props.find(p=>p.id==='state').value,'new');assert.equal(result.nodes.find(n=>n.id==='d').props.find(p=>p.id==='costs').children[0].value,'24');assert.equal(result.nodes.length,nodes.length);assert.deepEqual(dataTree,original);
 }
 assert.ok(planPropertyUpdates(dataTree,[{key:'الأثاث',price:35}],'key',m).errors.size);
 assert.ok(planPropertyUpdates(dataTree,[{key:'المطبخ › الأثاث',price:'oops'}],'key',m).errors.size);
 assert.ok(planPropertyUpdates(dataTree,[{key:'المطبخ › الأثاث',price:35},{key:'المطبخ › الأثاث',price:36}],'key',m).errors.size);
 assert.equal(planPropertyUpdates(dataTree,[{key:'المطبخ › الأثاث',price:''}],'key',m).previews.length,0);
 const cleared=planPropertyUpdates(dataTree,[{key:'المطبخ › الأثاث',price:null}],'key',m);assert.equal(cleared.errors.size,0);assert.equal(cleared.nodes[1].props.find(p=>p.id==='costs').children[0].value,'');
 const badChoice=planPropertyUpdates(dataTree,[{key:'المطبخ › الأثاث',choice:'other'}],'key',[{column:'choice',field:'p:state'}]);assert.ok(badChoice.errors.size);assert.equal(badChoice.nodes,dataTree.nodes);
 const multiple=planPropertyUpdates(dataTree,[{key:'المطبخ › الأثاث',notes:['Hi','Bye']}],'key',[{column:'notes',field:'p:notes'}]);assert.equal(multiple.errors.size,0);assert.deepEqual(multiple.nodes[1].props.find(p=>p.id==='notes').values,['Hi','Bye']);
});
test('bulk property sources preserve empty and omitted cells in JSON CSV and TSV without guessing',()=>{
 assert.deepEqual(parseBulkUpdates('id,description,price\nb,"a, b",\nd,"line\nnext",3'),[{id:'b',description:'a, b',price:''},{id:'d',description:'line\nnext',price:'3'}]);
 assert.deepEqual(parseBulkUpdates('id\tprice\nb\t'),[{id:'b',price:''}]);
 assert.deepEqual(parseBulkUpdates('[{"id":"b","price":null},{"id":"d","notes":["1","2"]}]'),[{id:'b',price:null},{id:'d',notes:['1','2']}]);
 assert.throws(()=>parseBulkUpdates('id,id\nb,c'));assert.throws(()=>parseBulkUpdates('id,price\nb'));assert.throws(()=>parseBulkUpdates('[{"id":"b","price":{"nested":1}}]'));
});
test('bulk value dialog requires explicit approval after preview before committing mapped data',async()=>{
 let UI,commits=[];const value={tree:dataTree,owned:true,canEdit:true,busy:false,commit:n=>{commits.push(n);return true;},setModal(){},setError(){},$tr:(s,...v)=>v.reduce((r,x,i)=>r.replace('{'+i+'}',String(x)),s)};
 try{await act(async()=>{UI=create(React.createElement(WorkspaceContext.Provider,{value},React.createElement(BulkPropertyUpdates)))});
  await act(async()=>UI.root.findByType('textarea').props.onChange({target:{value:'path,Price\nالمطبخ › الأثاث,77'}}));
  await act(async()=>UI.root.findAllByType('button').find(b=>b.children.includes('معاينة البيانات')).props.onClick());
  const apply=()=>UI.root.findAllByType('button').find(b=>b.children.includes('اعتماد تحديث العقد'));assert.equal(apply().props.disabled,true);assert.equal(commits.length,0);
  await act(async()=>UI.root.findAllByType('input').filter(x=>x.props.type==='checkbox').at(-1).props.onChange({target:{checked:true}}));assert.equal(apply().props.disabled,false);
  await act(async()=>apply().props.onClick());assert.equal(commits.length,1);assert.equal(commits[0][1].props.find(p=>p.id==='costs').children[0].value,'77');
 }finally{if(UI)await act(async()=>UI.unmount());}
});

import {validateTreeCandidate} from '../src/domain/trees/validate-tree-candidate.ts';
import {messages} from '../src/shared/i18n/translations.ts';
test('path uniqueness prevents new sibling collisions and allows unchanged legacy groups',()=>{
 const make=(id,name,parent=null)=>node(id,name,parent);
 const base=[make('r','Root'),make('s','Other'),make('a','Lamp','r'),make('b','Lamp','s')];
 const legacy=[...base,make('c','Lamp','r')];
 assert.doesNotThrow(()=>validateTreeCandidate({nodes:base}));
 assert.throws(()=>validateTreeCandidate({nodes:legacy}),{message:messages.duplicateSiblingName});
 assert.doesNotThrow(()=>validateTreeCandidate({nodes:legacy,baseline:legacy}));
 assert.doesNotThrow(()=>validateTreeCandidate({nodes:legacy.map(n=>n.id==='c'?{...n,name:'New lamp'}:n),baseline:legacy}));
 assert.throws(()=>validateTreeCandidate({nodes:legacy.map(n=>n.id==='b'?{...n,parentId:'r'}:n),baseline:legacy}),{message:messages.duplicateSiblingName});
 const t={...dataTree,nodes:legacy};
 assert.ok(planPropertyUpdates(t,[{path:'Root › Lamp',description:'new'}],'path',[{column:'description',field:'description'}]).errors.size);
});
test('bulk replace and merge scope preserve omitted properties unless explicitly cleared',()=>{
 const t={...dataTree,nodes:dataTree.nodes.map(n=>n.id==='b'?{...n,props:[...n.props,{...prop('notes','Notes','Old'),values:['Old','Keep']}]}:n)};
 const columns=[{column:'notes',field:'p:notes'},{column:'state',field:'p:state'}];
 const input=[{path:'المطبخ › الأثاث',notes:['Keep','New','New']}];
 const current=structuredClone(t);const merged=planPropertyUpdates(t,input,'path',columns,'merge');
 assert.equal(merged.errors.size,0);
 assert.deepEqual(merged.nodes[1].props.find(p=>p.id==='notes').values,['Old','Keep','New']);
 assert.equal(merged.nodes[1].props.find(p=>p.id==='state').value,'new');
 assert.ok(planPropertyUpdates(t,input,'path',columns,'replace').errors.size);
 const replaced=planPropertyUpdates(t,[{path:input[0].path,notes:['New']}],'path',columns,'replace');
 assert.equal(replaced.errors.size,0);
 assert.deepEqual(replaced.nodes[1].props.find(p=>p.id==='notes').values,['New']);
 assert.equal(replaced.nodes[1].props.find(p=>p.id==='state').value,'new');
 const clear=planPropertyUpdates(t,[{path:input[0].path,notes:['New']}],'path',columns,'replace',true);
 assert.equal(clear.errors.size,0);
 assert.equal(clear.nodes[1].props.find(p=>p.id==='state').value,'');
 assert.ok(clear.previews[0].changes.find(c=>c.before==='new'&&c.after===''));
 assert.deepEqual(t,current);
 assert.deepEqual(merged.nodes.map(n=>[n.id,n.parentId,n.order]),t.nodes.map(n=>[n.id,n.parentId,n.order]));
});


test('bulk quiz correction preserves answer slots grading and media in both update modes',()=>{
 const quiz={kind:'choice',points:4,prompt:'OCR question',choices:['OCR first','Second','OCR third'],correct:'0,2',correctExplanation:'Correct',wrongExplanation:'Wrong'};
 const quizNode={...node('q','Question 1','a',media(10)),kind:'item',quiz,props:[prop('sku','SKU','retained')]};
 const tree={...dataTree,type:'quiz',nodes:[dataTree.nodes[0],quizNode]};
 const snapshots=structuredClone(tree);
 assert.ok(updateFields(tree).some(f=>f.key==='quizPrompt'));
 assert.ok(updateFields(tree).some(f=>f.key==='quizOptions'));
 const path='المطبخ › Question 1';
 const mapping=[{column:'question',field:'quizPrompt'},{column:'answers',field:'quizOptions'}];
 for(const mode of ['merge','replace']){
  const rows=[{path,question:'Corrected question',answers:['First','Second','Third']}];
  const result=planPropertyUpdates(tree,rows,'path',mapping,mode);
  assert.equal(result.errors.size,0);
  assert.equal(result.nodes[1].quiz.prompt,'Corrected question');
  assert.deepEqual(result.nodes[1].quiz.choices,['First','Second','Third']);
  assert.equal(result.nodes[1].quiz.correct,'0,2');
  assert.equal(result.nodes[1].quiz.points,4);
  assert.equal(result.nodes[1].quiz.kind,'choice');
  assert.equal(result.nodes[1].quiz.correctExplanation,'Correct');
  assert.equal(result.nodes[1].quiz.wrongExplanation,'Wrong');
  assert.equal(result.nodes[1].image,media(10));
  assert.equal(result.nodes[1].props.find(p=>p.id==='sku').value,'retained');
  assert.deepEqual(result.nodes.map(n=>[n.id,n.parentId,n.order]),tree.nodes.map(n=>[n.id,n.parentId,n.order]));
  assert.match(result.previews[0].changes.find(c=>c.field===messages.quizOptions).after,/1\. First · 2\. Second · 3\. Third/);
  const parsed=planPropertyUpdates(tree,[{path,answers:'["First","Second","Third"]'}],'path',mapping,mode);
  assert.equal(parsed.errors.size,0);
  for(const answers of [['First','Second'],['Second','OCR first','OCR third'],['First','','Third'],['First',2,'Third'],'First | Second | Third']){
   const invalid=planPropertyUpdates(tree,[{path,answers}],'path',mapping,mode);
   assert.ok(invalid.errors.size);
   assert.equal(invalid.nodes,tree.nodes);
  }
  assert.ok(planPropertyUpdates(tree,[{path,question:null}],'path',mapping,mode).errors.size);
  assert.ok(planPropertyUpdates(tree,[{path:'المطبخ',question:'Wrong target'}],'path',mapping,mode).errors.size);
 }
 assert.deepEqual(tree,snapshots);
});

test('bulk translations preserve source questions grading and unrelated languages and reject stale source text',()=>{
 const quiz={kind:'choice',points:4,prompt:'كيف تتصرف؟',choices:['أقف','أتابع'],correct:'0',correctExplanation:'',wrongExplanation:''};
 const n={...node('q','Question 1','a',media(10)),kind:'item',quiz,dataTranslations:[{source:'أقف',values:{fr:'Je m’arrête'}},{source:'Question 1',values:{fr:'Question 1'}}]};
 const tree={...dataTree,type:'quiz',nodes:[dataTree.nodes[0],n]};const path='المطبخ › Question 1';
 const mapping=[{column:'dataTranslations',field:'dataTranslations'}];
 const translations=JSON.stringify([{source:quiz.prompt,values:{de:'Wie verhalten Sie sich?',en:'How do you react?'}},{source:quiz.choices[0],values:{de:'Ich halte an',en:'I stop'}}]);
 for(const mode of ['merge','replace']){
  const result=planPropertyUpdates(tree,[{path,dataTranslations:translations}],'path',mapping,mode);
  assert.equal(result.errors.size,0);assert.deepEqual(result.nodes[1].quiz,quiz);assert.equal(result.nodes[1].image,n.image);
  assert.equal(result.nodes[1].dataTranslations.find(x=>x.source===quiz.choices[0]).values.fr,mode==='merge'?'Je m’arrête':undefined);
  assert.equal(result.nodes[1].dataTranslations.find(x=>x.source==='Question 1').values.fr,'Question 1');
  assert.equal(result.nodes[1].dataTranslations.find(x=>x.source===quiz.prompt).values.en,'How do you react?');
 }
 const bad=planPropertyUpdates(tree,[{path,dataTranslations:JSON.stringify([{source:'nonexistent',values:{de:'falsch'}}])}],'path',mapping,'merge');
 assert.ok(bad.errors.size);assert.equal(bad.nodes,tree.nodes);
});
