/** Public, version-pinned multilingual E5 model. User text is only processed
 * by an isolated browser worker. No remote inference API is involved. */
export const semanticModel="Xenova/multilingual-e5-small";
export const semanticRevision="3acb1fa45c83e69002b1641b37f3cccc132cdd63";
export const semanticDimension=384;
export const semanticDownloadMB=156;
export const semanticMaxDocuments=12000;
export const semanticMaxCharacters=6000000;
export const semanticMaxPassage=1800;
export const semanticMaxQuery=500;
export type SemanticDocument={id:string;text:string};
export type SemanticHit={id:string;similarity:number};
export type SemanticStage="preparing"|"loading"|"indexing"|"searching"|"ready"|"error"|"idle";
export type SemanticProgress={stage:SemanticStage;done?:number;total?:number;truncated?:boolean};
export type SemanticRequest={type:"search";job:number;index:number;query:string;documents:SemanticDocument[];truncated:boolean};
export type SemanticWorkerRequest=SemanticRequest|{type:"cancel";job:number}|{type:"clear";job:number};
export type SemanticWorkerResult={type:"progress";job:number;progress:SemanticProgress}|{type:"modelReady";job:number}|{type:"results";job:number;hits:SemanticHit[];total:number;truncated:boolean}|{type:"error";job:number};

/** Preserve source language and accents: the semantic model understands the
 * original text, unlike the lexical search normalizer. Deduplicate raw and
 * localized copies and cap per-node input without cutting a surrogate pair. */
export function semanticPassage(values:readonly string[]):string{
  const seen=new Set<string>();let result="";
  for(const raw of values){
    const value=raw.replace(/\s+/gu," ").trim();
    if(!value||seen.has(value))continue;
    seen.add(value);
    const remaining=semanticMaxPassage-result.length;
    if(remaining<=1)break;
    result+=(result?"\n":"")+value.slice(0,remaining-(result?1:0));
  }
  return result.replace(/[\uD800-\uDBFF]$/u,"");
}
export function normalizedSimilarity(a:ArrayLike<number>,b:ArrayLike<number>){
  if(a.length!==semanticDimension||b.length!==semanticDimension)return NaN;
  let dot=0,aa=0,bb=0;
  for(let i=0;i<semanticDimension;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
  return aa>0&&bb>0?dot/Math.sqrt(aa*bb):NaN;
}
/** E5 cosine values tend to cluster high. Reject weak results outright;
 * use a conservative relative margin in addition to the absolute floor.
 * Never force a nearest neighbor if every result fails the floor. */
export function rankSemanticHits(hits:readonly SemanticHit[]):SemanticHit[]{
  const sorted=hits.filter(hit=>Number.isFinite(hit.similarity)&&hit.similarity>=0.835&&hit.similarity<=1.00001)
    .sort((a,b)=>b.similarity-a.similarity);
  const cutoff=Math.max(0.835,(sorted[0]?.similarity??1)-0.055);
  return sorted.filter(hit=>hit.similarity>=cutoff).slice(0,100);
}
export function hybridSearchRank(lexical:number|undefined,semantic:number|undefined){
  if(semantic===undefined)return lexical;
  const meaning=3+(1-semantic)*10;
  return lexical===undefined?meaning:Math.min(lexical,meaning);
}
