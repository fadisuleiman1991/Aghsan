import {config,db,digest,ensureAdmin,hashPassword,random,session,user} from "../../infrastructure/cloudflare/server";
import {accountAvailableSql,suspensionKey} from "../../infrastructure/cloudflare/account-access";
import {configuredIdentityProvider,configuredIdentityProviders,oauthChallenge,OAuthIdentityError,type IdentityProvider,type Identity} from "../../infrastructure/identity/oidc";
import {displayProfileKey,normalizeDisplayProfile} from "../../shared/accounts/display-profile";
import {messages} from "../../shared/i18n/translations";
import {mailReady,throttle} from "./account";

const cookieName="__Host-aghsan_oidc";
const maxAge=600;
const cookie=(value:string,age:number)=>cookieName+"="+value+"; Path=/; Max-Age="+age+"; Secure; HttpOnly; SameSite=Lax";
function readCookie(request:Request,name:string){
  const found=(request.headers.get("cookie")||"").split(";").map(v=>v.trim()).filter(v=>v.startsWith(name+"="));
  const value=found.length===1?found[0].slice(name.length+1):"";
  return /^[a-f0-9]{64}$/.test(value)?value:undefined;
}
type Transaction={
  provider: string; nonce:string; verifier:string; mode:"login"|"register"|"link";
  account_id:string|null;session_hash:string|null;
};
type Account={id:string;email:string;role:string;must_change:number;available:number};
type Result="connected"|"signed-in"|"created"|"cancelled"|"existing"|"email"|"unavailable"|"recovery"|"not-registered"|"error";
class ResultError extends Error{constructor(readonly result:Result){super(result);}}
async function availableAccount(id:string){
  return db().prepare("SELECT u.id,u.email,u.role,u.must_change,"+accountAvailableSql+" AS available FROM users u WHERE u.id=?")
    .bind(suspensionKey,id).first<Account>();
}
const validAccount=(a:Account|null):a is Account=>!!a&&a.role==="user"&&a.must_change===0&&a.available===1;
export async function identityCapabilities(request:Request,actorId:string|undefined){
  const providers=configuredIdentityProviders(config(),new URL(request.url).origin).map(p=>p.name);
  // Older database versions and unconfigured Sites continue to function.
  const linked=actorId&&providers.length?await db().prepare("SELECT provider FROM external_auth_identities WHERE account_id=?").bind(actorId).all<{provider:string}>():undefined;
  return {identityProviders:providers,linkedIdentityProviders:linked?.results.map(row=>row.provider)??[]};
}
export function embeddedIdentityBrowser(request:Request){
  return /;\s*wv\b|\bWebView\b|AghsanNative/i.test(request.headers.get("user-agent")||"");
}
export async function startExternalSignin(request:Request,input:Record<string,unknown>){
  const origin=new URL(request.url).origin;
  // Unlike the legacy JSON API, the identity endpoint requires the exact
  // same-origin browser Origin header to set an OAuth browser-binding cookie.
  if(request.headers.get("origin")!==origin)throw Error(messages.requestOriginForbidden);
  if(embeddedIdentityBrowser(request))throw Error(messages.externalAuthBrowser);
  const provider=configuredIdentityProvider(config(),origin,input.provider);
  if(!provider)throw Error(messages.externalAuthUnavailable);
  if(input.mode!=="login"&&input.mode!=="register"&&input.mode!=="link")throw Error(messages.invalidOperation);
  await ensureAdmin();
  const ip=request.headers.get("cf-connecting-ip")||"unknown";
  await throttle("external-auth-ip:"+ip,30);
  const actor=await user(request);
  let accountId:string|null=null, sessionHash:string|null=null;
  if(input.mode==="link"){
    if(!actor||actor.role!=="user"||actor.must_change)throw Error(messages.notAllowed);
    const rawSession=readCookie(request,"tree_session");
    if(!rawSession)throw Error(messages.pleaseLogIn);
    await throttle("external-auth-link:"+actor.id,8);
    const record=await db().prepare("SELECT salt,hash FROM users WHERE id=?").bind(actor.id).first<{salt:string;hash:string}>();
    if(typeof input.password!=="string"||input.password.length<12||input.password.length>128||
      !record||(await hashPassword(input.password,record.salt))!==record.hash)
      throw Error(messages.theCurrentPasswordIsIncorrect);
    accountId=actor.id;
    sessionHash=await digest(rawSession);
  }else if(actor)throw Error(messages.externalAuthSignOutFirst);
  const now=Date.now();
  const state=random(),binding=random(),nonce=random(),verifier=random();
  await db().batch([
    db().prepare("DELETE FROM external_auth_transactions WHERE expires<=?").bind(now),
    db().prepare("INSERT INTO external_auth_transactions(state_hash,binding_hash,provider,nonce,verifier,mode,account_id,session_hash,expires) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(await digest("external-state:"+state),await digest("external-binding:"+binding),provider.name,nonce,verifier,input.mode,accountId,sessionHash,now+maxAge*1000)
  ]);
  return {url:provider.authorize(state,nonce,await oauthChallenge(verifier)),cookie:cookie(binding,maxAge)};
}
function browserRedirect(request:Request,result:Result,sessionCookie?:string,preserveBinding=false,mode?:Transaction["mode"]){
  const location=new URL("/",request.url);
  location.hash=new URLSearchParams({"external-auth":result,...(mode?{"external-mode":mode}:{})}).toString();
  const headers=new Headers({"Cache-Control":"no-store","Referrer-Policy":"no-referrer","Location":location.href});
  if(!preserveBinding)headers.append("Set-Cookie",cookie("",0));
  if(sessionCookie)headers.append("Set-Cookie",sessionCookie);
  return new Response(null,{status:303,headers});
}
async function linkIdentity(request:Request,t:Transaction,provider:IdentityProvider,identity:Identity){
  const actor=await user(request), rawSession=readCookie(request,"tree_session");
  if(!actor||!rawSession||actor.id!==t.account_id||actor.role!=="user"||actor.must_change||
    await digest(rawSession)!==t.session_hash)throw new ResultError("unavailable");
  if(actor.email!==identity.email)throw new ResultError("email");
  const now=Date.now();
  // Require the exact password-authenticated session to stay live and the same
  // account to remain eligible at commit time, including on concurrent reset.
  const link=await db().prepare(`INSERT OR IGNORE INTO external_auth_identities(provider,subject,account_id,created)
    SELECT ?,?,u.id,? FROM users u JOIN sessions s ON s.user_id=u.id
    WHERE u.id=? AND u.email=? AND u.role='user' AND u.must_change=0 AND s.token=? AND s.expires>?
    AND ${accountAvailableSql}`)
    .bind(provider.name,identity.subject,now,actor.id,identity.email,t.session_hash,now,suspensionKey).run();
  if(!link.meta.changes){
    const same=await db().prepare(`SELECT 1 FROM external_auth_identities i JOIN users u ON u.id=i.account_id
      JOIN sessions s ON s.user_id=u.id WHERE i.provider=? AND i.subject=? AND i.account_id=?
      AND u.role='user' AND u.must_change=0 AND s.token=? AND s.expires>? AND ${accountAvailableSql}`)
      .bind(provider.name,identity.subject,actor.id,t.session_hash,now,suspensionKey).first();
    if(!same)throw new ResultError("existing");
  }
  await db().prepare(`UPDATE users AS u SET email_verified=1 WHERE u.id=? AND u.email=? AND
    EXISTS(SELECT 1 FROM sessions s WHERE s.user_id=u.id AND s.token=? AND s.expires>?) AND
    EXISTS(SELECT 1 FROM external_auth_identities i WHERE i.account_id=u.id AND i.provider=? AND i.subject=?)
    AND ${accountAvailableSql}`).bind(actor.id,identity.email,t.session_hash,now,provider.name,identity.subject,suspensionKey).run();
}
async function continueIdentity(request:Request,t:Transaction,provider:IdentityProvider,identity:Identity){
  // A stale tab must never silently replace a newly authenticated account.
  if(await user(request))throw new ResultError("unavailable");
  const record=await db().prepare("SELECT account_id FROM external_auth_identities WHERE provider=? AND subject=?")
    .bind(provider.name,identity.subject).first<{account_id:string}>();
  if(record){
    if(t.mode==="register")throw new ResultError("existing");
    const a=await availableAccount(record.account_id);
    if(!validAccount(a))throw new ResultError("unavailable");
    // Email change is not an implicit Aghsan account/email migration. The
    // old address remains a password recovery identity until reviewed.
    if(a.email!==identity.email)throw new ResultError("email");
    return {result:"signed-in" as const,sessionCookie:await session(a.id)};
  }
  // Verified matching email is NOT permission to take over an existing user.
  if(await db().prepare("SELECT 1 FROM users WHERE email=?").bind(identity.email).first())
    throw new ResultError("existing");
  if(t.mode!=="register")throw new ResultError("not-registered");
  if(!mailReady())throw new ResultError("recovery");
  const id=crypto.randomUUID(), salt=random(), now=Date.now();
  // Random, inaccessible initial password, normal PBKDF2 hash. The existing
  // verified-email reset pathway lets this user explicitly set a password.
  const hash=await hashPassword(random(),salt);
  const operations=[
    db().prepare("INSERT INTO users(id,email,salt,hash,role,must_change,email_verified,created) VALUES (?,?,?,?,'user',0,1,?)")
      .bind(id,identity.email,salt,hash,now),
    db().prepare("INSERT INTO external_auth_identities(provider,subject,account_id,created) VALUES (?,?,?,?)")
      .bind(provider.name,identity.subject,id,now)
  ];
  const profile=identity.displayName&&normalizeDisplayProfile({primaryName:identity.displayName,arabicName:"",followLanguage:false});
  if(profile)operations.push(db().prepare("INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,?,?,?)")
    .bind(id,displayProfileKey,JSON.stringify(profile),now));
  // D1 batch is atomic: unique email/subject constraints roll back on race.
  await db().batch(operations);
  return {result:"created" as const,sessionCookie:await session(id)};
}
export async function finishExternalSignin(request:Request){
  let claimed=false, claimedMode:Transaction["mode"]|undefined;
  try{
    const url=new URL(request.url), params=url.searchParams;
    if(params.getAll("state").length!==1)throw Error();
    const state=params.get("state")||"",binding=readCookie(request,cookieName);
    if(!binding||!/^[a-f0-9]{64}$/.test(state))throw Error();
    // Atomic single-use claim, including browser binding, expiry and state.
    // Forged state cannot consume another browser's transaction.
    const t=await db().prepare(`DELETE FROM external_auth_transactions WHERE state_hash=? AND binding_hash=? AND expires>?
      RETURNING provider,nonce,verifier,mode,account_id,session_hash`)
      .bind(await digest("external-state:"+state),await digest("external-binding:"+binding),Date.now()).first<Transaction>();
    if(!t)throw Error();
    claimed=true;claimedMode=t.mode;
    const provider=configuredIdentityProvider(config(),url.origin,t.provider);
    if(!provider||embeddedIdentityBrowser(request))throw new ResultError("unavailable");
    if(params.has("error"))return browserRedirect(request,"cancelled",undefined,false,claimedMode);
    if(params.getAll("code").length!==1)throw Error();
    const code=params.get("code")||"";
    if(!code||code.length>4096||/[\x00-\x1f]/.test(code))throw Error();
    const identity=await provider.identity(code,t.nonce,t.verifier);
    if(t.mode==="link"){
      await linkIdentity(request,t,provider,identity);
      return browserRedirect(request,"connected");
    }
    const result=await continueIdentity(request,t,provider,identity);
    return browserRedirect(request,result.result,result.sessionCookie);
  }catch(e){
    // No provider error text, authorization codes, tokens or secrets are
    // returned or logged. Don't clear another valid pending browser cookie.
    return browserRedirect(request,e instanceof ResultError?e.result:e instanceof OAuthIdentityError&&e.code==="email"?"email":"error",undefined,!claimed,claimedMode);
  }
}
