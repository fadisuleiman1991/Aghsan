import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {create,act} from 'react-test-renderer';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){for(const ext of ['.tsx','.ts']){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith('file:')&&/\.tsx?$/.test(url)&&!url.includes('node_modules')){const file=fileURLToPath(url);return {format:'module',source:ts.transpileModule(readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { InstallAppProvider, InstallSettingsAction } = await import('../src/features/install/InstallApp.tsx');
const { installOptOut } = await import('../src/features/install/install-policy.ts');
const map = (m = new Map()) => ({
  getItem: key => m.get(key) ?? null,
  setItem: (key, value) => m.set(key, value),
  removeItem: key => m.delete(key),
});
const persistent = map();
const listeners = new Map();
function environment(userAgent, standalone = false) {
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { userAgent, platform: "", maxTouchPoints: 1 } });
  globalThis.sessionStorage = map();
  globalThis.localStorage = persistent;
  globalThis.window = {
    matchMedia: () => ({ matches: standalone }),
    addEventListener: (key, cb) => listeners.set(key, cb),
    removeEventListener: key => listeners.delete(key),
  };
}
const mount = async () => {
  let app;
  await act(async () => { app = create(React.createElement(InstallAppProvider, null, React.createElement(InstallSettingsAction))); });
  return app;
};
const click = async button => { await act(async () => button.props.onClick()); };
const close = async app => { await act(async () => app.unmount()); };

environment("Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)");
let app = await mount();
let banner = app.root.findByType("aside");
await click(banner.findAllByType("button")[1]);
assert.match(banner.findByProps({ role: "status" }).children.join(""), /Safari/);
await act(async () => banner.findByType("input").props.onChange({ currentTarget: { checked: true } }));
await click(banner.findAllByType("button")[0]);
assert.equal(persistent.getItem(installOptOut), "1");
assert.equal(app.root.findAllByType("aside").length, 0);
await click(app.root.findByType("button"));
assert.match(app.root.findByProps({ role: "status" }).children.join(""), /Safari/);
await close(app);

environment("Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)");
app = await mount();
assert.equal(app.root.findAllByType("aside").length, 0);
assert.equal(app.root.findAllByType("button").length, 1);
await close(app);

persistent.removeItem(installOptOut);
environment("Mozilla/5.0 (Linux; Android 15) Chrome/133.0.0.0 Mobile Safari/537.36");
app = await mount();
let opened = 0, suppressed = false;
listeners.get("beforeinstallprompt")({
  preventDefault: () => { suppressed = true; },
  prompt: async () => { opened++; },
  userChoice: Promise.resolve({ outcome: "accepted" }),
});
assert.equal(opened, 0);
assert.equal(suppressed, true);
await click(app.root.findByType("aside").findAllByType("button")[1]);
assert.equal(opened, 1);
assert.equal(app.root.findAllByType("aside").length, 0);
await close(app);

for (const [ua, standalone] of [
  ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", false],
  ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)", true],
]) {
  environment(ua, standalone);
  app = await mount();
  assert.equal(app.root.findAllByType("aside").length, 0);
  assert.equal(app.root.findAllByType("button").length, 0);
  assert.equal(listeners.has("beforeinstallprompt"), standalone);
  await close(app);
}
console.log("PASS install UI: mobile onboarding, Safari fallback, persistent opt-out, Settings access, user-triggered native prompt, desktop and standalone suppression");
