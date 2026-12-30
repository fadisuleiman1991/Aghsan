import {semanticModel,semanticRevision,semanticDimension,semanticMaxDocuments,semanticMaxQuery,semanticMaxPassage,semanticMaxCharacters,normalizedSimilarity,rankSemanticHits,type SemanticWorkerRequest,type SemanticWorkerResult,type SemanticRequest} from "../../domain/filtering/semantic-search";
import type {FeatureExtractionPipeline} from "@huggingface/transformers";

const host=self as unknown as {postMessage:(message:SemanticWorkerResult)=>void;onmessage:((event:MessageEvent<SemanticWorkerRequest>)=>void)|null};
let activeJob=0,indexId=-1;
let cachedModel:Promise<FeatureExtractionPipeline>|undefined;
const embeddings=new Map<string,{text:string;vector:Float32Array}>();
const post=(message:SemanticWorkerResult)=>host.postMessage(message);
function progress(job:number,stage:"loading"|"indexing"|"searching",done?:number,total?:number){
  if(job===activeJob)post({type:"progress",job,progress:{stage,done,total}});
}
async function loadModel(job:number){
  if(!cachedModel)cachedModel=(async()=>{
    progress(job,"loading");
    const {pipeline,env}=await import("@huggingface/transformers");
    env.allowLocalModels=false;env.allowRemoteModels=true;env.remoteHost="https://huggingface.co/";
    env.useBrowserCache=true;env.useFS=false;env.useFSCache=false;
    const wasm=env.backends.onnx.wasm;
    if(wasm){
      wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||1):1;
      wasm.proxy=false;
      // Use the integrity-locked package assets served by this app, not
      // executable code fetched from an unrelated CDN at inference time.
      wasm.wasmPaths={
        wasm:new URL("../../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm",import.meta.url).href,
        mjs:new URL("../../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs",import.meta.url).href,
      };
    }
    const createFeatureExtractor=pipeline as unknown as (task:string,model:string,options:{revision:string;dtype:string;device:string;progress_callback:(progress:{status:string;file?:string;loaded?:number;total?:number})=>void})=>Promise<FeatureExtractionPipeline>;
    return await createFeatureExtractor("feature-extraction",semanticModel,{
      revision:semanticRevision,dtype:"int8",device:"wasm",
      progress_callback:p=>{
        if(p.status==="progress"&&p.file?.endsWith("model_int8.onnx"))progress(job,"loading",p.loaded,p.total);
      },
    }) as FeatureExtractionPipeline;
  })().catch(error=>{cachedModel=undefined;throw error;});
  const model=await cachedModel;
  if(job===activeJob)post({type:"modelReady",job});
  return model;
}
async function encode(model:FeatureExtractionPipeline,texts:string[]){
  const tensor=await model(texts,{pooling:"mean",normalize:true});
  if(tensor.dims.length!==2||tensor.dims[0]!==texts.length||tensor.dims[1]!==semanticDimension||
    !(tensor.data instanceof Float32Array))throw Error("Invalid normalized embedding output");
  return texts.map((_,i)=>tensor.data.slice(i*semanticDimension,(i+1)*semanticDimension) as Float32Array);
}
async function run(request:SemanticRequest){
  const {job,index,query,documents,truncated}=request;
  if(job!==activeJob)return;
  if(!query.trim()||query.length>semanticMaxQuery||documents.length>semanticMaxDocuments||
    documents.some(doc=>doc.text.length>semanticMaxPassage)||
    documents.reduce((sum,doc)=>sum+doc.text.length,0)>semanticMaxCharacters)throw Error("Semantic input bounds");
  if(index!==indexId){embeddings.clear();indexId=index;}
  const model=await loadModel(job);if(job!==activeJob)return;
  // Only the active authorized index is retained in memory. Filter changes
  // can reuse vectors for unchanged documents; there are no persistent vectors.
  const currentIds=new Set(documents.map(doc=>doc.id));
  const pending=documents.filter(doc=>embeddings.get(doc.id)?.text!==doc.text);
  const batchSize=navigator.hardwareConcurrency<=4?2:4;
  let done=documents.length-pending.length;
  progress(job,"indexing",done,documents.length);
  for(let i=0;i<pending.length;i+=batchSize){
    if(job!==activeJob)return;
    const batch=pending.slice(i,i+batchSize);
    const vectors=await encode(model,batch.map(doc=>"passage: "+doc.text));
    if(job!==activeJob)return;
    batch.forEach((doc,j)=>embeddings.set(doc.id,{text:doc.text,vector:vectors[j]}));
    // Bound the cache even when different strict filters expose new subsets.
    if(embeddings.size>semanticMaxDocuments)for(const id of embeddings.keys()){
      if(!currentIds.has(id))embeddings.delete(id);
      if(embeddings.size<=semanticMaxDocuments)break;
    }
    done+=batch.length;progress(job,"indexing",done,documents.length);
    // Let cancellation and new jobs be handled between inference batches.
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(job!==activeJob)return;
  progress(job,"searching");
  const [queryVector]=await encode(model,["query: "+query]);
  if(job!==activeJob)return;
  const hits=rankSemanticHits(documents.flatMap(doc=>{
    const item=embeddings.get(doc.id);
    return item?.text===doc.text?[{id:doc.id,similarity:normalizedSimilarity(queryVector,item.vector)}]:[];
  }));
  post({type:"results",job,hits,total:documents.length,truncated});
}
let queue=Promise.resolve();
host.onmessage=event=>{
  const message=event.data;
  if(message.job<activeJob)return;
  activeJob=message.job;
  if(message.type==="clear"){embeddings.clear();indexId=-1;return;}
  if(message.type==="cancel")return;
  queue=queue.then(()=>run(message)).catch(()=>{
    if(message.job===activeJob)post({type:"error",job:message.job});
  });
};
