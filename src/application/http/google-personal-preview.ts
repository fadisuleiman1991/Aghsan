import {canWrite,config,db,digest,fail,random,reply,safe,user} from "../../infrastructure/cloudflare/server";
import {throttle} from "../accounts/account";
import { messages as m } from "../../shared/i18n/translations";
import {translateText} from "../../shared/i18n/i18n";
import {getLocale,isLanguage,languageFromHeader,type Language} from "../../shared/i18n/locales";
import {makeGooglePkce,openGoogleSecret,sealGoogleSecret} from "../../infrastructure/external-sources/google-oauth";
import {oneShotYoutubePreview,personalPreviewAuthorizeUrl,personalPreviewConfig,type PersonalPreviewResult} from "../../infrastructure/external-sources/google-personal-preview";
import type {User} from "../../shared/accounts/user";
type Settings=NonNullable<ReturnType<typeof personalPreviewConfig>>;
type State={owner:string;session_hash:string;encrypted_verifier:string;language:string;expires:number};
const settingsFor=(request:Request)=>personalPreviewConfig(config(),new URL(request.url).origin);
const allowed=(actor:User|null,settings:Settings|undefined)=>canWrite(actor)&&actor!.role==="admin"&&!!settings&&actor!.email.toLowerCase()===settings.testEmail;
const embedded=(request:Request)=>/;\s*wv\b|\bWebView\b/i.test(request.headers.get("user-agent")??"");
async function sessionHash(request:Request){
  const cookie=request.headers.get("cookie")?.match(/(?:^|; )tree_session=([a-f0-9]{64})/)?.[1];
  return cookie?digest("google-personal-preview-session:"+cookie):undefined;
}
const stateHash=(state:string)=>digest("google-personal-preview-state:"+state);
export function personalPreviewAvailable(request:Request,actor:User|null){
  return allowed(actor,settingsFor(request));
}

export async function POST(request:Request){
  try{
    safe(request);
    if(request.headers.get("origin")!==new URL(request.url).origin)return fail(m.requestOriginForbidden,403);
    const actor=await user(request),settings=settingsFor(request);
    if(!canWrite(actor))return fail(m.signInAndChangeTemporaryPassword,401);
    if(!allowed(actor,settings)||!settings)return fail(m.googleSourceNotConfigured,403);
    if(embedded(request))return fail(m.googlePersonalPreviewBrowser,403);
    const body=await request.json() as {action?:unknown;language?:unknown}|null;
    if(body?.action!=="start")return fail(m.invalidOperation);
    await throttle("google-personal-preview:"+actor!.id,5,15);
    const session=await sessionHash(request);
    if(!session)return fail(m.signInAndChangeTemporaryPassword,401);
    const language=isLanguage(body.language)?body.language:languageFromHeader(request.headers.get("accept-language"));
    const state=random(),{verifier,challenge}=await makeGooglePkce(),now=Date.now();
    const encrypted=await sealGoogleSecret(settings,actor!.id,"personal-preview:"+state,verifier);
    // No provider data enters this table. Expired and superseded start states
    // disappear before the new one is inserted.
    await db().batch([
      db().prepare("DELETE FROM google_personal_preview_states WHERE expires<=? OR owner=?").bind(now,actor!.id),
      db().prepare("INSERT INTO google_personal_preview_states(state_hash,owner,session_hash,encrypted_verifier,language,expires) VALUES (?,?,?,?,?,?)")
      .bind(await stateHash(state),actor!.id,session,encrypted,language,now+600000),
    ]);
    return reply({authorizationUrl:personalPreviewAuthorizeUrl(settings,state,challenge)});
  }catch(error){return fail(error instanceof Error&&error.message===m.tooManyAttempts?m.tooManyAttempts:m.couldNotCompleteTheOperation);}
}
const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));
/** No application JS, remote assets, data writes, caching, or referrers. The
 * entire result exists only in this browser response. No access token or
 * provider next-page token is included. */
function previewPage(language:Language,result:PersonalPreviewResult|{status:"cancelled"|"unavailable"}){
  const t=(key:string)=>escape(translateText(key,language));
  const success=result.status==="success";
  const content=success
    ? `<p>${t(m.googlePersonalPreviewComplete)}</p>${result.page.nextPageToken?`<p>${t(m.googlePersonalPreviewFirstPage)}</p>`:""}<p>${result.page.items.length} / 50</p>`
       +(result.page.items.length?`<ol>${result.page.items.map(item=>`<li><bdi>${escape(item.name)}</bdi><br><bdi><a href="${escape(item.url)}" rel="noopener noreferrer" target="_blank">${escape(item.url)}</a></bdi></li>`).join("")}</ol>`:`<p>${t(m.googleSourceEmpty)}</p>`)
    : result.status==="revocationFailed"
      ? `<p role="alert">${t(m.googlePersonalPreviewRevokeFailed)}</p><p><a href="https://myaccount.google.com/permissions" rel="noopener noreferrer" target="_blank">${t(m.googlePersonalPreviewGooglePermissions)}</a></p>`
      : `<p role="alert">${t(result.status==="cancelled"?m.googlePersonalPreviewCancelled:result.status==="unavailable"?m.googleSourceNotConfigured:m.googleSourceProviderError)}</p>`;
  return new Response(`<!doctype html><html lang="${language}" dir="${getLocale(language).direction}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${t(m.googlePersonalPreviewTitle)}</title><style>body{font-family:system-ui,sans-serif;max-width:48rem;margin:auto;padding:1.5rem;line-height:1.5;overflow-wrap:anywhere}li{margin-block:1rem}a{color:#17634b}</style></head><body><main><h1>${t(m.googlePersonalPreviewTitle)}</h1>${content}<p><a href="/">${t(m.googlePersonalPreviewReturn)}</a></p></main></body></html>`,{
    status:success?200:result.status==="cancelled"?200:result.status==="unavailable"?403:502,
    headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store, private, max-age=0","Pragma":"no-cache",
      "Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff",
      "X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"},
  });
}
export async function callback(request:Request){
  let language=languageFromHeader(request.headers.get("accept-language"));
  try{
    const actor=await user(request),settings=settingsFor(request);
    if(!allowed(actor,settings)||!settings||embedded(request))return previewPage(language,{status:"unavailable"});
    const url=new URL(request.url),state=url.searchParams.get("state"),code=url.searchParams.get("code");
    if(!state||!/^[a-f0-9]{64}$/.test(state))return previewPage(language,{status:"error"});
    const hash=await stateHash(state),session=await sessionHash(request),now=Date.now();
    if(!session)return previewPage(language,{status:"unavailable"});
    const row=await db().prepare("SELECT * FROM google_personal_preview_states WHERE state_hash=? AND owner=? AND session_hash=? AND expires>?")
      .bind(hash,actor!.id,session,now).first<State>();
    if(!row)return previewPage(language,{status:"error"});
    if(isLanguage(row.language))language=row.language;
    // Atomic consume before any token exchange; replay and racing callbacks fail.
    const claimed=await db().prepare("DELETE FROM google_personal_preview_states WHERE state_hash=? AND owner=? AND session_hash=? AND expires>?")
      .bind(hash,actor!.id,session,Date.now()).run();
    if(!claimed.meta.changes)return previewPage(language,{status:"error"});
    if(url.searchParams.has("error")||!code||code.length>4096)return previewPage(language,{status:"cancelled"});
    const verifier=await openGoogleSecret(settings,actor!.id,"personal-preview:"+state,row.encrypted_verifier);
    const result=await oneShotYoutubePreview(settings,code,verifier);
    // Re-check the active Aghsan session after the provider request/revocation.
    const current=await user(request);
    if(!allowed(current,settingsFor(request))||current!.id!==actor!.id)return previewPage(language,{status:"unavailable"});
    return previewPage(language,result);
  }catch{return previewPage(language,{status:"error"});}
}
