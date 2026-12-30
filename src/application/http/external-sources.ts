import { canWrite,config,fail,reply,safe,user } from "../../infrastructure/cloudflare/server";
import { identifyExternalLink,externalMetadataBatchLimit } from "../../domain/external-sources/link-source";
import { publicMetadataReady,resolveExternalMetadata } from "../../infrastructure/external-sources/public-metadata";
import { throttle } from "../accounts/account";
import { messages } from "../../shared/i18n/translations";

export async function POST(request:Request) {
  try {
    safe(request);
    const actor=await user(request);
    if(!canWrite(actor))return fail(messages.signInAndChangeTemporaryPassword,401);
    if(!publicMetadataReady(config()))return fail(messages.externalLinksMetadataUnavailable,503);
    const body=await request.json() as {urls?:unknown};
    if(!Array.isArray(body.urls)||body.urls.length>externalMetadataBatchLimit)
      return fail(messages.externalLinksLimit);
    const distinct=new Map<string,NonNullable<ReturnType<typeof identifyExternalLink>>>();
    for(const value of body.urls){
      const link=typeof value==="string"?identifyExternalLink(value):undefined;
      if(!link)return fail(messages.externalLinksInvalid);
      distinct.set(link.key,link);
    }
    await throttle("external-link-metadata:"+actor!.id,12,10);
    const links=[];
    // Small sequential batches bound outbound concurrency per request.
    const all=[...distinct.values()];
    for(let i=0;i<all.length;i+=5)links.push(...await Promise.all(all.slice(i,i+5).map(link=>resolveExternalMetadata(link))));
    return reply({links});
  }catch(error){return fail(error instanceof Error && error.message===messages.tooManyAttempts?messages.tooManyAttempts:messages.couldNotCompleteTheOperation);}
}
