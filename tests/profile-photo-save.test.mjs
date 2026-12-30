import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { SettingsStore, useSettings } = await import('../src/features/preferences/settings-store.tsx');
const { default: AccountProfile } = await import('../src/features/accounts/components/AccountProfile.tsx');
const { messages } = await import('../src/shared/i18n/translations.ts');
const requests = [];
const profileEvents = [];
let hasStoredPhoto = false, storedVisible = false;
let storedName;
globalThis.fetch = async (path, init) => {
  if(path==='/api/preferences') return Response.json({owner:'profile-fixture',values:storedName?{'account:displayProfile':storedName}:{}});
  assert.match(path, /^\/api\/community/);
  if (!init.body) return Response.json({ photo:hasStoredPhoto, visible:storedVisible });
  const request = JSON.parse(init.body);
  requests.push(request);
  if(Object.hasOwn(request,'base64')) hasStoredPhoto = !!request.base64;
  if(Object.hasOwn(request,'enabled')) storedVisible = request.enabled;
  storedName=request.profile;
  return Response.json({ok:true,profile:request.profile});
};
globalThis.window = { dispatchEvent:event => profileEvents.push(event.type) };
globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){},length:0};
globalThis.Image = class {
  naturalWidth = 240;
  naturalHeight = 240;
  async decode() {}
};
globalThis.document = { createElement: () => ({
  getContext: () => ({ fillRect(){}, drawImage(){} }),
  toDataURL: () => 'data:image/jpeg;base64,fixture',
}) };
const user = { id:'profile-fixture', role:'user' };
const notices = [];
let settings;
function LoadSettings() { settings=useSettings(); return React.createElement(AccountProfile); }
const content = () => React.createElement(SettingsStore,null,
  React.createElement(WorkspaceContext.Provider,{value:{
    user, modal:'account', language:'ar', $tr:key=>key, busy:false, setNotice:value=>notices.push(value),
  }},React.createElement(LoadSettings)));
let instance;
const mount = async () => { await act(async () => { instance=create(content()); }); await act(async()=>settings.load(user.id)); };
const unmount = async () => { await act(async ()=>instance.unmount()); };
const find = (type,pred) => instance.root.findAllByType(type).find(p=>pred(p.props));
const fillName = () => act(async () => find('input',p=>p.autoComplete==='name').props.onChange({target:{value:'Fixture Name'}}));
const submit = () => act(async () => instance.root.findByType('form').props.onSubmit({preventDefault(){}}));
const select = () => act(async () => {
  find('input',p=>p.type==='file').props.onChange({currentTarget:{files:[new File(['test'],'fixture.jpg',{type:'image/jpeg'})],value:''}});
});
const discovery = () => instance.root.findByProps({className:'inline-preference-check'}).findByType('input');
const toggle=checked=>act(async()=>discovery().props.onChange({currentTarget:{checked}}));
await mount();
assert.equal(find('small',p=>p.children===messages.accountUsernameHelp),undefined,'username guidance no longer consumes space in the profile');
assert.equal(find('p',p=>p.children===messages.communityVisibilityHelp),undefined,'discoverability guidance moved to the information icon');
await fillName();
await select();
assert.ok(find('p',p=>p.role==='status'&&p.children===messages.accountPhotoPendingSave),'pending photo save state stays visible');
await toggle(true);
assert.ok(find('img',p=>p.src==='data:image/jpeg;base64,fixture'));
assert.deepEqual(requests, [], 'a preview and the visibility switch do not write before Save');
await unmount();
await mount();
assert.equal(find('img',()=>true),undefined,'closing discards an unsaved preview');
assert.equal(discovery().props.checked,false,'closing discards unsaved visibility');
await fillName();
await select();
await toggle(true);
await submit();
assert.equal(requests.length,1);
assert.deepEqual(requests[0],{action:'profile',owner:user.id,profile:{primaryName:'Fixture Name',arabicName:'',followLanguage:false},base64:'fixture',enabled:true});
assert.equal(notices.at(-1),messages.accountProfileSaved);
assert.deepEqual(profileEvents,['aghsan-profile-photo']);
await act(async ()=>find('button',p=>p.children?.includes?.(messages.removeImage)).props.onClick());
assert.equal(requests.length,1,'removal is also staged until save');
await submit();
assert.equal(requests.at(-1).action,'profile');
assert.equal(requests.at(-1).base64,null);
assert.equal(storedVisible,true,'saving photo without a visibility edit preserves existing visibility');
await toggle(false);
assert.equal(storedVisible,true,'hiding before Save is also only staged');
await submit();
assert.equal(storedVisible,false);
await unmount();
console.log('PASS profile photo first, save-only change and removal, and close discards an unsaved picture');
