/** Google OAuth and metadata adapter. No user-authored files or media bytes
 * are fetched, and no provider API data is persisted by this adapter. */
export const googleScopes = {
  youtube:"https://www.googleapis.com/auth/youtube.readonly",
  drive:"https://www.googleapis.com/auth/drive.metadata.readonly",
} as const;
export type GoogleSource = keyof typeof googleScopes;
export type Configuration = {clientId:string;clientSecret:string;keyHex:string;redirectUri:string;testEmail:string};
export type GoogleItem = {id:string;name:string;url:string;parentId?:string;folder?:boolean;subtitle?:string;updated?:string};
export type GooglePage = {items:GoogleItem[];nextPageToken?:string};
const encoder = new TextEncoder();
const decoder = new TextDecoder();
/** Credentials alone do not authorize a live integration before provider
 * policy, retention/revocation lifecycle and verification have been reviewed. */
export function googleLiveIntegrationReady(env:Record<string,unknown>):boolean{
  return env.GOOGLE_SOURCE_COMPLIANCE_READY==="true";
}
export function parseGoogleConfiguration(env:Record<string,unknown>):Configuration|undefined {
  const {GOOGLE_OAUTH_CLIENT_ID:clientId,GOOGLE_OAUTH_CLIENT_SECRET:clientSecret,
    GOOGLE_OAUTH_ENCRYPTION_KEY:keyHex,GOOGLE_OAUTH_REDIRECT_URI:redirectUri,
    GOOGLE_OAUTH_TEST_EMAIL:testEmail}=env;
  if(typeof clientId!=="string"||!clientId.endsWith(".apps.googleusercontent.com")||
    typeof clientSecret!=="string"||!clientSecret||typeof keyHex!=="string"||!/^[0-9a-f]{64}$/i.test(keyHex)||
    typeof redirectUri!=="string"||typeof testEmail!=="string"||!testEmail.includes("@"))return;
  try {
    const u=new URL(redirectUri);
    if(u.protocol!=="https:"||!u.hostname||u.port||u.username||u.password||u.search||u.hash||u.pathname!=="/api/google-sources/callback")return;
  } catch{return;}
  return {clientId,clientSecret,keyHex,redirectUri,testEmail:testEmail.trim().toLowerCase()};
}
export function normalizeGoogleSources(input:unknown):GoogleSource[]{
  if(!Array.isArray(input)||input.some(value=>value!=="youtube"&&value!=="drive")||!input.length||input.length>2||new Set(input).size!==input.length)throw Error("invalid_sources");
  return (["youtube","drive"] as const).filter(source=>input.includes(source));
}
export function googleSourceScopes(sources:readonly GoogleSource[]) {return sources.map(s=>googleScopes[s]).sort().join(" ");}
export function requireGoogleScopes(value:unknown,expected:string):void {
  if(typeof value!=="string"||[...new Set(value.trim().split(/\s+/))].sort().join(" ")!==expected)
    throw Error("scope_mismatch");
}
const toBase64Url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const fromBase64Url=(value:string)=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")),s=>s.charCodeAt(0));
export async function makeGooglePkce() {
  const verifier=toBase64Url(crypto.getRandomValues(new Uint8Array(48)));
  return {verifier,challenge:toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(verifier))))};
}
async function keyFor(config:Configuration){
  return crypto.subtle.importKey("raw",Uint8Array.from(config.keyHex.match(/../g)!,x=>parseInt(x,16)),"AES-GCM",false,["encrypt","decrypt"]);
}
export async function sealGoogleSecret(config:Configuration,owner:string,purpose:string,value:string){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const result=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(JSON.stringify([owner,purpose]))},await keyFor(config),encoder.encode(value));
  return "v1."+toBase64Url(iv)+"."+toBase64Url(new Uint8Array(result));
}
export async function openGoogleSecret(config:Configuration,owner:string,purpose:string,sealed:string){
  const [version,iv,data,...rest]=sealed.split(".");
  if(version!=="v1"||!iv||!data||rest.length)throw Error("invalid_cipher");
  return decoder.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:fromBase64Url(iv),additionalData:encoder.encode(JSON.stringify([owner,purpose]))},await keyFor(config),fromBase64Url(data)));
}
export function googleAuthorizeUrl(config:Configuration,state:string,challenge:string,scope:string) {
  const params=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:"code",
    scope,state,code_challenge:challenge,code_challenge_method:"S256",access_type:"offline",
    prompt:"consent select_account",include_granted_scopes:"false"});
  return "https://accounts.google.com/o/oauth2/v2/auth?"+params.toString();
}
export class GoogleProviderError extends Error {
  constructor(readonly code:"invalid_grant"|"provider_unavailable"){super(code);}
}
async function responseJson(response:Response,limit=524288){
  const body=response.body?.getReader();
  if(!body)throw new GoogleProviderError("provider_unavailable");
  let size=0,text="";
  const decode=new TextDecoder();
  while(true){
    const {value,done}=await body.read();if(done)break;
    size+=value.length;
    if(size>limit){await body.cancel();throw new GoogleProviderError("provider_unavailable");}
    text+=decode.decode(value,{stream:true});
  }
  try{return JSON.parse(text+decode.decode());}catch{throw new GoogleProviderError("provider_unavailable");}
}
async function tokenRequest(config:Configuration,params:Record<string,string>,request:typeof fetch){
  const response=await request("https://oauth2.googleapis.com/token",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,...params}),
  });
  const result=await responseJson(response,65536);
  if(!response.ok)throw new GoogleProviderError(result?.error==="invalid_grant"?"invalid_grant":"provider_unavailable");
  if(typeof result?.access_token!=="string"||!result.access_token||result.access_token.length>10000||String(result.token_type).toLowerCase()!=="bearer")throw new GoogleProviderError("provider_unavailable");
  return result as {access_token:string;refresh_token?:string;scope?:string};
}
export async function exchangeGoogleCode(config:Configuration,code:string,verifier:string,expected:string,request:typeof fetch=fetch){
  const tokens=await tokenRequest(config,{grant_type:"authorization_code",code,code_verifier:verifier,redirect_uri:config.redirectUri},request);
  try{
    requireGoogleScopes(tokens.scope,expected);
    if(typeof tokens.refresh_token!=="string"||!tokens.refresh_token||tokens.refresh_token.length>10000)throw Error("refresh_token_missing");
    return tokens.refresh_token;
  }catch(e){
    // If consent was granted but did not match the permitted scopes, do not
    // retain the token. Reject the grant and revoke it at Google.
    await revokeGoogleToken(tokens.refresh_token||tokens.access_token,request).catch(()=>false);
    throw e;
  }
}
export async function refreshGoogleToken(config:Configuration,refreshToken:string,expected:string,request:typeof fetch=fetch){
  const tokens=await tokenRequest(config,{grant_type:"refresh_token",refresh_token:refreshToken},request);
  if(tokens.scope!==undefined)requireGoogleScopes(tokens.scope,expected);
  return tokens;
}
export async function revokeGoogleToken(token:string,request:typeof fetch=fetch){
  const result=await request("https://oauth2.googleapis.com/revoke",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token})});
  return result.ok;
}
function label(value:unknown,max=500):string {return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f]+/g," ").trim().slice(0,max):"";}
export async function getGooglePage(source:GoogleSource,token:string,pageToken?:string,request:typeof fetch=fetch):Promise<GooglePage> {
  if(pageToken!==undefined&&(typeof pageToken!=="string"||pageToken.length>2000))throw Error("invalid_page");
  const youtube=source==="youtube";
  const params=new URLSearchParams(youtube?{part:"snippet",myRating:"like",maxResults:"50",fields:"nextPageToken,items(id,snippet(title,channelTitle,publishedAt))"}:
    {spaces:"drive",q:"trashed = false",pageSize:"100",fields:"nextPageToken,files(id,name,mimeType,parents,modifiedTime)",orderBy:"folder,name"});
  if(pageToken)params.set("pageToken",pageToken);
  const url=(youtube?"https://www.googleapis.com/youtube/v3/videos":"https://www.googleapis.com/drive/v3/files")+"?"+params.toString();
  const response=await request(url,{redirect:"error",headers:{Authorization:"Bearer "+token,Accept:"application/json"},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new GoogleProviderError(response.status===401?"invalid_grant":"provider_unavailable");
  const body=await responseJson(response);
  const entries=youtube?body?.items:body?.files;
  if(!Array.isArray(entries)||entries.length>(youtube?50:100))throw new GoogleProviderError("provider_unavailable");
  const items:GoogleItem[]=[];
  for(const entry of entries){
    const id=typeof entry?.id==="string"?entry.id:"";
    if(youtube?!/^[\w-]{11}$/.test(id):!/^[\w-]{1,200}$/.test(id))continue;
    const name=label(youtube?entry.snippet?.title:entry.name);
    if(!name)continue;
    const folder=!youtube&&entry.mimeType==="application/vnd.google-apps.folder";
    const parentId=!youtube&&Array.isArray(entry.parents)&&typeof entry.parents[0]==="string"&&/^[\w-]{1,200}$/.test(entry.parents[0])?entry.parents[0]:undefined;
    items.push({id,name,url:youtube?"https://www.youtube.com/watch?v="+id:folder?"https://drive.google.com/drive/folders/"+id:"https://drive.google.com/open?id="+id,
      ...(parentId?{parentId}:{}),...(folder?{folder:true}:{}),
      ...(youtube?{subtitle:label(entry.snippet?.channelTitle),updated:label(entry.snippet?.publishedAt,60)}:{updated:label(entry.modifiedTime,60)})});
  }
  return {items,...(typeof body.nextPageToken==="string"&&body.nextPageToken.length<=2000?{nextPageToken:body.nextPageToken}:{})};
}
