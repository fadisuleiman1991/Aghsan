import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {readFileSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import React from "react";
import {create,act} from "react-test-renderer";
import {renderToStaticMarkup} from "react-dom/server";
import ts from "typescript";
registerHooks({resolve(s,c,next){if(s.startsWith(".")&&!/\.[a-z]+$/i.test(s)){for(const ext of [".tsx",".ts"]){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith("file:")&&/\.tsx?$/.test(url)&&!url.includes("node_modules")){const file=fileURLToPath(url);return {format:"module",source:ts.transpileModule(readFileSync(file,"utf8"),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.localStorage={getItem(){return null;},setItem(){},removeItem(){}};
globalThis.window={addEventListener(){},removeEventListener(){}};
const {useAdminUsers}=await import("../src/features/accounts/components/useAdminUsers.ts");
const {scanAdminAccountPage,firstAdminAccountCursor}=await import("../src/features/accounts/components/admin-user-scan.ts");
const {AdminUsersPages}=await import("../src/features/accounts/components/AdminUsersNavigation.tsx");
const {useUsersOriginFilter}=await import("../src/features/app-management/useUsersOriginFilter.ts");
const {projectAdminUsersTree}=await import("../src/features/app-management/system-users-tree.ts");
const {useTreePresentation}=await import("../src/features/tree-editor/hooks/useTreePresentation.ts");
const {useTreeFilterSession}=await import("../src/features/tree-editor/hooks/useTreeFilterSession.ts");
const {baseTypes}=await import("../src/domain/trees/model.ts");
const {AppPromptContext}=await import("../src/shared/ui/AppPrompts.tsx");
const {usePreferences}=await import("../src/features/preferences/preferences.tsx");
const {messages:m}=await import("../src/shared/i18n/translations.ts");
const {translateText}=await import("../src/shared/i18n/i18n.ts");
const {AdminUserNodeMenu}=await import("../src/features/accounts/components/AdminUserNodeOperations.tsx");
const all=Array.from({length:160},(_,i)=>({id:"account-"+i,displayName:"User "+i,arabicName:"",email:i===137?"needle@example.test":"account-"+i+"@example.test",role:"user",emailVerified:true,created:Date.UTC(2026,0,i+1),suspended:false,protected:false}));
function sourcePage(page){return {users:all.slice((page-1)*25,page*25),page,total:all.length,pageSize:25,emailEnabled:true};}

test("ordinary users origin filters scan across bounded authorized account pages and resume without false totals",async()=>{
 const requests=[];
 globalThis.fetch=async(path,options)=>{
  if(String(path).startsWith("/api/admin-users?")){
   const p=new URL(path,"https://test.invalid").searchParams;
   requests.push(Number(p.get("page")));assert.equal(p.get("q"),"");
   return {ok:true,json:async()=>sourcePage(Number(p.get("page")))};
  }
  return {ok:true,json:async()=>({})};
 };
 let management,presentation;
 function Probe(){
  const {activeLanguage,t,dataDictionary}=usePreferences();
  const session=useTreeFilterSession("admin");
  management=useAdminUsers({actorId:"admin",$tr:t,language:"en"});
  const projected=projectAdminUsersTree(management.result?.users??[],t,activeLanguage,true).tree;
  presentation=useTreePresentation(projected,baseTypes,"admin",undefined,undefined,session);
  useUsersOriginFilter(true,management,presentation,activeLanguage,t,dataDictionary);
  return React.createElement(AdminUsersPages,{management,translate:t,treeMode:true});
 }
 let view;
 await act(async()=>{view=create(React.createElement(AppPromptContext.Provider,{value:{confirmAction:async()=>false}},React.createElement(Probe)))});
 assert.deepEqual(requests,[1]);
 await act(async()=>{
  presentation.setSearchOptions({...presentation.searchOptions,field:"p:account-email",operator:"regex"});
  presentation.setSearch("^needle@");
 });
 assert.deepEqual(requests,[1,1,2,3,4,5],"one bounded search window");
 assert.deepEqual(management.result.users,[]);
 assert.equal(management.result.filteredNavigation.next.page,6);
 const next=view.root.findByProps({"aria-label":m.adminUserScanContinue});
 await act(async()=>next.props.onClick());
 assert.deepEqual(requests,[1,1,2,3,4,5,6,7]);
 assert.deepEqual(management.result.users.map(a=>a.id),["account-137"]);
 assert.equal(management.result.filteredNavigation.next,null);
 assert.equal(management.result.filteredNavigation.previous,true);
 assert.equal(presentation.levelNodes.some(n=>n.id==="admin-user:account-137"),true);
 // Apply a normal date column rule as well as a regex search; hidden values
 // are not fetched from a different endpoint and filters combine normally.
 await act(async()=>presentation.setFilterRule("p:account-registered",{operator:"lt",value:"2026-03-01",exclude:false,caseSensitive:false}));
 assert.equal(management.result.users.length,0);
 assert.equal(management.result.filteredNavigation.next.page,6);
 await act(async()=>view.root.findByProps({"aria-label":m.adminUserScanContinue}).props.onClick());
 assert.equal(management.result.users.length,0);assert.equal(management.result.filteredNavigation.next,null);
 await act(async()=>presentation.clearFilters());
 assert.equal(management.result.filteredNavigation,undefined);
 assert.equal(management.result.users.length,25);
 await act(async()=>view.unmount());

 // Dense matches crossing a server-page boundary use exact cursor offsets.
 const reader=async page=>sourcePage(page);
 let cursor=firstAdminAccountCursor,matched=[];
 do{const result=await scanAdminAccountPage(cursor,reader,a=>Number(a.id.split("-")[1])%2===0);matched.push(...result.users.map(a=>a.id));cursor=result.next;}while(cursor);
 assert.deepEqual(matched,all.filter((_,i)=>i%2===0).map(a=>a.id));
});
test("user node operations render the ordinary accessible menu in three languages with protected and suspended guards",async()=>{
 const account=all[0],actions=[];
 const build=(item,emailEnabled,language,busy=false)=>React.createElement(AdminUserNodeMenu,{account:item,emailEnabled,busy,
  translate:key=>translateText(key,language),onManage:(a,action)=>actions.push([a.id,action]),onDetails:()=>actions.push(["details"])});
 for(const lang of ["ar","de","en"]){
  const html=renderToStaticMarkup(build(account,true,lang));
  assert.match(html,/class="operation-menu embedded"/);
  assert.doesNotMatch(html,/admin-account-card|admin-account-actions/);
  for(const label of [m.adminRecoverySend,m.adminUserRevoke,m.adminUserSuspend,m.fullDetails])
    assert(html.includes(translateText(label,lang)),label);
  const suspended=renderToStaticMarkup(build({...account,suspended:true},true,lang));
  assert(suspended.includes(translateText(m.adminUserReactivate,lang)));
  assert(!suspended.includes(translateText(m.adminRecoverySend,lang)));
  assert(!suspended.includes(translateText(m.adminUserRevoke,lang)));
  const protectedMenu=renderToStaticMarkup(build({...account,protected:true},true,lang));
  assert(protectedMenu.includes(translateText(m.fullDetails,lang)));
  assert(!protectedMenu.includes(translateText(m.adminUserSuspend,lang)));
 }
 let view;
 await act(async()=>{view=create(build(account,false,"en"));});
 const buttons=view.root.findAllByType("button");
 assert.equal(buttons.length,4);
 await act(async()=>buttons[0].props.onClick());
 assert.deepEqual(actions,[[account.id,"manualRecovery"]]);
 await act(async()=>view.update(build(account,true,"en",true)));
 assert(view.root.findAllByType("button").every(b=>b.props.disabled));
 await act(async()=>view.unmount());
});
