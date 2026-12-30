"use client";
import {useEffect,useRef,useState} from "react";
import {semanticMaxDocuments,semanticMaxCharacters,semanticMaxQuery,type SemanticDocument,type SemanticProgress,type SemanticWorkerResult,type SemanticWorkerRequest} from "../../../domain/filtering/semantic-search";

type SemanticJobState={identity:object;query:string;job:number;progress:SemanticProgress;hits?:ReadonlyMap<string,number>};
export type SemanticSearchControl={
  available:boolean;modelReady:boolean;progress:SemanticProgress;hits?:ReadonlyMap<string,number>;
  start:()=>void;cancel:()=>void;
};
type Config={enabled:boolean;query:string;indexIdentity:object;resultIdentity:object;documents:()=>Iterable<SemanticDocument|undefined>};
const idle:SemanticProgress={stage:"idle"};
const busyStages=new Set(["preparing","loading","indexing","searching"]);
/** The worker is created only by an explicit Search by meaning action.
 * No document text, query, result or vector is stored in preferences. */
export function useSemanticSearch(config:Config):SemanticSearchControl{
  const {enabled,indexIdentity,resultIdentity}=config,query=config.query.trim();
  const available=enabled&&query.length>=3&&query.length<=semanticMaxQuery&&/\p{L}/u.test(query);
  const [state,setState]=useState<SemanticJobState>();
  const [modelReady,setModelReady]=useState(false);
  const worker=useRef<Worker|null>(null),sequence=useRef(0),indexSequence=useRef(0);
  const current=useRef({resultIdentity,query,available});current.current={resultIdentity,query,available};
  const working=useRef<SemanticJobState|undefined>(undefined);
  function same(job:SemanticJobState){
    const c=current.current;return sequence.current===job.job&&c.available&&c.query===job.query&&c.resultIdentity===job.identity;
  }
  function update(job:SemanticJobState,progress:SemanticProgress,hits?:ReadonlyMap<string,number>){
    if(!same(job))return;
    const next={...job,progress,hits};working.current=next;setState(next);
  }
  function terminate(){
    worker.current?.terminate();worker.current=null;setModelReady(false);
  }
  function cancel(){
    const job=++sequence.current;
    if(working.current?.progress.stage==="loading")terminate();
    else worker.current?.postMessage({type:"cancel",job} satisfies SemanticWorkerRequest);
    working.current=undefined;setState(undefined);
  }
  useEffect(()=>{
    // Permission, data, field or scope changes clear in-memory document vectors.
    indexSequence.current++;
    const job=++sequence.current;
    if(working.current?.progress.stage==="loading")terminate();
    else worker.current?.postMessage({type:"clear",job} satisfies SemanticWorkerRequest);
    working.current=undefined;setState(undefined);
  // indexIdentity is intentionally reference-stable for the authorized corpus.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[indexIdentity]);
  useEffect(()=>{
    const prior=working.current;
    if(prior&&(!available||prior.identity!==resultIdentity||prior.query!==query))cancel();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[available,query,resultIdentity]);
  useEffect(()=>{
    // If the user leaves semantic mode, release private document vectors.
    // The public model may remain ready in the worker.
    if(!enabled&&worker.current){
      const job=++sequence.current;
      worker.current.postMessage({type:"clear",job} satisfies SemanticWorkerRequest);
      working.current=undefined;setState(undefined);
    }
  },[enabled]);
  useEffect(()=>()=>{sequence.current++;worker.current?.terminate();worker.current=null;},[]);
  const start=()=>{
    if(!available||!current.current.available||current.current.resultIdentity!==resultIdentity||current.current.query!==query||busyStages.has(working.current?.progress.stage??""))return;
    const job:SemanticJobState={identity:resultIdentity,query,job:++sequence.current,progress:{stage:"preparing"}};
    working.current=job;setState(job);
    const index=indexSequence.current;
    void (async()=>{
      try{
        const documents:SemanticDocument[]=[];let characters=0,visited=0,truncated=false;
        for(const candidate of config.documents()){
          if(!same(job))return;
          if(candidate){
            if(documents.length>=semanticMaxDocuments||characters+candidate.text.length>semanticMaxCharacters){truncated=true;break;}
            documents.push(candidate);characters+=candidate.text.length;
          }
          if(++visited%64===0){await new Promise(resolve=>setTimeout(resolve,0));if(!same(job))return;}
        }
        if(!same(job))return;
        if(!documents.length){update(job,{stage:"ready",done:0,total:0,truncated},new Map());return;}
        if(!worker.current){
          const instance=new Worker(new URL("../semantic-search.worker.ts",import.meta.url),{type:"module"});
          worker.current=instance;
          instance.onmessage=(event:MessageEvent<SemanticWorkerResult>)=>{
            const result=event.data,active=working.current;
            if(worker.current!==instance||!active||result.job!==active.job||!same(active))return;
            if(result.type==="modelReady"){setModelReady(true);return;}
            if(result.type==="progress"){update(active,{...result.progress,truncated:active.progress.truncated});return;}
            if(result.type==="results"){
              update(active,{stage:"ready",done:result.total,total:result.total,truncated:result.truncated},new Map(result.hits.map(hit=>[hit.id,hit.similarity])));
              return;
            }
            update(active,{stage:"error"});terminate();
          };
          instance.onerror=()=>{
            const active=working.current;
            if(worker.current===instance&&active&&same(active)){update(active,{stage:"error"});terminate();}
          };
        }
        update(job,{stage:modelReady?"indexing":"loading",done:0,total:modelReady?documents.length:undefined,truncated});
        worker.current.postMessage({type:"search",job:job.job,index,query,documents,truncated} satisfies SemanticWorkerRequest);
      }catch{if(same(job)){update(job,{stage:"error"});terminate();}}
    })();
  };
  const relevant=state&&state.identity===resultIdentity&&state.query===query&&available?state:undefined;
  return {available,modelReady,progress:relevant?.progress??idle,hits:relevant?.hits,start,cancel};
}
