import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {zipSync,strToU8} from 'fflate';
import {readImportSource,previewImport} from '../src/features/import/import-source.ts';
import {defaultImportSettings,detectMapping} from '../src/features/import/import-mapping.ts';
import {planMatchedImport} from '../src/features/import/import-match.ts';
import {readDataImportZip} from '../src/features/import/data-import-zip.ts';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import {TransientSettings} from '../src/features/preferences/settings-store.tsx';
import {useImportWorkflow} from '../src/features/import/useImportWorkflow.ts';
import ImportDialog from '../src/features/import/components/ImportDialog.tsx';
import ImportPreviewDialog from '../src/features/import/components/ImportPreviewDialog.tsx';
import FieldMenu from '../src/shared/ui/FieldMenu.tsx';
import {catalog,messages as m} from '../src/shared/i18n/translations.ts';
import {mockMenuDocument,optionsOf} from './helpers/ui-controls.mjs';
import {makeSystemTree} from '../src/features/app-management/system-tree-model.ts';
import {defaultManagementConfig} from '../src/shared/preferences/management-config.ts';
globalThis.location={origin:'https://test.example'};
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
mockMenuDocument();
const h=React.createElement;
const n=(id,parentId,name,kind='item')=>({id,parentId,name,kind,props:[],description:'',color:'#123456',image:'',order:0});
const quiz={kind:'choice',points:4,prompt:'كيف تتصرف؟',choices:['أقف','أتابع'],correct:'0',correctExplanation:'Correct',wrongExplanation:'Wrong'};
const media='/api/media?id=12345678-1234-1234-1234-123456789012';
const tree={id:'driving',type:'quiz',name:'Driving',nodes:[n('a',null,'القسم','category'),{...n('q','a','سؤال 1'),quiz,image:media,dataTranslations:[{source:'أقف',values:{fr:'Je m’arrête'}}]},n('b',null,'Other','category'),{...n('other','b','سؤال 1'),quiz}],propertyDefinitions:[]};
const path='القسم › سؤال 1';
const translation=JSON.stringify([{source:quiz.prompt,values:{de:'Wie verhalten Sie sich?',en:'How do you react?'}},{source:quiz.choices[0],values:{de:'Ich halte an',en:'I stop'}}]);
async function parse(file,format='auto'){
 const source=await readImportSource(file,format,defaultImportSettings);
 return {source,parsed:previewImport(source,{...defaultImportSettings,mapping:detectMapping(source.columns)},tree.propertyDefinitions,true)};
}
function plan(parsed,mode='merge'){return planMatchedImport(tree,parsed.nodes,parsed.definitions,null,parsed.presence,mode);}
test('reviewed legacy {rows} JSON is a matched update, preserves quiz grading and exact source text',async()=>{
 const snapshot=structuredClone(tree);
 const {source,parsed}=await parse(new File([JSON.stringify({rows:[{path,dataTranslations:translation}]})],'reviewed.json'));
 assert(source.matchedPathUpdate);
 const result=plan(parsed);
 const q=result.nodes.find(n=>n.id==='q');
 assert.deepEqual(q.quiz,quiz);assert.equal(q.image,media);assert.deepEqual(q.props,[]);
 assert.equal(q.dataTranslations.find(r=>r.source==='أقف').values.fr,'Je m’arrête');
 assert.equal(q.dataTranslations.find(r=>r.source===quiz.prompt).values.de,'Wie verhalten Sie sich?');
 assert.equal(result.nodes.find(n=>n.id==='other').dataTranslations,undefined);
 assert.deepEqual(tree,snapshot);
 const stale=await parse(new File([JSON.stringify({rows:[{path,dataTranslations:JSON.stringify([{source:'nonexistent',values:{de:'falsch'}}])}]})],'bad.json'));
 assert.throws(()=>plan(stale.parsed));
 const missing=await parse(new File([JSON.stringify({rows:[{path:'missing › X',dataTranslations:translation}]})],'missing.json'));
 assert.throws(()=>plan(missing.parsed));
 const missingGeneric=await parse(new File([JSON.stringify({rows:[{path:'القسم › Missing',description:'new'}]})],'missing.json'));assert.throws(()=>plan(missingGeneric.parsed));
});
test('flat CSV/TSV/TXT path rows can correct quiz text without replacing grading or slots',async()=>{
 for(const [name,text] of [['data.csv',`path,quizPrompt,quizOptions\n${path},Corrected,"[""Stop"",""أتابع""]"`],['data.tsv',`path\tquizPrompt\tquizOptions\n${path}\tCorrected\t"[""Stop"",""أتابع""]"`],['data.txt',`path\tquizPrompt\tquizOptions\n${path}\tCorrected\t"[""Stop"",""أتابع""]"`]]){
   const {source,parsed}=await parse(new File([text],name));assert(source.matchedPathUpdate);
   const q=plan(parsed).nodes.find(n=>n.id==='q');
   assert.equal(q.quiz.prompt,'Corrected');assert.deepEqual(q.quiz.choices,['Stop','أتابع']);
   assert.equal(q.quiz.correct,'0');assert.equal(q.quiz.points,4);assert.equal(q.image,media);
   assert.equal(q.quiz.correctExplanation,quiz.correctExplanation);
 }
 const bad=await parse(new File([JSON.stringify([{path,quizOptions:['أتابع','أقف']}])],'data.json'));
 assert.throws(()=>plan(bad.parsed));
});
test('regular ZIP accepts legacy rows and CSV manifests, preserving translation payload and media filename references',async()=>{
 const json={rows:[{path,dataTranslations:translation,image:'question.pdf'}]};
 for(const [filename,content] of [['data.json',JSON.stringify(json)],['data.csv',`path,image\n${path},question.pdf`]]){
  const archive=await readDataImportZip(new File([zipSync({[filename]:strToU8(content),'question.pdf':strToU8('%PDF-question')})],'tree.zip'));
  const source=await readImportSource(archive.manifest,'json',defaultImportSettings);source.archiveMedia=archive.media;
  const parsed=previewImport(source,{...defaultImportSettings,mapping:detectMapping(source.columns)},[],true);
  const q=plan(parsed).nodes.find(n=>n.id==='q');
  assert(Object.hasOwn(archive.media,q.image));assert.deepEqual(q.quiz,quiz);
  if(filename.endsWith('.json'))assert.equal(q.dataTranslations.find(r=>r.source===quiz.prompt).values.en,'How do you react?');
 }
});
test('normal import workflow opens reviewed file as merge at tree root, even from a nested scope',async()=>{
 let flow,ui;const commits=[],errors=[],dialogs=[];
 const Probe=()=>{flow=useImportWorkflow({tree,scope:'a',definitions:[],owned:true,dirty:false,busy:false,language:'ar',newTreeType:'quiz',
 isCurrentTree:t=>t===tree,protect:()=>true,run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},requestLeave:fn=>void fn(),openImportDialog:name=>dialogs.push(name),closeImportDialog:()=>dialogs.push('closed'),
 applyInsertion:insertion=>{commits.push(insertion);return true;},refreshLibrary:async()=>{},openImportedTree:async()=>{},refreshManagement:async()=>{},setNotice(){}});return null;};
 try{
  await act(()=>{ui=create(h(TransientSettings,{owner:'owner'},h(Probe)));});
  await act(()=>flow.start(true));assert.equal(flow.importParent,'a');
  const file=new File([JSON.stringify({rows:[{path,dataTranslations:translation}]})],'reviewed.json');
  await act(()=>flow.selectFile(file));
  assert.equal(flow.importMode,'merge');assert.equal(flow.importParent,'');assert.equal(dialogs.at(-1),'importPreview');
  assert.equal(flow.importPlan.find(row=>row.path===path).action,'update');assert.equal(commits.length,0);
  await act(()=>flow.confirmImport());assert.equal(commits.length,1);assert.deepEqual(commits[0].nodes.find(n=>n.id==='q').quiz,quiz);assert.equal(errors.length,0);
  await act(()=>flow.start(false));await act(()=>flow.selectFile(file));
  assert.equal(flow.importTarget,'current');assert.equal(flow.importMode,'merge');assert.equal(flow.importParent,'');
 }finally{if(ui)await act(()=>ui.unmount());}
});
test('the actual Import dialog contains path table and path-named media as source types in all three languages; no standalone operation catalog remains',async()=>{
 for(const lang of ['ar','de','en']){
  let ui,format,mode;const $tr=(s,...args)=>{const entry=Object.values(catalog).find(v=>v.ar===s);return args.reduce((str,x,i)=>str.replace('{'+i+'}',String(x)),entry?.[lang]??s);};
  function Probe(){const [f,setF]=React.useState('auto'),[m,setM]=React.useState('add');format=f;mode=m;
    const value={modal:'import',tree,owned:true,canEdit:true,busy:false,$tr,definitions:[],types:[],newTree:{type:'quiz'},setNewTree(){},typeName:x=>x.name,importFlow:{importTarget:'current',importMode:m,setImportMode:setM,importFormat:f,setImportFormat:setF,importParent:'',setImportParent(){},importPosition:0,setImportPosition(){},importNodes:null,importSettings:defaultImportSettings,setImportSettings(){},importSource:null,importText:'',setImportText(){},selectFile(){},fileRef:{current:null}},setError(){},setModal(){},commit(){return true;},run:async fn=>{await fn();return true;}};
    return h(WorkspaceContext.Provider,{value},h(ImportDialog));
  }
  await act(()=>{ui=create(h(Probe));});
  const menus=()=>ui.root.findAllByType(FieldMenu);
  const sourceMenu=()=>menus().find(menu=>optionsOf(menu).includes('pathFiles'));
  assert.ok(sourceMenu());assert.ok(optionsOf(sourceMenu()).includes('csv'));assert.ok(optionsOf(sourceMenu()).includes('pathTable'));const labels=React.Children.toArray(sourceMenu().props.children).flatMap(option=>option.type===React.Fragment?React.Children.toArray(option.props.children):[option]);assert(labels.some(option=>option.props?.value==='pathFiles'&&option.props.children===catalog.importPathFiles[lang]));assert(labels.some(option=>option.props?.value==='pathTable'&&option.props.children===catalog.importPathTable[lang]));
  await act(()=>sourceMenu().props.onValueChange('pathFiles'));assert.equal(format,'pathFiles');assert.equal(mode,'merge');
  assert.equal(ui.root.findAllByType('input').filter(i=>i.props.type==='file'&&i.props.multiple).length,1);
  assert(!menus().some(menu=>optionsOf(menu).includes('add')),'source type uses same merge/replace selector, no add for existing path assignment');
  await act(()=>sourceMenu().props.onValueChange('pathTable'));assert.equal(format,'pathTable');assert.equal(ui.root.findAllByType('textarea').length,1);
  await act(()=>ui.unmount());
 }
 const {tree:interfaces}=makeSystemTree("interface",s=>s,defaultManagementConfig(),{},true);
 assert(!interfaces.nodes.some(node=>node.id==='dialog-bulk-images'||node.id==='tree-actions-bulk-images'));
 assert.equal(interfaces.nodes.find(node=>node.id==='import-path-files')?.parentId,'dialog-import');
 assert.equal(interfaces.nodes.find(node=>node.id==='import-path-table')?.parentId,'dialog-import');
});

test('preview counts changed explicit targets rather than path ancestors',async()=>{
 const {source,parsed}=await parse(new File([JSON.stringify({rows:[{path,dataTranslations:translation}]})],'reviewed.json'));
 const planned=plan(parsed);
 const tr=(s,...args)=>args.reduce((v,arg,index)=>v.replace('{'+index+'}',String(arg)),catalog[Object.keys(catalog).find(key=>catalog[key].ar===s)]?.en??s);
 const value={modal:'importPreview',tree,$tr:tr,busy:false,definitions:[],importFlow:{importTarget:'current',importMode:'merge',setImportMode(){},importParent:'',importPosition:0,setImportParent(){},setImportPosition(){},
 importSource:source,importNodes:parsed.nodes,importDefinitions:parsed.definitions,importPlan:planned.plan,importName:'reviewed',importSettings:defaultImportSettings,setImportSettings(){},refreshPreview(){},confirmImport(){}}};
 let ui;await act(()=>{ui=create(h(WorkspaceContext.Provider,{value},h(ImportPreviewDialog)));});
 assert(ui.root.findAllByProps({role:'status'}).some(node=>node.children.join('')==='Nodes to update: 1 of 1'));
 assert.equal(ui.root.findAllByProps({className:'import-preview'}).filter(x=>x.props['aria-label']).length,1);
 await act(()=>ui.unmount());
});

test('native shared media retains original bytes and uses the existing confirmed import pipeline',async()=>{
 const {incomingNativeFiles,sharedFileForImport}=await import('../src/features/import/native-share.ts');
 const {prepareImport}=await import('../src/features/import/prepare-import.ts');
 const id=crypto.randomUUID(), png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
 const meta={id,name:'photo.png',mime:'image/png',size:png.length};
 assert.deepEqual(incomingNativeFiles([meta,{...meta,id:'content://unknown'},{...meta,id:crypto.randomUUID(),name:'../secret'},{...meta,id:crypto.randomUUID(),size:33*1024*1024}]),[meta]);
 const priorFetch=globalThis.fetch;let uploads=0;
 globalThis.fetch=async (url,options)=>{
  assert.equal(url,'/api/media');uploads++;const file=options.body.get('file');assert.equal(file.name,'photo.png');assert.deepEqual(new Uint8Array(await file.arrayBuffer()),png);
  return new Response(JSON.stringify({url:media}),{status:200});
 };
 try {
  const prepared=await sharedFileForImport(new File([png],meta.name,{type:meta.mime}));
  assert.equal(prepared.title,'photo');assert.equal(prepared.format,'zip');
  const archive=await readDataImportZip(prepared.file), source=await readImportSource(archive.manifest,'json',defaultImportSettings);
  source.archiveMedia=archive.media;
  const result=previewImport(source,{...defaultImportSettings,mapping:detectMapping(source.columns)});
  assert.equal(result.nodes[0].name,'photo');assert(Object.hasOwn(archive.media,result.nodes[0].image));assert.equal(uploads,0);
  const committed=await prepareImport({previewNodes:result.nodes,definitions:result.definitions,destination:null,automaticTranslation:false,images:{},uploaded:{},archiveMedia:archive.media});
  assert.equal(uploads,1);assert.equal(committed.nodes[0].image,media);
  const text=new File(['Hello'],'data.txt',{type:'text/plain'});
  assert.equal((await sharedFileForImport(text)).file,text);
  const explicit=await sharedFileForImport(new File(['Hello'],'unusual.extension'),'txt');assert.equal(explicit.format,'txt');
  const explicitOCR=await sharedFileForImport(new File([png],meta.name,{type:meta.mime}),'image');assert.equal(explicitOCR.format,'image');
  await assert.rejects(sharedFileForImport(new File(['not supported'],'payload.exe',{type:'application/octet-stream'})));
 } finally {globalThis.fetch=priorFetch;}
});

test('native sharing opens the normal import dialog without fetching; a shared file is read only on preview',async()=>{
 let flow,ui;const dialogs=[],errors=[];let reads=0,fetches=0;
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
 const metadata={id:crypto.randomUUID(),name:'shared.png',mime:'image/png',size:png.length};
 const priorWindow=globalThis.window,priorFetch=globalThis.fetch;
 globalThis.window={...globalThis.window,aghsanReadSharedFile:async m=>{assert.deepEqual(m,metadata);reads++;return new File([png],m.name,{type:m.mime});}};
 globalThis.fetch=async()=>{fetches++;throw Error('unexpected network');};
 const Probe=()=>{flow=useImportWorkflow({tree:null,scope:null,definitions:[],owned:false,dirty:false,busy:false,language:'ar',newTreeType:'content',isCurrentTree:()=>true,protect:()=>true,run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},requestLeave:fn=>void fn(),openImportDialog:name=>dialogs.push(name),closeImportDialog:()=>dialogs.push('closed'),applyInsertion:()=>{throw Error('unexpected commit');},refreshLibrary:async()=>{},openImportedTree:async()=>{},refreshManagement:async()=>{},setNotice(){}});return h(WorkspaceContext.Provider,{value:{modal:"import",tree:null,$tr:s=>s,busy:false,newTree:{type:"content"},setNewTree(){},types:[],typeName:d=>d.name,importFlow:flow}},h(ImportDialog));};
 try{
  await act(()=>{ui=create(h(TransientSettings,{owner:'owner'},h(Probe)));});
  await act(()=>flow.start(false,'Plain text'));assert.equal(flow.importFormat,'txt');assert.equal(flow.importText,'Plain text');assert.equal(dialogs.at(-1),'import');
  await act(()=>flow.start(false,'https://example.com'));assert.equal(flow.importFormat,'externalLinks');
  await act(()=>flow.start(false,undefined,metadata));assert.equal(flow.importFormat,'auto');assert.deepEqual(flow.sharedFile,metadata);assert.equal(reads,0);assert.equal(fetches,0);
  const button=ui.root.findAllByType("button").find(node=>node.children.includes(m.sharedFilePreview));assert(button,"visible shared-file preview action");
  await act(()=>button.props.onClick());assert.equal(reads,1);assert.equal(fetches,0);assert.equal(dialogs.at(-1),'importPreview');assert.equal(flow.importNodes[0].name,'shared');assert.equal(flow.importImageCount,1);assert.equal(flow.importName,'shared');assert.equal(errors.length,0);
  await act(()=>flow.clearAccountImport());
  assert.equal(flow.importNodes,null);assert.equal(flow.importSource,null);assert.equal(flow.sharedFile,null);assert.equal(flow.importName,'');assert.equal(flow.importImageCount,0);
  await act(()=>flow.start(false,'private-old-account-text'));assert.equal(flow.importText,'private-old-account-text');
  await act(()=>flow.clearAccountImport());await act(()=>flow.start(false));assert.equal(flow.importText,'');
  let finishRead;globalThis.window.aghsanReadSharedFile=()=>new Promise(resolve=>{finishRead=resolve;});
  await act(()=>flow.start(false,undefined,metadata));
  let pending;await act(()=>{pending=flow.previewSharedFile();});
  await act(()=>flow.clearAccountImport());const opened=dialogs.length;
  await act(async()=>{finishRead(new File([png],metadata.name,{type:metadata.mime}));await pending;});
  assert.equal(dialogs.length,opened,'an old account read cannot open a preview after reset');
  assert.equal(flow.importNodes,null);assert.equal(flow.sharedFile,null);assert.equal(fetches,0);

 } finally {if(ui)await act(()=>ui.unmount());globalThis.window=priorWindow;globalThis.fetch=priorFetch;}
});

test('native media batches route mixed documents separately, preserve selected bytes and enforce limits before upload',async()=>{
 const {nextNativeShareFiles,sharedMediaSelections,sharedMediaBatchForImport,maxSharedBytes}=await import('../src/features/import/native-share.ts');
 const {prepareImport}=await import('../src/features/import/prepare-import.ts');
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
 const pdf=new TextEncoder().encode('%PDF-second');
 const meta=(name,mime,size)=>({id:crypto.randomUUID(),name,mime,size});
 const first=meta('photo.png','application/octet-stream',png.length), second=meta('photo.png','image/png',png.length), document=meta('document.pdf','application/pdf',pdf.length), csv=meta('data.csv','text/csv',12);
 const queue=[first,csv,second,document];
 assert.deepEqual(nextNativeShareFiles(queue),[first,second,document]);
 assert.deepEqual(nextNativeShareFiles([csv,first]),[csv]);
 const rows=sharedMediaSelections(nextNativeShareFiles(queue));
 assert.deepEqual(rows.map(row=>row.title),['photo','photo (2)','document']);
 rows[0].title='Renamed photo';rows[1].selected=false;
 const reads=[],uploads=[];
 const reader=async file=>{reads.push(file.id);return new File([file.id===document.id?pdf:png],file.name,{type:file.mime});};
 const priorFetch=globalThis.fetch;
 globalThis.fetch=async (url,options)=>{
  assert.equal(url,'/api/media');const file=options.body.get('file');uploads.push({name:file.name,mime:file.type,bytes:new Uint8Array(await file.arrayBuffer())});
  return new Response(JSON.stringify({url:'/api/media?id='+crypto.randomUUID()}),{status:200});
 };
 try {
  const prepared=await sharedMediaBatchForImport(rows,reader);
  assert.deepEqual(reads,[first.id,document.id]);assert.equal(uploads.length,0);
  const source=await readImportSource(prepared.file,'json',defaultImportSettings);source.archiveMedia=prepared.archiveMedia;
  const result=previewImport(source,{...defaultImportSettings,mapping:detectMapping(source.columns)});
  assert.deepEqual(result.nodes.map(n=>n.name),['Renamed photo','document']);
  assert.equal(Object.keys(prepared.archiveMedia).length,2);
  const saved=await prepareImport({previewNodes:result.nodes,definitions:result.definitions,destination:null,automaticTranslation:false,images:{},uploaded:{},archiveMedia:prepared.archiveMedia});
  assert.equal(saved.nodes.length,2);assert.deepEqual(uploads,[{name:first.name,mime:'image/png',bytes:png},{name:document.name,mime:'application/pdf',bytes:pdf}]);
  const tooLarge=sharedMediaSelections([meta('x.png','image/png',maxSharedBytes/2+1)]);
  const neverRead=async()=>assert.fail('rejected batch must not read bytes');
  await assert.rejects(sharedMediaBatchForImport(tooLarge,neverRead),new RegExp(m.sharedFileMediaLimit));
  const tooMany=sharedMediaSelections(Array.from({length:9},(_,i)=>meta(i+'.png','image/png',1)));
  await assert.rejects(sharedMediaBatchForImport(tooMany,neverRead),new RegExp(m.sharedFileReadError));
  const tooMuch=sharedMediaSelections([meta('a.png','image/png',maxSharedBytes/2),meta('b.png','image/png',maxSharedBytes/2),meta('c.png','image/png',1)]);
  await assert.rejects(sharedMediaBatchForImport(tooMuch,neverRead),new RegExp(m.sharedFileReadError));
  const duplicate=sharedMediaSelections([first,second]);duplicate[1].title=' PHOTO ';
  await assert.rejects(sharedMediaBatchForImport(duplicate,neverRead),new RegExp(m.sharedMediaNamesInvalid));
  const invalid=sharedMediaSelections([meta('bad.png','image/png',3)]);
  await assert.rejects(sharedMediaBatchForImport(invalid,async f=>new File(['bad'],f.name,{type:f.mime})),new RegExp(m.sharedMediaUnsupported));
  await assert.rejects(sharedMediaBatchForImport(rows,async f=>new File(['wrong'],f.name)),new RegExp(m.sharedFileReadError));
  assert.equal(uploads.length,2,'rejected previews never upload');
 } finally {globalThis.fetch=priorFetch;}
});

test('shared Android images appear together in the actual import dialog; skip and rename before one confirmed insertion',async()=>{
 let flow,ui;const dialogs=[],commits=[],errors=[],reads=[],uploads=[];
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
 const files=['one.png','two.png','three.png'].map(name=>({id:crypto.randomUUID(),name,mime:'image/png',size:png.length}));
 const priorWindow=globalThis.window,priorFetch=globalThis.fetch;
 globalThis.window={...globalThis.window,aghsanReadSharedFile:async f=>{reads.push(f.id);return new File([png],f.name,{type:f.mime});}};
 globalThis.fetch=async (url,options)=>{assert.equal(url,'/api/media');const file=options.body.get('file');uploads.push(file.name);assert.deepEqual(new Uint8Array(await file.arrayBuffer()),png);return new Response(JSON.stringify({url:'/api/media?id='+crypto.randomUUID()}),{status:200});};
 function Probe(){const [modal,setModal]=React.useState('');flow=useImportWorkflow({tree,scope:'a',definitions:[],owned:true,dirty:false,busy:false,language:'ar',newTreeType:'quiz',isCurrentTree:t=>t===tree,protect:()=>true,run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},requestLeave:fn=>void fn(),openImportDialog:name=>{dialogs.push(name);setModal(name);},closeImportDialog:()=>{dialogs.push('closed');setModal('');},applyInsertion:(insertion,parent)=>{commits.push({insertion,parent});return true;},refreshLibrary:async()=>{},openImportedTree:async()=>{},refreshManagement:async()=>{},setNotice(){}});return h(WorkspaceContext.Provider,{value:{modal,tree,$tr:s=>s,busy:false,owned:true,types:[],newTree:{type:'quiz'},setNewTree(){},typeName:x=>x.name,importFlow:flow}},modal==='import'?h(ImportDialog):modal==='importPreview'?h(ImportPreviewDialog):null);}
 try {
  await act(()=>{ui=create(h(TransientSettings,{owner:'owner'},h(Probe)));});
  await act(()=>flow.start(true,undefined,files));assert.equal(flow.sharedBatch.length,3);assert.equal(flow.sharedFile,null);assert.deepEqual(reads,[]);assert.deepEqual(uploads,[]);
  const include=ui.root.findAllByType('input').filter(i=>i.props.type==='checkbox'&&i.props['aria-label']?.startsWith(m.sharedMediaInclude));assert.equal(include.length,3);
  await act(()=>include[1].props.onChange({target:{checked:false}}));
  const title=ui.root.findAllByType('input').find(i=>i.props['aria-label']===m.name+': '+files[0].name);assert(title);await act(()=>title.props.onChange({target:{value:'My image'}}));
  const preview=ui.root.findAllByType('button').find(node=>node.children.includes(m.sharedMediaPreview));assert(preview);await act(async()=>preview.props.onClick());
  assert.equal(dialogs.at(-1),'importPreview');assert.deepEqual(reads,[files[0].id,files[2].id]);assert.deepEqual(uploads,[]);assert.equal(commits.length,0);assert.deepEqual(flow.importNodes.map(n=>n.name),['My image','three']);assert.equal(flow.importImageCount,2);
  assert.equal(ui.root.findAllByProps({className:'import-preview-media-row'}).length,2);
  const confirm=ui.root.findAllByType('button').find(node=>node.children.includes(m.insertIntoTree));assert(confirm);assert.equal(confirm.props.disabled,false);await act(async()=>confirm.props.onClick());
  assert.deepEqual(uploads,[files[0].name,files[2].name]);assert.equal(commits.length,1);assert.equal(commits[0].parent,'a');assert.equal(commits[0].insertion.nodes.filter(n=>['My image','three'].includes(n.name)).length,2);assert.equal(dialogs.at(-1),'closed');assert.equal(errors.length,0);
 } finally {if(ui)await act(()=>ui.unmount());globalThis.window=priorWindow;globalThis.fetch=priorFetch;}
});


test('native share permits first-login preview but never crosses an authenticated account boundary', async()=>{
 const {nativeShareCrossedAccount}=await import('../src/features/import/native-share.ts');
 assert.equal(nativeShareCrossedAccount(null,null),false);
 assert.equal(nativeShareCrossedAccount(null,'account-A'),false);
 assert.equal(nativeShareCrossedAccount('account-A','account-A'),false);
 assert.equal(nativeShareCrossedAccount('account-A',null),true);
 assert.equal(nativeShareCrossedAccount('account-A','account-B'),true);
});

test('complete stored image path ZIP: 2,240 exact targets, bounded slices, no generic limit change',async()=>{
 const {readDataImportZip}=await import('../src/features/import/data-import-zip.ts');
 const {imagePathFormat,planImagePathArchive}=await import('../src/features/import/image-path-archive.ts');
 const {planMatchedImport}=await import('../src/features/import/import-match.ts');
 const {prepareImport}=await import('../src/features/import/prepare-import.ts');
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
 const entries={},rows=[],nodes=[n('category',null,'Category › original','category')];
 nodes[0].description='Preserve me';nodes[0].image='/api/media?id='+crypto.randomUUID();
 for(let i=0;i<2239;i++)nodes.push({...n('id-'+i,'category','Word '+i),description:'description '+i,order:i});
 for(const [i,node] of nodes.entries()){
  const image='images/Category/word-'+i+'.png';entries[image]=png;
  rows.push({path:node.parentId?['Category › original',node.name]:[node.name],image:'file:'+image});
 }
 const payload={format:imagePathFormat,rows};
 const zip=new File([zipSync({'manifest.json':strToU8(JSON.stringify(payload)),...entries},{level:0})],'all-images.zip',{type:'application/zip'});
 let largestSlice=0;const actualSlice=zip.slice.bind(zip);zip.slice=(start,end,type)=>{largestSlice=Math.max(largestSlice,end-start);return actualSlice(start,end,type);};
 zip.arrayBuffer=()=>{throw Error('must not materialize full archive');};
 const archive=await readDataImportZip(zip);
 assert.equal(archive.imagePathRows.length,2240);assert.equal(Object.keys(archive.media).length,2240);assert(largestSlice<1024*1024);
 const sourceTree={...tree,id:'words',nodes,propertyDefinitions:[]};
 const plan=planImagePathArchive(sourceTree,archive.imagePathRows,archive.media);
 assert.equal(plan.nodes.length,nodes.length);assert.equal(plan.plan.length,2240);assert(plan.plan.every(row=>row.action==='update'));
 assert.deepEqual(plan.nodes.map(({image,...rest})=>rest),nodes.map(({image,...rest})=>rest));
 assert.throws(()=>planMatchedImport(sourceTree,nodes,[],null,{},'merge'));
 const generic=new File([zipSync({'manifest.json':strToU8(JSON.stringify({rows})),...entries},{level:0})],'generic.zip');await assert.rejects(readDataImportZip(generic));
 const oldFetch=globalThis.fetch;let uploads=0;
 globalThis.fetch=async(path,options)=>{assert.equal(path,'/api/media');assert.equal(options.body.get('file').type,'image/png');uploads++;return new Response(JSON.stringify({url:'/api/media?id='+crypto.randomUUID()}));};
 try{
  const prepared=await prepareImport({previewNodes:plan.previewNodes,definitions:plan.propertyDefinitions,destination:{tree:sourceTree,parent:null,position:0,assertCurrent(){}},automaticTranslation:false,images:{},uploaded:{},mode:'merge',plannedInsertion:plan,archiveMedia:archive.media});
  assert.equal(uploads,2240);assert.equal(prepared.kind,'insertion');assert.deepEqual(prepared.insertion.nodes.map(({image,...rest})=>rest),nodes.map(({image,...rest})=>rest));
 }finally{globalThis.fetch=oldFetch;}
});

test('stored image path ZIP fails closed on malformed paths, unmatched nodes and corrupt or nonimage bytes',async()=>{
 const {readDataImportZip}=await import('../src/features/import/data-import-zip.ts');
 const {imagePathFormat,planImagePathArchive}=await import('../src/features/import/image-path-archive.ts');
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
 const name='images/r.png',row={path:['القسم','سؤال 1'],image:'file:'+name};
 const file=(rows,entries={[name]:png},level=0)=>new File([zipSync({'manifest.json':strToU8(JSON.stringify({format:imagePathFormat,rows})),...entries},{level})],'images.zip');
 const valid=await readDataImportZip(file([row]));assert.equal(planImagePathArchive(tree,valid.imagePathRows,valid.media).nodes.length,tree.nodes.length);
 const missing=await readDataImportZip(file([{...row,path:['Wrong','سؤال 1']}]));assert.throws(()=>planImagePathArchive(tree,missing.imagePathRows,missing.media));
 const shortcut={...tree,nodes:[...tree.nodes,{...n('dup','a','سؤال 1'),order:999}]};assert.throws(()=>planImagePathArchive(shortcut,valid.imagePathRows,valid.media));
 await assert.rejects(readDataImportZip(file([row,row])));await assert.rejects(readDataImportZip(file([{...row,description:'forbidden'}])));
 await assert.rejects(readDataImportZip(file([row],{[name]:png,'images/unreferenced.png':png})));
 await assert.rejects(readDataImportZip(file([row],{})));
 await assert.rejects(readDataImportZip(file([{...row,image:'file:images/../r.png'}],{'images/../r.png':png})));
 await assert.rejects(readDataImportZip(file([row],{[name]:strToU8('not image')})));
 await assert.rejects(readDataImportZip(file([row],{[name]:png},6)));
 const bytes=new Uint8Array(await file([row]).arrayBuffer());const sequence=png.slice(0,8);const at=bytes.findIndex((_,i)=>sequence.every((x,j)=>bytes[i+j]===x));assert(at>0);bytes[at+10]^=1;
 await assert.rejects(readDataImportZip(new File([bytes],'corrupt.zip')));
});

test('actual import dialog previews stored image paths in merge only and adopts all results after confirmation',async()=>{
 const {imagePathFormat}=await import('../src/features/import/image-path-archive.ts');
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
 const manifest=(rows)=>new File([zipSync({'manifest.json':strToU8(JSON.stringify({format:imagePathFormat,rows})),...Object.fromEntries(rows.map(row=>[row.image.slice(5),png]))},{level:0})],'images.zip');
 let flow,ui;const commits=[],errors=[],dialogs=[];let uploads=0,failSecond=true;
 function Probe(){const [modal,setModal]=React.useState('');flow=useImportWorkflow({tree,scope:'a',definitions:[],owned:true,dirty:false,busy:false,language:'ar',newTreeType:'quiz',isCurrentTree:t=>t===tree,protect:()=>true,run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},requestLeave:fn=>void fn(),openImportDialog:name=>{dialogs.push(name);setModal(name);},closeImportDialog:()=>setModal(''),applyInsertion:(insertion,parent)=>{commits.push({insertion,parent});return true;},refreshLibrary:async()=>{},openImportedTree:async()=>{},refreshManagement:async()=>{},setNotice(){}});return h(WorkspaceContext.Provider,{value:{modal,tree,$tr:s=>s,busy:false,owned:true,types:[],newTree:{type:'quiz'},setNewTree(){},typeName:x=>x.name,importFlow:flow}},modal==='import'?h(ImportDialog):modal==='importPreview'?h(ImportPreviewDialog):null);}
 const priorFetch=globalThis.fetch;globalThis.fetch=async(path)=>{assert.equal(path,'/api/media');uploads++;if(uploads===2&&failSecond)return new Response(JSON.stringify({error:'test upload failure'}),{status:500});return new Response(JSON.stringify({url:'/api/media?id='+crypto.randomUUID()}));};
 try{
  await act(()=>{ui=create(h(TransientSettings,{owner:'owner'},h(Probe)));});
  await act(()=>flow.start(true));await act(()=>flow.selectFile(manifest([{path:['القسم','سؤال 1'],image:'file:images/a.png'},{path:['Other','سؤال 1'],image:'file:images/b.png'}])));
  assert.equal(errors.length,0);assert.equal(dialogs.at(-1),'importPreview');assert.equal(flow.importTarget,'current');assert.equal(flow.importMode,'merge');assert.equal(flow.importParent,'');assert.equal(flow.importPlan.length,2);assert.equal(uploads,0);
  const button=ui.root.findAllByType('button').find(node=>node.children.includes(m.applicationSettingsMerge));assert(button&&!button.props.disabled);assert.equal(ui.root.findAllByType(FieldMenu).length,0);
  await act(()=>button.props.onClick());assert.equal(uploads,2);assert.equal(commits.length,0);assert.equal(errors.length,1);
  failSecond=false;await act(()=>flow.confirmImport());assert.equal(uploads,3,"retry reuses successfully uploaded first image");assert.equal(commits.length,1);assert.equal(commits[0].parent,null);assert.equal(commits[0].insertion.nodes.length,tree.nodes.length);assert.equal(commits[0].insertion.nodes.find(n=>n.id==='q').quiz.prompt,quiz.prompt);
  await act(()=>flow.start(true));await act(()=>flow.selectFile(manifest([{path:['Missing'],image:'file:images/c.png'}])));assert.equal(errors.length,2);assert.equal(uploads,3);assert.equal(commits.length,1);assert.equal(ui.root.findAllByType('button').find(node=>node.children.includes(m.applicationSettingsMerge))?.props.disabled,true);
 }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=priorFetch;}
});
