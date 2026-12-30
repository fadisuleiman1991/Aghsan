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
const {default:Dialog,DialogAdvanced,DialogAdvancedToggle}=await import('../src/shared/ui/Dialog.tsx');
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
const {default:SearchField}=await import('../src/shared/ui/SearchField.tsx');
for(const variant of ['library','workspace']){
  let value='initial',focused=0;
  const prefix=variant==='library'?'library-search':'workspace-search';
  function SearchProbe(){const [query,setQuery]=React.useState(value);return React.createElement(SearchField,{value:query,onValueChange:v=>{value=v;setQuery(v)},label:'Search',clearLabel:'Clear search',controls:'results',variant,maxLength:20,type:'search',direction:'auto',preventSubmit:true});}
  await act(async()=>{instance=create(React.createElement(SearchProbe),{createNodeMock:e=>e.type==='input'?{focus:()=>focused++}:null})});
  const input=()=>instance.root.findByType('input');
  const root=()=>instance.root.findByProps({className:variant==='library'?prefix:prefix+'-field'});
  assert.equal(input().props['aria-controls'],'results');assert.equal(input().props.maxLength,20);assert.equal(input().props.dir,'auto');
  assert.equal(root().props['data-has-value'],true);
  const clear=()=>instance.root.findByProps({className:prefix+'-clear'});
  assert.equal(clear().props['aria-label'],'Clear search');assert.equal(clear().props.type,'button');
  let prevented=false;
  input().props.onKeyDown({key:'Enter',nativeEvent:{isComposing:true},preventDefault:()=>{prevented=true}});assert.equal(prevented,false);
  input().props.onKeyDown({key:'Enter',nativeEvent:{isComposing:false},preventDefault:()=>{prevented=true}});assert.equal(prevented,true);
  await act(async()=>input().props.onChange({target:{value:'عربي'}}));assert.equal(value,'عربي');
  await act(async()=>clear().props.onClick());assert.equal(value,'');assert.equal(focused,1);assert.equal(root().props['data-has-value'],false);
  assert.equal(instance.root.findAllByProps({className:prefix+'-clear'}).length,0);
  await act(async()=>instance.unmount());
}
console.log('PASS standard simple search: shared clear action, focus, accessible name/results relationship and IME-safe Enter');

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


const {operationArrowStep}=await import('../src/shared/ui/operation-key-navigation.ts');
assert.equal(operationArrowStep('ArrowRight',false),1);
assert.equal(operationArrowStep('ArrowRight',true),-1);
assert.equal(operationArrowStep('ArrowLeft',true),1);
assert.equal(operationArrowStep('ArrowDown',true),1);
assert.equal(operationArrowStep('ArrowUp',false),-1);
for(const native of ['Tab','Enter','Escape',' ']) assert.equal(operationArrowStep(native,false),0);

const {bindOperationKeys}=await import('../src/shared/ui/operation-key-navigation.ts');
const activeDoc={activeElement:null,defaultView:{getComputedStyle:()=>({direction:'rtl',visibility:'visible'}),addEventListener(){},removeEventListener(){}}};
const windowGroup={}, bodyGroup={};
const handlers=new Map();
let rerender;
const dialogRoot={
  ownerDocument:activeDoc, contains:()=>true,
  querySelectorAll:()=>[closeAction,helpAction,firstAction,disabledAction,secondAction],
  addEventListener:(key,val,capture)=>handlers.set(capture ? key+":capture" : key,val),
  removeEventListener:(key,val,capture)=>handlers.delete(capture ? key+":capture" : key),
};
function testControl(group, disabled=false) {
  const attrs=new Map();
  const testNode = {
    disabled,
    closest:sel=>sel==='[data-operation-group]' ? group : sel==='dialog' ? dialogRoot : null,
    matches:sel=>sel.startsWith(':disabled') && testNode.disabled,
    getAttribute:name=>attrs.get(name)??null,
    setAttribute:(name,value)=>attrs.set(name,value),
    removeAttribute:name=>attrs.delete(name),
    getClientRects:()=>[{}],
    focus:()=>{activeDoc.activeElement=testNode;handlers.get('focusin')?.({target:testNode});},
  };
  return testNode;
}
const closeAction=testControl(windowGroup), helpAction=testControl(windowGroup);
const firstAction=testControl(bodyGroup), disabledAction=testControl(bodyGroup,true), secondAction=testControl(bodyGroup);
const field={};
const previousObserver=globalThis.MutationObserver;
globalThis.MutationObserver=class{constructor(cb){rerender=cb;}observe(){}disconnect(){}};
try {
  const unbind=bindOperationKeys(dialogRoot,true);
  const tabStops=()=>dialogRoot.querySelectorAll().filter(element=>!element.disabled && element.getAttribute('tabindex')!=='-1');
  const press=(target,key,extra={})=>{
    const e={key,target,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...extra};
    handlers.get('keydown')(e);
    return e.defaultPrevented;
  };
  assert.deepEqual(tabStops(),[closeAction,firstAction]);
  firstAction.focus();
  assert(press(firstAction,'ArrowLeft'));
  assert.equal(activeDoc.activeElement,secondAction,'RTL arrows skip the disabled middle command');
  assert.deepEqual(tabStops(),[closeAction,secondAction],'the group retains one tab stop at its focused command');
  assert.equal(press(secondAction,'Tab'),false,'browser handles tab order and dialog focus trapping');
  assert.equal(press(secondAction,'Escape'),false);
  assert.equal(press(secondAction,'Enter'),false);
  assert.equal(press(field,'ArrowLeft'),false,'native editable fields handle their own keys');
  assert.equal(press(secondAction,'ArrowRight',{shiftKey:true}),false);
  secondAction.disabled=true;
  rerender();
  assert.deepEqual(tabStops(),[closeAction,firstAction]);
  unbind();
  for(const control of dialogRoot.querySelectorAll()) assert.equal(control.getAttribute('tabindex'),null);
} finally {globalThis.MutationObserver=previousObserver;}
console.log('PASS grouped keyboard navigation: native Tab, RTL arrows, disabled skipping, typing and native activation');

const {spatialScore, workspaceFocusOrder}=await import('../src/shared/ui/spatial-focus.ts');
const probeRect=(x,y)=>({left:x,right:x+20,top:y,bottom:y+20});
assert(spatialScore(probeRect(30,30),probeRect(70,30),'ArrowRight')<spatialScore(probeRect(30,30),probeRect(52,80),'ArrowRight'));
assert.equal(spatialScore(probeRect(30,30),probeRect(5,30),'ArrowRight'),Infinity);
assert(spatialScore(probeRect(30,30),probeRect(30,70),'ArrowDown')<spatialScore(probeRect(30,30),probeRect(80,52),'ArrowDown'));
assert.equal(spatialScore(probeRect(30,30),probeRect(30,5),'ArrowDown'),Infinity);
assert.deepEqual(workspaceFocusOrder.slice(0,10),['library','header','desktop-menu','summary','views','view-actions','edit-actions','path','canvas','inspector']);

const {wrappedStep, workspaceArrowTarget, spatialWrappedTarget}=await import('../src/shared/ui/focus-lanes.ts');
assert.equal(wrappedStep(['a','b'],'b',true),'a');
assert.equal(wrappedStep(['a','b'],'a',false),'b');
const rowA={},rowB={};
const mockStop=(x,y,row)=>({
  getBoundingClientRect:()=>probeRect(x,y),
  closest:selector=>selector==='tr,.outline-row' ? row : null,
  matches:()=>false,contains:()=>false,
});
const a=mockStop(10,110,rowA),b=mockStop(50,110,rowA),c=mockStop(10,155,rowB),d=mockStop(50,155,rowB);
const hdr=mockStop(10,5),summary=mockStop(60,40), view1=mockStop(10,60),view2=mockStop(70,60),edit=mockStop(120,60),path=mockStop(10,85);
const lanes=new Map([['header',[hdr]],['summary',[summary]],['views',[view1]],['view-actions',[view2]],['edit-actions',[edit]],['path',[path]],['canvas',[a,b,c,d]]]);
assert.equal(workspaceArrowTarget(hdr,'header',lanes,'tree','ArrowDown'),summary);
assert.equal(workspaceArrowTarget(summary,'summary',lanes,'tree','ArrowDown'),view2);
assert.equal(workspaceArrowTarget(edit,'edit-actions',lanes,'tree','ArrowRight'),view1);
assert.equal(workspaceArrowTarget(b,'canvas',lanes,'table','ArrowRight'),a);
assert.equal(workspaceArrowTarget(a,'canvas',lanes,'table','ArrowLeft'),b);
assert.equal(workspaceArrowTarget(b,'canvas',lanes,'table','ArrowDown'),d);
assert.equal(workspaceArrowTarget(d,'canvas',lanes,'table','ArrowDown'),hdr);
assert.equal(spatialWrappedTarget(edit,[view1,view2,edit],'ArrowRight'),view1);

const { exitFieldForward } = await import('../src/shared/ui/focus-field-exit.ts');
let nextFocus;
const form = {};
const fakeDocument = { defaultView: { getComputedStyle: () => ({ visibility: 'visible' }) } };
const focusable = (id, disabled = false, dialog = form) => ({
  ownerDocument: fakeDocument, tabIndex: 0,
  closest: selector => selector === 'dialog' ? dialog : null,
  matches: selector => disabled && selector.includes(':disabled'),
  getClientRects: () => [{}],
  focus: () => { nextFocus = id; },
});
const firstField = focusable('first');
const secondField = focusable('second');
const thirdField = focusable('third');
const scope = { querySelectorAll: () => [firstField, focusable('invalid', true), focusable('other-dialog', false, {}), secondField, thirdField] };
exitFieldForward(firstField, scope);
assert.equal(nextFocus, 'second');
exitFieldForward(thirdField, scope);
assert.equal(nextFocus, 'first');
console.log('PASS Escape moves forward within the active dialog, skips disabled controls, and wraps.');

for (const file of sourceFiles('src').filter(path => /\.(tsx?|jsx?)$/.test(path))) {
  const source = readFileSync(file, 'utf8');
  // BeforeInstallPromptEvent.prompt opens the browser's install flow, not a blocking window.prompt.
  const appControls = file === 'src/features/install/InstallApp.tsx'
    ? source.replace('await browserPrompt.prompt();', '')
    : source;
  assert.doesNotMatch(appControls, /\b(?:confirm|prompt|alert)\s*\(/, 'Unexpected native application prompt: '+file);
  // These existing controls use the native keyboard/picker behavior for their value.
  const allowedSelects = [
    'src/features/tree-editor/components/DirectEntry.tsx',
    'src/features/tree-editor/components/toolbar/QuizExam.tsx',
  ].includes(file) ? 1 : 0;
  assert.ok((appControls.match(/<select\b/g) ?? []).length <= allowedSelects,
    'Unexpected native application select: '+file);
}

const { handleFieldEscape } = await import('../src/shared/ui/focus-field-exit.ts');
const optionsButton = focusable('filter-options');
const searchControl = { querySelector: () => optionsButton };
const pairedSearch = { ...focusable('search'), matches: selector => selector.startsWith('input:not'),
  closest: selector => selector === '[data-focus-pair]' ? searchControl : selector === 'dialog' ? form : null };
const escapeEvent = target => ({ target, key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });
assert.equal(handleFieldEscape(escapeEvent(pairedSearch), { contains: el => el === optionsButton }), true);
assert.equal(nextFocus, 'filter-options', 'search Escape targets the independent options button rather than Clear');
assert.equal(handleFieldEscape(escapeEvent(optionsButton), scope), false, 'a closed choice/command trigger is not an edit field');

const { AppPrompts, useAppPrompts } = await import('../src/shared/ui/AppPrompts.tsx');
let prompts;
function PromptProbe() { prompts = useAppPrompts(); return null; }
await act(async () => { instance = create(React.createElement(AppPrompts, null, React.createElement(PromptProbe))); });
let requestedName;
await act(async () => { requestedName = prompts.requestText('Copy with filters', 'Demo', 'Name'); });
assert.equal(instance.root.findByType('h2').children[0], 'Copy with filters');
assert.equal(instance.root.findByType('input').props.maxLength, 200);
assert.ok(instance.root.findByProps({ className: 'required-mark' }));
await act(async () => instance.root.findByType('input').props.onChange({ target: { value: 'New name' } }));
await act(async () => instance.root.findByType('form').props.onSubmit({ preventDefault() {} }));
assert.equal(await requestedName, 'New name');
await act(async () => instance.unmount());
console.log('PASS save-copy dialog uses the shared rename field and returns the edited name.');

const { default: ConfirmationContent } = await import('../src/shared/ui/ConfirmationContent.tsx');
for (const direction of ['rtl', 'ltr']) {
  for (const tone of ['primary', 'warning', 'danger']) {
    const markup = renderToStaticMarkup(React.createElement('main', {dir:direction},
      React.createElement(ConfirmationContent, {question:'Question?',details:'Explanation',confirmLabel:'Proceed',cancelLabel:'Cancel',tone})));
    assert.match(markup, new RegExp('class="action-button button '+tone+'"[^>]*>Proceed</button>'));
    assert.ok(markup.indexOf('Question?') < markup.indexOf('Explanation'));
    assert.ok(markup.indexOf('Explanation') < markup.indexOf('>Proceed<'));
    assert.ok(markup.indexOf('>Proceed<') < markup.indexOf('>Cancel<'));
  }
}
let appPrompts;
function ConfirmProbe(){appPrompts=useAppPrompts();return null}
await act(async ()=>{instance=create(React.createElement(AppPrompts,null,React.createElement(ConfirmProbe)),{
  createNodeMock:e=>e.type==='dialog'?{...dom,open:false}:null,
})});
let decision;
await act(async ()=>{decision=appPrompts.confirmAction('Delete the item?',true,{recipient:'example@example.test',submitLabel:'Delete'});});
let controls=instance.root.findByProps({className:'confirmation-actions'}).findAllByType('button');
assert.equal(controls[0].children[0],'Delete');
assert.match(controls[0].props.className, /\bdanger\b/);
assert.equal(controls[0].props.type,'button','must not implicitly confirm by form submission');
await act(async ()=>controls[1].props.onClick());
assert.equal(await decision,false);
await act(async ()=>{decision=appPrompts.confirmAction('Open library?',false,{submitLabel:'Open'});});
controls=instance.root.findByProps({className:'confirmation-actions'}).findAllByType('button');
await act(async ()=>controls[0].props.onClick());
assert.equal(await decision,true);
const {resetSelectionGroups}=await import('../src/features/preferences/reset-selection.ts');
await act(async()=>{decision=appPrompts.chooseGroups('Choose settings',resetSelectionGroups(x=>x),{submitLabel:'Reset'});});
const groupRows=instance.root.findAll(node=>node.type==='section'&&node.props['data-column-settings-group']);
assert.equal(groupRows.length,5,'the same five collapsible settings groups');
controls=instance.root.findByProps({className:'confirmation-actions'}).findAllByType('button');
assert.equal(controls[0].props.disabled,true);
const firstGroup=groupRows[0].findAllByType('input');
await act(async()=>firstGroup[1].props.onChange({target:{checked:true}}));
assert.equal(firstGroup[0].props['aria-checked'],'mixed');
await act(async()=>firstGroup[0].props.onChange());
assert(firstGroup.every(row=>row.props.checked));
await act(async()=>firstGroup[2].props.onChange({target:{checked:false}}));
assert.equal(firstGroup[0].props['aria-checked'],'mixed');
await act(async()=>controls[0].props.onClick());
assert.deepEqual((await decision).sort(),['device','locale']);
await act(async()=>{decision=appPrompts.chooseGroups('Choose settings',resetSelectionGroups(x=>x));});
controls=instance.root.findByProps({className:'confirmation-actions'}).findAllByType('button');
await act(async()=>controls[1].props.onClick());
assert.equal(await decision,null);
await act(async ()=>instance.unmount());
console.log('PASS unified confirmations: question, action then cancel, accessible tones, and no action on cancellation');

// Advanced groups preserve drafts and allow the dialog to size to its content.
let layoutDOM, draftMounts=0;
function DraftProbe() {
  React.useEffect(()=>{draftMounts++},[]);
  const [value,setValue]=React.useState("start");
  return React.createElement("input",{value,onChange:e=>setValue(e.target.value),"aria-label":"Draft field"});
}
const body=React.createElement(React.Fragment,null,
  React.createElement("input",{"aria-label":"Basic field"}),
  React.createElement(DialogAdvancedToggle),
  React.createElement(DialogAdvanced,null,React.createElement(DraftProbe)));
const viewStore=new Map();
const layoutProps={open:true,expandable:true,title:"Options",navigationKey:"edit:1",viewKey:"one",viewStore,children:body};
await act(async()=>{
  layoutDOM={...dom,open:false};
  instance=create(React.createElement(Dialog,layoutProps),{createNodeMock:e=>e.type==="dialog"?layoutDOM:null});
});
const expandButton=()=>instance.root.findByProps({className:"dialog-advanced-toggle"});
const draftField=()=>instance.root.findByProps({"aria-label":"Draft field"});
const advancedSection=()=>instance.root.findByProps({className:"dialog-advanced-section"});
assert.equal(expandButton().props["aria-expanded"],false);
assert.equal(advancedSection().props.hidden,true);
assert.equal(advancedSection().props.disabled,true);
assert.equal(expandButton().props["aria-controls"],instance.root.findByProps({className:"dialog-body"}).props.id);
assert.equal(instance.root.findByType("header").findAllByProps({className:"dialog-advanced-toggle"}).length,0,"toggle belongs in the body");
assert.equal(instance.root.findByProps({className:"dialog-body"}).findAllByType("input")[0].props["aria-label"],"Basic field");
const initialSize=dialog().props.className;
const shownBeforeResize=shown;
await act(async()=>expandButton().props.onClick({currentTarget:null}));
assert.equal(expandButton().props["aria-expanded"],true);
assert.equal(advancedSection().props.hidden,false);
assert.equal(advancedSection().props.disabled,false);
assert.equal(dialog().props.className,initialSize,"no dialog resizing class is added");
assert.equal(dialog().props.style,undefined,"expansion must not pin the dialog to its collapsed height");
await act(async()=>draftField().props.onChange({target:{value:"typing"}}));
await act(async()=>expandButton().props.onClick({currentTarget:null}));
assert.equal(expandButton().props["aria-expanded"],false);
assert.equal(advancedSection().props.hidden,true);
assert.equal(draftField().props.value,"typing");
assert.equal(dialog().props.style,undefined,"collapse restores normal layout sizing");
assert.equal(draftMounts,1);
assert.equal(shown,shownBeforeResize,"disclosure does not reopen the native dialog");
await act(async()=>expandButton().props.onClick({currentTarget:null}));
await act(async()=>instance.update(React.createElement(Dialog,{...layoutProps,navigationKey:"settings:0",viewKey:"child"})));
assert.equal(advancedSection().props.hidden,true,"new dialog route starts with basics");
await act(async()=>instance.update(React.createElement(Dialog,layoutProps)));
assert.equal(advancedSection().props.hidden,false,"returning to the previous route retains the open options");
await act(async()=>instance.unmount());
await act(async()=>{
  layoutDOM={...dom,open:false};
  instance=create(React.createElement(Dialog,layoutProps),{createNodeMock:e=>e.type==="dialog"?layoutDOM:null});
});
assert.equal(advancedSection().props.hidden,false,"the caller retains its state even when a sibling dialog replaced its component");
await act(async()=>instance.update(React.createElement(Dialog,{...layoutProps,viewKey:"fresh"})));
assert.equal(advancedSection().props.hidden,true,"a new dialog instance never inherits an earlier choice");
await act(async()=>instance.update(React.createElement(Dialog,{...layoutProps,children:"No advanced group"})));
assert.equal(instance.root.findAllByProps({className:"dialog-advanced-toggle"}).length,0,"dialogs without advanced content have no control");
await act(async()=>instance.unmount());
console.log("PASS dialog disclosure keeps mounted drafts, hides and disables optional controls, and leaves sizing to the dialog layout");

// A single click toggles visibility without submitting or clearing the field.
const {default:PasswordInput}=await import('../src/shared/ui/PasswordInput.tsx');
const passwordDoc={activeElement:null};
const passwordDom={ownerDocument:passwordDoc};
await act(async()=>{
  instance=create(React.createElement(PasswordInput,{value:'test-only-password',autoComplete:'current-password'}),{
    createNodeMock:e=>e.type==='input'?passwordDom:null,
  });
});
const passwordField=()=>instance.root.findByType('input').props;
const passwordEye=()=>instance.root.findByType('button').props;
assert.equal(passwordField().type,'password');
assert.equal(passwordEye().type,'button');
passwordDoc.activeElement=passwordDom;
let keptFocus=false;
passwordEye().onPointerDown({button:0,preventDefault(){keptFocus=true}});
assert.equal(keptFocus,true,'a pointer press must not discard focus from the active input');
await act(async()=>passwordEye().onClick());
assert.equal(passwordField().type,'text');
assert.equal(passwordField().value,'test-only-password');
assert.equal(passwordEye()['aria-pressed'],true);
await act(async()=>passwordEye().onClick());
assert.equal(passwordField().type,'password');
assert.equal(passwordField().autoComplete,'current-password');
assert.equal(passwordEye()['aria-pressed'],false);
await act(async()=>instance.unmount());
