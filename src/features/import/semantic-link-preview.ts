import { semanticCategoryPaths, semanticLimits, semanticText, validSemanticPath } from "../../domain/external-sources/semantic-classification";
import { newExternalLinks, type ExternalLink } from "../../domain/external-sources/link-source";
import type { Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";

type PostClassification = (payload: unknown) => Promise<{ paths?: unknown }>;
/** Calls the server only after the user opts in; the payload contains no
 * URLs, identifiers other than the owned destination tree ID (server auth),
 * author names, attachments or contents. Results never save anything. */
export async function classifyLinksForPreview(links: readonly ExternalLink[], language: Language,
  tree: Tree | null, scope: string | null, post: PostClassification,
  progress: (done: number,total: number) => void = () => {}) {
  const candidates = newExternalLinks(links, tree?.nodes)
    .map(link => ({ link, title: semanticText(link.title ?? ""), description: semanticText(link.description ?? "") }))
    .filter(row => row.title || row.description);
  const scopeNode=scope?tree?.nodes.find(node=>node.id===scope):undefined;
  if (scope && (!scopeNode || scopeNode.kind !== "category" || scopeNode.shortcutTo)) return {links:[...links],fallback:false};
  const assignments=new Map<string,string[]>();let fallback=false;
  for(let i=0;i<candidates.length;){
    let batch=candidates.slice(i,i+semanticLimits.items);
    const categories=semanticCategoryPaths(tree?.nodes,scope,batch.map(row=>row.title+" "+row.description).join(" "));
    while(batch.length>1&&new TextEncoder().encode(JSON.stringify({categories,items:batch.map(({title,description})=>({title,description}))})).length>16_000)
      batch=batch.slice(0,-1);
    progress(i+batch.length,candidates.length);
    try {
      const result=await post({
        consent:true,language,...(tree?{treeId:tree.id}:{}),categories,
        items:batch.map(({title,description})=>({title,description})),
      });
      if(!Array.isArray(result.paths)||result.paths.length!==batch.length||
        !result.paths.every(path=>path===null||validSemanticPath(path)))throw Error("invalid classification response");
      result.paths.forEach((path,index)=>{if(path!==null)assignments.set(batch[index].link.key,path);});
      i+=batch.length;
    } catch {
      // Fail over to the local classifier, and don't repeatedly charge/try a
      // provider which is currently unavailable, limited or out of budget.
      fallback=true;break;
    }
  }
  return {links:links.map(link=>({...link,semanticPath:assignments.get(link.key)})),fallback};
}
