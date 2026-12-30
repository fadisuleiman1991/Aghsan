import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {zipSync,strToU8} from 'fflate';
import {readImportSource,previewImport} from '../src/features/import/import-source.ts';
import {defaultImportSettings,detectMapping} from '../src/features/import/import-mapping.ts';
import {planMatchedImport} from '../src/features/import/import-match.ts';
import {prepareImport} from '../src/features/import/prepare-import.ts';
import {readDataImportZip} from '../src/features/import/data-import-zip.ts';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import ImportDestination from '../src/features/import/components/ImportDestination.tsx';
import FieldMenu from '../src/shared/ui/FieldMenu.tsx';
import {messages} from '../src/shared/i18n/translations.ts';
import {mockMenuDocument,optionsOf} from './helpers/ui-controls.mjs';
globalThis.location={origin:'https://test.example'};
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
mockMenuDocument();

const def={id:'d',name:'Tags',type:'text',multiple:true,options:[],children:[]};
const doc={id:'f',name:'Document',type:'file',multiple:true,options:[],children:[]};
const n=(id,parentId,name,kind='item',props=[],description='old')=>({id,parentId,name,kind,props,description,color:'#123456',image:'',order:0});
const tags=values=>({id:'d',name:'Tags',value:values[0]??'',values,children:[]});
const tree={id:'safe',type:'content',name:'Tree',nodes:[n('a',null,'A','category'),n('x','a','X','item',[tags(['old','same'])]),n('b',null,'B','category'),n('bx','b','X'),n('y','a','Keep')],propertyDefinitions:[def,doc]};
const preview=async(records,defs=tree.propertyDefinitions)=>{
 const source=await readImportSource(new File([JSON.stringify(records)],'data.json'),'json',defaultImportSettings);
 return previewImport(source,{...defaultImportSettings,mapping:detectMapping(source.columns)},defs,true);
};
const plan=(p,mode='merge',base=tree)=>planMatchedImport(base,p.nodes,p.definitions,null,p.presence,mode);
test('merge/replace a single data file by full path, preserve original IDs and unrelated sibling branches',async()=>{
 const p=await preview([{path:'A › X',description:'new',Tags:['same','extra']},{path:'A › New',description:'created',Tags:['new']}]);
 const prior=structuredClone(tree);
 const merged=plan(p);
 assert.equal(merged.nodes.find(n=>n.id==='x').description,'new');
 assert.equal(merged.nodes.find(n=>n.id==='x').color,'#123456');
 assert.deepEqual(merged.nodes.find(n=>n.id==='x').props.find(p=>p.id==='d').values,['old','same','extra']);
 assert.equal(merged.nodes.find(n=>n.name==='New').parentId,'a');
 assert.equal(merged.nodes.find(n=>n.id==='bx').description,'old');
 assert.ok(merged.nodes.find(n=>n.id==='y'));
 assert.equal(merged.plan.find(r=>r.path==='A › X').action,'update');
 assert.equal(merged.plan.find(r=>r.path==='A › New').action,'add');
 const replaced=plan(p,'replace');
 assert.deepEqual(replaced.nodes.find(n=>n.id==='x').props.find(p=>p.id==='d').values,['same','extra']);
 assert.deepEqual(tree,prior);
});
test('omitted and empty values preserve old data; explicit JSON null clears in replace',async()=>{
 const omitted=await preview([{path:'A › X',description:'',Tags:undefined}]);
 assert.equal(plan(omitted,'replace').nodes.find(n=>n.id==='x').description,'old');
 const cleared=await preview([{path:'A › X',description:null,Tags:null}]);
 const result=plan(cleared,'replace').nodes.find(n=>n.id==='x');
 assert.equal(result.description,'');assert.deepEqual(result.props.find(p=>p.id==='d').values,[]);
 assert.equal(plan(cleared,'merge').nodes.find(n=>n.id==='x').description,'old');
});
test('ambiguous and duplicate paths block the entire operation, never use source IDs to match',async()=>{
 await assert.rejects(preview([{path:'A › X',description:'a'},{path:' A › X ',description:'b'}]));
 const p=await preview([{name:'X',id:'x',description:'root X'}]);
 const result=plan(p);
 assert.equal(result.nodes.find(n=>n.id==='x').description,'old');
 assert.ok(result.nodes.find(n=>!n.parentId&&n.name==='X'&&n.id!=='x'));
 const conflict={...tree,nodes:[...tree.nodes,n('dup','a','X')]};
 await assert.rejects(async()=>plan(await preview([{path:'A › X',description:'new'}]),'merge',conflict));
});
test('ZIP holds a single manifest and referenced primary plus property files; uploads are staged and remapped before returning candidate',async()=>{
 const manifest=[{path:'A › X',image:'photo.png',Document:['files/a.pdf','files/b.pdf']}];
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,0]);
 const zip=()=>new File([zipSync({'data.json':strToU8(JSON.stringify(manifest)),'photo.png':png,'files/a.pdf':strToU8('%PDF-a'),'files/b.pdf':strToU8('%PDF-b')})],'bundle.zip');
 const archive=await readDataImportZip(zip());assert.equal(Object.keys(archive.media).length,3);
 const src=await readImportSource(archive.manifest,'json',defaultImportSettings);src.archiveMedia=archive.media;
 const p=previewImport(src,{...defaultImportSettings,mapping:detectMapping(src.columns)},tree.propertyDefinitions,true);
 const planned=plan(p);
 const before=structuredClone(tree),priorFetch=globalThis.fetch;
 let calls=0,phases=[];
 const actualRefs=[];
 globalThis.fetch=async (url,options)=>{
   assert.equal(url,'/api/media');assert(options.body.get('file') instanceof File);
   calls++;const ref='/api/media?id='+crypto.randomUUID();actualRefs.push(ref);
   return new Response(JSON.stringify({url:ref}),{status:200});
 };
 try{
  const args={previewNodes:p.nodes,definitions:p.definitions,destination:{tree,parent:null,position:0,assertCurrent(){}},automaticTranslation:false,images:{},uploaded:{},archiveMedia:archive.media,mode:'merge',presence:p.presence,plannedInsertion:planned,validatePrepared:async(candidate,phase)=>{phases.push(phase);if(phase==='after')assert(actualRefs.includes(candidate.nodes.find(n=>n.id==='x').image));}};
  const result=await prepareImport(args);
  assert.deepEqual(phases,['before','after']);assert.equal(calls,3);
  assert.equal(result.kind,'insertion');assert(actualRefs.includes(result.insertion.nodes.find(n=>n.id==='x').image));
  assert.deepEqual(result.insertion.nodes.find(n=>n.id==='x').props.find(p=>p.id==='f').values.sort(),actualRefs.filter(r=>r!==result.insertion.nodes.find(n=>n.id==='x').image).sort());
  assert.deepEqual(tree,before);
  globalThis.fetch=async()=>new Response(JSON.stringify({error:'fail'}),{status:500});
  await assert.rejects(prepareImport({...args,uploaded:{}}));assert.deepEqual(tree,before);
 }finally{globalThis.fetch=priorFetch;}
 await assert.rejects(readDataImportZip(new File([zipSync({'data.json':strToU8(JSON.stringify(manifest)),'../bad':png})],'invalid.zip')));
 await assert.rejects(readDataImportZip(new File([zipSync({'data.json':strToU8(JSON.stringify(manifest))})],'missing.zip')));
});
test('actual ImportDestination exposes all three modes; matched modes hide sibling insertion position',async()=>{
 let ui,mode;
 const Probe=()=>{const [current,set]=React.useState('add');mode=current;return React.createElement(WorkspaceContext.Provider,{value:{$tr:x=>x,tree,importFlow:{importTarget:'current',importMode:current,setImportMode:set,importParent:'',setImportParent(){},importPosition:0,setImportPosition(){},importNodes:null}}},React.createElement(ImportDestination));};
 await act(()=>{ui=create(React.createElement(Probe));});
 let fields=()=>ui.root.findAllByType(FieldMenu);
 assert.equal(fields().length,3);assert.deepEqual(optionsOf(fields()[0]),['add','replace','merge']);
 await act(()=>fields()[0].props.onValueChange('merge'));assert.equal(mode,'merge');assert.equal(fields().length,2);
 await act(()=>fields()[0].props.onValueChange('replace'));assert.equal(mode,'replace');assert.equal(fields().length,2);
 await act(()=>ui.unmount());
});
test('real import workflow previews before committing matching modes and ZIP never mutates on upload failure',async()=>{
 const {TransientSettings}=await import('../src/features/preferences/settings-store.tsx');
 const {useImportWorkflow}=await import('../src/features/import/useImportWorkflow.ts');
 let flow,ui;const commits=[],errors=[],dialogs=[];
 const previousFetch=globalThis.fetch;
 const Probe=()=>{flow=useImportWorkflow({tree,scope:null,definitions:tree.propertyDefinitions,owned:true,dirty:false,busy:false,language:'en',newTreeType:'content',isCurrentTree:t=>t===tree,
 protect:()=>true,run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},requestLeave:fn=>void fn(),openImportDialog:name=>dialogs.push(name),closeImportDialog:()=>dialogs.push('closed'),
 applyInsertion:insertion=>{commits.push(insertion);return true;},refreshLibrary:async()=>{},openImportedTree:async()=>{},refreshManagement:async()=>{},setNotice(){}});return null;};
 try{
  await act(()=>{ui=create(React.createElement(TransientSettings,{owner:'owner'},React.createElement(Probe)));});
  await act(()=>flow.start(true));await act(()=>flow.setImportMode('merge'));
  await act(()=>flow.selectFile(new File([JSON.stringify([{path:'A › X',description:'modified'}])],'data.json')));
  assert.equal(dialogs.at(-1),'importPreview');assert.equal(flow.importPlan.find(r=>r.path==='A › X').action,'update');assert.equal(commits.length,0);
  await act(()=>flow.confirmImport());assert.equal(commits.length,1);assert.equal(commits[0].nodes.find(n=>n.id==='x').description,'modified');
  await act(()=>flow.start(true));await act(()=>flow.setImportMode('replace'));
  const zip=new File([zipSync({'tree.json':strToU8(JSON.stringify([{path:'A › X',image:'p.pdf'}])),'p.pdf':strToU8('%PDF-test')})],'tree.zip');
  await act(()=>flow.selectFile(zip));
  assert.equal(dialogs.at(-1),'importPreview');assert.equal(flow.importImageCount,1);assert.equal(commits.length,1);
  globalThis.fetch=async()=>new Response(JSON.stringify({error:'upload failure'}),{status:500});
  await act(()=>flow.confirmImport());assert.equal(commits.length,1);assert.equal(errors.length,1);
  globalThis.fetch=async()=>new Response(JSON.stringify({url:'/api/media?id='+crypto.randomUUID()}),{status:200});
  await act(()=>flow.confirmImport());assert.equal(commits.length,2);assert.match(commits[1].nodes.find(n=>n.id==='x').image,/^\/api\/media\?id=/);
 }finally{globalThis.fetch=previousFetch;if(ui)await act(()=>ui.unmount());}
});
