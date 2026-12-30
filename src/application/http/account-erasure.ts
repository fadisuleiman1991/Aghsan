import {user,canWrite,safe,fail,reply} from '../../infrastructure/cloudflare/server';
import {messages} from '../../shared/i18n/translations';
import {requestErasure,cancelErasure,deletionStatus,pendingErasureRequests,eraseVerifiedAccount,finishErasure,registerVerifiedEmailRequest,ErasureError} from '../accounts/erasure';
export async function GET(r:Request){
 const account=await user(r);if(!account)return reply({authenticated:false});
 if(account.role==='admin'&&canWrite(account))return reply({authenticated:true,admin:true,...await pendingErasureRequests()});
 if(!canWrite(account)||account.role!=='user')return reply({authenticated:true,protected:true});
 return reply({authenticated:true,...await deletionStatus(account.id)});
}
export async function POST(r:Request){
 try{
  safe(r);if(r.headers.get("origin")!==new URL(r.url).origin)return fail(messages.requestOriginForbidden,403);const account=await user(r);if(!canWrite(account))return fail(messages.pleaseLogIn,401);
  const b=await r.json().catch(()=>null) as Record<string,unknown>|null;if(!b)return fail(messages.invalidOperation);
  if(b.action==='request'&&account!.role==='user')return reply(await requestErasure(account!.id,b.password,b.confirmation));
  if(b.action==='cancel'&&account!.role==='user')return reply(await cancelErasure(account!.id,b.password));
  if(account!.role!=='admin')return fail(messages.notAllowed,403);
  if(b.action==='manual')return reply(await registerVerifiedEmailRequest(account!.id,b.email,b.confirmation,b.identityVerified));
  if(b.action==='erase')return reply(await eraseVerifiedAccount(account!.id,b.id,b.confirmation));
  if(b.action==='finish')return reply(await finishErasure(b.id));
  return fail(messages.invalidOperation);
 }catch(e){if(e instanceof ErasureError)return fail(e.message,e.status);if(e instanceof Error&&e.message===messages.tooManyAttempts)return fail(messages.tooManyAttempts,429);return fail(messages.couldNotCompleteTheOperation,500);}
}
