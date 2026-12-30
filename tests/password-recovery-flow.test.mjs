import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import React, { useState } from "react";
import { act, create } from "react-test-renderer";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const waitUntil = [];
globalThis.__recoveryTasks = waitUntil;
registerHooks({resolve(specifier,context,next){
  if (specifier === "cloudflare:workers") return {
    url:"data:text/javascript,export const env=globalThis.__env;export const waitUntil=(task)=>globalThis.__recoveryTasks.push(task)",
    shortCircuit:true,
  };
  if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
    const candidate = new URL(specifier + ".ts", context.parentURL);
    if (existsSync(fileURLToPath(candidate))) return {url:candidate.href,shortCircuit:true};
  }
  return next(specifier,context);
}});
const sqlite = new DatabaseSync(":memory:");
for (const file of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort())
  sqlite.exec(readFileSync("drizzle/"+file,"utf8"));
class Statement {
  constructor(sql,args=[]){this.sql=sql;this.args=args;}
  bind(...args){return new Statement(this.sql,args);}
  async run(){const result=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(result.changes)}};}
  async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
  async all(){return {results:sqlite.prepare(this.sql).all(...this.args)};}
}
const DB={prepare(sql){return new Statement(sql);},async batch(statements){
  sqlite.exec("BEGIN");try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec("COMMIT");return results;}
  catch(error){sqlite.exec("ROLLBACK");throw error;}
}};
globalThis.__env={DB,ADMIN_EMAIL:"synthetic-admin@example.test",ADMIN_PASSWORD_SALT:"test-salt",AUTH_PEPPER:"test-pepper"};
const {hashPassword,digest}=await import("../src/infrastructure/cloudflare/server.ts");
globalThis.__env.ADMIN_PASSWORD_HASH=await hashPassword("synthetic-admin-password","test-salt");
const accounts=await import("../app/api/account/route.ts");
const auth=await import("../app/api/auth/route.ts");
const {messages:m}=await import("../src/shared/i18n/translations.ts");
const {translateText}=await import("../src/shared/i18n/i18n.ts");
const {WorkspaceContext}=await import("../src/workspace/context.tsx");
const {useWorkspaceAccount}=await import("../src/features/accounts/useWorkspaceAccount.ts");
const {useDialogNavigation}=await import("../src/workspace/hooks/useDialogNavigation.ts");
const {api}=await import("../src/infrastructure/browser/workspace-api.ts");
const {default:AuthenticationDialog}=await import("../src/features/accounts/components/AuthenticationDialog.tsx");
const {default:ForgotDialog}=await import("../src/features/accounts/components/ForgotDialog.tsx");
const {default:ResetDialog}=await import("../src/features/preferences/components/ResetDialog.tsx");
const {suspensionKey}=await import("../src/infrastructure/cloudflare/account-access.ts");

const origin="https://password-recovery.example.test", email="recovery@example.test", oldPassword="original-test-password", replacement="replacement-test-password";
async function route(module,path,method,body,cookie="") {
  return module[method](new Request(origin+path,{
    method,headers:{"Content-Type":"application/json",Origin:origin,...(cookie?{Cookie:cookie}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),
  }));
}
const accountPost=(body,cookie="")=>route(accounts,"/api/account","POST",body,cookie);
const login=(password)=>route(auth,"/api/auth","POST",{action:"login",email,password});
const getUser=async(cookie)=>(await (await route(auth,"/api/auth","GET",undefined,cookie)).json()).user;
const registered=await route(auth,"/api/auth","POST",{action:"register",email,password:oldPassword,displayName:"Synthetic recovery"});
assert.equal(registered.status,200);
const firstSession=registered.headers.get("set-cookie").split(";")[0];
const secondSession=(await login(oldPassword)).headers.get("set-cookie").split(";")[0];
assert.ok(await getUser(firstSession));
assert.ok(await getUser(secondSession));
const userId=(await getUser(firstSession)).id;
Object.assign(globalThis.__env,{EMAIL_PROVIDER:"brevo",MAIL_API_KEY:"test-only",MAIL_FROM:"noreply@example.test"});
const delivered=[],requests=[],pendingUI=[],pendingFetch=[];
let browserCookie="",entry=null,renderer,historyReplacements=[];
const originalFetch=globalThis.fetch;
const mockedFetch=async (path,options={})=>{
  if(path==="https://api.brevo.com/v3/smtp/email"){
    const mail=JSON.parse(options.body);delivered.push(mail);
    return Response.json({messageId:"synthetic-message"});
  }
  const routeName=String(path);
  const module=routeName==="/api/account"?accounts:routeName==="/api/auth"?auth:null;
  assert.ok(module, "No real network calls permitted");
  const body=options.body===undefined?undefined:JSON.parse(options.body);
  const result=await route(module,routeName,options.method||"GET",body,browserCookie);
  requests.push({path:routeName,action:body?.action,status:result.status});
  const cookie=result.headers.get("set-cookie");
  if(cookie)browserCookie=cookie.startsWith("tree_session=;")?"":cookie.split(";")[0];
  return result;
};
globalThis.fetch=(path,options)=>{const task=mockedFetch(path,options);pendingFetch.push(task);return task;};
const tr=(s)=>translateText(s,"en");
function Harness(){
  const navigation=useDialogNavigation();
  const [notice,setNotice]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const run=fn=>{
    setBusy(true);setError("");
    const task=Promise.resolve().then(fn).catch(error=>setError(error.message)).finally(()=>setBusy(false));
    pendingUI.push(task);return task;
  };
  const account=useWorkspaceAccount({...navigation,language:"en",run,refreshWorkspace:async()=>{
    const result=await api("/api/auth");account.setUser(result.user);
  },setNotice});
  entry={...navigation,...account,notice,error,busy};
  return React.createElement(WorkspaceContext.Provider,{value:{...entry,$tr:tr,workspace:async()=>{
    const result=await api("/api/auth");account.setUser(result.user);
  },setNotice,run,owned:false}},
    React.createElement("button",{id:"login-entry",onClick:()=>navigation.setModal("auth")},"Login"),
    React.createElement(AuthenticationDialog),
    React.createElement(ForgotDialog),
    React.createElement(ResetDialog));
}
const pause=async()=>{
  while(pendingUI.length||waitUntil.length||pendingFetch.length){
    await Promise.all(pendingUI.splice(0));
    await Promise.all(waitUntil.splice(0));
    await Promise.all(pendingFetch.splice(0));
  }
};
async function openPage(hash=""){
  if(renderer)await act(async()=>renderer.unmount());
  globalThis.location={hash,pathname:"/",search:""};
  globalThis.history={replaceState(_state,_title,url){historyReplacements.push(url);globalThis.location.hash="";}};
  await act(async()=>{renderer=create(React.createElement(Harness));});
  await act(async()=>{await pause();});
}
const findButton=(text)=>renderer.root.findAllByType("button").find(b=>b.children.join("")===text);
const input=(type)=>renderer.root.findAllByType("input").find(i=>i.props.type===type);
const typeValue=async(node,value)=>act(async()=>node.props.onChange({target:{value}}));
const click=async(node)=>{assert.ok(node);await act(async()=>{node.props.onClick();await pause();});};
const submit=async()=>{const form=renderer.root.findByType("form");await act(async()=>{form.props.onSubmit({preventDefault(){}});await pause();});};
async function mailLink(){
  const mail=delivered.at(-1);
  assert.deepEqual(mail.to,[{email}]);
  assert.match(mail.subject,/Reset your Aghsan password/);
  assert.match(mail.textContent,/valid for 30 minutes and can be used only once/);
  const link=mail.textContent.match(/https:\/\/[^\s]+/)[0];
  assert.equal(new URL(link).origin,origin);
  const token=new URLSearchParams(new URL(link).hash.slice(1)).get("reset");
  assert.match(token,/^[a-f0-9]{64}$/);
  const stored=sqlite.prepare("SELECT token, expires, used FROM account_tokens WHERE user_id=? AND purpose='reset' AND used IS NULL").get(userId);
  assert.equal(stored.token,await digest(token));assert.notEqual(stored.token,token);
  assert.ok(stored.expires>Date.now()&&stored.expires<=Date.now()+30*60000);
  return {link,token};
}
try {
  // Start at the sign-in entry point, select Forgot password, then submit email.
  await openPage();
  await click(renderer.root.findByProps({id:"login-entry"}));
  await click(findButton(tr(m.forgotPassword)));
  assert.equal(entry.modal,"forgot");
  await typeValue(input("email"),email);
  await submit();
  assert.equal(entry.modal,"auth");
  assert.equal(entry.authMode,"login");
  assert.equal(entry.notice,m.ifTheEmailIsRegisteredAReset);
  assert.equal(delivered.length,1,"self-service sends mail without an administrator");
  const {link,token}=await mailLink();

  // An unrelated address receives the same generic response, without email.
  const unknown=await accountPost({action:"forgotPassword",email:"unknown@example.test",language:"en"});
  await Promise.all(waitUntil.splice(0));
  assert.deepEqual(await unknown.json(),{ok:true,message:m.ifTheEmailIsRegisteredAReset});
  assert.equal(delivered.length,1);

  // The actual emailed fragment opens ResetDialog and is stripped from history.
  await openPage(new URL(link).hash);
  assert.equal(entry.modal,"reset");
  assert.equal(historyReplacements.at(-1),"/");
  assert.equal(globalThis.location.hash,"");
  assert.equal(requests.filter(r=>r.action==="checkReset").at(-1).status,200);
  assert.equal(sqlite.prepare("SELECT used FROM account_tokens WHERE token=?").get(await digest(token)).used,null);
  let fields=renderer.root.findAllByType("input").filter(i=>i.props.type==="password");
  assert.equal(fields.length,2);
  await typeValue(fields[0],replacement);
  await typeValue(fields[1],"different-test-password");
  const before=requests.filter(r=>r.action==="reset").length;
  await submit();
  assert.equal(requests.filter(r=>r.action==="reset").length,before,"mismatch does not submit");
  assert.ok(renderer.root.findAllByProps({role:"alert"}).some(x=>x.children.includes(tr(m.resetPasswordsMismatch))));
  await typeValue(fields[1],replacement);
  await submit();
  assert.equal(requests.filter(r=>r.action==="reset").at(-1).status,200);
  assert.equal(entry.modal,"auth");
  assert.equal(entry.authMode,"login");
  assert.equal(entry.notice,m.passwordResetLogInAgain);
  assert.equal(entry.recoveryToken,"");
  assert.equal(entry.auth.password,"");
  assert.equal(await getUser(firstSession),null);
  assert.equal(await getUser(secondSession),null);
  assert.equal((await login(oldPassword)).status,401);
  assert.equal((await login(replacement)).status,200);

  // The same email link no longer presents a usable password form.
  await openPage(new URL(link).hash);
  assert.equal(requests.filter(r=>r.action==="checkReset").at(-1).status,410);
  assert.equal(renderer.root.findAllByType("input").filter(i=>i.props.type==="password").length,0);
  assert.ok(renderer.root.findAllByProps({role:"alert"}).some(x=>x.children.includes(tr(m.theLinkHasExpiredOrWasAlready))));
  assert.equal((await accountPost({action:"reset",token,password:"other-test-password"})).status,410);
  await click(findButton(tr(m.requestPasswordRecovery)));
  assert.equal(entry.modal,"forgot");

  // Test a newly issued, then expired link; checking never consumes it.
  await typeValue(input("email"),email);
  await submit();
  assert.equal(delivered.length,2);
  const expired=await mailLink();
  sqlite.prepare("UPDATE account_tokens SET expires=? WHERE token=?").run(Date.now()-1,await digest(expired.token));
  await openPage(new URL(expired.link).hash);
  assert.equal(requests.filter(r=>r.action==="checkReset").at(-1).status,410);
  assert.equal(renderer.root.findAllByType("input").filter(i=>i.props.type==="password").length,0);
  assert.equal((await accountPost({action:"reset",token:expired.token,password:"other-test-password"})).status,410);
  assert.equal(sqlite.prepare("SELECT used FROM account_tokens WHERE token=?").get(await digest(expired.token)).used,null);

  // A link may expire between successful opening and submission. The
  // final reset must perform its own validity check, not trust UI state.
  await click(findButton(tr(m.requestPasswordRecovery)));
  await typeValue(input("email"),email);
  await submit();
  const raced=await mailLink();
  await openPage(new URL(raced.link).hash);
  assert.equal(requests.filter(r=>r.action==="checkReset").at(-1).status,200);
  const raceFields=renderer.root.findAllByType("input").filter(i=>i.props.type==="password");
  await typeValue(raceFields[0],"never-stored-test-password");
  await typeValue(raceFields[1],"never-stored-test-password");
  sqlite.prepare("UPDATE account_tokens SET expires=? WHERE token=?").run(Date.now()-1,await digest(raced.token));
  await submit();
  assert.equal(requests.filter(r=>r.action==="reset").at(-1).status,410);
  assert.equal(renderer.root.findAllByType("input").filter(i=>i.props.type==="password").length,0);
  assert.equal((await login(replacement)).status,200);

  // A token issued before a later administrative suspension cannot be used.
  await click(findButton(tr(m.requestPasswordRecovery)));
  await typeValue(input("email"),email);
  await submit();
  const suspended=await mailLink();
  sqlite.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?)").run(userId,suspensionKey,"true",Date.now());
  await openPage(new URL(suspended.link).hash);
  assert.equal(requests.filter(r=>r.action==="checkReset").at(-1).status,410);
  assert.equal((await accountPost({action:"reset",token:suspended.token,password:"other-test-password"})).status,410);
  console.log("PASS password recovery UI: login/forgot form, Brevo mock delivery, URL fragment, non-consuming link check, confirmation, reset/revocation, reused/expired/suspended link rejected");
} finally {
  if(renderer)await act(async()=>renderer.unmount());
  globalThis.fetch=originalFetch;
  delete globalThis.location;delete globalThis.history;
  sqlite.close();
}
