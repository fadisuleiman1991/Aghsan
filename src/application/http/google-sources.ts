import {canWrite,config,db,digest,fail,random,reply,safe,user} from "../../infrastructure/cloudflare/server";
import {throttle} from "../accounts/account";
import {messages} from "../../shared/i18n/translations";
import {
  parseGoogleConfiguration,googleLiveIntegrationReady,googleSourceScopes,normalizeGoogleSources,
  makeGooglePkce,googleAuthorizeUrl,sealGoogleSecret,openGoogleSecret,exchangeGoogleCode,
  refreshGoogleToken,revokeGoogleToken,getGooglePage,GoogleProviderError,type GoogleSource,
} from "../../infrastructure/external-sources/google-oauth";
import {personalPreviewAvailable} from "./google-personal-preview";
import type {User} from "../../shared/accounts/user";
import {googleConnection as connection,removeGoogleConnection,googleSourcesFor as knownSources,googleSyncStatus,googleSyncAction} from "./google-sync-profiles";
type State={owner:string;session_hash:string;encrypted_verifier:string;scopes:string;expires:number};
type Configuration=NonNullable<ReturnType<typeof parseGoogleConfiguration>>;
const currentConfig=(request:Request)=>{
  const settings=parseGoogleConfiguration(config());
  if(!settings||new URL(settings.redirectUri).origin!==new URL(request.url).origin)return;
  return settings;
};
const allowed=(actor:User|null,settings:Configuration|undefined)=>!!actor&&canWrite(actor)&&actor.role==="admin"&&!!settings&&actor.email.toLowerCase()===settings.testEmail;
async function sessionHash(request:Request){
  const cookie=request.headers.get("cookie")?.match(/(?:^|; )tree_session=([a-f0-9]{64})/)?.[1];
  return cookie?digest("google-source-session:"+cookie):undefined;
}
/** Authorized provider metadata only. Connection generation is checked before
 * and after the network request; token rotation does not change it. */
export async function readConnectedPage(owner:string,settings:Configuration,source:GoogleSource,pageToken?:string,expectedGeneration?:string){
  if(!googleLiveIntegrationReady(config()))throw Error(messages.googleSourceCompliancePaused);
  await throttle("google-source-read:"+owner,60,10);
  const saved=await connection(owner);
  if(!saved||!saved.generation||(expectedGeneration&&saved.generation!==expectedGeneration)||!knownSources(saved.scopes).includes(source))throw Error(messages.googleSourceConnectRequired);
  const original=saved.encrypted_token;let activeCipher=original;
  try{
    const refresh=await openGoogleSecret(settings,owner,"refresh:"+saved.scopes,original);
    const tokens=await refreshGoogleToken(settings,refresh,saved.scopes);
    if(tokens.refresh_token&&tokens.refresh_token!==refresh){
      if(tokens.refresh_token.length>10000)throw Error("invalid_refresh");
      const encrypted=await sealGoogleSecret(settings,owner,"refresh:"+saved.scopes,tokens.refresh_token);
      const changed=await db().prepare("UPDATE google_source_connections SET encrypted_token=?,updated=? WHERE owner=? AND generation=? AND encrypted_token=?").bind(encrypted,Date.now(),owner,saved.generation,original).run();
      if(!changed.meta.changes)throw Error(messages.googleSourceConnectRequired);
      activeCipher=encrypted;
    }
    const page=await getGooglePage(source,tokens.access_token,pageToken);
    const current=await connection(owner);
    if(current?.generation!==saved.generation||current?.encrypted_token!==activeCipher)throw Error(messages.googleSourceConnectRequired);
    return page;
  }catch(error){
    if(error instanceof GoogleProviderError&&error.code==="invalid_grant"){
      await removeGoogleConnection(owner,saved.generation,activeCipher);throw Error(messages.googleSourceReconnect);
    }
    if(error instanceof Error&&error.message==="scope_mismatch"){
      await removeGoogleConnection(owner,saved.generation,original);
      await revokeGoogleToken(await openGoogleSecret(settings,owner,"refresh:"+saved.scopes,original)).catch(()=>false);throw Error(messages.googleSourceReconnect);
    }
    if(error instanceof Error&&error.message===messages.googleSourceConnectRequired)throw error;
    throw Error(messages.googleSourceProviderError);
  }
}
export async function GET(request:Request) {
  try{
    const actor=await user(request),settings=currentConfig(request);
    if(!canWrite(actor))return fail(messages.signInAndChangeTemporaryPassword,401);
    if(actor!.role!=="admin")return fail(messages.administratorsOnly,403);
    const saved=await connection(actor!.id);
    const pending=await db().prepare("SELECT state_hash FROM google_source_states WHERE owner=? AND expires>?").bind(actor!.id,Date.now()).first();
    // Even when configuration is lost, the owner can remove its dormant
    // encrypted token. The provider cannot be consulted until restored.
    const compliancePaused=!googleLiveIntegrationReady(config());
    const configured=!compliancePaused&&allowed(actor,settings);
    return reply({configured,compliancePaused,personalPreview:personalPreviewAvailable(request,actor),connected:!!saved,
      sources:saved?knownSources(saved.scopes):[],updated:saved?.updated??null,pending:!!pending,
      sync:await googleSyncStatus(actor!.id,saved,configured)});
  }catch{return fail(messages.couldNotCompleteTheOperation);}
}
export async function POST(request:Request){
  try{
    safe(request);
    const actor=await user(request),settings=currentConfig(request);
    if(!canWrite(actor))return fail(messages.signInAndChangeTemporaryPassword,401);
    if(actor!.role!=="admin")return fail(messages.administratorsOnly,403);
    const owner=actor!.id,body=await request.json() as {action?:unknown;sources?:unknown;source?:unknown;pageToken?:unknown;profileId?:unknown;previewId?:unknown;treeId?:unknown;revision?:unknown;language?:unknown;intervalMs?:unknown};
    if(["profileEnable","profileDisable","profileRefresh","profileConfirm","profileSchedule","profileReview","profileCancel"].includes(String(body.action))){
      const permitted=settings&&allowed(actor,settings)&&googleLiveIntegrationReady(config())?settings:undefined;
      if(body.action!=="profileDisable"&&body.action!=="profileCancel"&&!permitted)return fail(messages.googleSourceNotConfigured,503);
      return await googleSyncAction(actor!,body,permitted,await connection(owner),(source,generation)=>readConnectedPage(owner,permitted!,source,undefined,generation));
    }
    if(body.action==="disconnect"){
      const saved=await connection(owner);
      await db().prepare("DELETE FROM google_source_states WHERE owner=?").bind(owner).run();
      // Retire local tokens first to prevent any following reads, then ask
      // Google to revoke their use. Failure is reported explicitly.
      if(saved)await removeGoogleConnection(owner,saved.generation);
      let revoked=!saved;
      if(saved&&settings&&allowed(actor,settings)){
        try{revoked=await revokeGoogleToken(await openGoogleSecret(settings,owner,"refresh:"+saved.scopes,saved.encrypted_token));}
        catch{revoked=false;}
      }
      return reply({connected:false,revoked});
    }
    if(!googleLiveIntegrationReady(config()))return fail(messages.googleSourceCompliancePaused,503);
    if(!settings||!allowed(actor,settings))return fail(messages.googleSourceNotConfigured,503);
    if(body.action==="connect"){
      let sources:GoogleSource[];
      try{sources=normalizeGoogleSources(body.sources);}catch{return fail(messages.googleSourceSelect);}
      await throttle("google-source-connect:"+owner,8,15);
      if(await connection(owner))return fail(messages.googleSourceDisconnectFirst,409);
      const scopes=googleSourceScopes(sources), now=Date.now(),state=random(),session=await sessionHash(request);
      if(!session)return fail(messages.signInAndChangeTemporaryPassword,401);
      const {verifier,challenge}=await makeGooglePkce();
      // Expired states only; unique owner prevents parallel authorization.
      await db().prepare("DELETE FROM google_source_states WHERE expires<=?").bind(now).run();
      const encrypted=await sealGoogleSecret(settings,owner,"verifier:"+state,verifier);
      const saved=await db().prepare("INSERT OR IGNORE INTO google_source_states(state_hash,owner,session_hash,encrypted_verifier,scopes,expires) VALUES(?,?,?,?,?,?)")
        .bind(await digest(state),owner,session,encrypted,scopes,now+600000).run();
      if(!saved.meta.changes)return fail(messages.googleSourcePending,409);
      return reply({authorizationUrl:googleAuthorizeUrl(settings,state,challenge,scopes)});
    }
    if(body.action!=="read"||(body.source!=="youtube"&&body.source!=="drive")||
      (body.pageToken!==undefined&&(typeof body.pageToken!=="string"||body.pageToken.length>2000)))return fail(messages.invalidOperation);
    try{return reply(await readConnectedPage(owner,settings,body.source,body.pageToken as string|undefined));}
    catch(error){const message=error instanceof Error?error.message:messages.googleSourceProviderError;
      return fail(message,message===messages.googleSourceReconnect?401:message===messages.googleSourceConnectRequired?403:message===messages.tooManyAttempts?429:502);}
  }catch(error){return fail(error instanceof Error&&error.message===messages.tooManyAttempts?messages.tooManyAttempts:messages.couldNotCompleteTheOperation);}
}
const redirect=(request:Request,status:"connected"|"cancelled"|"error")=>{
  const origin=new URL(request.url).origin;
  return new Response(null,{status:303,headers:{Location:origin+"/#google-source="+status,"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
};
export async function callback(request:Request) {
  let claimed:string|undefined,owner:string|undefined,refresh:string|undefined,settings:Configuration|undefined;
  try{
    const actor=await user(request);settings=currentConfig(request);
    if(!googleLiveIntegrationReady(config())||!settings||!allowed(actor,settings))return redirect(request,"error");
    owner=actor!.id;
    const url=new URL(request.url),state=url.searchParams.get("state"),code=url.searchParams.get("code");
    if(!state||! /^[0-9a-f]{64}$/.test(state))return redirect(request,"error");
    const hash=await digest(state),session=await sessionHash(request);
    const row=await db().prepare("SELECT owner,session_hash,encrypted_verifier,scopes,expires FROM google_source_states WHERE state_hash=? AND owner=? AND expires>?")
      .bind(hash,owner,Date.now()).first<State>();
    if(!row||!session||row.session_hash!==session)return redirect(request,"error");
    const claim="claimed:"+hash;
    const claimedResult=await db().prepare("UPDATE google_source_states SET state_hash=? WHERE state_hash=? AND owner=? AND session_hash=? AND expires>?")
      .bind(claim,hash,owner,session,Date.now()).run();
    if(!claimedResult.meta.changes)return redirect(request,"error");
    claimed=claim;
    if(url.searchParams.has("error")||!code||code.length>4096)return redirect(request,"cancelled");
    if(await connection(owner))return redirect(request,"error");
    const verifier=await openGoogleSecret(settings,owner,"verifier:"+state,row.encrypted_verifier);
    refresh=await exchangeGoogleCode(settings,code,verifier,row.scopes);
    const cipher=await sealGoogleSecret(settings,owner,"refresh:"+row.scopes,refresh);
    const now=Date.now();
    const results=await db().batch([
      db().prepare("INSERT OR IGNORE INTO google_source_connections(owner,encrypted_token,scopes,updated,generation) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM google_source_states WHERE state_hash=? AND owner=? AND session_hash=? AND expires>?)")
        .bind(owner,cipher,row.scopes,now,random(),claimed,owner,session,now),
      db().prepare("DELETE FROM google_source_states WHERE state_hash=? AND owner=?").bind(claimed,owner),
    ]);
    if(!results[0].meta.changes)return redirect(request,"error");
    refresh=undefined;
    return redirect(request,"connected");
  }catch{return redirect(request,"error");}
  finally{
    if(claimed&&owner)await db().prepare("DELETE FROM google_source_states WHERE state_hash=? AND owner=?").bind(claimed,owner).run().catch(()=>{});
    if(refresh)await revokeGoogleToken(refresh).catch(()=>false);
  }
}
