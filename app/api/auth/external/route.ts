import {reply,fail,safe} from "../../../../src/infrastructure/cloudflare/server";
import {startExternalSignin} from "../../../../src/application/accounts/external-signin";
import {messages} from "../../../../src/shared/i18n/translations";
export async function POST(request:Request){
  try{
    safe(request);
    if(request.headers.get("origin")!==new URL(request.url).origin)return fail(messages.requestOriginForbidden,403);
    const body=await request.json();
    if(!body||typeof body!=="object"||Array.isArray(body))return fail(messages.invalidOperation);
    const result=await startExternalSignin(request,body as Record<string,unknown>);
    return reply({authorizationUrl:result.url},200,{"Set-Cookie":result.cookie,"Referrer-Policy":"no-referrer"});
  }catch(e){
    // Only a fixed message catalog is allowed to leave this route.
    const allowed=[messages.requestOriginForbidden,messages.externalAuthBrowser,messages.externalAuthUnavailable,
      messages.invalidOperation,messages.notAllowed,messages.pleaseLogIn,messages.theCurrentPasswordIsIncorrect,
      messages.externalAuthSignOutFirst,messages.tooManyAttempts];
    return fail(e instanceof Error&&allowed.includes(e.message as any)?e.message:messages.signInFailed);
  }
}
