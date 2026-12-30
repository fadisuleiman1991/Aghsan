import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {act,create} from "react-test-renderer";
import {semanticPassage,normalizedSimilarity,rankSemanticHits,hybridSearchRank,semanticDimension,semanticMaxPassage} from "../src/domain/filtering/semantic-search.ts";
import {useSemanticSearch} from "../src/features/tree-editor/hooks/useSemanticSearch.ts";

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
test("local semantic ranking rejects unrelated scores, keeps normalized cosine and prioritizes lexical exact hits",()=>{
  const a=new Float32Array(semanticDimension);a[0]=1;
  const b=new Float32Array(semanticDimension);b[0]=0.8;b[1]=0.6;
  assert(Math.abs(normalizedSimilarity(a,b)-0.8)<1e-5);
  assert(Number.isNaN(normalizedSimilarity(a,new Float32Array(semanticDimension))));
  assert.deepEqual(rankSemanticHits([{id:"bad",similarity:.824},{id:"bad2",similarity:.78}]),[]);
  assert.deepEqual(rankSemanticHits([{id:"soup",similarity:.832},{id:"car",similarity:.864},{id:"tires",similarity:.896}]).map(h=>h.id),["tires","car"]);
  assert.deepEqual(rankSemanticHits([{id:"top",similarity:.94},{id:"weak",similarity:.85}]).map(h=>h.id),["top"]);
  assert.equal(hybridSearchRank(0,.95),0);
  assert(hybridSearchRank(undefined,.89)<hybridSearchRank(7,undefined));
  assert.equal(hybridSearchRank(undefined,undefined),undefined);
  assert.equal(semanticPassage(["  أمل  ","أمل","Mädchen"]), "أمل\nMädchen");
  const bounded=semanticPassage(["x".repeat(semanticMaxPassage-1)+"😀"]);
  assert.equal(bounded.length,semanticMaxPassage-1);
});
test("semantic worker only starts explicitly, cancels stale queries, reuses local model and clears changed authorized index",async()=>{
  const priorWorker=globalThis.Worker;
  const instances=[];
  class FakeWorker{
    constructor(url,options){this.requests=[];this.url=url;this.options=options;instances.push(this);}
    postMessage(request){this.requests.push(request);}
    terminate(){this.terminated=true;}
    message(data){this.onmessage?.({data});}
  }
  globalThis.Worker=FakeWorker;
  const indexA={},indexB={},resultA={},resultB={};let control,ui;
  const config={enabled:true,query:"where is the heater",indexIdentity:indexA,resultIdentity:resultA,documents:function*(){yield {id:"a",text:"Die Heizung ist kaputt"};yield undefined;yield {id:"b",text:"The bakery sells bread"};}};
  function Probe(props){control=useSemanticSearch(props);return null;}
  try{
    await act(()=>{ui=create(React.createElement(Probe,config));});
    assert.equal(instances.length,0);
    assert(control.available);
    await act(async()=>control.start());
    assert.equal(instances.length,1);
    const worker=instances[0],job=worker.requests.find(r=>r.type==="search");
    assert.deepEqual(job.documents,[{id:"a",text:"Die Heizung ist kaputt"},{id:"b",text:"The bakery sells bread"}]);
    assert.equal(control.progress.stage,"loading");
    await act(()=>worker.message({type:"modelReady",job:job.job}));
    await act(()=>worker.message({type:"progress",job:job.job,progress:{stage:"indexing",done:1,total:2}}));
    assert(control.modelReady);assert.equal(control.progress.done,1);
    await act(()=>worker.message({type:"results",job:job.job,hits:[{id:"a",similarity:.86}],total:2,truncated:false}));
    assert.equal(control.progress.stage,"ready");assert.equal(control.hits.get("a"),.86);
    await act(()=>ui.update(React.createElement(Probe,{...config,query:"bread"})));
    assert.equal(control.hits,undefined);assert.equal(control.progress.stage,"idle");
    await act(()=>worker.message({type:"results",job:job.job,hits:[{id:"a",similarity:.99}],total:2,truncated:false}));
    assert.equal(control.hits,undefined,"stale worker output cannot alter current matches");
    await act(async()=>control.start());
    const job2=worker.requests.filter(r=>r.type==="search").at(-1);
    assert.equal(job2.index,job.index);assert.equal(instances.length,1);
    await act(()=>worker.message({type:"results",job:job2.job,hits:[{id:"b",similarity:.91}],total:2,truncated:false}));
    assert.equal(control.hits.get("b"),.91);
    await act(()=>ui.update(React.createElement(Probe,{...config,indexIdentity:indexB,resultIdentity:resultB})));
    assert.equal(control.hits,undefined);assert(worker.requests.some(r=>r.type==="clear"));
    await act(async()=>control.start());
    const job3=worker.requests.filter(r=>r.type==="search").at(-1);
    assert.notEqual(job3.index,job.index);
    await act(()=>control.cancel());
    assert.equal(control.progress.stage,"idle");
    await act(()=>worker.message({type:"results",job:job3.job,hits:[{id:"a",similarity:.99}],total:2,truncated:false}));
    assert.equal(control.hits,undefined);
    await act(async()=>control.start());
    const job4=worker.requests.filter(r=>r.type==="search").at(-1);
    await act(()=>worker.message({type:"error",job:job4.job}));
    assert.equal(control.progress.stage,"error");assert(!control.modelReady);
    assert.equal(control.hits,undefined);assert(worker.terminated);
  }finally{if(ui)await act(()=>ui.unmount());globalThis.Worker=priorWorker;}
});
