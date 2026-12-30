import {foldSearchText} from "./search-text";
import type {GlobalFilterOptions} from "./advanced-filter";
import type {FilterType} from "./filtering";

/** Smart search is a presentation search mode, never a column FilterRule. */
export function smartSearchAvailable(rule:GlobalFilterOptions,type:FilterType,propertyType?:string) {
  return !rule.logic&&rule.operator==="contains"&&!rule.exclude&&type==="text"&&propertyType!=="link"&&propertyType!=="file"&&propertyType!=="image";
}
export const smartSearchEnabled=(rule:GlobalFilterOptions,type:FilterType,propertyType?:string)=>
  rule.smart===true&&smartSearchAvailable(rule,type,propertyType);

const tokenPattern=/[\p{L}\p{N}]+/gu;
const isWordChar=(ch:string)=>/[\p{L}\p{N}]/u.test(ch);
const tokens=(text:string)=>text.match(tokenPattern)??[];
const fixed=(text:string)=>[...text].length<4||/\p{N}/u.test(text);
const maxQueryTokens=12,maxCandidateTokens=256,maxWordLength=64,maxTokenCache=20000;

/** Banded optimal string alignment distance (adjacent transpositions). All
 * indices are Unicode code points; a row outside the edit band cannot match. */
export function boundedDamerauDistance(a:readonly string[],b:readonly string[],limit:number,caseSensitive=false):number{
  if(Math.abs(a.length-b.length)>limit)return limit+1;
  let previousPrevious=new Int16Array(b.length+1),previous=new Int16Array(b.length+1),current=new Int16Array(b.length+1);
  previous.fill(limit+1);
  for(let j=0;j<=Math.min(b.length,limit);j++)previous[j]=j;
  for(let i=1;i<=a.length;i++){
    current.fill(limit+1);if(i<=limit)current[0]=i;
    let minimum=current[0];
    for(let j=Math.max(1,i-limit);j<=Math.min(b.length,i+limit);j++){
      const same=a[i-1]===b[j-1];
      const substitution=same?0:caseSensitive&&a[i-1].toLocaleLowerCase()===b[j-1].toLocaleLowerCase()?limit+1:1;
      let cost=Math.min(previous[j]+1,current[j-1]+1,previous[j-1]+substitution);
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])cost=Math.min(cost,previousPrevious[j-2]+1);
      current[j]=cost;minimum=Math.min(minimum,cost);
    }
    if(minimum>limit)return limit+1;
    [previousPrevious,previous,current]=[previous,current,previousPrevious];
  }
  return Math.min(previous[b.length],limit+1);
}

// Transparent, conservative local inflection matches. Never stem a short
// word or delete arbitrary leading/trailing letters (codes stay exact).
const suffixes=[/ing$/u,/ed$/u,/ers$/u,/es$/u,/s$/u,/ungen$/u,/ung$/u,/ern$/u,/en$/u,/er$/u,/e$/u,/n$/u,/ات$/u,/ون$/u,/ين$/u,/ية$/u,/ة$/u,/ي$/u];
function stems(word:string){
  const variants=new Set([word]);
  if(/^ال/u.test(word)&&[...word.slice(2)].length>=4)variants.add(word.slice(2));
  for(const candidate of [...variants])for(const suffix of suffixes){
    const ending=candidate.match(suffix)?.[0];
    if(ending&&[...candidate.slice(0,-ending.length)].length>=4)variants.add(candidate.slice(0,-ending.length));
  }
  return variants;
}
type QueryToken={word:string;chars:string[];fixed:boolean;stems:Set<string>};

/** Whole literal phrase first. Exact boundaries on short words and numeric
 * tokens prevent e.g. 12 matching 123 or 'in' matching a longer word. */
function phraseContains(text:string,query:string,firstFixed:boolean,lastFixed:boolean){
  for(let at=text.indexOf(query);at>=0;at=text.indexOf(query,at+1)){
    const before=Array.from(text.slice(Math.max(0,at-2),at)).at(-1)??"";
    const end=at+query.length;
    const after=String.fromCodePoint(text.codePointAt(end)??0);
    if((!firstFixed||!isWordChar(before))&&(!lastFixed||!isWordChar(after)))return true;
  }
  return false;
}
export function compileSmartSearch(input:string,caseSensitive=false){
  const query=foldSearchText(input.trim(),caseSensitive);
  const queryWords=tokens(query);
  const words=[...new Set(queryWords)];
  // Punctuation/codes are literal. Longer or unusually complex queries must
  // not trigger expensive fuzzy matching over arbitrary imported text.
  const fuzzy=words.length>0&&words.length<=maxQueryTokens&&query.length<=500&&
    words.every(word=>[...word].length<=maxWordLength)&&!/[^ \s\p{L}\p{N}]/u.test(query);
  const queryTokens:QueryToken[]=fuzzy?words.map(word=>({word,chars:[...word],fixed:fixed(word),stems:stems(word)})):[];
  const first=queryWords[0],last=queryWords.at(-1);
  const cache=new Map<string,number[]>();
  function tokenScores(candidate:string){
    const prior=cache.get(candidate);if(prior)return prior;
    const chars=candidate.length>maxWordLength*2?[]:[...candidate];
    const candidateFixed=!chars.length||chars.length<4||/\p{N}/u.test(candidate)||chars.length>maxWordLength;
    const candidateStems=candidateFixed?new Set<string>():stems(candidate);
    const scores=queryTokens.map(t=>{
      if(candidate===t.word)return 0;
      if(t.fixed||candidateFixed||chars.length>maxWordLength)return Infinity;
      if(caseSensitive&&candidate.toLocaleLowerCase()===t.word.toLocaleLowerCase())return Infinity;
      if(candidate.includes(t.word))return 1;
      if([...t.stems].some(stem=>candidateStems.has(stem)))return 2;
      const limit=t.chars.length>=7?2:1;
      const distance=boundedDamerauDistance(t.chars,chars,limit,caseSensitive);
      return distance<=limit?3+distance:Infinity;
    });
    if(cache.size<maxTokenCache)cache.set(candidate,scores);
    return scores;
  }
  /** Lower score is more relevant; undefined means no match. Values are
   * supplied only by existing permission-aware field resolvers. */
  function score(values:readonly string[]):number|undefined{
    if(!query)return undefined;
    const candidates=new Set<string>(),exact=new Set<string>();
    const needed=new Set(queryTokens.map(t=>t.word));
    let phrase=false;
    for(const value of values){
      const text=foldSearchText(value,caseSensitive);
      if(text.trim()===query)return 0;
      if(phraseContains(text,query,!!first&&fixed(first),!!last&&fixed(last)))phrase=true;
      if(fuzzy)for(const match of text.matchAll(tokenPattern)){
        const word=match[0];
        if(needed.has(word))exact.add(word);
        if(candidates.size<maxCandidateTokens)candidates.add(word);
      }
    }
    if(phrase)return 1;
    if(!fuzzy)return undefined;
    const best=queryTokens.map(t=>exact.has(t.word)?0:Infinity);
    for(const token of candidates){
      const scores=tokenScores(token);
      scores.forEach((value,i)=>best[i]=Math.min(best[i],value));
      if(best.every(v=>v===0))return 2;
    }
    const matched=best.filter(Number.isFinite);
    if(matched.length===best.length)return 3+matched.reduce((a,b)=>a+b,0)/best.length;
    // Related lexical matches are deliberately narrow: at least two thirds
    // and at least two significant words; every short or numeric token must
    // match exactly. Do not equate unrelated single words.
    if(best.length>=3&&matched.length>=Math.ceil(best.length*2/3)&&
      queryTokens.filter((t,i)=>!t.fixed&&Number.isFinite(best[i])).length>=2&&
      queryTokens.every((t,i)=>!t.fixed||Number.isFinite(best[i])))
      return 20+(best.length-matched.length)+matched.reduce((a,b)=>a+b,0)/matched.length;
    return undefined;
  }
  return {score, query, contextEligible:fuzzy&&queryTokens.every(t=>!t.fixed)};
}
