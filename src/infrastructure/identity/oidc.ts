/** Server-only provider adapters. Never accept endpoints, client credentials,
 * issuer identities or verification keys from a browser. */
export type Identity = { subject: string; email: string; displayName?: string };
export type ProviderName = "google";
export type IdentityProvider = {
  name: ProviderName; clientId: string; clientSecret: string; redirectUri: string;
  authorize(state:string,nonce:string,challenge:string):string;
  identity(code:string,nonce:string,verifier:string,request?:typeof fetch):Promise<Identity>;
};
const text = new TextEncoder();
const decode = new TextDecoder("utf-8",{fatal:true});
const toUrl = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const fromUrl = (value:string) => {
  if(!/^[A-Za-z0-9_-]+$/.test(value))throw Error("invalid_identity");
  return Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
};
export async function oauthChallenge(verifier:string){
  return toUrl(new Uint8Array(await crypto.subtle.digest("SHA-256",text.encode(verifier))));
}
export class OAuthIdentityError extends Error {
  constructor(readonly code:"identity"|"email"|"provider"){super(code);}
}
async function boundedJSON(response:Response,limit:number) {
  if(!response.ok || !response.body)throw new OAuthIdentityError("provider");
  const stream=response.body.getReader(), decoder=new TextDecoder();
  let length=0,value="";
  try{
    while(true){
      const part=await stream.read(); if(part.done)break;
      length+=part.value.byteLength;if(length>limit)throw Error();
      value+=decoder.decode(part.value,{stream:true});
    }
    const result=JSON.parse(value+decoder.decode());
    if(!result || typeof result!=="object" || Array.isArray(result))throw Error();
    return result;
  }catch{await stream.cancel().catch(()=>{});throw new OAuthIdentityError("provider");}
}
function record(bytes:Uint8Array):Record<string,unknown>{
  const value=JSON.parse(decode.decode(bytes));
  if(!value||typeof value!=="object"||Array.isArray(value))throw Error();
  return value;
}
/** Google publishes these RS256 keys at this issuer-specific HTTPS JWKS
 * endpoint. Validate signature locally, then claims, then email authority. */
export async function verifyGoogleIdentity(jwt:string,clientId:string,nonce:string,request:typeof fetch=fetch,now=Date.now()):Promise<Identity>{
  try{
    if(jwt.length>16000)throw Error();
    const parts=jwt.split(".");
    if(parts.length!==3)throw Error();
    const [header,payload,signature]=parts;
    const h=record(fromUrl(header));
    if(h.alg!=="RS256" || typeof h.kid!=="string" || !h.kid || h.kid.length>256 ||
      (h.typ!==undefined && h.typ!=="JWT") || h.crit!==undefined)throw Error();
    const jwks=await boundedJSON(await request("https://www.googleapis.com/oauth2/v3/certs",{redirect:"error",signal:AbortSignal.timeout(12000)}),65536);
    if(!Array.isArray(jwks.keys)||jwks.keys.length>30)throw Error();
    const matching=jwks.keys.filter((k:Record<string,unknown>)=>k&&k.kid===h.kid&&k.kty==="RSA"&&
      (k.alg===undefined||k.alg==="RS256")&&(k.use===undefined||k.use==="sig")&&typeof k.n==="string"&&typeof k.e==="string");
    if(matching.length!==1)throw Error();
    const publicKey=matching[0],modulus=fromUrl(publicKey.n);
    if(modulus.length<256||modulus.length>1024)throw Error();
    const key=await crypto.subtle.importKey("jwk",{kty:"RSA",n:publicKey.n,e:publicKey.e,alg:"RS256",ext:true},
      {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
    if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,fromUrl(signature),text.encode(header+"."+payload)))throw Error();
    const c=record(fromUrl(payload));
    const time=now/1000;
    if(!["https://accounts.google.com","accounts.google.com"].includes(c.iss as string)||c.aud!==clientId||
      (c.azp!==undefined&&c.azp!==clientId)|| typeof c.exp!=="number"||!Number.isFinite(c.exp)||c.exp<=time ||
      typeof c.iat!=="number"||!Number.isFinite(c.iat)||c.iat>time+60||c.iat<time-600||
      (c.nbf!==undefined&&(typeof c.nbf!=="number"||!Number.isFinite(c.nbf)||c.nbf>time+60))||
      c.nonce!==nonce||typeof c.sub!=="string"||!c.sub||c.sub.length>255||/\s|[\x00-\x1f]/.test(c.sub))throw Error();
    if(typeof c.email!=="string"||c.email_verified!==true)throw new OAuthIdentityError("email");
    const email=c.email.trim().toLowerCase();
    // Google guarantees continuing authority for Gmail or verified Workspace
    // addresses. Third-party email addresses require independent proof.
    const host=typeof c.hd==="string"&&/^[a-z0-9.-]+\.[a-z0-9-]+$/i.test(c.hd);
    if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||(!email.endsWith("@gmail.com")&&!host))
      throw new OAuthIdentityError("email");
    const name=typeof c.name==="string"&&c.name.trim().length<=100?c.name.trim():undefined;
    return {subject:c.sub,email,...(name?{displayName:name}:{})};
  }catch(error){if(error instanceof OAuthIdentityError)throw error;throw new OAuthIdentityError("identity");}
}
function googleProvider(env:Record<string,unknown>,origin:string):IdentityProvider|undefined{
  const {GOOGLE_SIGN_IN_ENABLED:enabled,GOOGLE_SIGN_IN_CLIENT_ID:clientId,
    GOOGLE_SIGN_IN_CLIENT_SECRET:clientSecret, GOOGLE_SIGN_IN_REDIRECT_URI:redirectUri,AUTH_PEPPER:pepper}=env;
  if(enabled!=="true"||typeof pepper!=="string"||!pepper||typeof clientId!=="string"||
    !/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/.test(clientId)||
    typeof clientSecret!=="string"||!clientSecret||/\s/.test(clientSecret)||typeof redirectUri!=="string")return;
  try{
    const url=new URL(redirectUri);
    if(url.protocol!=="https:"||url.origin!==origin||url.username||url.password||url.search||url.hash||
      url.pathname!=="/api/auth/external/callback"||url.href!==redirectUri)return;
  }catch{return;}
  return {
    name:"google",clientId,clientSecret,redirectUri,
    authorize(state,nonce,challenge){
      return "https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({
        client_id:clientId,redirect_uri:redirectUri,response_type:"code",scope:"openid email profile",
        state,nonce,code_challenge:challenge,code_challenge_method:"S256",prompt:"select_account",
        access_type:"online",include_granted_scopes:"false"
      }).toString();
    },
    async identity(code,nonce,verifier,request=fetch){
      const result=await boundedJSON(await request("https://oauth2.googleapis.com/token",{
        method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
        headers:{"Content-Type":"application/x-www-form-urlencoded"},
        body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,redirect_uri:redirectUri,
          code,code_verifier:verifier,grant_type:"authorization_code"})
      }),65536);
      // OAuth identity only: access or refresh tokens are not retained or used.
      if(typeof result.id_token!=="string")throw new OAuthIdentityError("provider");
      return verifyGoogleIdentity(result.id_token,clientId,nonce,request);
    },
  };
}
const providers=[googleProvider] as const;
export function configuredIdentityProviders(env:Record<string,unknown>,origin:string):IdentityProvider[]{
  return providers.flatMap(make=>{const p=make(env,origin);return p?[p]:[];});
}
export function configuredIdentityProvider(env:Record<string,unknown>,origin:string,name:unknown){
  return configuredIdentityProviders(env,origin).find(p=>p.name===name);
}
