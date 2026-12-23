import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { act, create } from 'react-test-renderer';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const f=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(f,'utf8'),{fileName:f,compilerOptions:{target:99,module:99,jsx:4}}).outputText,shortCircuit:true}}return next(url,c)}});
const {Preferences,usePreferences}=await import('../src/features/preferences/preferences.tsx');
const {useSettings}=await import('../src/features/preferences/settings-store.tsx');
const {startupMaskCss,startupNoScriptCss,startupWatchdogScript,startupBootDeadlineMs}=await import('../src/shared/theme/startup-mask.ts');
const {startupRequestDeadline}=await import('../src/infrastructure/browser/startup-request.ts');

test('startup mask is inlined on a neutral canvas before the palette',()=>{
  const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8');
  assert.match(layout,/<html[^>]+data-startup-pending=""/);
  assert(layout.indexOf('id="startup-mask"')<layout.indexOf('id="theme-palette"'));
  assert.match(startupMaskCss,/color-scheme:\s*normal\s*!important/);
  assert.match(startupMaskCss,/background:\s*Canvas\s*!important/);
  assert.match(startupMaskCss,/visibility:\s*hidden\s*!important/);
  assert.match(startupMaskCss,/opacity:\s*0\s*!important/);
  assert.match(startupMaskCss,/:is\(dialog, \[popover\]\)::backdrop/);
  assert.doesNotMatch(startupMaskCss.match(/html\[data-startup-pending\] body \{[^}]*\}/)[0],/display:\s*none/,'workspace controllers remain mounted and measurable');
  assert.match(layout,/id="startup-watchdog"/);
  assert.match(layout,/id="startup-retry"/);
  assert.match(startupMaskCss,/html\[data-startup-failed\] #startup-retry/);
  let onDeadline;
  const root={dataset:{startupPending:''}};
  const runWatchdog=new Function('document','window',startupWatchdogScript);
  runWatchdog({documentElement:root},{setTimeout:(callback,ms)=>{onDeadline=callback;assert.equal(ms,startupBootDeadlineMs)}});
  assert.equal(root.dataset.startupFailed,undefined);
  onDeadline();
  assert.equal(root.dataset.startupFailed,'');
  assert.equal(root.dataset.startupPending,undefined);
  delete root.dataset.startupFailed;
  root.dataset.startupPending='';
  runWatchdog({documentElement:root},{setTimeout:callback=>{onDeadline=callback}});
  delete root.dataset.startupPending; // normal boot settled before the watchdog
  onDeadline();
  assert.equal(root.dataset.startupFailed,undefined);
  assert.match(startupNoScriptCss,/visibility:\s*visible/);
  for(const name of ['manifest.webmanifest','manifest-ar.webmanifest']){
    const manifest=JSON.parse(readFileSync(new URL('../public/'+name,import.meta.url),'utf8'));
    assert.equal(manifest.background_color,'#ffffff');
  }
});
function setup(path='/',language='en',theme='light'){
  const memory=new Map([['aghsan-language',language],['aghsan-theme',theme]]);
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  globalThis.document={documentElement:{lang:'ar',dir:'rtl',dataset:{startupPending:''}},title:''};
  globalThis.window=new EventTarget();
  window.location={pathname:path};
  globalThis.localStorage={get length(){return memory.size},key:i=>[...memory.keys()][i],getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  let preferences,settings;
  function Probe(){preferences=usePreferences();settings=useSettings();return React.createElement('span',null,'mounted')}
  return {
    mount:async()=>{let instance;await act(async()=>{instance=create(React.createElement(Preferences,{initialLanguage:'ar'},React.createElement(Probe)))});return instance;},
    prefs:()=>preferences,store:()=>settings,
    pending:()=>Object.hasOwn(document.documentElement.dataset,'startupPending'),
    appearance:()=>[document.documentElement.lang,document.documentElement.dir,document.documentElement.dataset.theme],
  };
}
test('startup remains neutral until account language and theme are applied',async()=>{
  const h=setup();
  let resolve;
  globalThis.fetch=(path)=>path==='/api/preferences'?new Promise(r=>resolve=r):Promise.resolve(Response.json({packs:[]}));
  const instance=await h.mount();
  assert.equal(h.pending(),true);
  assert.deepEqual(h.appearance(),['en','ltr','light'],'device preferences may be read, but are still masked');
  let load;await act(async()=>{load=h.store().load('u')});
  assert.equal(h.pending(),true);
  await act(async()=>{resolve(Response.json({owner:'u',values:{'account:locale':{language:'de',theme:'forest'}}}));await load});
  assert.deepEqual(h.appearance(),['de','ltr','forest']);
  assert.equal(h.pending(),true,'workspace initialization has not settled');
  await act(async()=>h.prefs().finishWorkspaceStartup());
  assert.equal(h.pending(),false,'revealed immediately after both readiness signals');
  assert.deepEqual(h.appearance(),['de','ltr','forest']);
  await act(async()=>instance.unmount());
});
test('startup waits for the selected language pack and falls back on a failed request',async()=>{
  for(const success of [true,false]){
    const h=setup('/', 'en','light');let resolve,reject;
    globalThis.fetch=(path)=>path==='/api/preferences'?Promise.resolve(Response.json({owner:'u',values:{'account:locale':{language:'ar',theme:'forest',extraLanguage:'fr'}}})):new Promise((res,rej)=>{resolve=res;reject=rej});
    const instance=await h.mount();
    await act(async()=>h.store().load('u'));
    await act(async()=>h.prefs().finishWorkspaceStartup());
    assert.equal(h.pending(),true,'selected pack must settle');
    await act(async()=>{if(success)resolve(Response.json({packs:[{code:'fr',name:'French',direction:'ltr',messages:{}}]}));else reject(Error('offline'));});
    assert.equal(h.pending(),false);
    assert.deepEqual(h.appearance(),success?['fr','ltr','forest']:['ar','rtl','forest']);
    await act(async()=>instance.unmount());
  }
});
test('startup falls back to local settings after failures and legal pages need no workspace',async()=>{
  const failure=setup('/', 'de','light');
  globalThis.fetch=async()=>{throw Error('offline')};
  let instance=await failure.mount();
  await act(async()=>failure.store().load('u'));
  assert.equal(failure.store().ready,false);
  await act(async()=>failure.prefs().finishWorkspaceStartup());
  assert.equal(failure.pending(),false);
  assert.deepEqual(failure.appearance(),['de','ltr','light']);
  await act(async()=>instance.unmount());
  const workspaceError=setup('/', 'ar','dark');
  instance=await workspaceError.mount();
  await act(async()=>workspaceError.prefs().finishWorkspaceStartup());
  assert.equal(workspaceError.pending(),false,'failed workspace may never call settings.load');
  await act(async()=>instance.unmount());
  const legal=setup('/privacy','en','forest');
  instance=await legal.mount();
  assert.equal(legal.pending(),false);
  assert.deepEqual(legal.appearance(),['en','ltr','forest']);
  await act(async()=>instance.unmount());
});
test('startup deadline aborts a stalled network request and cancels immediately on success',async()=>{
  const expired=startupRequestDeadline(5);
  await new Promise(resolve=>expired.signal.addEventListener('abort',resolve,{once:true}));
  assert.equal(expired.signal.aborted,true);
  expired.finish();
  const finished=startupRequestDeadline(5);
  finished.finish();
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(finished.signal.aborted,false);
});
