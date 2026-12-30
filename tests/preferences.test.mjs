import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const f=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(f,'utf8'),{fileName:f,compilerOptions:{target:99,module:99,jsx:4}}).outputText,shortCircuit:true}}return next(url,c)}});
mockMenuDocument();
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const mem=new Map();globalThis.localStorage={get length(){return mem.size},key:i=>[...mem.keys()][i],getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
globalThis.window=new EventTarget();
const {SettingsStore,useSettings,useSavedState}=await import('../src/features/preferences/settings-store.tsx');
const {applyPreferenceReset,preferenceResetItems,treePreferenceResetItems}=await import('../src/shared/preferences/reset-preferences.ts');
const {validPreferenceKey,validatePreferenceValue}=await import('../src/shared/preferences/preference-keys.ts');
assert.equal(validPreferenceKey('tree:t:logicExpressions'),true);assert.equal(JSON.parse(validatePreferenceValue([{name:'check',expression:'TRUE',localizedName:{source:'check',variants:{ar:'تحقق',de:'Prüfung'}}}],'tree:t:logicExpressions'))[0].localizedName.variants.de,'Prüfung');assert.deepEqual(JSON.parse(validatePreferenceValue([{name:'check',expression:'TRUE'}],'tree:t:logicExpressions')),[{name:'check',expression:'TRUE'}]);assert.throws(()=>validatePreferenceValue([{name:'x',expression:4}],'tree:t:logicExpressions'));

const {useNodeFavorites}=await import('../src/features/tree-editor/hooks/useNodeFavorites.ts');
const favoritesKey='tree:t:favorites',answersKey='tree:t:quizAnswers',effectsKey='tree:t:taskEffects';
assert(validPreferenceKey(favoritesKey));assert(validPreferenceKey(answersKey));assert(validPreferenceKey(effectsKey));
assert.equal(validatePreferenceValue(['a','tree:b'],favoritesKey),'["a","tree:b"]');
assert.equal(validatePreferenceValue({a:'2'},answersKey),'{"a":"2"}');
assert.equal(validatePreferenceValue({strikeDone:true,redBlocked:false},effectsKey),'{"strikeDone":true,"redBlocked":false}');
assert.throws(()=>validatePreferenceValue(['a',12],favoritesKey));
assert.throws(()=>validatePreferenceValue({a:{nested:true}},answersKey));
assert.throws(()=>validatePreferenceValue({strikeDone:true,redBlocked:'no'},effectsKey));
const favoritesFixture={id:'t',visibility:'public',owner:'v',nodes:[{id:'a',kind:'category'},{id:'tree:b',kind:'item'}]};
let owner='u',store,columns,updateColumns,favorites;
const remote={u:{},v:{'account:library':'type'}};
globalThis.fetch=async(_url,options)=>{if(!options?.method)return Response.json({owner,values:structuredClone(remote[owner])});const b=JSON.parse(options.body);assert.equal(b.owner,owner);if(b.action==='reset'||b.action==='resetTree')remote[owner]=applyPreferenceReset(remote[owner],b.selection,b.treeId);else remote[owner][b.key]=b.value;return Response.json({ok:true});};
function Probe(){store=useSettings();[columns,updateColumns]=useSavedState('tree:t:columns',{pinned:['name']});favorites=useNodeFavorites(favoritesFixture,owner);return null;}
let instance;await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
await act(async()=>store.load('u'));
await act(async()=>{updateColumns({pinned:['name','color']});store.set('account:locale',{language:'de',theme:'forest'});favorites.toggle('a');favorites.toggle('tree:b');favorites.toggle('a');favorites.toggle('unknown');});
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(remote.u['tree:t:columns'].pinned,['name','color']);assert.equal(remote.u['account:locale'].language,'de');assert.deepEqual(remote.u[favoritesKey],['tree:b']);
owner='v';await act(async()=>store.load('v'));assert.deepEqual(columns.pinned,['name']);assert.equal(store.values['account:library'],'type');assert.equal(favorites.ids.size,0,'foreign account cannot see the previous account favorites');
owner='u';await act(async()=>store.load('u'));assert.deepEqual(columns.pinned,['name','color']);assert(favorites.ids.has('tree:b'),'favorite reloads for its account');
await act(async()=>{store.set('tree:t:cardFaces',{front:[]});store.set('tree:t2:columns',{pinned:['color']});store.set('account:library','visibility');await store.resetTree('t',treePreferenceResetItems);});
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(columns.pinned,['name']);assert.equal(remote.u['tree:t:columns'],undefined);assert.equal(remote.u['tree:t:cardFaces'],undefined);assert.deepEqual(remote.u['tree:t2:columns'],{pinned:['color']});assert.equal(remote.u['account:locale'].language,'de');assert.equal(remote.u['account:library'],'visibility');
await act(async()=>{
  store.set('tree:t:favorites',['a']);
  store.set('tree:t:columns',{pinned:['name','color']});
  store.set('tree:t:logicExpressions',[{name:'saved',expression:'TRUE'}]);
  await store.resetTree('t',['columns']);
});
assert.deepEqual(store.values['tree:t:favorites'],['a']);
assert.equal(store.values['tree:t:columns'],undefined);
assert.deepEqual(remote.u['tree:t:logicExpressions'],[{name:'saved',expression:'TRUE'}]);
assert.deepEqual(remote.u['tree:t2:columns'],{pinned:['color']});
await act(async()=>{store.set('account:library','visibility');await store.reset(preferenceResetItems);});
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(remote.u,{});assert.equal(remote.v['account:library'],'type');assert.deepEqual(columns.pinned,['name']);
await act(async()=>instance.unmount());
// A fresh provider models another browser/device: values come from the server.
remote.u['account:library']='visibility';
await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});await act(async()=>store.load('u'));assert.equal(store.values['account:library'],'visibility');await act(async()=>instance.unmount());
console.log('PASS preference client: cloud reload, per-account separation, independent-key writes, pending-write cancellation on reset and default fallback');
// A rejected preference in Android's local queue must not discard cloud folders
// or stop later valid writes from being recovered.
const outlineKey='tree:t:outlineFormat',slidesKey='tree:t:slideFormat';
const outlineFormat={density:'compact',spacing:'wide',guides:true};
const slideFormat={counter:false,image:'cover',transition:true};
assert(validPreferenceKey(outlineKey));assert(validPreferenceKey(slidesKey));
assert.deepEqual(JSON.parse(validatePreferenceValue(outlineFormat,outlineKey)),outlineFormat);
assert.deepEqual(JSON.parse(validatePreferenceValue({...outlineFormat,filteredHierarchy:true},outlineKey)),{...outlineFormat,filteredHierarchy:true});
assert.throws(()=>validatePreferenceValue({...outlineFormat,filteredHierarchy:"true"},outlineKey));
assert.deepEqual(JSON.parse(validatePreferenceValue({...outlineFormat,sortWithinTree:true},outlineKey)),{...outlineFormat,sortWithinTree:true});
assert.throws(()=>validatePreferenceValue({...outlineFormat,sortWithinTree:"true"},outlineKey));
assert.deepEqual(JSON.parse(validatePreferenceValue(slideFormat,slidesKey)),slideFormat);
assert.throws(()=>validatePreferenceValue({...outlineFormat,spacing:'invalid'},outlineKey));
assert.throws(()=>validatePreferenceValue({...slideFormat,transition:'off'},slidesKey));
const ordinaryPreferenceFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
  if(options?.method==='POST'&&!validPreferenceKey(JSON.parse(options.body).key))
    return Response.json({error:'Invalid key'},{status:400});
  return ordinaryPreferenceFetch(url,options);
};
remote.u['account:folders']=['folder-with-trees'];
const outboxKey='aghsan-outbox:u';
localStorage.setItem(outboxKey,JSON.stringify({'account:obsolete':true,[outlineKey]:outlineFormat,[slidesKey]:slideFormat}));
await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
await act(async()=>store.load('u'));
assert(store.ready,'one bad write cannot disable folder interactions');
assert.deepEqual(store.values['account:folders'],['folder-with-trees']);
assert.equal(store.values['account:library'],'visibility');
assert.deepEqual(remote.u[outlineKey],outlineFormat);
assert.deepEqual(remote.u[slidesKey],slideFormat);
assert.deepEqual(JSON.parse(localStorage.getItem(outboxKey)),{'account:obsolete':true});
await act(async()=>store.set('account:folders',['opened-after-error']));
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(remote.u['account:folders'],['opened-after-error']);
await act(async()=>instance.unmount());
localStorage.removeItem(outboxKey);
globalThis.fetch=ordinaryPreferenceFetch;
console.log('PASS rejected device preference does not hide cloud folders or disable folder toggles');
// Minimal asynchronous IDB adapter verifies application transactions and owner partitioning.
const rows=new Map();
globalThis.indexedDB={open(){const req={};queueMicrotask(()=>{req.result={close(){},transaction(){const tx={objectStore(){return {put(value){const r={};queueMicrotask(()=>{rows.set(value.key,structuredClone(value));r.result=value.key;tx.oncomplete()});return r},delete(key){const r={};queueMicrotask(()=>{rows.delete(key);tx.oncomplete()});return r},getAll(){const r={};queueMicrotask(()=>{r.result=structuredClone([...rows.values()]);tx.oncomplete()});return r}}}};return tx}};req.onsuccess()});return req}};
const {saveDraft,listDrafts,removeDraft,canRestoreDraft}=await import('../src/infrastructure/browser/drafts.ts');
const tree={id:'a',owner:'u',version:3,nodes:[],name:'A'};
await saveDraft('u',tree);await saveDraft('u',{...tree,id:'b',name:'B'});await saveDraft('v',{...tree,owner:'v'});
assert.equal((await listDrafts('u')).length,2);assert.equal((await listDrafts('v')).length,1);
const d=(await listDrafts('u')).find(d=>d.treeId==='a');assert(canRestoreDraft(d,tree,'u'));assert(!canRestoreDraft(d,{...tree,version:4},'u'));assert(!canRestoreDraft(d,{...tree,owner:'v'},'u'));
await removeDraft('u','a');assert.equal((await listDrafts('u'))[0].treeId,'b');assert.equal((await listDrafts('v')).length,1);
console.log('PASS multi-drafts: separate trees/accounts, durable transaction copies, conflict/ownership detection and deletion of saved draft only');
// Exercise the real controller's leave workflow against isolated network/IDB adapters.
const {Preferences}=await import('../src/features/preferences/preferences.tsx');
const {useWorkspaceController}=await import('../src/workspace/controller.tsx');
const {messages}=await import('../src/shared/i18n/translations.ts');
globalThis.location={hash:''};
globalThis.document = menuDocument({documentElement:{lang:'ar',dir:'rtl',dataset:{}},title:''});
let failSave=false,failLoad=false,putCount=0,controller;
const source={...tree,type:'content',folder:null,color:'#73dcc5',visibility:'private',updated:1,nodes:[],propertyDefinitions:[]};
let lifecycleStates=null,lifecycleOwner='u',lifecycleHold=null;
globalThis.fetch=async(url,options)=>{
 if(url==='/api/workspace'&&options?.body&&JSON.parse(options.body).action==='draftLifecycle'&&lifecycleStates!==null){
   const request=JSON.parse(options.body), captured=lifecycleOwner;
   const result={owner:captured,trees:request.treeIds.map(id=>({id,state:lifecycleStates[id]??'unavailable'})),types:request.typeIds.map(id=>({id,state:'unavailable'}))};
   if(lifecycleHold&&captured==='u'){const wait=lifecycleHold;lifecycleHold=null;return wait.then(()=>Response.json(result));}
   if(lifecycleStates.fail)return Response.json({error:'offline'},{status:503});
   return Response.json(result);
 }
 if(url==='/api/workspace')return Response.json({user:{id:'u',email:'test@example.test',role:'user',must_change:0},trees:[],folders:[],types:[]});
 if(url==='/api/preferences')return Response.json(options?.method?{ok:true}:{owner:'u',values:{}});
 if(url==='/api/trees'&&options?.method==='PUT'){putCount++;return Response.json(failSave?{error:messages.saveConflict}:{version:4},{status:failSave?409:200});}
 if(String(url).startsWith('/api/trees?id='))return failLoad
   ? Response.json({error:messages.treeUnavailable},{status:503})
   : Response.json({...source,id:decodeURIComponent(String(url).split('=')[1])});
 if(url==='/api/auth')return Response.json({ok:true});
 return Response.json({});
};
let confirmForTest = async () => false;
function ControllerProbe(){controller=useWorkspaceController();return null}
await act(async()=>{instance=create(React.createElement(Preferences,null,withPrompts(React.createElement(ControllerProbe), { confirmAction: () => confirmForTest() })));});
const dirtyTree=async()=>act(async()=>{controller.setTree(structuredClone(source));controller.setDirty(true)});
await saveDraft('u',{...source,name:'Earlier local draft'});
await dirtyTree();
await act(async()=>{controller.setTree({...source,name:'Unsaved title'});controller.setView('table');});
const beforeDiscard=controller.discardRevision;
await act(async()=>controller.openSaveOptions());
assert(controller.leaveOpen && controller.savingInPlace);
failLoad=true;
await act(async()=>controller.resolveLeave('discard'));
assert(controller.leaveOpen && controller.dirty && controller.tree.name==='Unsaved title');
assert((await listDrafts('u')).some(d=>d.treeId==='a'), 'failed restore leaves its recovery draft intact');
failLoad=false;
await act(async()=>controller.resolveLeave('discard'));
assert(!controller.leaveOpen && !controller.dirty);
assert.equal(controller.discardRevision,beforeDiscard+1);
assert.equal(controller.tree.id,'a','discard keeps the tree open');
assert.equal(controller.tree.name,'A','discard restores the saved version');
assert.equal(controller.view,'table','discard preserves the view');
assert.equal(putCount,0,'discard does not write to the server');
assert(!(await listDrafts('u')).some(d=>d.treeId==='a'),'discarded work must not reappear as a recovery draft');
assert((await listDrafts('u')).some(d=>d.treeId==='b'),'other trees keep their recovery drafts');
await dirtyTree();
await act(async()=>controller.openSaveOptions());
await act(async()=>controller.resolveLeave('draft'));
assert.equal(controller.tree.id,'a','saving a draft from status keeps the tree open');
assert(controller.dirty && !controller.leaveOpen);
assert((await listDrafts('u')).some(d=>d.treeId==='a'));
await act(async()=>controller.openSaveOptions());
await act(async()=>controller.resolveLeave('save'));
assert.equal(controller.tree.id,'a','saving from status keeps the tree open');
assert(!controller.dirty && !controller.leaveOpen);
assert.equal(putCount,1);
putCount=0;
await dirtyTree();await act(async()=>controller.goHome());assert(controller.leaveOpen && !controller.savingInPlace);assert(controller.dirty);await act(async()=>controller.cancelLeave());assert.equal(controller.tree.id,'a');assert(controller.dirty);
await act(async()=>controller.goHome());await act(async()=>controller.resolveLeave('draft'));assert.equal(controller.tree,null);assert((await listDrafts('u')).some(d=>d.treeId==='a'));assert.equal(putCount,0);
await dirtyTree();await act(async()=>controller.goHome());await act(async()=>controller.resolveLeave('discard'));assert.equal(controller.tree,null);assert(!(await listDrafts('u')).some(d=>d.treeId==='a'));
await dirtyTree();failSave=true;await act(async()=>controller.openTree('b'));await act(async()=>controller.resolveLeave('save'));assert.equal(controller.tree.id,'a');assert(controller.dirty);assert(controller.leaveOpen);
failSave=false;await act(async()=>controller.resolveLeave('save'));assert.equal(controller.tree.id,'b');assert(!controller.leaveOpen);assert(!controller.dirty);
assert.equal(controller.modal,'drafts','entering a tree with a saved draft opens its choices');assert.equal(controller.draftTreeId,'b');
const selectedDraft=controller.draftItems.find(d=>d.treeId==='b');assert(selectedDraft);confirmForTest=()=>{throw Error('tree-entry deletion must not ask for confirmation')};
await act(async()=>controller.deleteSavedDraft(selectedDraft));assert(!(await listDrafts('u')).some(d=>d.treeId==='b'));assert.equal((await listDrafts('v')).length,1);assert.equal(controller.modal,null,'choosing delete closes the entry dialog');
await saveDraft('u',{...source,id:'b'});await act(async()=>controller.setModal('drafts'));
const restoreChoice=(await listDrafts('u')).find(d=>d.treeId==='b');await act(async()=>controller.restoreDraft(restoreChoice));assert.equal(controller.modal,null,'choosing restore closes the entry dialog');
await saveDraft('u',{...source,id:'c'});await act(async()=>controller.setDraftTreeId(null));await act(async()=>controller.setModal("drafts"));
const generalDraft=(await listDrafts('u')).find(d=>d.treeId==='c');assert(generalDraft);let confirmations=0;confirmForTest=()=>{confirmations++;return false};await act(async()=>controller.deleteSavedDraft(generalDraft));assert.equal(confirmations,1);assert((await listDrafts('u')).some(d=>d.treeId==='c'));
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
// Save failures and successes retain their source message while an open
// workspace switches languages. No real network or user data is used.
await act(async()=>controller.setLanguage('de'));
assert.equal(controller.error, 'Entwurf konnte auf diesem Gerät nicht gespeichert werden.');
failSave=true;
await act(async()=>controller.save());
assert.equal(controller.error, 'Speicherkonflikt.');
await act(async()=>controller.setLanguage('en'));
assert.equal(controller.error, 'Save conflict.');
await act(async()=>controller.setLanguage('ar'));
assert.equal(controller.error, messages.saveConflict);
failSave=false;
await act(async()=>controller.save());
assert.equal(controller.notice, messages.treeSaved);
await act(async()=>controller.setLanguage('en'));
assert.equal(controller.notice, 'Tree saved.');
await act(async()=>controller.setLanguage('de'));
assert.equal(controller.notice, 'Baum gespeichert.');
await act(async()=>controller.setLanguage('ar'));
assert.equal(controller.notice, messages.treeSaved);
console.log('PASS workspace notifications: API and draft errors, successful save, and live retranslation across AR/EN/DE');
console.log('PASS update: draft committed before reload, no server save or leave prompt, failed draft preserves editing');
// Actual controller list/purge: archive hides the tree and its property draft,
// restoration reveals both, only confirmed deletion prunes this account,
// and an older reply cannot delete after the signed-in account changes.
for(const id of ['active-life','archived-life','property_tree_archived-life','deleted-life','property_tree_deleted-life','legacy-missing','stale-life','meta_u'])
  await saveDraft('u',{...source,id,name:id});
await saveDraft('v',{...source,id:'deleted-life',owner:'v'});
lifecycleStates={'active-life':'active','archived-life':'archived','deleted-life':'deleted','stale-life':'active'};
const reopenDrafts=async()=>{await act(async()=>controller.setModal(null));await act(async()=>{controller.setDraftTreeId(null);controller.setModal('drafts');});};
await reopenDrafts();
const shown=()=>new Set(controller.draftItems.map(d=>d.treeId));
assert(shown().has('active-life'));assert(shown().has('meta_u'));assert(shown().has('legacy-missing'));
assert.equal(controller.draftStatuses.get('legacy-missing'),'unavailable');
for(const id of ['archived-life','property_tree_archived-life','deleted-life','property_tree_deleted-life'])assert(!shown().has(id));
assert(rows.has('u:archived-life')&&rows.has('u:property_tree_archived-life'),'archival must never delete either draft');
assert(!rows.has('u:deleted-life')&&!rows.has('u:property_tree_deleted-life'),'receipt purges normal and projected drafts');
assert(rows.has('v:deleted-life'),'other account draft is unaffected');
lifecycleStates.fail=true;await reopenDrafts();
assert(!shown().has('archived-life'),'a failed check must not unarchive a previously confirmed archived draft');
assert(rows.has('u:legacy-missing')&&rows.has('u:active-life'),'failed check never deletes unknown drafts');
lifecycleStates.fail=false;lifecycleStates['archived-life']='active';await reopenDrafts();
assert(shown().has('archived-life')&&shown().has('property_tree_archived-life'),'unarchive reveals preserved drafts');
// A direct successful deletion clears the local drafts even without a new
// network result, including a queued autosave for the same source.
await saveDraft('u',{...source,id:'direct-deleted',name:'Direct deleted'});
await saveDraft('u',{...source,id:'property_tree_direct-deleted',name:'Direct deleted projection'});
await act(async()=>controller.clearDeletedTreeDrafts('u','direct-deleted'));
assert(!rows.has('u:direct-deleted')&&!rows.has('u:property_tree_direct-deleted'));
// A Main Library recovery draft must not resurrect foreign collaboration
// metadata after permission changes. The owner fingerprint can remain equal.
{
 const node=(id,name,extra={})=>({id,name,kind:'item',parentId:null,props:[],image:'',description:'',color:'#abcdef',order:0,...extra});
 const revoked=node('shared:revoked','Revoked title',{metaPermissionReceived:[{name:'Previous owner',role:'read'}]});
 const authorized=node('shared:current','Current shared title',{metaPermissionReceived:[{name:'Current owner',role:'read'}]});
 const original=node('tree:own','Owned',{metaPermissionGiven:[{name:'Former collaborator',role:'read'}],metaNodeCount:1});
 const prior={...source,id:'meta_u',metaSnapshot:'same-own-fingerprint',nodes:[original,revoked]};
 const local={...prior,nodes:[{...original,description:'Staged annotation'},revoked]};
 const fresh={...prior,nodes:[{...original,metaPermissionGiven:[{name:'Current collaborator',role:'edit'}],metaNodeCount:1},authorized]};
 await saveDraft('u',local);
 const stored=rows.get('u:meta_u');
 assert(!stored.tree.nodes.some(n=>n.id===revoked.id));
 assert.equal(stored.tree.nodes[0].metaPermissionGiven,undefined);
 // Model a legacy IndexedDB draft created before collaboration rows were
 // excluded. Restore must be secure even with an older saved payload.
 const legacy={...stored,tree:local};rows.set('u:meta_u',legacy);
 const before=globalThis.fetch;
 globalThis.fetch=async(url,options)=>url==='/api/meta'&&!options?.body?Response.json(fresh):before(url,options);
 try{
  await act(async()=>{controller.setTree(null);controller.setDirty(false);});
  const recovery=(await listDrafts('u')).find(d=>d.treeId==='meta_u');
  await act(async()=>controller.restoreDraft(recovery,false,true));
  assert.equal(controller.tree.id,'meta_u');assert.equal(controller.dirty,true);
  assert(!controller.tree.nodes.some(n=>n.id===revoked.id));
  assert.deepEqual(controller.tree.nodes.find(n=>n.id===authorized.id),authorized);
  assert.equal(controller.tree.nodes.find(n=>n.id==='tree:own').description,'Staged annotation');
  assert.equal(controller.tree.nodes.find(n=>n.id==='tree:own').metaPermissionGiven[0].name,'Current collaborator');
  await act(async()=>{controller.setDirty(false);controller.setTree(null);});
 } finally {globalThis.fetch=before;}
}
lifecycleStates['stale-life']='deleted';let releaseLifecycle;lifecycleHold=new Promise(resolve=>{releaseLifecycle=resolve});
await reopenDrafts();
lifecycleOwner='v';await act(async()=>controller.setUser({id:'v',email:'v@test.example',role:'user',must_change:0}));
await act(async()=>releaseLifecycle());
assert(rows.has('u:stale-life'),'late response from old account cannot purge its draft');
assert(controller.draftItems.every(d=>d.owner==='v'),'late response must not expose old account drafts');
console.log('PASS draft lifecycle controller: archive/restore, durable proof, unknowns retained, projection and account isolation, stale request protection');
await act(async()=>instance.unmount());
console.log('PASS leave workflow: cancel preserves edits, draft persists before navigation, discard removes only current draft, failed Save blocks navigation, successful Save continues to requested tree');

// A visitor can star a node directly without touching its action menu or
// tree data. Only matches remain in each view with favorites and filters combined.
const {WorkspaceContext}=await import('../src/workspace/context.tsx');
const {default:FavoriteNodes}=await import('../src/features/tree-editor/components/toolbar/FavoriteNodes.tsx');
const {default:NodeActions}=await import('../src/features/tree-editor/components/node-actions/NodeActions.tsx');
const {useTreePresentation}=await import('../src/features/tree-editor/hooks/useTreePresentation.ts');
const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
const linked=(id,parentId,kind,name)=>({id,parentId,kind,name,description:'',image:'',color:'#123456',props:[],order:0});
const favoritesTree={...source,id:'public-t',owner:'v',visibility:'public',nodes:[linked('r',null,'category','First'),linked('sub','r','category','Nested'),linked('fav','sub','item','Target'),linked('x',null,'category','Target unrelated')]};
let presentation;
function FavoritesProbe(){
  store=useSettings();
  presentation=useTreePresentation(favoritesTree,undefined,'u');
  const [ops,setOps]=React.useState(null);
  return React.createElement(WorkspaceContext.Provider,{value:{...presentation,toggleFavoriteForNode:presentation.toggleFavorite,tree:favoritesTree,user:{id:'u'},$tr:(s)=>s,owned:false,ops,setOps}},
    React.createElement(FavoriteNodes),
    ...favoritesTree.nodes.map(node=>React.createElement(NodeActions,{node,key:node.id})));
}
await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Preferences,null,React.createElement(FavoritesProbe))));});
await act(async()=>store.load('u'));
const byLabel=(label)=>instance.root.findAllByType('button').find((b)=>b.props['aria-label']===label);
const filterStar=()=>byLabel(messages.favoriteNodes);
const actionEvent={stopPropagation(){this.stopped=true},stopped:false};
for(const name of ['First','Target']){
 await act(async()=>byLabel(messages.addNodeToFavorites+': '+name).props.onClick(actionEvent));
 assert(actionEvent.stopped,'direct star does not trigger selecting the row or flipping the card');
 assert(byLabel(messages.removeNodeFromFavorites+': '+name));
}
assert.deepEqual(store.values['tree:public-t:favorites'],['r','fav']);
await act(async()=>{presentation.setSelected('x',false);filterStar().props.onClick()});
assert.equal(filterStar().props['aria-pressed'],true);
assert.equal(presentation.selected,'r','a non-favorite does not stay selected');
assert.deepEqual(presentation.outlineRows.map(({node,depth})=>[node.id,depth]),[['r',0],['fav',1]]);
assert.deepEqual(presentation.filteredTreeNodes().map(({id,parentId})=>[id,parentId]),[['r',null],['fav','r']]);
for(const view of ['tree','table','grid','slides']){
 await act(async()=>{presentation.setView(view);presentation.setScope(null);presentation.setSearch('target');});
 assert.equal(presentation.view,view);
 assert.equal(presentation.selected,'fav');
 const rows=view==='tree'?presentation.outlineRows.map(row=>row.node):view==='table'?presentation.visibleRows.map(row=>row.node):presentation.levelNodes;
 assert.deepEqual(rows.map(node=>node.id),['fav']);
 await act(async()=>presentation.setFilterRule('kind',{...defaultRule('select'),value:'category'}));
 assert.equal(presentation.selected,null,'the column filter combines with search and favorites');
 await act(async()=>presentation.clearFilters());
 assert(presentation.favoritesOnly,'clearing search and column filters leaves the favorites toggle alone');
}
await act(async () => {
  presentation.setView("table");
  presentation.setSearchOptions({ ...defaultRule(), field: "p:no-longer-visible" });
  presentation.setSearch("Target");
});
assert.deepEqual(presentation.visibleRows.map(({ node }) => node.id), ["fav"], "missing fields fall back to all-field search");
assert.equal(presentation.matchingExportFilters(favoritesTree.nodes[3]), true, "filter-only export does not inherit the favorites toggle");
await act(async () => {
  presentation.setSearchOptions({ ...defaultRule(), operator: "regex", field: "all" });
  presentation.setSearch("[");
  presentation.setSort({ key: "name", dir: -1 });
});
assert.equal(presentation.filterErrors.length, 1);
assert.deepEqual(presentation.visibleRows, []);
assert.equal(presentation.matchingExportFilters(favoritesTree.nodes[2]), false);
await act(async () => presentation.clearFilters());
assert.equal(presentation.sort, null);
assert.equal(presentation.search, "");
assert.equal(presentation.favoritesOnly, true);
await act(async () => presentation.setView('slides'));
await act(async()=>presentation.depth(favoritesTree.nodes[0]));
assert.equal(presentation.scope,'r');assert.deepEqual(presentation.levelNodes.map(node=>node.id),['fav']);
await act(async()=>byLabel(messages.removeNodeFromFavorites+': Target').props.onClick(actionEvent));
assert.deepEqual(store.values['tree:public-t:favorites'],['r']);
assert.equal(presentation.selected,null);
await act(async()=>filterStar().props.onClick());
assert.equal(filterStar().props['aria-pressed'],false);
assert.deepEqual(presentation.levelNodes.map(node=>node.id),['sub']);
assert.equal(favoritesTree.nodes.length,4);
await act(async()=>instance.unmount());
console.log('PASS favorite nodes: private preferences; visible star, subtree hierarchy, combined search and column filters across the four views');

const interfaceModesModule=await import('../src/shared/preferences/interface-profiles.ts');
const {interfaceProfileKey,defaultInterfaceProfiles,normalizeInterfaceProfiles,changeInterfaceFeature}=interfaceModesModule;
assert.ok(validPreferenceKey(interfaceProfileKey));
assert.equal(normalizeInterfaceProfiles(undefined).active,'advanced','existing users retain the full interface');
const simple=changeInterfaceFeature({...defaultInterfaceProfiles,active:'simple'},'simple','schema',true);
assert.ok(simple.shown.simple.includes('schema'));
assert.deepEqual(simple.shown.advanced,defaultInterfaceProfiles.shown.advanced);
const advanced=changeInterfaceFeature(simple,'advanced','schema',false);
assert.ok(!advanced.shown.advanced.includes('schema') && advanced.shown.simple.includes('schema'));
assert.deepEqual(JSON.parse(validatePreferenceValue(advanced,interfaceProfileKey)),advanced);
assert.deepEqual(normalizeInterfaceProfiles({active:'unknown',shown:{simple:['transfer','transfer','adminOverride']}}).shown.simple,['transfer','expressions','inlineEditing']);
const legacyProfile=normalizeInterfaceProfiles({active:"simple",shown:{simple:["favorites"],advanced:["schema"]}});
assert.deepEqual(legacyProfile.shown.simple,["favorites","expressions","inlineEditing"]);
assert.deepEqual(legacyProfile.shown.advanced,["schema","expressions","inlineEditing"]);
const hiddenExpressions=changeInterfaceFeature(legacyProfile,"simple","expressions",false);
assert.deepEqual(normalizeInterfaceProfiles(hiddenExpressions),hiddenExpressions);
assert.deepEqual(JSON.parse(validatePreferenceValue(hiddenExpressions,interfaceProfileKey)),hiddenExpressions);
assert(!hiddenExpressions.shown.simple.includes("expressions"));
assert(hiddenExpressions.shown.advanced.includes("expressions"));
const {parsePortableSettings,extractPortableSettings}=await import('../src/shared/preferences/portable-settings.ts');
const portableProfile=extractPortableSettings({[interfaceProfileKey]:hiddenExpressions});
assert.deepEqual(parsePortableSettings(portableProfile,"application").values.interfaceProfiles,hiddenExpressions);
const oldPortableProfile=extractPortableSettings({[interfaceProfileKey]:{active:"simple",shown:{simple:["favorites"],advanced:["schema"]}}});
assert.deepEqual(normalizeInterfaceProfiles(parsePortableSettings(oldPortableProfile,"application").values.interfaceProfiles),legacyProfile);
const {default:InterfaceProfileSettings}=await import('../src/features/preferences/components/InterfaceProfileSettings.tsx');
function ProfileSettingsProbe(){store=useSettings();return React.createElement(WorkspaceContext.Provider,{value:{$tr:x=>x}},React.createElement(InterfaceProfileSettings));}
const priorFetch=globalThis.fetch;
globalThis.fetch=ordinaryPreferenceFetch;
remote.u[interfaceProfileKey]={active:"simple",shown:{simple:["favorites"],advanced:["schema"]}};
const mountProfile=async()=>{await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(ProfileSettingsProbe)));});await act(()=>store.load("u"));};
await mountProfile();
const profileInput=feature=>instance.root.findByProps({"data-interface-feature":feature});
assert.equal(profileInput("inlineEditing").props.checked,true);
await act(()=>profileInput("inlineEditing").props.onChange({currentTarget:{checked:false}}));
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.equal(remote.u[interfaceProfileKey].schemaVersion,1);
assert.deepEqual(remote.u[interfaceProfileKey].shown.simple,["favorites","expressions"]);
assert.deepEqual(remote.u[interfaceProfileKey].shown.advanced,["schema","expressions","inlineEditing"]);
await act(()=>instance.unmount());
await mountProfile();
assert.equal(profileInput("inlineEditing").props.checked,false,"new explicit off survives provider and server reload");
const restore=instance.root.findAllByType('button').find(button=>button.children.includes(messages.restoreInterfaceModes));
await act(()=>restore.props.onClick());
await act(async()=>{await new Promise(r=>setTimeout(r,450));});
assert.deepEqual(remote.u[interfaceProfileKey].shown,defaultInterfaceProfiles.shown);
assert.equal(remote.u[interfaceProfileKey].active,"simple","restore preserves active profile");
await act(()=>instance.unmount());
globalThis.fetch=priorFetch;



assert.equal(validPreferenceKey('account:showArchivedLibrary'),true);
assert.equal(validatePreferenceValue(true,'account:showArchivedLibrary'),'true');
assert.throws(()=>validatePreferenceValue('true','account:showArchivedLibrary'));
const {archivedLibraryFolders,treeArchivedInLibrary}=await import('../src/domain/library/archive-state.ts');
const hiddenLibraryFolders=archivedLibraryFolders([
 {id:'root',parent:null,archived:1},{id:'a',parent:'root'},{id:'leaf',parent:'a'},{id:'active',parent:null},
]);
assert.deepEqual([...hiddenLibraryFolders],['root','a','leaf']);
assert.equal(treeArchivedInLibrary({folder:'leaf'},hiddenLibraryFolders),true);
assert.equal(treeArchivedInLibrary({folder:'active'},hiddenLibraryFolders),false);
assert.equal(treeArchivedInLibrary({folder:null,archived:1},hiddenLibraryFolders),true);
