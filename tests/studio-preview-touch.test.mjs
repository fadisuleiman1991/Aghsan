import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {WorkspaceContext} from '../src/workspace/context.tsx';
import MediaPreview from '../src/features/tree-editor/components/cards/MediaPreview.tsx';
import CodeFileDialog from '../src/features/app-management/CodeFileDialog.tsx';
import {defaultStudioFace,swapStudioAction} from '../src/domain/trees/card-faces.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement, wait=ms=>new Promise(r=>setTimeout(r,ms));
const mockNativeDialog = ()=>({
 open:false,showModal(){this.open=true;},close(){this.open=false;},
 contains(){return false;},querySelector(){return null;},
 getBoundingClientRect(){return {x:30,y:30,right:270,bottom:400};},
});
const context={tree:{id:'probe'},user:{id:'probe'},$tr:v=>v,canEdit:true};
const touch=(timeStamp,x=10)=>({pointerType:'touch',pointerId:1,isPrimary:true,button:0,clientX:x,clientY:20,timeStamp});
const click=(target,currentTarget,detail=1,x=5,y=5)=>({
 target,currentTarget,detail,clientX:x,clientY:y,
 defaultPrevented:false,stopped:false,
 preventDefault(){this.defaultPrevented=true;},
 stopPropagation(){this.stopped=true;},
});

test('studio touch preview ignores compatibility click from opener; next deliberate tap closes normally', async()=>{
 const modal=mockNativeDialog(), priorFetch=globalThis.fetch;
 globalThis.fetch=async()=>new Response(new Uint8Array([0,1,2]),{headers:{'content-type':'image/webp'}});
 let ui,activated=0,flipped=0;
 const draw=settings=>h(WorkspaceContext.Provider,{value:context},
    h(MediaPreview,{src:'/examples/day-trip-v1/train.webp',label:'Railway',studio:{settings,activate(){activated++;},flip(){flipped++;}}}));
 const options={createNodeMock:e=>e.type==='dialog'?modal:null};
 const surface=()=>ui.root.findByProps({className:'studio-card-surface'});
 const dialog=()=>ui.root.findAllByType('dialog')[0];
 const tap=(timeStamp,compat=true)=>{
   const point=touch(timeStamp);
   surface().props.onPointerDown(point);
   surface().props.onPointerUp(point);
   if(compat)surface().props.onClick(click({},{}));
 };
 const loaded=async()=>{
   for(let i=0;i<20&&!dialog();i++)await act(()=>wait(20));
   assert.ok(dialog(),'actual lazy CodeFileDialog mounted');
   assert.equal(modal.open,true);
 };
 const dispatch=(event)=>{
   let d=dialog();d.props.onClickCapture?.(event);
   if(!event.stopped)d.props.onClick(event);
 };
 try{
   await act(()=>{ui=create(draw({...defaultStudioFace,enabled:true}),options);});
   await act(()=>{tap(1000);tap(1150,false);});
   await loaded();
   assert.equal(activated,1);assert.equal(flipped,0);
   // WebView redirects the second compatibility click onto the new backdrop.
   const ghost=click(modal,modal,0);
   await act(()=>dispatch(ghost));
   assert(ghost.defaultPrevented&&ghost.stopped);
   assert.equal(modal.open,true,'the release that opened the preview cannot immediately close it');
   // Capture admits deliberate interaction; the modal consumes bubbling
   // gestures but never prevents native scrolling, selection or controls.
   const canvasTarget={closest:selector=>selector==='dialog[open]'?{tagName:'DIALOG'}:null};
   for(const name of ['onPointerDown','onPointerMove','onPointerUp','onPointerCancel',
     'onTouchStart','onTouchMove','onTouchEnd','onTouchCancel','onDoubleClick','onDragStart','onDragOver','onDragEnd','onDrop','onKeyDown','onKeyUp']){
     const event=click(canvasTarget,modal);
     await act(()=>dialog().props[name](event));
     assert.equal(event.stopped,true,name+' is isolated from the card');
     assert.equal(event.defaultPrevented,false,name+' still works in the viewer');
   }
   // The same defense prevents a click-through onto an actionable preview child.
   const ghostClose=click({},modal);
   await act(()=>dispatch(ghostClose));
   assert(ghostClose.defaultPrevented&&ghostClose.stopped);
   // A real user tap can dismiss it immediately, no timing threshold.
   const next=click(modal,modal);
   await act(()=>{dialog().props.onPointerDownCapture(touch(1300));dispatch(next);});
   assert.equal(modal.open,false);assert.equal(dialog(),undefined);
   // Single-tap default flip is unaffected; drag/movement must not open.
   await act(async()=>{tap(2000);await wait(320);});assert.equal(flipped,1);
   await act(async()=>{const p=touch(2600);surface().props.onPointerDown(p);surface().props.onPointerMove(touch(2601,50));surface().props.onPointerUp(p);surface().props.onClick(click({},{}));await wait(320);});
   assert.equal(flipped,1);assert.equal(dialog(),undefined);
   // Swapping tap and double tap still opens on a single gesture.
   await act(()=>ui.update(draw(swapStudioAction({...defaultStudioFace,enabled:true},'double','flip'))));
   await act(async()=>{tap(3000);await wait(320);});
   await loaded();
   // Keyboard close remains available on an untouched preview.
   await act(()=>dialog().findByProps({className:'icon-button dialog-close'}).props.onClick());
   assert.equal(modal.open,false);assert.equal(dialog(),undefined);
 } finally{
   if(ui)await act(()=>ui.unmount());
   globalThis.fetch=priorFetch;
 }
});

test('ordinary attachment previews retain original immediate backdrop dismissal',async()=>{
 const modal=mockNativeDialog(),priorFetch=globalThis.fetch;
 let ui,closed=false;
 try{
  // Use the real ordinary file preview entry point with a PDF response.
  const src='/api/media?id=1debe07e-195d-43bd-81f9-47979433748a';
  globalThis.fetch=async()=>new Response(readFileSync(new URL('./fixtures/text-test.pdf',import.meta.url)),{headers:{'content-type':'application/pdf'}});
  await act(()=>{ui=create(h(WorkspaceContext.Provider,{value:context},
   h(CodeFileDialog,{attachment:{src,name:'Document.pdf',mime:'application/pdf'},onClose:()=>closed=true})),{createNodeMock:e=>e.type==='dialog'?modal:null});});
  const pdfComponent=(await import('../src/features/app-management/PdfAttachmentView.tsx')).default;
  for(let i=0;i<20&&!ui.root.findAllByType(pdfComponent).length;i++)await act(()=>wait(20));
  assert.ok(ui.root.findAllByType(pdfComponent).length,'PDF bytes use the actual PDF viewer');
  const d=ui.root.findByType('dialog'),e=click(modal,modal);
  const bodyClick=click({tagName:'CANVAS'},modal);
  await act(()=>{d.props.onPointerDownCapture(touch(10));d.props.onClickCapture(bodyClick);d.props.onClick(bodyClick);});
  assert.ok(bodyClick.stopped&&!bodyClick.defaultPrevented,'PDF content click is isolated and does not dismiss');
  assert.equal(closed,false);assert.equal(modal.open,true);
  await act(()=>{d.props.onClickCapture(e);if(!e.stopped)d.props.onClick(e);});
  assert.equal(closed,true);assert.equal(modal.open,false);
 }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=priorFetch;}
});

test('desktop studio view opens the file and download retains the original attachment name', async()=>{
 const modal=mockNativeDialog(), priorFetch=globalThis.fetch, priorDocument=globalThis.document;
 const priorTimer=globalThis.setTimeout;
 let ui,entered=0,downloaded=[];
 const filename='original.webp';
 const desktop={enter(){entered++;},favorite:false,favoriteReady:true,toggleFavorite(){}};
 globalThis.fetch=async()=>new Response(new Uint8Array([0,1,2]),{headers:{
   'content-type':'image/webp','content-disposition':'attachment; filename="'+filename+'"'
 }});
 try{
   await act(()=>{ui=create(h(WorkspaceContext.Provider,{value:context},
    h(MediaPreview,{src:'/examples/day-trip-v1/train.webp',label:'Railway',studio:{settings:{...defaultStudioFace,enabled:true},flip(){},desktop}})),
    {createNodeMock:e=>e.type==='dialog'?modal:null});});
   assert.equal(ui.root.findAllByProps({className:'studio-media-title'}).length,0,"title is not shown by default");
   const drawTitle=showTitle=>h(WorkspaceContext.Provider,{value:context},
    h(MediaPreview,{src:'/examples/day-trip-v1/train.webp',label:'Railway',studio:{settings:{...defaultStudioFace,enabled:true,showTitle},flip(){},desktop}}));
   await act(()=>ui.update(drawTitle(true)));
   const titled=ui.root.findByProps({className:'studio-card-surface studio-titled'});
   const title=titled.findByProps({className:'studio-media-title'}), image=titled.findByType('img');
   assert.equal(title.children.join(''),'Railway');
   assert.equal(title.parent,image.parent,"title and original image occupy separate rows of the same surface");
   assert.equal(titled.children[0],title);
   assert.equal(titled.children[1],image);
   await act(()=>ui.update(drawTitle(false)));
   assert.equal(ui.root.findAllByProps({className:'studio-media-title'}).length,0);
   const operation=key=>ui.root.findByProps({'data-studio-operation':key});
   await act(()=>operation('view').props.onClick());
   for(let i=0;i<20&&!ui.root.findAllByType('dialog').length;i++)await act(()=>wait(20));
   assert.equal(modal.open,true);assert.equal(entered,0);
   await act(()=>ui.root.findByProps({className:'icon-button dialog-close'}).props.onClick());
   assert.equal(modal.open,false);
   globalThis.document={body:{appendChild(){}},createElement(){return {remove(){},click(){downloaded.push(this.download);}};}};
   globalThis.setTimeout=(fn,ms,...args)=>ms===20000?0:priorTimer(fn,ms,...args);
   await act(()=>operation('download').props.onClick());
   assert.deepEqual(downloaded,[filename]);assert.equal(entered,0);
 }finally{
   globalThis.fetch=priorFetch;globalThis.document=priorDocument;globalThis.setTimeout=priorTimer;
   if(ui)await act(()=>ui.unmount());
 }
});

test('table images and file properties show compact lazy thumbnails and open the original media on demand', async()=>{
 const modal=mockNativeDialog(), priorFetch=globalThis.fetch;
 const src='/api/media?id=1debe07e-195d-43bd-81f9-47979433748a';
 const calls=[];
 globalThis.fetch=async(url,options)=>{
   calls.push([url,options?.method||'GET']);
   return new Response(new Uint8Array([0,1,2]),{headers:{'content-type':'image/webp'}});
 };
 const {FilePropertyValue}=await import('../src/features/tree-editor/components/fields/FilePropertyInput.tsx');
 let ui;
 const options={createNodeMock:e=>e.type==='dialog'?modal:null};
 const wrap=child=>h(WorkspaceContext.Provider,{value:{...context,tree:{...context.tree,imageAttachments:{[src]:true}}}},child);
 try{
  for(const component of [
   h(MediaPreview,{src,label:'Original',iconOnly:true,compact:true}),
   h(FilePropertyValue,{value:src,label:'Additional image',iconOnly:true,compact:true}),
  ]){
   await act(()=>{ui=create(wrap(component),options);});
   const thumb=ui.root.findByType('img');
   assert.equal(thumb.props.className,'table-media-thumbnail');
   assert.equal(thumb.props.src,src);
   assert.equal(thumb.props.loading,'lazy');
   const icon=ui.root.findByProps({className:'icon-button table-media-icon'});
   assert.equal(icon.props['aria-haspopup'],'dialog');
   await act(()=>thumb.props.onError());
   assert.equal(ui.root.findAllByType('img').length,0,'failed thumbnail falls back to file icon');
   const before=calls.length;
   let stopped=false;
   await act(()=>icon.props.onClick({stopPropagation(){stopped=true;}}));
   for(let i=0;i<20&&!ui.root.findAllByType('dialog').length;i++)await act(()=>wait(20));
   assert.ok(stopped,'preview click does not select or navigate the row');
   assert.equal(modal.open,true);
   assert.ok(calls.slice(before).some(([url,method])=>url===src&&method==='GET'),'dialog requests the original image');
   await act(()=>ui.root.findByProps({className:'icon-button dialog-close'}).props.onClick());
   await act(()=>ui.unmount());ui=null;
  }
  await act(()=>{ui=create(wrap(h(MediaPreview,{src,label:'Card image'})));});
  assert.equal(ui.root.findByType('img').props.src,src,'card preview stays unchanged');
 }finally{
  if(ui)await act(()=>ui.unmount());
  globalThis.fetch=priorFetch;
 }
});

test('studio video uses native playback and isolated controls with separate card operations', async()=>{
 const priorFetch=globalThis.fetch, modal=mockNativeDialog();
 const src='/api/media?id=0debe07e-195d-43bd-81f9-47979433748a';
 let ui,activated=0,flipped=0,entered=0,pauses=0;
 const nativeVideo={pause(){pauses++;}};
 const desktop={enter(){entered++;},favorite:false,favoriteReady:true,toggleFavorite(){}};
 globalThis.fetch=async()=>new Response(new Uint8Array([0,1,2]),{headers:{'content-type':'video/mp4','content-disposition':'attachment; filename="clip.mp4"'}});
 const draw=desktop=>h(WorkspaceContext.Provider,{value:context},
    h(MediaPreview,{src,label:'Clip',studio:{settings:{...defaultStudioFace,enabled:true},
      activate(){activated++;},flip(){flipped++;},desktop}}));
 const operation=key=>ui.root.findByProps({'data-studio-operation':key});
 try{
  await act(()=>{ui=create(draw(undefined),{createNodeMock:e=>e.type==='video'?nativeVideo:e.type==='dialog'?modal:null});});
  for(let i=0;i<20&&!ui.root.findAllByType('video').length;i++)await act(()=>wait(20));
  const player=ui.root.findByType('video');
  assert.equal(player.props.controls,true);
  assert.equal(player.props.playsInline,true);
  assert.equal(player.props.autoPlay,undefined);
  assert.equal(player.props.muted,undefined);
  assert.equal(ui.root.findByProps({className:'studio-card-surface studio-video-surface'}).props.role,undefined,
    'native player is not nested inside a button role');
  for(const name of ['onPointerDown','onPointerUp','onPointerMove','onTouchStart','onTouchEnd','onClick','onDoubleClick','onDragStart','onKeyDown']){
   const event=click({},{});player.props[name](event);
   assert.equal(event.stopped,true,name);
   assert.equal(event.defaultPrevented,false,'native controls keep their default action');
  }
  assert.equal(flipped,0);assert.equal(activated,0);
  await act(()=>operation('flip').props.onClick());assert.equal(flipped,1);assert.equal(activated,1);
  await act(()=>operation('open').props.onClick());
  for(let i=0;i<20&&!ui.root.findAllByType('dialog').length;i++)await act(()=>wait(20));
  assert.equal(modal.open,true);assert.ok(pauses>0,'inline video pauses when full viewer opens');
  await act(()=>ui.root.findByProps({className:'icon-button dialog-close'}).props.onClick());
  await act(()=>ui.update(draw(desktop)));
  await act(()=>operation('open').props.onClick());assert.equal(entered,1);
  for(const key of ['flip','open','view','download','favorite'])assert.ok(operation(key));
 }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=priorFetch;}
});

test('video attachments fill the available width without inheriting image thumbnail sizing',async()=>{
 const priorFetch=globalThis.fetch;
 const src='/api/media?id=2debe07e-195d-43bd-81f9-47979433748a';
 globalThis.fetch=async()=>new Response(null,{headers:{'content-type':'video/mp4'}});
 let ui;
 try{
  for(const className of ['node-image','draft-media-preview','node-image quiz-exam-media']){
   await act(()=>{ui=create(h(WorkspaceContext.Provider,{value:context},
     h(MediaPreview,{src,label:'Clip',className,scopedPlayback:className.includes('quiz')})));});
   for(let i=0;i<20&&!ui.root.findAllByType('video').length;i++)await act(()=>wait(20));
   const media=ui.root.findByType('video');
   const container=ui.root.findAllByType('div').find(el=>el.props.className?.includes('media-video-attachment'));
   assert.ok(container);assert.ok(!container.props.className.split(/\s+/).includes('node-image'));
   assert.ok(!container.props.className.split(/\s+/).includes('draft-media-preview'));
   assert.equal(media.props.controls,true);
   if(className.includes('quiz'))assert.equal(media.props.controlsList,'nofullscreen noremoteplayback');
   await act(()=>ui.unmount());ui=null;
  }
  const CodeAssetPreview=(await import('../src/features/app-management/CodeAssetPreview.tsx')).default;
  const draw=thumbnail=>h(CodeAssetPreview,{file:new Blob(),url:'blob:clip',kind:'video',name:'Clip',t:v=>v,thumbnail});
  await act(()=>{ui=create(draw(false));});
  assert.equal(ui.root.findByType('video').props.controls,true);
  assert.match(ui.root.findByType('video').props.className,/code-video-preview/);
  await act(()=>ui.update(draw(true)));
  assert.equal(ui.root.findByType('video').props.controls,false);
  const css=readFileSync(new URL('../src/features/tree-editor/styles/node-card.scss',import.meta.url),'utf8');
  assert.match(css,/\.media-attachment \.media-video\s*\{[^}]*inline-size: 100%;[^}]*block-size: auto;[^}]*object-fit: contain;/);
  const studioCss=readFileSync(new URL('../src/features/tree-editor/styles/card-layout.scss',import.meta.url),'utf8');
  assert.match(studioCss,/\.studio-card-surface > \.studio-video\s*\{\s*pointer-events: auto;/);
  assert.match(studioCss,/\.studio-media-image\s*\{[^}]*inline-size: 100%;[^}]*block-size: 100%;[^}]*object-fit: contain;/);
  assert.match(studioCss,/\.studio-card-surface\.studio-titled\s*\{[^}]*grid-template: auto minmax\(0, 1fr\) \/ minmax\(0, 1fr\)/);
  assert.match(studioCss,/\.studio-media-title\s*\{[^}]*font-size: 0\.7rem;[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;/);
 }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=priorFetch;}
});
