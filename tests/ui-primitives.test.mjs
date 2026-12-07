import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {act,create} from 'react-test-renderer';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import postcss from 'postcss';
import {workspaceCss} from './helpers/styles.mjs';
import {sourceFiles} from './helpers/source-files.mjs';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
const {default:Dialog}=await import('../src/shared/ui/Dialog.tsx');
const {default:ActionButton}=await import('../src/shared/ui/ActionButton.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let instance,closed=0,shown=0,requested=0;
const dom={open:false,showModal(){shown++;this.open=true},close(){closed++;this.open=false}};
const ref={current:null};
let props={open:true,ref,title:'Title',onCloseRequest:()=>requested++,children:React.createElement('form',null,React.createElement('input',{'aria-label':'Name'}))};
await act(async()=>{instance=create(React.createElement(Dialog,props),{createNodeMock:e=>e.type==='dialog'?dom:null})});
assert.equal(shown,1);assert.equal(ref.current,dom);
const dialog=()=>instance.root.findByType('dialog');
assert.equal(dialog().props['aria-modal'],'true');
assert.equal(dialog().props['aria-labelledby'],instance.root.findByType('h2').props.id);
assert.equal(instance.root.findAllByProps({className:'dialog-body'}).length,1);
function cancel(){const event={target:dom,currentTarget:dom,defaultPrevented:false,preventDefault(){this.defaultPrevented=true}};dialog().props.onCancel(event);assert(event.defaultPrevented)}
await act(async()=>cancel());assert.equal(requested,1);assert.equal(closed,1);
await act(async()=>instance.update(React.createElement(Dialog,{...props,busy:true})));
await act(async()=>cancel());assert.equal(requested,1);assert(instance.root.findByType('button').props.disabled);
await act(async()=>instance.update(React.createElement(Dialog,{...props,dismissible:false})));
await act(async()=>cancel());assert.equal(requested,1);assert.equal(instance.root.findAllByType('button').length,0);
await act(async()=>instance.update(React.createElement(Dialog,{...props,open:false})));assert.equal(closed,1);
await act(async()=>instance.unmount());assert.equal(ref.current,null);
await act(async()=>{instance=create(React.createElement(Dialog,{title:'Nested',ref,children:'Body'}),{createNodeMock:e=>e.type==='dialog'?dom:null})});
assert.equal(shown,1,'imperative dialogs do not open automatically');
await act(async()=>instance.root.findByType('button').props.onClick());assert.equal(closed,2);
await act(async()=>instance.unmount());
const action=renderToStaticMarkup(React.createElement(ActionButton,{disabled:true,'aria-label':'Save',onClick(){},className:'danger'},React.createElement('svg'), 'Save'));
assert(action.includes('type="button"'));assert(action.includes('disabled=""'));assert(action.includes('action-button danger'));
assert(renderToStaticMarkup(React.createElement(ActionButton,{type:'submit'},'Submit')).includes('type="submit"'));
const roots=[postcss.parse(workspaceCss())];const defined=new Set();for(const root of roots)root.walkDecls(d=>{if(d.prop.startsWith('--ui-'))defined.add(d.prop)});
for(const root of roots)root.walkDecls(d=>{for(const m of d.value.matchAll(/var\((--ui-[\w-]+)/g))assert(defined.has(m[1]),'Undefined shared token '+m[1]);});
for(const f of [...sourceFiles('src/workspace'),...sourceFiles('src/features')].filter(f=>f.endsWith('.tsx')))assert(!/<dialog\b/.test(readFileSync(f,'utf8')),'Unshared dialog in '+f);
const styles=readFileSync('src/shared/styles/primitives.css','utf8');assert(styles.includes('.dialog-body'));assert(styles.includes('overflow: auto'));assert(styles.includes('margin: 0'));assert(styles.includes('input[type="checkbox"]'));
console.log('PASS shared UI: controlled/imperative dialog lifecycle, accessible heading, busy and mandatory dismissal protection, ref cleanup, native action semantics, shared tokens resolve, all dialogs use one shell');
let currentTitle;
function ParentReturnProbe(){const [title,setTitle]=React.useState('Child');currentTitle=title;return React.createElement(Dialog,{open:true,title,onCloseRequest:()=>setTitle('Parent')},'Content');}
const beforeReturn=shown;
await act(async()=>{instance=create(React.createElement(ParentReturnProbe),{createNodeMock:e=>e.type==='dialog'?dom:null})});
await act(async()=>instance.root.findByType('button').props.onClick());
assert.equal(currentTitle,'Parent');assert.equal(dom.open,true);assert.equal(shown,beforeReturn+2,'restored parent reopens the controlled native dialog after child close');
await act(async()=>instance.unmount());
console.log('PASS restored parent: controlled native shell reopens after child cancellation');
// Idle dialogs close on the native backdrop by default, but inner blank space does not.
let backdropClosed=0;
const rect={x:100,y:100,right:300,bottom:300};
await act(async()=>{instance=create(React.createElement(Dialog,{open:true,title:'Backdrop test',onCloseRequest(){backdropClosed++},children:'Content'}),{createNodeMock:e=>e.type==='dialog'?{...dom,open:false,getBoundingClientRect:()=>rect}:null})});
const target={getBoundingClientRect:()=>rect};
await act(async()=>instance.root.findByType('dialog').props.onClick({target,currentTarget:target,clientX:50,clientY:50}));assert.equal(backdropClosed,1);
await act(async()=>instance.root.findByType('dialog').props.onClick({target,currentTarget:target,clientX:150,clientY:150}));assert.equal(backdropClosed,1);
await act(async()=>instance.update(React.createElement(Dialog,{open:true,title:'Backdrop test',busy:true,onCloseRequest(){backdropClosed++},children:'Content'})));
await act(async()=>instance.root.findByType('dialog').props.onClick({target,currentTarget:target,clientX:50,clientY:50}));assert.equal(backdropClosed,1);
await act(async()=>instance.unmount());console.log('PASS default backdrop dismissal: outside closes, inside does not, busy remains protected');

// File-picker cancel is distinct from closing its enclosing dialog in the DOM.
const pageEvents=new Map();
const pickerDoc={
  hidden:false,
  activeElement:null,
  addEventListener(type,listener){if(!pageEvents.has(type))pageEvents.set(type,new Set());pageEvents.get(type).add(listener);},
  removeEventListener(type,listener){pageEvents.get(type)?.delete(listener);},
  querySelectorAll(){return [pickerDOM];},
};
const pickerDOM={
  ownerDocument:pickerDoc,isConnected:true,open:false,opened:0,
  showModal(){this.open=true;this.opened++;},
  close(){this.open=false;},
};
const fileInput={matches:selector=>selector.startsWith('input[type="file"]'),closest:()=>pickerDOM};
const hiddenFileInput={matches:fileInput.matches,closest:()=>null};
const documentEvent=(type,target,isTrusted=false,key)=>{
  const e={type,target,isTrusted,key,defaultPrevented:false};
  for(const handler of pageEvents.get(type)||[])handler(e);
};
let pickerDialogCloses=0,pickerCancels=0;
await act(async()=>{
  instance=create(React.createElement(Dialog,{
    open:true,title:'File chooser test',
    onCloseRequest(){pickerDialogCloses++;},
    onCancel(){pickerCancels++;},
  },React.createElement('input',{defaultValue:'already typed','aria-label':'Name'}),React.createElement('input',{type:'file'})),{
    createNodeMock:e=>e.type==='dialog'?pickerDOM:null,
  });
});
const cancelFrom=(target)=>{
  const event={target,currentTarget:pickerDOM,defaultPrevented:false,preventDefault(){this.defaultPrevented=true}};
  dialog().props.onCancel(event);
  return event;
};
await act(async()=>{
  documentEvent('click',fileInput);
  documentEvent('cancel',fileInput);
  assert(!cancelFrom(fileInput).defaultPrevented,'the descendant file event is ignored, not conflated with modal Escape');
});
assert.equal(pickerDOM.open,true);
assert.equal(pickerDialogCloses,0);
assert.equal(pickerCancels,0);
await act(async()=>{
  // The actual import input is outside the dialog DOM and clicked via .click().
  documentEvent('click',hiddenFileInput);
  pickerDOM.close();
  dialog().props.onClose({target:pickerDOM,currentTarget:pickerDOM});
  assert.equal(pickerDOM.open,true,'Android direct dismissal during picker handoff reopens the same mounted modal');
  documentEvent('cancel',hiddenFileInput);
});
assert.equal(instance.root.findByProps({'aria-label':'Name'}).props.defaultValue,'already typed');
assert.equal(pickerDOM.opened,2);
assert.equal(pickerDialogCloses,0);
await act(async()=>{
  documentEvent('keydown',pickerDOM,true,'Escape');
  assert(cancelFrom(pickerDOM).defaultPrevented);
  assert.equal(pickerDialogCloses,0,"chooser Escape delivered to the page cannot dismiss the form during handoff");
  await new Promise(resolve=>setTimeout(resolve,270));
  documentEvent('keydown',pickerDOM,true,'Escape');
  assert(cancelFrom(pickerDOM).defaultPrevented);
});
assert.equal(pickerDialogCloses,1,'ordinary Escape closes after the chooser');
assert.equal(pickerCancels,1);
await act(async()=>instance.unmount());
assert([...pageEvents.values()].every(listeners=>listeners.size===0),'file tracking listeners are removed');
console.log('PASS native picker cancel preserves its parent, outside import input, original draft, and normal Escape');

// An Android Back can close the DOM dialog directly without any cancel event.
// The controlled owner still has to leave the modal state and regain input.
let controlledVisible, controlledRequests=0;
let nativeDOM;
const closeDelivery=()=>instance.root.findByType('dialog').props.onClose({target:nativeDOM,currentTarget:nativeDOM});
function NativeBackProbe() {
  const [visible,setVisible]=React.useState(true);
  controlledVisible=visible;
  return visible ? React.createElement(Dialog,{
    open:true,title:'Native Back',onCloseRequest(){controlledRequests++;setVisible(false);},
  },'Existing form') : React.createElement('button',{'aria-label':'Next action'},'Next action');
}
await act(async()=>{
  nativeDOM={...dom,isConnected:true,open:false};
  instance=create(React.createElement(NativeBackProbe),{createNodeMock:e=>e.type==='dialog'?nativeDOM:null});
});
assert.equal(nativeDOM.open,true);
await act(async()=>{nativeDOM.close();closeDelivery();});
assert.equal(controlledRequests,1);
assert.equal(controlledVisible,false);
assert.ok(instance.root.findByProps({'aria-label':'Next action'}));
await act(async()=>instance.unmount());

let onCloseCalls=0, onCloseRequests=0;
const dialogProps={open:true,title:'Protection',onClose(){onCloseCalls++;},onCloseRequest(){onCloseRequests++;}};
await act(async()=>{
  nativeDOM={...dom,isConnected:true,open:false};
  instance=create(React.createElement(Dialog,{...dialogProps,busy:true}),{createNodeMock:e=>e.type==='dialog'?nativeDOM:null});
});
await act(async()=>{nativeDOM.close();closeDelivery();});
assert.equal(nativeDOM.open,true,'native Back cannot bypass a busy dialog');
assert.equal(onCloseRequests,0);
assert.equal(onCloseCalls,0);
await act(async()=>instance.update(React.createElement(Dialog,{...dialogProps,dismissible:false})));
await act(async()=>{nativeDOM.close();closeDelivery();});
assert.equal(nativeDOM.open,true,'native Back cannot bypass mandatory dialog');
assert.equal(onCloseRequests,0);
assert.equal(onCloseCalls,0);
await act(async()=>instance.update(React.createElement(Dialog,dialogProps)));
await act(async()=>instance.root.findByType('button').props.onClick());
assert.equal(onCloseRequests,1);
await act(async()=>closeDelivery());
assert.equal(onCloseRequests,1,'DOM close after normal X does not request closure twice');
assert.equal(onCloseCalls,1);
await act(async()=>instance.update(React.createElement(Dialog,{...dialogProps,open:false})));
assert.equal(onCloseRequests,1);
await act(async()=>instance.unmount());
console.log('PASS Android raw DOM Close synchronizes controlled state and protects busy/mandatory dialogs');
await act(async()=>{
  nativeDOM={...dom,isConnected:true,open:false};
  instance=create(React.createElement(ParentReturnProbe),{createNodeMock:e=>e.type==='dialog'?nativeDOM:null});
});
await act(async()=>{nativeDOM.close();closeDelivery();});
assert.equal(currentTitle,'Parent');
assert.equal(nativeDOM.open,true,'Android Back restores the parent dialog in a nested flow');
await act(async()=>instance.unmount());

const {DialogChildLayer}=await import('../src/shared/ui/Dialog.tsx');
const uiSequence=[];
const focus={isConnected:true,focus(options){assert(options.preventScroll);uiSequence.push('restore focus')}};
const restoredScroll={scrollTop:77};
const panel={
  open:false,isConnected:true,
  ownerDocument:{activeElement:focus,addEventListener(){},removeEventListener(){}},
  contains(element){return element===focus;},
  querySelector(selector){return selector==='.dialog-body'?restoredScroll:null;},
  showModal(){this.open=true;uiSequence.push('show');},
  close(){this.open=false;restoredScroll.scrollTop=0;uiSequence.push('suspend');},
};
let parentCloses=0;
function ChildLayerProbe(){
  const layer=React.useContext(DialogChildLayer);
  return React.createElement('button',{'aria-label':'Activate child',onClick:()=>layer.setActive(!layer.active)});
}
await act(async()=>{
  instance=create(React.createElement(Dialog,{open:true,allowChild:true,title:'Main form',onCloseRequest:()=>parentCloses++},
    React.createElement('input',{defaultValue:'Original draft'}),
    React.createElement(ChildLayerProbe)),{createNodeMock:e=>e.type==='dialog'?panel:null});
});
const actionButton=()=>instance.root.findByProps({'aria-label':'Activate child'});
await act(async()=>actionButton().props.onClick());
assert.equal(panel.open,false,'the original dialog is not the first open native dialog while the child is active');
await act(async()=>dialog().props.onClose({target:panel,currentTarget:panel}));
assert.equal(parentCloses,0,'suspension is not user dismissal');
await act(async()=>actionButton().props.onClick());
assert.deepEqual(uiSequence,['show','suspend','show','restore focus']);
assert.equal(restoredScroll.scrollTop,77);
assert.equal(instance.root.findByType('input').props.defaultValue,'Original draft');
await act(async()=>instance.unmount());
console.log('PASS child dialog layer suspends and restores its caller without touching the draft or treating suspension as dismissal');
