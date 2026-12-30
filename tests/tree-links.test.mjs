import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import React from 'react';
import { act, create } from 'react-test-renderer';

registerHooks({resolve(specifier, context, next) {
  if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
    const resolved = new URL(specifier + '.ts', context.parentURL);
    if (existsSync(fileURLToPath(resolved))) return {url:resolved.href,shortCircuit:true};
  }
  return next(specifier, context);
}});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { treeShareUrl, replaceTreeAddress, validTreeAddressId } = await import('../src/workspace/navigation/tree-address.ts');
const { useWorkspaceTreeLink } = await import('../src/workspace/navigation/useWorkspaceTreeLink.ts');
assert.equal(treeShareUrl('public-tree', 'https://example.test/?check=154#verify=secret'),
  'https://example.test/?tree=public-tree');
assert.equal(validTreeAddressId('meta_owner'),false);
assert.equal(validTreeAddressId('system-code'),false);
assert.equal(validTreeAddressId('a/b'),false);
const { shareTreeFromMobile } = await import('../src/workspace/navigation/share-tree.ts');
const shareData = { title: 'Tree', url: 'https://example.test/?tree=public-tree' };
const callsToShare = [];
const webShare = async data => callsToShare.push(data);
const phone = {matchMedia: () => ({matches:true}), navigator: {share:webShare}};
assert.equal(await shareTreeFromMobile(phone, shareData), true);
assert.deepEqual(callsToShare, [shareData]);
assert.equal(await shareTreeFromMobile({...phone,navigator:{}}, shareData), false);
assert.equal(await shareTreeFromMobile({...phone,matchMedia:()=>({matches:false})}, shareData), false);
assert.equal(await shareTreeFromMobile({...phone,navigator:{share:async()=>{throw new DOMException('Canceled','AbortError');}}}, shareData), true);
assert.equal(await shareTreeFromMobile({...phone,navigator:{share:async()=>{throw new Error('Unsupported');}}}, shareData), false);
assert.equal(await shareTreeFromMobile({...phone,navigator:{},aghsanShareTree:url=>url===shareData.url}, shareData), true);


const host = Object.assign(new EventTarget(), {
  location: { href: 'https://example.test/?tree=test-tree&keep=1' },
  history: { state: { unrelated: true }, replaceState(state, title, url) {
    this.state = state;
    host.location.href = String(url);
  } },
});
globalThis.window = host;
const calls = [];
let recorded;
function Harness({ready = true, viewerId = null, treeId = null}) {
  recorded = useWorkspaceTreeLink({ready,viewerId,treeId,openLinkedTree: async id => {
    calls.push([viewerId,id]);
    return viewerId ? 'opened' : 'unavailable';
  }});
  return null;
}
let instance;
await act(async () => { instance = create(React.createElement(Harness,{ready:false})); });
assert.equal(calls.length,0);
await act(async () => { instance.update(React.createElement(Harness)); });
assert.equal(recorded.unavailable,true);
assert.deepEqual(calls,[[null,'test-tree']]);
await act(async () => { instance.update(React.createElement(Harness)); });
assert.equal(calls.length,1);
await act(async () => { instance.update(React.createElement(Harness,{viewerId:'authorized'})); });
assert.deepEqual(calls,[[null,'test-tree'],['authorized','test-tree']]);
assert.equal(recorded.unavailable,false);
host.history.state.__aghsanMobileSidebar = {token:'test'};
await act(async () => { instance.update(React.createElement(Harness,{viewerId:'authorized',treeId:'new-tree'})); });
assert.match(host.location.href,/tree=test-tree/,'do not overwrite the mobile sidebar Back entry');
delete host.history.state.__aghsanMobileSidebar;
host.dispatchEvent(new Event('popstate'));
assert.equal(host.location.href,'https://example.test/?tree=new-tree&keep=1');
await act(async () => recorded.clear());
assert.equal(host.location.href,'https://example.test/?keep=1');
assert.deepEqual(host.history.state,{unrelated:true});
replaceTreeAddress(host,'meta_owner');
assert.equal(host.location.href,'https://example.test/?keep=1');
await act(async () => instance.unmount());
console.log('PASS tree links: copy a clean URL, use existing access, retry after sign-in, preserve transient history and clear on Home');

// Browser entries model the Android WebView's same-document history.
// Opening the first tree replaces the initial address; later visits push
// distinct entries, transient drawer steps are consumed before tree Back.
const entries = [{state:{unrelated:true},url:'https://example.test/'}];
let at=0, queue=[];
const historyHost=Object.assign(new EventTarget(),{location:{href:entries[0].url},history:{
  get state(){return entries[at].state},
  replaceState(state,_title,url=entries[at].url){entries[at]={state,url:String(url)};historyHost.location.href=String(url)},
  pushState(state,_title,url=entries[at].url){entries.splice(at+1);entries.push({state,url:String(url)});at++;historyHost.location.href=String(url)},
  go(delta){queue.push(delta)},back(){this.go(-1)},
  flush(){const delta=queue.shift();if(delta===undefined)return;at+=delta;assert(at>=0&&at<entries.length);historyHost.location.href=entries[at].url;historyHost.dispatchEvent(new Event('popstate'))}
}});
globalThis.window=historyHost;
let historyHook, selectTree, decide;
const traversed=[];
function HistoryHarness(){
  const [id,setId]=React.useState(null);selectTree=setId;
  historyHook=useWorkspaceTreeLink({ready:true,viewerId:'authorized',treeId:id,openLinkedTree:async()=> 'unavailable',
    openHistoryTree:async target=>{
      traversed.push(target);
      const result=await new Promise(resolve=>{decide=resolve});
      if(result==='opened')setId(target);
      return result;
    }});
  return null;
}
await act(async()=>{instance=create(React.createElement(HistoryHarness))});
for(const id of ['A','B','C'])await act(async()=>selectTree(id));
assert.equal(at,2);assert.equal(entries.length,3);
assert.match(historyHost.location.href,/tree=C/);
historyHost.history.pushState({...historyHost.history.state,__aghsanMobileSidebar:{token:'test'}},'');
await act(async()=>{historyHost.history.back();historyHost.history.flush()});
assert.deepEqual(traversed,[],'Back closes drawer before navigating trees');
assert.equal(at,2);
await act(async()=>{historyHost.history.back();historyHost.history.flush()});
assert.deepEqual(traversed,['B']);
await act(async()=>decide('cancelled'));
await act(async()=>historyHost.history.flush());
assert.equal(at,2);assert.match(historyHost.location.href,/tree=C/);
await act(async()=>{historyHost.history.back();historyHost.history.flush()});
await act(async()=>decide('opened'));
assert.equal(at,1);assert.match(historyHost.location.href,/tree=B/);
await act(async()=>{historyHost.history.back();historyHost.history.flush()});
await act(async()=>decide('opened'));
assert.equal(at,0);assert.match(historyHost.location.href,/tree=A/);
assert.deepEqual(traversed,['B','B','A']);
assert.equal(entries.length,4,'no duplicate visit pushed by Back');
await act(async()=>{historyHost.history.go(1);historyHost.history.flush()});
await act(async()=>decide('opened'));
assert.equal(at,1);assert.match(historyHost.location.href,/tree=B/);
await act(async()=>{historyHook.clear();selectTree(null)});
await act(async()=>{historyHost.history.back();historyHost.history.flush()});
assert.equal(traversed.length,4,'Home does not reopen old session visits');
assert.equal(new URL(historyHost.location.href).searchParams.has('tree'),false);
for(const id of ['A','meta_authorized','B'])await act(async()=>selectTree(id));
await act(async()=>{historyHost.history.back();historyHost.history.flush()});
assert.equal(traversed.at(-1),'meta_authorized');
await act(async()=>decide('opened'));
assert.equal(new URL(historyHost.location.href).searchParams.has('tree'),false,'never expose the private administrative tree in the URL');
await act(async()=>{historyHost.history.back();historyHost.history.flush()});
await act(async()=>decide('opened'));
assert.match(historyHost.location.href,/tree=A/);
// A mixed sequence must preserve each actual visited workspace, including
// the projected properties of a particular asset, not the underlying editor.
await act(async()=>{historyHook.clear();selectTree(null)});
const mixed=['A','system-interface','property_tree_system-interface','system-permissions','property_tree_A','meta_authorized','system-tests','B'];
for (const id of mixed) {
  await act(async()=>selectTree(id));
  assert.equal(new URL(historyHost.location.href).searchParams.get('tree'),id==='A'||id==='B'?id:null);
}
const mixedEnd=at;
for(const target of mixed.slice(0,-1).reverse()) {
  await act(async()=>{historyHost.history.back();historyHost.history.flush()});
  assert.equal(traversed.at(-1),target);
  await act(async()=>decide('opened'));
  assert.equal(new URL(historyHost.location.href).searchParams.get('tree'),target==='A'?target:null);
}
assert.equal(at,mixedEnd-mixed.length+1);
await act(async()=>{historyHost.history.go(1);historyHost.history.flush()});
assert.equal(traversed.at(-1),'system-interface');
await act(async()=>decide('cancelled'));
await act(async()=>historyHost.history.flush());
assert.equal(at,mixedEnd-mixed.length+1);
assert.equal(new URL(historyHost.location.href).searchParams.get('tree'),'A');
assert.equal(validTreeAddressId('system-permissions'),false);
assert.equal(validTreeAddressId('property_tree_system-interface'),false);
await act(async()=>instance.unmount());
console.log('PASS tree visit history: Back C→B→A, drawer-first, cancelled and confirmed leave, forward and Home boundary');

// Actual browser Back/Forward entry point, with preference snapshots and
// explicit intent batched in the same event as ordinary tree actions.
const {treeVisitLocation}=await import('../src/workspace/navigation/useWorkspaceTreeLink.ts');
let move,automatic,open,active,revoked,visitHook;
const contexts=[];
function PlaceHarness(){
  const [id,setId]=React.useState(null);
  const [places,setPlaces]=React.useState({});
  const location=id?treeVisitLocation(places[id]):undefined;
  active={id,location};
  visitHook=useWorkspaceTreeLink({ready:true,viewerId:'authorized',treeId:id,location,openLinkedTree:async()=> 'unavailable',
    openHistoryTree:async target=>{
      if(target===revoked)return 'unavailable';
      setId(target);return 'opened';
    }, restoreLocation:(target,context)=>{
      contexts.push([target,context]);setPlaces(p=>({...p,[target]:context}));
    }});
  open=setId;
  automatic=context=>setPlaces(p=>({...p,[id]:{...p[id],...context}}));
  move=context=>{visitHook.markLocation(id);automatic(context);};
  return null;
}
await act(async()=>{instance=create(React.createElement(PlaceHarness));});
await act(async()=>open('A'));
const first=at;
await act(async()=>move({view:'table',selected:'a'}));
await act(async()=>move({view:'grid',scope:'a',selected:'b',expanded:['a']}));
await act(async()=>move({view:'slides',scope:'a',selected:'c',slide:1}));
assert.equal(at,first+3);
await act(async()=>move({view:'slides',scope:'a',selected:'c',slide:1}));
await act(async()=>automatic({expanded:['a','b']}));
assert.equal(at,first+3,'same location and automatic changes create no entries');
await act(async()=>open('system-permissions'));
await act(async()=>move({view:'table',selected:'group'}));
await act(async()=>open('property_tree_A'));
await act(async()=>move({view:'grid',scope:'folder',selected:'property'}));
await act(async()=>open('B'));
const back=async()=>act(async()=>{historyHost.history.back();historyHost.history.flush();});
for(const [id,view,selected] of [
 ['property_tree_A','grid','property'],['property_tree_A','tree',undefined],['system-permissions','table','group'],['system-permissions','tree',undefined],
 ['A','slides','c'],['A','grid','b'],['A','table','a'],['A','tree',undefined],
]){
  await back();assert.equal(active.id,id);assert.equal(active.location.view,view);assert.equal(active.location.selected,selected);
  assert.equal(new URL(historyHost.location.href).searchParams.get('tree'),id==='A'?'A':null);
}
assert.equal(at,first,'Back consumes places within every tree before earlier trees');
await act(async()=>{historyHost.history.go(1);historyHost.history.flush();});
assert.equal(active.location.selected,'a','Forward restores exact context');
// A fullscreen step must close before queued within-tree navigation becomes
// visible to subsequent Back presses; it must not discard those locations.
historyHost.history.pushState({...historyHost.history.state,__aghsanWorkspaceFullscreen:{token:'test'}},'');
await act(async()=>move({view:'grid',scope:'a',selected:'b'}));
await act(async()=>move({selected:'c'}));
assert.equal(historyHost.history.state.__aghsanWorkspaceFullscreen.token,'test');
await back();assert.equal(active.location.selected,'c');assert.equal(historyHost.history.state.__aghsanWorkspaceFullscreen,undefined);
await back();assert.equal(active.location.selected,'b');
await back();assert.equal(active.location.selected,'a');
await act(async()=>open('unavailable-tree'));
await act(async()=>open('C'));
revoked='unavailable-tree';
await back();await act(async()=>historyHost.history.flush());
assert.equal(active.id,'A','revoked intermediate trees are skipped, within the current session');
await act(async()=>instance.unmount());
console.log('PASS chronological Back: views, nodes, branch/slide snapshots, system/property trees, duplicate/automatic exclusion, fullscreen-first and revoked tree skip');
