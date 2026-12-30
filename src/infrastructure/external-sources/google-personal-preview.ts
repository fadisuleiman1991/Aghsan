/** A deliberately isolated, non-persistent Google Personal Mode probe. */
import { googleScopes, getGooglePage, revokeGoogleToken, requireGoogleScopes,
  type Configuration, type GooglePage } from "./google-oauth";

export const personalPreviewCallbackPath="/api/google-personal-preview/callback";
type PersonalConfig=Configuration & {googleEmail:string};
const email=(value:unknown)=>typeof value==="string"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())?value.trim().toLowerCase():undefined;

/** The operator must explicitly attest that this credential belongs to a
 * dedicated, single-creator Google Personal Mode project. A client secret
 * does not reveal the Google project audience; Google enforces that audience.
 * Never enable the probe together with the durable import/sync integration. */
export function personalPreviewConfig(env:Record<string,unknown>,origin:string):PersonalConfig|undefined{
  if(env.GOOGLE_PERSONAL_PREVIEW_ENABLED!=="true"||env.GOOGLE_PERSONAL_PREVIEW_PROJECT_MODE!=="personal"||env.GOOGLE_SOURCE_COMPLIANCE_READY==="true")return;
  const {GOOGLE_PERSONAL_PREVIEW_CLIENT_ID:clientId,GOOGLE_PERSONAL_PREVIEW_CLIENT_SECRET:clientSecret,
    GOOGLE_PERSONAL_PREVIEW_ENCRYPTION_KEY:keyHex,GOOGLE_PERSONAL_PREVIEW_REDIRECT_URI:redirectUri}=env;
  const testEmail=email(env.GOOGLE_PERSONAL_PREVIEW_ADMIN_EMAIL);
  const googleEmail=email(env.GOOGLE_PERSONAL_PREVIEW_GOOGLE_EMAIL);
  if(typeof clientId!=="string"||!clientId.endsWith(".apps.googleusercontent.com")||clientId===env.GOOGLE_OAUTH_CLIENT_ID||
    typeof clientSecret!=="string"||!clientSecret||typeof keyHex!=="string"||!/^[a-f0-9]{64}$/i.test(keyHex)||
    typeof redirectUri!=="string"||!testEmail||!googleEmail)return;
  try{
    const uri=new URL(redirectUri);
    if(uri.protocol!=="https:"||uri.origin!==origin||uri.pathname!==personalPreviewCallbackPath||uri.port||uri.username||uri.password||uri.search||uri.hash)return;
  }catch{return;}
  return {clientId,clientSecret,keyHex,redirectUri,testEmail,googleEmail};
}
export function personalPreviewAuthorizeUrl(config:PersonalConfig,state:string,challenge:string){
  return "https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({
    client_id:config.clientId,redirect_uri:config.redirectUri,scope:googleScopes.youtube,response_type:"code",
    state,code_challenge:challenge,code_challenge_method:"S256",access_type:"online",
    prompt:"consent",login_hint:config.googleEmail,include_granted_scopes:"false",
  }).toString();
}

/** Parse a bounded token response before using it. Retain any usable returned
 * credential solely for revocation in finally, even on a bad scope or read. */
async function tokenBody(response:Response){
  const reader=response.body?.getReader();
  if(!reader)throw Error("token_response");
  const decoder=new TextDecoder();let size=0,text="";
  while(true){const {value,done}=await reader.read();if(done)break;
    size+=value.length;if(size>65536){await reader.cancel();throw Error("token_response");}
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode()) as Record<string,unknown>;
}
function validToken(value:unknown):value is string{return typeof value==="string"&&value.length>0&&value.length<=10000;}
export type PersonalPreviewResult={status:"success";page:GooglePage}|{status:"error"|"revocationFailed"};
export async function oneShotYoutubePreview(config:PersonalConfig,code:string,verifier:string,request:typeof fetch=fetch):Promise<PersonalPreviewResult>{
  let access:string|undefined,refresh:string|undefined,page:GooglePage|undefined;
  let revoked=true, tokenExchangeKnown=false;
  try{
    const response=await request("https://oauth2.googleapis.com/token",{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,
        grant_type:"authorization_code",code,code_verifier:verifier,redirect_uri:config.redirectUri}),
    });
    const data=await tokenBody(response);
    tokenExchangeKnown=(!response.ok&&typeof data.error==="string")||validToken(data.access_token)||validToken(data.refresh_token);
    if(validToken(data.access_token))access=data.access_token;
    if(validToken(data.refresh_token))refresh=data.refresh_token;
    // Do not read if Google issues a refresh token despite online access.
    if(!response.ok||!access||refresh||String(data.token_type).toLowerCase()!=="bearer")throw Error("token_response");
    requireGoogleScopes(data.scope,googleScopes.youtube);
    // Exactly one metadata-only page, with no subsequent pagination.
    page=await getGooglePage("youtube",access,undefined,request);
  }catch{/* Never log or expose provider response/token details. */}
  finally{
    // Revoking a refresh token invalidates its grant; revoke both defensively
    // if one was unexpectedly issued. No retry data is stored.
    for(const token of new Set([refresh,access].filter((v):v is string=>!!v))){
      let done=false;
      for(let attempt=0;attempt<2&&!done;attempt++){
        try{done=await revokeGoogleToken(token,request);}catch{/* retry once */}
      }
      revoked=revoked&&done;
    }
  }
  // Withhold all API data unless revocation succeeded.
  return !revoked||!tokenExchangeKnown?{status:"revocationFailed"}:page?{status:"success",page}:{status:"error"};
}
