import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const f=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(f,'utf8'),{fileName:f,compilerOptions:{target:99,module:99,jsx:4}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const mem=new Map();globalThis.localStorage={get length(){return mem.size},key:i=>[...mem.keys()][i],getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
globalThis.window=new EventTarget();
const {SettingsStore,useSettings,useSavedState}=await import('../app/settings-store.tsx');
let owner='u',store,columns,updateColumns;
const remote={u:{},v:{'account:library':'type'}};
globalThis.fetch=async(_url,options)=>{if(!options?.method)return Response.json({owner,values:structuredClone(remote[owner])});const b=JSON.parse(options.body);assert.equal(b.owner,owner);if(b.action==='reset')remote[owner]={};else if(b.action==='resetTree'){for(const k of Object.keys(remote[owner]))if(k.startsWith('tree:'+b.treeId+':'))delete remote[owner][k];}else remote[owner][b.key]=b.value;return Response.json({ok:true});};
function Probe(){store=useSettings();[columns,updateColumns]=useSavedState('tree:t:columns',{pinned:['name']});return null;}
let instance;await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
await act(async()=>store.load('u'));
await act(async()=>{updateColumns({pinned:['name','color']});store.set('account:locale',{language:'de',theme:'forest'});});
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(remote.u['tree:t:columns'].pinned,['name','color']);assert.equal(remote.u['account:locale'].language,'de');
owner='v';await act(async()=>store.load('v'));assert.deepEqual(columns.pinned,['name']);assert.equal(store.values['account:library'],'type');
owner='u';await act(async()=>store.load('u'));assert.deepEqual(columns.pinned,['name','color']);
await act(async()=>{store.set('tree:t:cardFaces',{front:[]});store.set('tree:t2:columns',{pinned:['color']});store.set('account:library','visibility');await store.resetTree('t');});
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(columns.pinned,['name']);assert.equal(remote.u['tree:t:columns'],undefined);assert.equal(remote.u['tree:t:cardFaces'],undefined);assert.deepEqual(remote.u['tree:t2:columns'],{pinned:['color']});assert.equal(remote.u['account:locale'].language,'de');assert.equal(remote.u['account:library'],'visibility');
await act(async()=>{store.set('account:library','visibility');await store.reset();});
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(remote.u,{});assert.equal(remote.v['account:library'],'type');assert.deepEqual(columns.pinned,['name']);
await act(async()=>instance.unmount());
// A fresh provider models another browser/device: values come from the server.
remote.u['account:library']='visibility';
await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});await act(async()=>store.load('u'));assert.equal(store.values['account:library'],'visibility');await act(async()=>instance.unmount());
console.log('PASS preference client: cloud reload, per-account separation, independent-key writes, pending-write cancellation on reset and default fallback');
// Minimal asynchronous IDB adapter verifies application transactions and owner partitioning.
const rows=new Map();
globalThis.indexedDB={open(){const req={};queueMicrotask(()=>{req.result={close(){},transaction(){const tx={objectStore(){return {put(value){const r={};queueMicrotask(()=>{rows.set(value.key,structuredClone(value));r.result=value.key;tx.oncomplete()});return r},delete(key){const r={};queueMicrotask(()=>{rows.delete(key);tx.oncomplete()});return r},getAll(){const r={};queueMicrotask(()=>{r.result=structuredClone([...rows.values()]);tx.oncomplete()});return r}}}};return tx}};req.onsuccess()});return req}};
const {saveDraft,listDrafts,removeDraft,canRestoreDraft}=await import('../app/lib/drafts.ts');
const tree={id:'a',owner:'u',version:3,nodes:[],name:'A'};
await saveDraft('u',tree);await saveDraft('u',{...tree,id:'b',name:'B'});await saveDraft('v',{...tree,owner:'v'});
assert.equal((await listDrafts('u')).length,2);assert.equal((await listDrafts('v')).length,1);
const d=(await listDrafts('u')).find(d=>d.treeId==='a');assert(canRestoreDraft(d,tree,'u'));assert(!canRestoreDraft(d,{...tree,version:4},'u'));assert(!canRestoreDraft(d,{...tree,owner:'v'},'u'));
await removeDraft('u','a');assert.equal((await listDrafts('u'))[0].treeId,'b');assert.equal((await listDrafts('v')).length,1);
console.log('PASS multi-drafts: separate trees/accounts, durable transaction copies, conflict/ownership detection and deletion of saved draft only');
// Exercise the real controller's leave workflow against isolated network/IDB adapters.
const {Preferences}=await import('../app/preferences.tsx');
const {useWorkspaceController}=await import('../app/workspace/controller.tsx');
globalThis.location={hash:''};
globalThis.document={documentElement:{lang:'ar',dir:'rtl',dataset:{}},title:''};
let failSave=false,putCount=0,controller;
const source={...tree,type:'content',folder:null,color:'#73dcc5',visibility:'private',updated:1,nodes:[],propertyDefinitions:[]};
globalThis.fetch=async(url,options)=>{
 if(url==='/api/workspace')return Response.json({user:{id:'u',email:'test@example.test',role:'user',must_change:0},trees:[],folders:[],types:[]});
 if(url==='/api/preferences')return Response.json(options?.method?{ok:true}:{owner:'u',values:{}});
 if(url==='/api/trees'&&options?.method==='PUT'){putCount++;return Response.json(failSave?{error:'save failed'}:{version:4},{status:failSave?409:200});}
 if(String(url).startsWith('/api/trees?id='))return Response.json({...source,id:'b'});
 if(url==='/api/auth')return Response.json({ok:true});
 return Response.json({});
};
function ControllerProbe(){controller=useWorkspaceController();return null}
await act(async()=>{instance=create(React.createElement(Preferences,null,React.createElement(ControllerProbe)));});
const dirtyTree=async()=>act(async()=>{controller.setTree(structuredClone(source));controller.setDirty(true)});
await dirtyTree();await act(async()=>controller.goHome());assert(controller.leaveOpen);assert(controller.dirty);await act(async()=>controller.cancelLeave());assert.equal(controller.tree.id,'a');assert(controller.dirty);
await act(async()=>controller.goHome());await act(async()=>controller.resolveLeave('draft'));assert.equal(controller.tree,null);assert((await listDrafts('u')).some(d=>d.treeId==='a'));assert.equal(putCount,0);
await dirtyTree();await act(async()=>controller.goHome());await act(async()=>controller.resolveLeave('discard'));assert.equal(controller.tree,null);assert(!(await listDrafts('u')).some(d=>d.treeId==='a'));
await dirtyTree();failSave=true;await act(async()=>controller.openTree('b'));await act(async()=>controller.resolveLeave('save'));assert.equal(controller.tree.id,'a');assert(controller.dirty);assert(controller.leaveOpen);
failSave=false;await act(async()=>controller.resolveLeave('save'));assert.equal(controller.tree.id,'b');assert(!controller.leaveOpen);assert(!controller.dirty);
assert.equal(controller.modal,'drafts','entering a tree with a saved draft opens its choices');assert.equal(controller.draftTreeId,'b');
const selectedDraft=controller.draftItems.find(d=>d.treeId==='b');assert(selectedDraft);globalThis.confirm=()=>{throw Error('tree-entry deletion must not ask for confirmation')};
await act(async()=>controller.deleteSavedDraft(selectedDraft));assert(!(await listDrafts('u')).some(d=>d.treeId==='b'));assert.equal((await listDrafts('v')).length,1);assert.equal(controller.modal,null,'choosing delete closes the entry dialog');
await saveDraft('u',{...source,id:'b'});await act(async()=>controller.setModal('drafts'));
const restoreChoice=(await listDrafts('u')).find(d=>d.treeId==='b');await act(async()=>controller.restoreDraft(restoreChoice));assert.equal(controller.modal,null,'choosing restore closes the entry dialog');
await saveDraft('u',{...source,id:'c'});await act(async()=>controller.setDraftTreeId(null));await act(async()=>controller.setModal("drafts"));
const generalDraft=(await listDrafts('u')).find(d=>d.treeId==='c');assert(generalDraft);let confirmations=0;globalThis.confirm=()=>{confirmations++;return false};await act(async()=>controller.deleteSavedDraft(generalDraft));assert.equal(confirmations,1);assert((await listDrafts('u')).some(d=>d.treeId==='c'));
// Update saves locally, waits for the transaction, and never calls the server Save.
await dirtyTree();
const serverSaves=putCount;let updateReloads=0;
window.location={reload(){assert(rows.has('u:a'),'draft transaction completes before reload');updateReloads++}};
await act(async()=>controller.updateApplication());
assert.equal(updateReloads,1);assert.equal(putCount,serverSaves);assert(!controller.leaveOpen);
const workingIDB=globalThis.indexedDB;
globalThis.indexedDB={open(){const req={};queueMicrotask(()=>{req.error=new Error('storage unavailable');req.onerror()});return req}};
await act(async()=>controller.updateApplication());
assert.equal(updateReloads,1,'failed draft prevents reload');assert(controller.error);assert(controller.dirty);assert(!controller.leaving);
globalThis.indexedDB=workingIDB;
console.log('PASS update: draft committed before reload, no server save or leave prompt, failed draft preserves editing');
await act(async()=>instance.unmount());
console.log('PASS leave workflow: cancel preserves edits, draft persists before navigation, discard removes only current draft, failed Save blocks navigation, successful Save continues to requested tree');
