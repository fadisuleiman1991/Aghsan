import { boundedText,type ExternalLink } from "../../domain/external-sources/link-source";
/** Explicit separate readiness gate; provider permissions and retention
 * must be reviewed before enabling. The import workflow does not consume
 * metadata while its provenance/retention lifecycle remains unresolved. */
export function publicMetadataReady(env:Record<string,unknown>):boolean {
  return env.PUBLIC_LINK_METADATA_COMPLIANCE_READY==="true";
}
/** Never fetch an arbitrary user-controlled host, follow a redirect, or use
 * provider-returned HTML or media bytes: only public metadata from these
 * fixed endpoints, without user credentials. */
export function metadataEndpoint(link: ExternalLink): string | undefined {
  if (link.source === "YouTube" && link.sourceId && link.kind!=="playlist") {
    return "https://www.youtube.com/oembed?" + new URLSearchParams({url:link.url,format:"json"});
  }
  if (link.source === "TikTok" && link.sourceId) {
    return "https://www.tiktok.com/oembed?" + new URLSearchParams({url:link.url});
  }
}
export async function resolveExternalMetadata(link: ExternalLink, request: typeof fetch = fetch): Promise<ExternalLink> {
  const endpoint = metadataEndpoint(link);
  if (!endpoint) return link;
  try {
    const response = await request(endpoint,{redirect:"error",headers:{Accept:"application/json"},signal:AbortSignal.timeout(6000)});
    if (!response.ok || !response.headers.get("content-type")?.includes("json")) return link;
    if (Number(response.headers.get("content-length")||0) > 65536) return link;
    const reader = response.body?.getReader();
    if (!reader) return link;
    let size=0, content="";
    const decoder=new TextDecoder();
    while (true) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.length;
      if(size>65536){await reader.cancel();return link;}
      content+=decoder.decode(value,{stream:true});
    }
    const result=JSON.parse(content+decoder.decode());
    const title=boundedText(result?.title),author=boundedText(result?.author_name);
    return {...link,...(title&&!link.title?{title}:{}),...(author?{author}:{})};
  } catch { return link; }
}
