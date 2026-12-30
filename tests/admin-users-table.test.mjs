import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

registerHooks({
  resolve(s, c, next) {
    if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
      for (const ext of [".tsx", ".ts"]) {
        const url = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url) && !url.includes("node_modules")) {
      const file = fileURLToPath(url);
      const source = ts.transpileModule(readFileSync(file, "utf8"), {
        fileName: file,
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
      }).outputText;
      return { format: "module", source, shortCircuit: true };
    }
    return next(url, c);
  },
});
const { AdminUserCards, AdminUsersTable } = await import("../src/features/accounts/components/AdminUsersDialog.tsx");
const { translateText } = await import("../src/shared/i18n/i18n.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const created = Date.UTC(2026, 11, 11);
const example = { id:"member", displayName:"Demo Person", arabicName:"عضو تجريبي", email:"test@example.test",
  role:"user", emailVerified:true, created, suspended:false, protected:false,
  recovery:{requestedAt:created, linkActive:false, needsAttention:true} };
const build = (accounts, language = "ar", emailEnabled = true, busy = false) => renderToStaticMarkup(React.createElement(AdminUsersTable, {
  accounts, language, emailEnabled, busy, onManage: () => assert.fail("render must not mutate"),
  dates:new Intl.DateTimeFormat(language, {dateStyle:"medium", timeZone:"UTC"}),
  translate: message => translateText(message, language),
}));
const html = build([example]);
const headingsOf = source => [...source.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(match=>match[1]);
assert.deepEqual(headingsOf(html), ["الاسم","البريد الإلكتروني","الدور","تاريخ التسجيل","معلومات أخرى","العمليات"]);
assert.deepEqual(headingsOf(build([example],"de")), ["Name","E-Mail-Adresse","Rolle","Registriert am","Weitere Informationen","Aktionen"]);
assert.match(html, /role="region" aria-label="إدارة المستخدمين" tabindex="0"/i);
assert.match(html, /<tbody><tr[^>]*><td class="admin-account-name"><bdi>عضو تجريبي<\/bdi><\/td><td class="admin-account-email"><bdi dir="ltr">test@example\.test/);
assert.match(html, /2026-12-11T00:00:00\.000Z/);
assert.match(html, /البريد مؤكّد[\s\S]*طلب استعادة كلمة المرور قيد الانتظار[\s\S]*إرسال رابط إعادة ضبط كلمة المرور/);
assert.equal((html.match(/<td[ >]/g) || []).length,6);
const manual = build([example], "ar", false);
assert.match(manual, /إنشاء رابط استعادة للمشاركة يدويًا/);
assert.match(manual, /<button[^>]*type="button"[^>]*class="action-button button primary"[^>]*>/);
assert.doesNotMatch(manual, /إرسال رابط إعادة ضبط كلمة المرور/);
const manualLive = build([{...example, recovery:{requestedAt:created,linkActive:true,manual:true,needsAttention:false}}], "ar", false);
assert.match(manualLive, /أُنشئ رابط يدوي صالح ولم يُرسل بالبريد/);
assert.doesNotMatch(manualLive, /<button[^>]*disabled=""[^>]*class="action-button button primary"/);
assert.doesNotMatch(build([{...example, recovery:{requestedAt:created,linkActive:true,needsAttention:false}}]), /<button[^>]*disabled=""[^>]*class="action-button button primary"/);
assert.match(html, /<tr data-recovery-pending="true"/);
assert.doesNotMatch(manualLive, /data-recovery-pending/);
assert.match(build([{...example,recovery:undefined}],"ar",false), /إنشاء رابط استعادة للمشاركة يدويًا/);
assert.doesNotMatch(build([{...example,recovery:undefined}],"ar",false), /data-recovery-pending/);
assert.match(build([{...example, suspended:true}]), /إعادة تفعيل الحساب/);
assert.doesNotMatch(build([{...example, suspended:true}]), /إنهاء الجلسات|إيقاف الحساب/);
const protectedHtml = build([{...example,protected:true,role:"admin"}]);
assert.equal((protectedHtml.match(/<td[ >]/g) || []).length,6);
assert(!protectedHtml.includes("<button"));
assert(protectedHtml.includes(messages.adminUserProtected));
assert.doesNotMatch(html, /<input/);
const css = readFileSync(new URL("../src/features/accounts/styles/admin-users.css", import.meta.url), "utf8");
assert.match(css, /\.admin-accounts-table-scroll\s*\{[^}]*max-inline-size:\s*100%[^}]*overflow-x:\s*auto/);
console.log("PASS semantic user-management table: localized headers and cells, accessible narrow-screen region, protected actions and recovery guards");


const cards = (accounts, emailEnabled = false, language = "ar") => renderToStaticMarkup(React.createElement(AdminUserCards, {
  accounts, language, emailEnabled, busy: false, onManage: () => assert.fail("render must not mutate"),
  dates: new Intl.DateTimeFormat(language, {dateStyle:"medium", timeZone:"UTC"}),
  translate: message => translateText(message, language),
}));
const compact = cards([example]);
assert.doesNotMatch(compact, /<table|<th[ >]/);
assert.match(compact, /<ul[^>]+role="list"[^>]+aria-label="إدارة المستخدمين"/);
assert.match(compact, /عضو تجريبي[\s\S]*test@example\.test[\s\S]*تاريخ التسجيل/);
assert.match(compact, /البريد مؤكّد[\s\S]*إنشاء رابط استعادة للمشاركة يدويًا/);
assert.doesNotMatch(cards([{...example,protected:true,role:"admin"}]), /<button/);
assert.match(cards([{...example,suspended:true}]), /إعادة تفعيل الحساب/);
assert.doesNotMatch(cards([{...example,suspended:true}]), /إنهاء الجلسات|إيقاف الحساب/);
assert.match(cards([example],true,"de"), /Demo Person[\s\S]*Registriert am[\s\S]*Link zum Zurücksetzen des Passworts senden/);
console.log("PASS compact accounts cards: no horizontal table, bilingual profile, and same protected/recovery actions");

// The new users asset uses the same server-authorized account fields and shared
// action implementation, not a second set of account permissions.
const {projectAdminUsersTree}=await import("../src/features/app-management/system-users-tree.ts");
const {groupSystemTreeOptions,visibleSystemTreeOptions,canOpenSystemTree}=await import("../src/features/app-management/system-tree-options.ts");
const accountTree=projectAdminUsersTree([example,{...example,id:"protected",role:"admin",protected:true}],s=>s,"ar",false);
assert.equal(accountTree.tree.owner,"aghsan-system");
assert.equal(accountTree.tree.id,"system-users");
assert.equal(accountTree.tree.visibility,"private");
assert.equal(accountTree.tree.nodes[0].name,"عضو تجريبي");
assert.ok(accountTree.tree.propertyDefinitions.every(p=>p.readOnly));
const props=Object.fromEntries(accountTree.tree.nodes[0].props.map(p=>[p.id,p.value]));
assert.equal(props["account-email"],example.email);
assert.equal(props["account-email-status"],messages.adminUserEmailVerified);
assert.equal(props["account-status"],messages.adminUserActive);
assert.equal(props["account-recovery"],messages.adminRecoveryPending);
assert.equal(props["account-info"],messages.emailDeliveryIsNotConfiguredConnectAn);
assert.match(props["account-registered"],/^2026-12-\d\d$/);
assert.equal(accountTree.targets.get("admin-user:protected").protected,true);
assert.deepEqual(groupSystemTreeOptions(visibleSystemTreeOptions(true)).map(g=>g.items.map(o=>o.id)),
  [["library","permissions","users","properties"],["interface","operations","code","tests"]]);
assert.equal(canOpenSystemTree("users",false,true),false);
assert.equal(canOpenSystemTree("users",true,true),true);
assert.equal(visibleSystemTreeOptions(false).some(o=>o.id==="users"),false);
const {useAdminUsers}=await import("../src/features/accounts/components/useAdminUsers.ts");
const {AppPromptContext}=await import("../src/shared/ui/AppPrompts.tsx");
const {create,act}=await import("react-test-renderer");
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let mgmt,confirmed=false,calls=[],prompts=[];
const members=[example,{...example,id:"protected",role:"admin",protected:true},{...example,id:"suspended",suspended:true}];
globalThis.fetch=async (path,options)=>{
  calls.push({path,body:options.body?JSON.parse(options.body):null});
  return {ok:true,json:async()=>options.body?{}:{users:members,page:1,total:3,pageSize:25,emailEnabled:true}};
};
const confirmAction=async(...args)=>{prompts.push(args);return confirmed;};
function HookProbe({actorId}){mgmt=useAdminUsers({actorId,$tr:s=>s,language:"ar"});return null;}
const probe=actorId=>React.createElement(AppPromptContext.Provider,{value:{confirmAction}},React.createElement(HookProbe,{actorId}));
let instance;
await act(async()=>{instance=create(probe(null))});
assert.equal(calls.length,0);
assert.equal(mgmt.result,null);
await act(async()=>instance.update(probe("admin")));
assert.equal(calls[0].path,"/api/admin-users?q=&page=1");
assert.equal(mgmt.result.users.length,3);
await act(async()=>mgmt.manage(members[1],"suspend"));
await act(async()=>mgmt.manage(members[2],"revoke"));
assert.equal(prompts.length,0,"protected and suspended account actions may not be invoked");
await act(async()=>mgmt.manage(example,"manualRecovery"));
assert.equal(prompts.length,0,"recovery action must match provider state");
await act(async()=>mgmt.manage(example,"revoke"));
assert.equal(prompts.length,1);
assert(calls.every(c=>!c.body),"cancelled confirmation never writes");
confirmed=true;
await act(async()=>mgmt.manage(example,"revoke"));
assert.deepEqual(calls.find(c=>c.body).body,{id:"member",action:"revoke",language:"ar"});
assert.equal(prompts.at(-1)[2].recipient,example.email);
await act(async()=>instance.update(probe(null)));
assert.equal(mgmt.result,null);
const priorCalls=calls.length;
await act(async()=>mgmt.manage(example,"revoke"));
assert.equal(calls.length,priorCalls,"no access or mutations after losing admin authority");
await act(async()=>instance.unmount());
console.log("PASS actual shared management hook and users-tree fields: active admin gate, existing actions, confirmation, and no data after loss of authority");
