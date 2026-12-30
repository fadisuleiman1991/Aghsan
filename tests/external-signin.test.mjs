import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync,readdirSync,existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test, { after } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {act,create} from "react-test-renderer";
registerHooks({resolve(specifier,context,next){
  if(specifier==="cloudflare:workers")return {url:"data:text/javascript,export const env=globalThis.__identityEnv",shortCircuit:true};
  if(specifier.startsWith(".")&&!/\.[a-z]+$/i.test(specifier)){
    const candidate=new URL(specifier+".ts",context.parentURL);
    if(existsSync(fileURLToPath(candidate)))return {url:candidate.href,shortCircuit:true};
  }
  return next(specifier,context);
}});
const sqlite=new DatabaseSync(":memory:");
for(const file of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort())
  sqlite.exec(readFileSync("drizzle/"+file,"utf8"));
sqlite.exec("PRAGMA foreign_keys=ON");
class Statement {
  constructor(sql,args=[]){this.sql=sql;this.args=args;}
  bind(...args){return new Statement(this.sql,args);}
  async run(){const result=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(result.changes)}};}
  async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
  async all(){return {results:sqlite.prepare(this.sql).all(...this.args)};}
}
const DB={prepare(sql){return new Statement(sql);},async batch(statements){
  sqlite.exec("BEGIN");try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec("COMMIT");return results;}
  catch(e){sqlite.exec("ROLLBACK");throw e;}
}};
const origin="https://synthetic-aghsan.example.test",redirectUri=origin+"/api/auth/external/callback";
globalThis.__identityEnv={DB,ADMIN_EMAIL:"synthetic-admin@gmail.com",ADMIN_PASSWORD_SALT:"test-salt",AUTH_PEPPER:"test-pepper",
 GOOGLE_SIGN_IN_CLIENT_ID:"synthetic.apps.googleusercontent.com",GOOGLE_SIGN_IN_CLIENT_SECRET:"test-secret",GOOGLE_SIGN_IN_REDIRECT_URI:redirectUri,
 EMAIL_PROVIDER:"brevo",MAIL_API_KEY:"test-only",MAIL_FROM:"noreply@example.test"};
const env=globalThis.__identityEnv;
const {hashPassword,digest}=await import("../src/infrastructure/cloudflare/server.ts");
env.ADMIN_PASSWORD_HASH=await hashPassword("synthetic-admin-password","test-salt");
const auth=await import("../app/api/auth/route.ts");
const account=await import("../app/api/account/route.ts");
const external=await import("../app/api/auth/external/route.ts");
const callback=await import("../app/api/auth/external/callback/route.ts");
const {verifyGoogleIdentity,oauthChallenge}=await import("../src/infrastructure/identity/oidc.ts");
const {messages:m}=await import("../src/shared/i18n/translations.ts");
function route(module,path,method,body,cookie="",extra={}){
  return module[method](new Request(origin+path,{
    method,headers:{...(method==="POST"?{"Content-Type":"application/json","Origin":origin}:{}),
    "CF-Connecting-IP":"192.0.2.1",...(cookie?{Cookie:cookie}:{}),...extra},
    ...(body===undefined?{}:{body:JSON.stringify(body)})
  }));
}
const start=(mode="login",cookie="",password,extra={})=>route(external,"/api/auth/external","POST",{mode,provider:"google",...(password?{password}:{})},cookie,extra);
const authPost=(body,cookie="")=>route(auth,"/api/auth","POST",body,cookie);
const getUser=async c=>(await (await route(auth,"/api/auth","GET",undefined,c)).json()).user;
const getAccount=async c=>(await (await route(account,"/api/account","GET",undefined,c)).json());
const getStateCount=()=>sqlite.prepare("SELECT count(*) n FROM external_auth_transactions").get().n;
const getIdentityCount=()=>sqlite.prepare("SELECT count(*) n FROM external_auth_identities").get().n;
const cookiePart=response=>response.headers.getSetCookie().map(x=>x.split(";")[0]).find(x=>x.startsWith("__Host-aghsan_oidc="));
const sessionPart=response=>response.headers.getSetCookie().map(x=>x.split(";")[0]).find(x=>x.startsWith("tree_session="));
const result=response=>new URLSearchParams(new URL(response.headers.get("location")).hash.slice(1)).get("external-auth");
const keyPair=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
const jwk={...await crypto.subtle.exportKey("jwk",keyPair.publicKey),kid:"synthetic-key",alg:"RS256",use:"sig"};
const b64=data=>Buffer.from(data).toString("base64url");
async function signed(claims,header={alg:"RS256",kid:jwk.kid,typ:"JWT"}){
  const payload=b64(JSON.stringify(header))+"."+b64(JSON.stringify(claims));
  const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",keyPair.privateKey,Buffer.from(payload));
  return payload+"."+b64(signature);
}
const claim=(nonce,overrides={})=>({
  iss:"https://accounts.google.com",aud:env.GOOGLE_SIGN_IN_CLIENT_ID,sub:"google-user-001",nonce,
  iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,email:"new-user@gmail.com",email_verified:true,name:"Synthetic Google user",...overrides,
});
const flows=new Map(),network=[];
const oldFetch=globalThis.fetch;
globalThis.fetch=async (url,options)=>{
  network.push(String(url));
  if(url==="https://www.googleapis.com/oauth2/v3/certs")return Response.json({keys:[jwk]});
  assert.equal(url,"https://oauth2.googleapis.com/token","No real network/API access permitted.");
  assert.equal(options.method,"POST");assert.equal(options.redirect,"error");
  const p=new URLSearchParams(options.body), flow=flows.get(p.get("code"));
  assert.ok(flow);
  assert.equal(await oauthChallenge(p.get("code_verifier")),flow.challenge);
  assert.equal(p.get("client_id"),env.GOOGLE_SIGN_IN_CLIENT_ID);
  assert.equal(p.get("client_secret"),env.GOOGLE_SIGN_IN_CLIENT_SECRET);
  assert.equal(p.get("redirect_uri"),redirectUri);
  assert.equal(p.get("grant_type"),"authorization_code");
  return Response.json({id_token:await signed(flow.claims),access_token:"must-not-be-persisted",refresh_token:"must-not-be-persisted-either"});
};
let counter=0;
async function flow(mode="login",overrides={},sessionCookie="",password){
  const r=await start(mode,sessionCookie,password);assert.equal(r.status,200,await r.clone().text());
  const binding=cookiePart(r), {authorizationUrl}=await r.json(), u=new URL(authorizationUrl);
  assert.equal(u.origin,"https://accounts.google.com");assert.equal(u.pathname,"/o/oauth2/v2/auth");
  assert.equal(u.searchParams.get("scope"),"openid email profile");
  assert.equal(u.searchParams.get("response_type"),"code");
  assert.equal(u.searchParams.get("code_challenge_method"),"S256");
  assert.equal(u.searchParams.get("redirect_uri"),redirectUri);
  assert.equal(u.searchParams.get("access_type"),"online");
  assert.match(r.headers.get("set-cookie"),/Secure; HttpOnly; SameSite=Lax/);
  const state=u.searchParams.get("state"),nonce=u.searchParams.get("nonce"),code="mock-code-"+(++counter);
  flows.set(code,{challenge:u.searchParams.get("code_challenge"),claims:claim(nonce,overrides)});
  const stored=sqlite.prepare("SELECT * FROM external_auth_transactions WHERE state_hash=?").get(await digest("external-state:"+state));
  assert.ok(stored);assert.equal(stored.binding_hash,await digest("external-binding:"+binding.split("=")[1]));
  assert.notEqual(stored.state_hash,state);assert.notEqual(stored.binding_hash,binding.split("=")[1]);
  const path="/api/auth/external/callback?state="+state+"&code="+code;
  return {binding,nonce,code,path,stored,finish:(c=binding)=>route(callback,path,"GET",undefined,[c,sessionCookie].filter(Boolean).join("; "))};
}

test("Google identity remains opt-in and rejects invalid origin, native browser and incomplete configuration",async()=>{
  assert.deepEqual((await getAccount("")).identityProviders,[]);
  assert.notEqual((await start()).status,200);
  env.GOOGLE_SIGN_IN_ENABLED="true";
  assert.deepEqual((await getAccount("")).identityProviders,["google"]);
  assert.notEqual((await start("login","",undefined,{Origin:"https://attacker.example.test"})).status,200);
  assert.notEqual((await start("login","",undefined,{"User-Agent":"Android; wv) WebView"})).status,200);
  env.GOOGLE_SIGN_IN_REDIRECT_URI="https://other.example.test/api/auth/external/callback";
  assert.deepEqual((await getAccount("")).identityProviders,[]);
  env.GOOGLE_SIGN_IN_REDIRECT_URI=redirectUri;
  assert.equal(getStateCount(),0);
});
test("Google sign-in requires explicit account registration and validates browser binding, expiry and replay",async()=>{
  const unknown=await flow();
  let r=await unknown.finish("__Host-aghsan_oidc="+"1".repeat(64));
  assert.equal(result(r),"error");assert.equal(getStateCount(),1);assert.equal(network.length,0);
  r=await unknown.finish();assert.equal(result(r),"not-registered");assert.ok(!sessionPart(r));
  assert.equal(getIdentityCount(),0);assert.equal(getStateCount(),0);
  const afterNetwork=network.length;
  assert.equal(result(await unknown.finish()),"error");assert.equal(network.length,afterNetwork);
  const stale=await flow();
  sqlite.prepare("UPDATE external_auth_transactions SET expires=0 WHERE state_hash=?").run(stale.stored.state_hash);
  assert.equal(result(await stale.finish()),"error");assert.equal(network.length,afterNetwork);
  const expired=await flow();
  assert.equal(getStateCount(),1);
  const cancel=await route(callback,"/api/auth/external/callback?state="+new URL("https://x"+expired.path).searchParams.get("state")+"&error=access_denied","GET",undefined,expired.binding);
  assert.equal(result(cancel),"cancelled");assert.equal(getStateCount(),0);
});
test("Google identity verifies issuer, signature, audience, freshness, nonce and authoritative verified email",async()=>{
  const nonce="expected-nonce", valid=claim(nonce);
  assert.equal((await verifyGoogleIdentity(await signed(valid),env.GOOGLE_SIGN_IN_CLIENT_ID,nonce)).subject,valid.sub);
  for(const override of [{iss:"https://attacker.example.test"},{aud:"other-client"},{azp:"other-client"},
    {exp:0},{iat:0},{nonce:"wrong-nonce"},{email_verified:false},{email:"thirdparty@example.net"},{sub:""}]){
    await assert.rejects(verifyGoogleIdentity(await signed({...valid,...override}),env.GOOGLE_SIGN_IN_CLIENT_ID,nonce));
  }
  const token=await signed(valid),p=token.split(".");
  p[1]=b64(JSON.stringify({...valid,email:"impersonated@gmail.com"}));
  await assert.rejects(verifyGoogleIdentity(p.join("."),env.GOOGLE_SIGN_IN_CLIENT_ID,nonce));
  assert.equal((await verifyGoogleIdentity(await signed({...valid,email:"a@workspace.example",hd:"workspace.example"}),env.GOOGLE_SIGN_IN_CLIENT_ID,nonce)).email,"a@workspace.example");
});
test("Google registration creates one ordinary verified account, preserves explicit terms and never stores provider tokens",async()=>{
  const before=sqlite.prepare("SELECT count(*) n FROM users").get().n;
  const previousMailKey=env.MAIL_API_KEY;
  delete env.MAIL_API_KEY;
  assert.equal(result(await (await flow("register")).finish()),"recovery");
  assert.equal(sqlite.prepare("SELECT count(*) n FROM users").get().n,before);
  assert.equal(getIdentityCount(),0);
  env.MAIL_API_KEY=previousMailKey;
  const reg=await flow("register");
  const r=await reg.finish();assert.equal(result(r),"created");
  const c=sessionPart(r);assert.ok(c);assert.match(r.headers.getSetCookie().find(s=>s.startsWith("tree_session=")),/HttpOnly; Secure; SameSite=Lax/);
  const u=await getUser(c);assert.equal(u.role,"user");assert.equal(u.email_verified,1);assert.equal(u.must_change,0);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM users").get().n,before+1);
  assert.equal(sqlite.prepare("SELECT id FROM users WHERE email=?").get("new-user@gmail.com").id,u.id);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM accepted_terms WHERE user_id=?").get(u.id).n,0);
  assert.equal(sqlite.prepare("SELECT account_id FROM external_auth_identities WHERE subject=?").get("google-user-001").account_id,u.id);
  assert.deepEqual((await getAccount(c)).linkedIdentityProviders,["google"]);
  assert.equal(getStateCount(),0);
  assert.equal(getIdentityCount(),1);
  assert.ok(!JSON.stringify(sqlite.prepare("SELECT * FROM external_auth_identities").all()).includes("must-not-be-persisted"));
  assert.equal(result(await reg.finish()),"error");
  const second=await flow("login"),signedIn=await second.finish();
  assert.equal(result(signedIn),"signed-in");assert.equal((await getUser(sessionPart(signedIn))).id,u.id);
  assert.equal(result(await (await flow("register")).finish()),"existing");
  sqlite.prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?, 'internal:accountSuspended','1',?)").run(u.id,Date.now());
  const banned=await (await flow("login")).finish();assert.equal(result(banned),"unavailable");assert.equal(sessionPart(banned),undefined);
  sqlite.prepare("DELETE FROM user_preferences WHERE owner=? AND key='internal:accountSuspended'").run(u.id);
  sqlite.prepare("DELETE FROM users WHERE id=?").run(u.id);
  assert.equal(getIdentityCount(),0); // deletion cascades the stable identity
});
test("Google linking never trusts email alone and requires password, same verified address and a live session",async()=>{
  const email="existing-user@gmail.com",password="synthetic-existing-password";
  const created=await authPost({action:"register",email,password,displayName:"Existing user"});
  assert.equal(created.status,200);
  const c=sessionPart(created), user=await getUser(c), overrides={email,sub:"existing-google-subject"};
  const collision=await (await flow("login",overrides)).finish();
  assert.equal(result(collision),"existing");assert.equal(sessionPart(collision),undefined);
  assert.equal(getIdentityCount(),0);
  assert.notEqual((await start("link",c,"wrong-password")).status,200);
  assert.equal(result(await (await flow("link",{...overrides,email:"other@gmail.com"},c,password)).finish()),"email");
  assert.equal(getIdentityCount(),0);
  const lost=await flow("link",overrides,c,password);
  assert.equal(result(await route(callback,lost.path,"GET",undefined,lost.binding)),"unavailable");
  assert.equal(getIdentityCount(),0);
  const genuine=await flow("link",overrides,c,password);
  assert.equal(result(await genuine.finish()),"connected");
  assert.equal(getIdentityCount(),1);assert.equal((await getUser(c)).email_verified,1);
  const signedIn=await (await flow("login",overrides)).finish();assert.equal(result(signedIn),"signed-in");
  assert.equal((await getUser(sessionPart(signedIn))).id,user.id);
  assert.equal(result(await (await flow("login",{...overrides,email:"changed@gmail.com"})).finish()),"email");
  const adminCollision=await (await flow("register",{sub:"new-admin",email:env.ADMIN_EMAIL})).finish();
  assert.equal(result(adminCollision),"existing");assert.equal(getIdentityCount(),1);
  sqlite.prepare("DELETE FROM users WHERE id=?").run(user.id);
  assert.equal(getIdentityCount(),0);
});
test("Google login and registration entry points render only configured providers with explicit separate actions",async()=>{
  const {WorkspaceContext}=await import("../src/workspace/context.tsx");
  const {default:AuthenticationDialog}=await import("../src/features/accounts/components/AuthenticationDialog.tsx");
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const clicks=[];let renderer;
  const draw=(mode,providers)=>React.createElement(WorkspaceContext.Provider,{value:{
    $tr:x=>x,busy:false,modal:"auth",authMode:mode,user:null,auth:{email:"",password:"",displayName:""},
    setAuth:()=>{},setAuthMode:()=>{},openChildModal:()=>{},authenticate:()=>{},
    capabilities:{identityProviders:providers},startExternalAuth:async(...a)=>clicks.push(a)
  }},React.createElement(AuthenticationDialog));
  await act(async()=>{renderer=create(draw("login",[]));});
  const google=()=>renderer.root.findAllByType("button").filter(n=>String(n.props.className).includes("external-auth-google"));
  assert.equal(google().length,0);
  await act(async()=>renderer.update(draw("login",["google"])));
  assert.equal(google().length,1);assert.equal(google()[0].props.type,"button");
  await act(async()=>google()[0].props.onClick());
  assert.deepEqual(clicks[0],["google","login",""]);
  await act(async()=>renderer.update(draw("register",["google"])));
  await act(async()=>google()[0].props.onClick());
  assert.deepEqual(clicks[1],["google","register",""]);
  await act(async()=>renderer.unmount());
});
after(()=>{globalThis.fetch=oldFetch;sqlite.close();});
