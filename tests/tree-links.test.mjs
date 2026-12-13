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
