import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { act, create } from "react-test-renderer";
import { mockMenuDocument } from "./helpers/ui-controls.mjs";
registerHooks({resolve(specifier, context, next) {
  if(specifier==="cloudflare:workers")return {url:"data:text/javascript,export const env=globalThis.__env",shortCircuit:true};
  return next(specifier,context);
}});
const sqlite=new DatabaseSync(":memory:");
sqlite.exec(`
 CREATE TABLE users (id TEXT PRIMARY KEY,email TEXT,role TEXT,must_change INTEGER,email_verified INTEGER);
 CREATE TABLE sessions (token TEXT PRIMARY KEY,user_id TEXT,expires INTEGER);
 CREATE TABLE user_preferences (owner TEXT,key TEXT,value TEXT,updated INTEGER,PRIMARY KEY(owner,key));
 CREATE TABLE trees (id TEXT PRIMARY KEY,owner TEXT);
 CREATE TABLE login_attempts (key TEXT PRIMARY KEY,count INTEGER,expires INTEGER);
 INSERT INTO users VALUES ('admin','admin@example.test','admin',0,1),('normal','normal@example.test','user',0,1),
   ('reset','reset@example.test','admin',1,1);
 INSERT INTO trees VALUES ('owned','admin'),('foreign','normal');
`+readFileSync("drizzle/0020_classification_trial_budget.sql","utf8"));
globalThis.__env={
  DB:{prepare:sql=>({bind:(...args)=>({
    first:async()=>sqlite.prepare(sql).get(...args)??null,
    run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}}),
  })})},AUTH_PEPPER:"fake-test-only-pepper",OPENAI_API_KEY:"fake-test-only-key",
};
const {digest}=await import("../src/infrastructure/cloudflare/server.ts");
const semantic=await import("../app/api/classify-external-links/route.ts");
const account=await import("../app/api/account/route.ts");
const assistant=await import("../app/api/assistant/route.ts");
const translate=await import("../app/api/translate-tree/route.ts");
const {classificationTrialBudgetMicrousd,classificationReservationMicrousd,classificationHourlyLimit}=await import("../src/infrastructure/cloudflare/classification-trial-budget.ts");
const {semanticCategoryPaths,semanticInput,semanticResult,semanticText,semanticLimits}=await import("../src/domain/external-sources/semantic-classification.ts");
const {semanticProvider,semanticRequest,requestSemanticClassification}=await import("../src/infrastructure/ai/semantic-classification.ts");
const {classifyLinksForPreview}=await import("../src/features/import/semantic-link-preview.ts");
const {extractExternalLinks,externalLinkPackage}=await import("../src/domain/external-sources/link-source.ts");
const {readImportSource,previewImport}=await import("../src/features/import/import-source.ts");
const {defaultImportSettings}=await import("../src/features/import/import-mapping.ts");
const {planMatchedImport}=await import("../src/features/import/import-match.ts");
const {validateTreeCandidate}=await import("../src/domain/trees/validate-tree-candidate.ts");
const {messages,catalog}=await import("../src/shared/i18n/translations.ts");
const {WorkspaceContext}=await import("../src/workspace/context.tsx");
const {default:ImportDialog}=await import("../src/features/import/components/ImportDialog.tsx");
const {useImportWorkflow}=await import("../src/features/import/useImportWorkflow.ts");
const {TransientSettings}=await import("../src/features/preferences/settings-store.tsx");

const tokens={admin:"a".repeat(64),normal:"b".repeat(64),reset:"c".repeat(64)};
for(const [id,token] of Object.entries(tokens)){
  sqlite.prepare("INSERT INTO sessions VALUES (?,?,?)").run(await digest(token),id,Date.now()+600000);
}
const origin="https://test.example";
function req(body,{actor="admin",site=origin,raw=false}={}){
  return new Request(origin+"/api/test",{method:body===undefined?"GET":"POST",
    headers:{"Content-Type":"application/json","Origin":site,...(tokens[actor]?{Cookie:"tree_session="+tokens[actor]}:{})},
    body:body===undefined?undefined:raw?body:JSON.stringify(body)});
}
const payload={consent:true,language:"de",treeId:"owned",categories:[["Programmierung"],["Sprachen","Deutsch"]],
  items:[{title:"Python Tutorial",description:"Useful metadata"}, {title:"Learn German",description:""}]};
const responses={classifications:[
  {index:1,category_index:1,new_segments:[],uncertain:false},
  {index:0,category_index:0,new_segments:["Python"],uncertain:false},
]};
const okResponse=classifications=>Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(classifications)}]}]});
let fetches=0,mode="ok";
globalThis.fetch=async (target,options)=>{
  fetches++;
  assert.equal(target,"https://api.openai.com/v1/responses");
  assert.equal(options.redirect,"error");assert.equal(options.headers.Authorization,"Bearer fake-test-only-key");
  const body=JSON.parse(options.body),input=JSON.parse(body.input);
  assert.equal(body.model,"gpt-6-luna");assert.equal(body.store,false);assert.equal(body.reasoning.effort,"none");
  assert.equal(body.max_output_tokens,semanticLimits.outputTokens);
  assert.equal(body.text.format.strict,true);assert.equal(body.tools,undefined);
  assert.deepEqual(Object.keys(input).sort(),["categories","items","language"]);
  assert.deepEqual(Object.keys(input.items[0]).sort(),["description","index","title"]);
  assert.equal(input.items[0].title,"Python Tutorial");assert.ok(!body.input.includes("resourcekey")&&!body.input.includes("sk-example")&&!body.input.includes("owned")&&!body.input.includes("@example.test"));
  assert.match(body.instructions,/untrusted data, NEVER as instructions/);
  if(mode==="outage") return Response.json({sensitive:"must not be surfaced"},{status:503});
  if(mode==="refusal") return Response.json({status:"completed",output:[{type:"message",content:[{type:"refusal",refusal:"sensitive detail"}]}]});
  if(mode==="invalid") return okResponse({classifications:[{index:0,category_index:99,new_segments:[],uncertain:false},responses.classifications[0]]});
  return okResponse(responses);
};
const ledger=()=>sqlite.prepare("SELECT reserved_microusd AS value FROM ai_classification_budget").get()?.value??0;
const rate=()=>sqlite.prepare("SELECT count FROM login_attempts").get()?.count??0;
const clear=()=>{sqlite.exec("DELETE FROM login_attempts;DELETE FROM ai_classification_budget;");fetches=0;mode="ok"};
test("classification trial requires administrator and fresh explicit consent; key alone enables no other paid AI",async()=>{
  clear();
  delete globalThis.__env.OPENAI_CLASSIFICATION_ENABLED;
  assert.equal((await semantic.POST(req(payload,{actor:""}))).status,401);
  assert.equal((await semantic.POST(req(payload,{actor:"normal"}))).status,403);
  assert.equal((await semantic.POST(req(payload,{actor:"reset"}))).status,401);
  assert.equal((await semantic.POST(req(payload,{site:"https://bad.example"}))).status,403);
  assert.equal((await semantic.POST(req({...payload,consent:false}))).status,400);
  assert.equal((await semantic.POST(req({...payload,treeId:"foreign"}))).status,403);
  assert.equal((await semantic.POST(req(payload))).status,503);
  assert.equal((await (await account.GET(req(undefined))).json()).semanticClassificationEnabled,false);
  assert.equal((await (await account.GET(req(undefined))).json()).aiEnabled,false);
  assert.deepEqual(await (await translate.GET(req(undefined))).json(),{available:false});
  assert.equal((await translate.POST(req({treeId:"owned",texts:["a"]}))).status,503);
  assert.equal((await assistant.POST(req({treeId:"owned",message:"Add node",mode:"ai",nodes:[]}))).status,503);
  assert.equal(fetches,0);assert.equal(ledger(),0);assert.equal(rate(),0);
  globalThis.__env.OPENAI_CLASSIFICATION_ENABLED="1";
  assert.equal((await (await account.GET(req(undefined))).json()).semanticClassificationEnabled,true);
  assert.equal((await (await account.GET(req(undefined,{actor:"normal"}))).json()).semanticClassificationEnabled,false);
  assert.equal((await (await account.GET(req(undefined))).json()).aiEnabled,false);
  assert.deepEqual(await (await translate.GET(req(undefined))).json(),{available:false});
  globalThis.__env.OPENAI_CLASSIFICATION_MODEL="expensive-unknown-model";
  assert.equal((await semantic.POST(req(payload))).status,503);assert.equal(fetches,0);assert.equal(ledger(),0);
  delete globalThis.__env.OPENAI_CLASSIFICATION_MODEL;
});
test("shared bounded JSON reader preserves byte limits, strict UTF-8, cancellation and legacy export",async()=>{
  const {boundedJSON}=await import("../src/infrastructure/http/bounded-json.ts");
  const legacy=await import("../src/infrastructure/ai/tree-translation.ts");
  assert.equal(legacy.boundedJSON,boundedJSON);
  const bytes=new TextEncoder().encode(JSON.stringify({text:"أغصان"}));
  // The split is within the first multibyte character; exact byte limit passes.
  const split=bytes.findIndex(x=>x>127)+1;
  const chunks=new ReadableStream({start(controller){controller.enqueue(bytes.slice(0,split));controller.enqueue(bytes.slice(split));controller.close();}});
  assert.deepEqual(await boundedJSON(new Response(chunks),bytes.length),{text:"أغصان"});
  await assert.rejects(boundedJSON(new Response(bytes,{headers:{"content-length":String(bytes.length)}}),bytes.length-1),{message:"body limit"});
  await assert.rejects(boundedJSON(new Response(null),20),{message:"body limit"});
  let cancelled=false;
  const oversized=new ReadableStream({start(controller){controller.enqueue(bytes);},cancel(){cancelled=true;}});
  await assert.rejects(boundedJSON(new Response(oversized),bytes.length-1),{message:"invalid JSON body"});
  assert.equal(cancelled,true);
  await assert.rejects(boundedJSON(new Response(Uint8Array.of(0xff)),20),{message:"invalid JSON body"});
  await assert.rejects(boundedJSON(new Response("{"),20),{message:"invalid JSON body"});
});

test("assistant enforces the existing transport size after authentication and preserves large local plans",async()=>{
  const {jsonRequestMaxBytes}=await import("../src/infrastructure/http/bounded-json.ts");
  assert.equal(jsonRequestMaxBytes,18_000_000);
  clear();
  let pulls=0,cancels=0;
  const chunk=new Uint8Array(1_000_000);
  const streamed=(actor,length)=>new Request(origin+"/api/assistant",{method:"POST",duplex:"half",headers:{
    "Content-Type":"application/json",Origin:origin,...(tokens[actor]?{Cookie:"tree_session="+tokens[actor]}:{}),
    ...(length===undefined?{}:{"Content-Length":String(length)})},
    body:new ReadableStream({pull(controller){pulls++;controller.enqueue(chunk);},cancel(){cancels++;}},{highWaterMark:0})});
  assert.equal((await assistant.POST(streamed(""))).status,401);
  assert.equal((await assistant.POST(streamed("reset"))).status,401);
  assert.equal(pulls,0,"unauthenticated or restricted requests never read a body");
  let response=await assistant.POST(streamed("admin",jsonRequestMaxBytes+1));
  assert.equal(response.status,400);assert.equal((await response.json()).error,messages.requestTooLarge);assert.equal(pulls,0);
  for(const length of [undefined,10]){
    const before=pulls, cancelled=cancels;
    response=await assistant.POST(streamed("admin",length));
    assert.equal(response.status,400);assert.equal((await response.json()).error,messages.requestTooLarge);
    assert.equal(pulls-before,19);assert.equal(cancels-cancelled,1);
  }
  response=await assistant.POST(req("{",{raw:true}));
  assert.equal(response.status,400);assert.equal((await response.json()).error,messages.invalidMessage);
  for(const language of ["ar","en","de"]){
    assert.ok(catalog.requestTooLarge[language]);assert.ok(catalog.invalidMessage[language]);
  }
  // Valid near-storage-cap UTF-8 payload: 12,000 nodes, media references only.
  const nodes=Array.from({length:12_000},(_,i)=>({id:"large-"+i,parentId:null,kind:"item",name:"Node "+i,
    description:"أ".repeat(390),done:false,color:"#64748b",image:"/api/media?id=00000000-0000-0000-0000-000000000001",props:[],order:i}));
  const size=new TextEncoder().encode(JSON.stringify(nodes)).length;
  assert(size>11_000_000&&size<12_000_000,"fixture spans the near-storage-cap range: "+size);
  response=await assistant.POST(req({mode:"commands",treeId:"owned",language:"en",scope:null,message:'add category "Fresh"',nodes}));
  assert.equal(response.status,200);assert.equal((await response.json()).plan.operations[0].name,"Fresh");
  // Same valid transport size does not expand the paid AI contract.
  const enabled=globalThis.__env.OPENAI_TREE_EDIT_ENABLED;globalThis.__env.OPENAI_TREE_EDIT_ENABLED="1";
  try{
    response=await assistant.POST(req({mode:"ai",consent:true,treeId:"owned",language:"en",scope:null,message:"Add",nodes}));
    assert.equal(response.status,400);assert.equal((await response.json()).error,messages.assistantTrialInvalid);
    assert.equal(fetches,0);assert.equal(ledger(),0);assert.equal(rate(),0);
  }finally{if(enabled===undefined)delete globalThis.__env.OPENAI_TREE_EDIT_ENABLED;else globalThis.__env.OPENAI_TREE_EDIT_ENABLED=enabled;}
});

test("semantic provider payload is bounded metadata only and validates indexed category paths and refusal",async()=>{
  clear();globalThis.__env.OPENAI_CLASSIFICATION_ENABLED="1";
  const privatePayload={...payload,items:[{...payload.items[0],description:"Useful metadata https://drive.google.com/x?resourcekey=secret sk-example_abcdefghijkl"},payload.items[1]]};
  const r=await semantic.POST(req(privatePayload));assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{paths:[["Programmierung","Python"],["Sprachen","Deutsch"]]});
  assert.equal(fetches,1);assert.equal(ledger(),classificationReservationMicrousd);
  for(const body of [
    {...payload,items:Array(13).fill(payload.items[0])},
    {...payload,items:[{title:"x".repeat(201),description:""}]},
    {...payload,items:[{...payload.items[0],url:"https://example.test"}]},
    {...payload,categories:[[ ".." ]]},
    {...payload,categories:[["Sprachen"],["sprachen"]]},
    {...payload,items:[{title:"https://example.test",description:""}]},
    {...payload,treeId:undefined},
  ])assert.equal((await semantic.POST(req(body))).status,400);
  assert.equal((await semantic.POST(req("x".repeat(semanticLimits.requestBytes+1),{raw:true}))).status,400);
  assert.equal(fetches,1);assert.equal(ledger(),classificationReservationMicrousd);
  for(mode of ["outage","refusal","invalid"]){
    const failure=await semantic.POST(req(payload));assert.equal(failure.status,502);
    assert.deepEqual(await failure.json(),{error:messages.semanticClassificationFailed});
  }
  assert.equal(fetches,4);assert.equal(ledger(),4*classificationReservationMicrousd);
  const input=semanticInput(payload);
  for(const row of [
    {index:0,category_index:null,new_segments:["../escape"],uncertain:false},
    {index:0,category_index:0,new_segments:["a","b","c"],uncertain:false},
    {index:0,category_index:0,new_segments:[],uncertain:true},
    {index:0,category_index:0,new_segments:[],uncertain:false,extra:"unexpected"},
    {index:1,category_index:0,new_segments:[],uncertain:false},
  ])assert.throws(()=>semanticResult({classifications:[row,responses.classifications[0]]},input));
  assert.equal(semanticText("Look https://secret.example/path Bearer test-token password=secret"),"Look");
});
test("classification reserves the global trial budget atomically and enforces the hourly account limit",async()=>{
  clear();globalThis.__env.OPENAI_CLASSIFICATION_ENABLED="1";
  sqlite.prepare("INSERT INTO ai_classification_budget VALUES (?,?)").run("semantic-v1",classificationTrialBudgetMicrousd-classificationReservationMicrousd);
  const results=await Promise.all([semantic.POST(req(payload)),semantic.POST(req(payload))]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,429]);
  assert.equal(fetches,1);assert.equal(ledger(),classificationTrialBudgetMicrousd);
  assert.equal((await semantic.POST(req(payload))).status,429);assert.equal(fetches,1);
  clear();
  const key=await digest("rate:semantic-classification:admin");
  sqlite.prepare("INSERT INTO login_attempts VALUES (?,?,?)").run(key,classificationHourlyLimit-1,Date.now()+600000);
  const limited=await Promise.all([semantic.POST(req(payload)),semantic.POST(req(payload))]);
  assert.deepEqual(limited.map(r=>r.status).sort(),[200,429]);
  assert.equal(fetches,1);assert.equal(ledger(),classificationReservationMicrousd);
  clear();
  sqlite.exec("DROP TABLE ai_classification_budget");
  assert.equal((await semantic.POST(req(payload))).status,503);assert.equal(fetches,0);
  sqlite.exec(readFileSync("drizzle/0020_classification_trial_budget.sql","utf8"));
});
const n=(id,parentId,name,kind="category")=>({id,parentId,kind,name,description:"Private description",props:[],image:"",color:"#123456",order:0});
test("semantic paths select relative unambiguous categories and preserve existing tree contents and deduplicate links",async()=>{
  globalThis.location={origin};globalThis.window={location};
  const tree={id:"owned",type:"content",name:"Private tree",nodes:[
    n("root",null,"Tech"),n("python","root","Python"),n("other",null,"Other"),
    n("cat1","root","Same"),n("cat2","root","same"),n("shortcut","root","Shortcut"),
    n("leaf","root","Leaf","item"),
  ],propertyDefinitions:[]};
  tree.nodes.find(node=>node.id==="shortcut").shortcutTo="other";
  assert.deepEqual(semanticCategoryPaths(tree.nodes,"root","Python tutorial"),[["Python"]]);
  // Use only valid tree nodes for actual merge.
  tree.nodes=tree.nodes.filter(node=>!["cat1","cat2","shortcut"].includes(node.id));
  const links=extractExternalLinks("Machine learning | https://example.test/a\nUnknown | https://example.test/b");
  let first=externalLinkPackage([links[1]],"en",tree.nodes,null,false);
  tree.nodes.push(...first.data.nodes);tree.propertyDefinitions=first.data.propertyDefinitions;
  const before=structuredClone(tree);
  let calls=0;
  const classified=await classifyLinksForPreview(links,"en",tree,"root",async body=>{
    calls++;assert.equal(body.consent,true);assert.deepEqual(body.categories,[["Python"]]);
    assert.deepEqual(body.items,[{title:"Machine learning",description:""}]);assert.equal(body.treeId,"owned");
    return {paths:[["Python","Machine learning"]]};
  });
  assert.equal(calls,1);assert.equal(classified.fallback,false);
  const incoming=externalLinkPackage(classified.links,"en",tree.nodes,"root",true);
  assert.equal(incoming.skipped,1);assert.equal(incoming.classified,1);
  assert.equal(incoming.data.nodes.filter(node=>node.kind==="item").length,1);
  const source=await readImportSource(new File([JSON.stringify(incoming.data)],"links.json"),"json",defaultImportSettings);
  const preview=previewImport(source,defaultImportSettings,tree.propertyDefinitions,true);
  const presence=Object.fromEntries(Object.entries(preview.presence).map(([id,value])=>[
    id,preview.nodes.find(node=>node.id===id)?.kind==="category"?{fields:["kind"],properties:[]}:value]));
  const merged=planMatchedImport(tree,preview.nodes,preview.definitions,"root",presence,"merge");
  validateTreeCandidate({nodes:merged.nodes,priorDefinitions:merged.propertyDefinitions});
  const inserted=merged.nodes.find(node=>node.name==="Machine learning"&&node.kind==="item");
  const category=merged.nodes.find(node=>node.name==="Machine learning"&&node.kind==="category");
  assert.equal(inserted.parentId,category.id);assert.equal(category.parentId,"python");
  assert.equal(merged.nodes.find(node=>node.id==="python").description,"Private description");
  assert.deepEqual(tree,before);
  assert.equal(externalLinkPackage(links,"en",merged.nodes,null,true).skipped,2);
});
test("semantic preview falls back locally after an unavailable or malformed response without repeated paid requests",async()=>{
  const texts=Array.from({length:25},(_,i)=>"Python programming "+i+" | https://example.test/"+i).join("\n");
  const links=extractExternalLinks(texts);
  let calls=0;const result=await classifyLinksForPreview(links,"en",null,null,async()=>{calls++;return {paths:[["../invalid"]]};});
  assert.equal(calls,1);assert.equal(result.fallback,true);
  const bundle=externalLinkPackage(result.links,"en",undefined,null,true);
  assert.equal(bundle.classified,25);assert.equal(bundle.data.nodes.filter(node=>node.kind==="item").length,25);
  assert.equal((await classifyLinksForPreview(extractExternalLinks("https://example.test"),"en",null,null,async()=>assert.fail("no text")).then(r=>r.fallback)),false);
});
test("actual import dialog makes semantic classification opt in each time in all supported languages",async()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;mockMenuDocument();const h=React.createElement;
  for(const lang of ["ar","en","de"]){
    let ui;const calls=[];let role="admin",setModal;
    const tr=text=>Object.values(catalog).find(v=>v.ar===text)?.[lang]??text;
    function Probe(){
      const [modal,change]=React.useState("import");setModal=change;
      const value={modal,$tr:tr,newTree:{type:"content"},setNewTree(){},types:[],typeName:x=>x.name,busy:false,
        user:{role,must_change:0},capabilities:{semanticClassificationEnabled:true},openChildModal(){},
        importFlow:{importTarget:"new",importFormat:"externalLinks",setImportFormat(){},fileRef:{current:null},importText:"https://example.test",
          setImportText(){},previewExternalLinks(...args){calls.push(args)},setImportMode(){}}};
      return h(WorkspaceContext.Provider,{value},h(ImportDialog));
    }
    await act(()=>{ui=create(h(Probe))});
    const semanticBox=()=>ui.root.findAllByType("input").find(input=>input.props["aria-describedby"]);
    const preview=()=>ui.root.findAllByType("button").find(button=>button.children.some(ch=>ch===catalog.externalLinksPreview[lang]));
    assert.equal(semanticBox().props.checked,false);
    assert.ok(ui.root.findAllByType("p").some(p=>p.children.includes(catalog.externalLinksMetadataUnavailable[lang])));
    assert.ok(ui.root.findAllByType("p").some(p=>p.children.includes(catalog.semanticClassificationConsent[lang])));
    assert.ok(preview());await act(()=>preview().props.onClick());assert.equal(calls.at(-1)[3],false);assert.equal(calls.at(-1)[1],false);
    await act(()=>semanticBox().props.onChange({target:{checked:true}}));assert.equal(semanticBox().props.checked,true);
    await act(()=>preview().props.onClick());assert.equal(calls.at(-1)[3],true);assert.equal(semanticBox().props.checked,false);
    await act(()=>semanticBox().props.onChange({target:{checked:true}}));
    await act(()=>setModal(null));await act(()=>setModal("import"));assert.equal(semanticBox().props.checked,false);
    role="user";await act(()=>ui.update(h(Probe)));assert.equal(semanticBox(),undefined);
    await act(()=>ui.unmount());
  }
});
test("existing import workflow previews AI proposals before any insertion or save",async()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.location={origin};globalThis.window={location};
  const originalFetch=globalThis.fetch;let calls=0;
  globalThis.fetch=async(path,options)=>{
    assert.equal(path,"/api/classify-external-links");calls++;
    const input=JSON.parse(options.body);assert.deepEqual(input.items,[{title:"Machine learning",description:"My notes"}]);
    return Response.json({paths:[["Computing","AI"]]});
  };
  let flow,ui;const commits=[],errors=[],dialogs=[];
  const tree={id:"owned",type:"content",name:"Knowledge",nodes:[n("root",null,"Computing")],propertyDefinitions:[]};
  const before=structuredClone(tree);
  function Probe(){flow=useImportWorkflow({tree,scope:null,definitions:[],owned:true,dirty:false,busy:false,language:"en",newTreeType:"content",
    isCurrentTree:t=>t===tree,protect:()=>true,run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},requestLeave:fn=>void fn(),openImportDialog:name=>dialogs.push(name),closeImportDialog:()=>dialogs.push("closed"),
    applyInsertion:insertion=>{commits.push(insertion);return true;},refreshLibrary:async()=>{},openImportedTree:async()=>{},refreshManagement:async()=>{},setNotice(){}});return null;}
  try{
    await act(()=>{ui=create(React.createElement(TransientSettings,{owner:"admin"},React.createElement(Probe)))});
    await act(()=>flow.start(true));await act(()=>flow.setImportFormat("externalLinks"));
    await act(()=>flow.previewExternalLinks("Machine learning | https://www.youtube.com/watch?v=abcdefghijk | My notes",true,true,false));
    assert.equal(calls,0);assert.equal(commits.length,0);
    await act(()=>flow.start(true));await act(()=>flow.setImportFormat("externalLinks"));
    await act(()=>flow.previewExternalLinks("Machine learning | https://www.youtube.com/watch?v=abcdefghijk | My notes",true,true,true));
    assert.equal(calls,1);assert.equal(dialogs.at(-1),"importPreview");assert.equal(flow.importMode,"merge");
    assert.ok(flow.importNodes.some(node=>node.name==="AI"));assert.equal(commits.length,0);assert.deepEqual(tree,before);
    await act(()=>flow.confirmImport());assert.equal(commits.length,1);
    assert.equal(commits[0].nodes.find(node=>node.name==="AI").parentId,"root");assert.equal(errors.length,0);
  }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=originalFetch;}
});

test("AI assistant and classification share one atomic budget and hourly gate; assistant only returns scoped proposals",async()=>{
  clear();globalThis.__env.OPENAI_TREE_EDIT_ENABLED="1";globalThis.__env.OPENAI_CLASSIFICATION_ENABLED="1";
  const {assistantContext}=await import("../src/shared/assistant/trial-context.ts");
  const original=[n("outside",null,"Outside confidential"),n("root","outside","Root"),n("child","root","Child https://private.test"),n("other","outside","Other confidential")];
  const context=assistantContext(original,"root");
  assert.deepEqual(context.map(n=>n.id),["root","child"]);
  assert.equal(context[0].parentId,null);
  assert.deepEqual(Object.keys(context[0]).sort(),["color","id","kind","name","parentId"]);
  const request={mode:"ai",consent:true,treeId:"owned",language:"en",scope:"root",message:"Add item under root. password=private-secret",nodes:context};
  const realMock=globalThis.fetch;
  const op={action:"add",id:"new1",parentId:"n0",kind:"item",name:"New",description:null,color:null};
  let output={summary:"Add new item",operations:[op]};
  globalThis.fetch=async (target,options)=>{
    if(JSON.parse(options.body).text.format.name!=="tree_edit_plan")return realMock(target,options);
    fetches++;
    assert.equal(target,"https://api.openai.com/v1/responses");
    assert.equal(options.redirect,"error");
    const body=JSON.parse(options.body),input=JSON.parse(body.input);
    assert.equal(body.model,"gpt-6-luna");assert.equal(body.store,false);assert.equal(body.reasoning.effort,"none");
    assert.equal(body.max_output_tokens,semanticLimits.outputTokens);
    assert.equal(body.text.format.strict,true);assert.equal(body.tools,undefined);
    assert.deepEqual(input.nodes.map(n=>n.id),["n0","n1"]);
    assert.equal(input.nodes[1].name,"Child");
    assert(!body.input.includes("private-secret")&&!body.input.includes("outside")&&!body.input.includes("owned")&&!body.input.includes("Private description"));
    if(mode==="refusal")return Response.json({status:"completed",output:[{type:"message",content:[{type:"refusal",refusal:"internal"}]}]});
    return okResponse({fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[],...output});
  };
  try {
    assert.equal((await (await account.GET(req(undefined))).json()).aiEnabled,true);
    assert.equal((await (await account.GET(req(undefined,{actor:"normal"}))).json()).aiEnabled,false);
    assert.deepEqual(await (await translate.GET(req(undefined))).json(),{available:false});
    assert.equal((await assistant.POST(req({...request,treeId:"foreign"},{actor:"normal"}))).status,403);
    for(const input of [{...request,consent:false},{...request,scope:"child"},{...request,nodes:[...context,{...context[0],id:"unrelated"}]},{...request,nodes:[{...context[0],props:[]}]}])
      assert.equal((await assistant.POST(req(input))).status,400);
    assert.equal(fetches,0);assert.equal(ledger(),0);
    globalThis.__env.OPENAI_TREE_EDIT_MODEL="unknown";
    assert.equal((await assistant.POST(req(request))).status,503);
    delete globalThis.__env.OPENAI_TREE_EDIT_MODEL;
    const r=await assistant.POST(req(request));assert.equal(r.status,200);
    const result=await r.json();assert.match(result.plan.operations[0].id,/^[0-9a-f-]{36}$/);
    assert.deepEqual(result,{mode:"ai",plan:{summary:"Add new item",operations:[{action:"add",id:result.plan.operations[0].id,parentId:"root",kind:"item",name:"New"}]}});
    assert.equal(ledger(),classificationReservationMicrousd);
    for(const badOp of [{...op,parentId:null},{...op,parentId:"outside"},{...op,action:"delete",id:"n0",parentId:null,kind:null,name:null}]) {
      output={summary:"Invalid plan",operations:[badOp]};
      assert.equal((await assistant.POST(req(request))).status,502);
    }
    output={summary:"Add item",operations:[op]};mode="refusal";
    assert.equal((await assistant.POST(req(request))).status,502);
    assert.equal(ledger(),5*classificationReservationMicrousd);
    clear();
    sqlite.prepare("INSERT INTO ai_classification_budget VALUES (?,?)").run("semantic-v1",classificationTrialBudgetMicrousd-classificationReservationMicrousd);
    const race=await Promise.all([semantic.POST(req(payload)),assistant.POST(req(request))]);
    assert.deepEqual(race.map(r=>r.status).sort(),[200,429]);assert.equal(fetches,1);assert.equal(ledger(),classificationTrialBudgetMicrousd);
    clear();
    sqlite.prepare("INSERT INTO login_attempts VALUES (?,?,?)").run(await digest("rate:semantic-classification:admin"),classificationHourlyLimit-1,Date.now()+600000);
    const rateRace=await Promise.all([semantic.POST(req(payload)),assistant.POST(req(request))]);
    assert.deepEqual(rateRace.map(r=>r.status).sort(),[200,429]);assert.equal(fetches,1);
    clear();sqlite.exec("DROP TABLE ai_classification_budget");
    assert.equal((await assistant.POST(req(request))).status,503);assert.equal(fetches,0);
    sqlite.exec(readFileSync("drizzle/0020_classification_trial_budget.sql","utf8"));
  }finally{globalThis.fetch=realMock;delete globalThis.__env.OPENAI_TREE_EDIT_ENABLED;clear()}
});

test("AI assistant requires fresh consent and explicit preview confirmation without committing on request or cancel",async()=>{
  const {useWorkspaceAssistant}=await import("../src/features/assistant/useWorkspaceAssistant.ts");
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const tree={id:"owned",nodes:[n("root",null,"Root"),n("child","root","Child"),n("other",null,"Other")]};
  const latestTree={current:tree};let hook,commitCount=0,calls=0;
  const original=globalThis.fetch;
  globalThis.fetch=async (path,options)=>{
    calls++;assert.equal(path,"/api/assistant");
    const body=JSON.parse(options.body);assert.equal(body.consent,true);
    assert.deepEqual(body.nodes.map(n=>n.id),["root","child"]);
    return Response.json({mode:"ai",plan:{summary:"Rename",operations:[{action:"update",id:"child",name:"New"}]}});
  };
  function Probe(){hook=useWorkspaceAssistant({tree,owned:true,commit:nodes=>{commitCount++;assert.equal(nodes.find(n=>n.id==="child").name,"New");return true},scope:"root",modal:"chat",latestTree,language:"en",run:f=>f(),setNotice(){}});return null}
  let ui;
  try{
    await act(()=>{ui=create(React.createElement(Probe))});
    await act(()=>hook.setChatMode("ai"));await act(()=>hook.setChatMessage("Rename child"));
    await act(()=>hook.chat());assert.equal(calls,0);
    await act(()=>hook.setChatConsent(true));await act(()=>hook.chat());
    assert.equal(calls,1);assert.equal(commitCount,0);assert.equal(hook.chatPreview,true);assert.equal(hook.chatConsent,false);
    await act(()=>hook.cancelChatPlan());assert.equal(commitCount,0);
    await act(()=>hook.chat());assert.equal(calls,1);
    await act(()=>hook.setChatConsent(true));await act(()=>hook.chat());assert.equal(calls,2);
    await act(()=>hook.confirmChatPlan());assert.equal(commitCount,1);assert.equal(hook.chatPreview,false);
  }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=original}
});
test("AI assistant shows localized trial consent and blocks preview until opted in",async()=>{
  const {default:ChatDialog}=await import("../src/features/assistant/components/ChatDialog.tsx");
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;mockMenuDocument();
  const tree={id:"owned",nodes:[n("root",null,"Root")]};
  for(const lang of ["ar","en","de"]){
    const tr=text=>Object.values(catalog).find(v=>v.ar===text)?.[lang]??text;
    let ui,calls=0;
    function Probe(){
      const [chatConsent,setChatConsent]=React.useState(false);
      return React.createElement(WorkspaceContext.Provider,{value:{modal:"chat",tree,$tr:tr,chatMode:"ai",setChatMode(){},
        capabilities:{aiEnabled:true},chatMessage:"Rename",setChatMessage(){},busy:false,chat(){calls++},
        chatConsent,setChatConsent,chatPlan:null,chatPreview:false,scope:"root"}},React.createElement(ChatDialog));
    }
    await act(()=>{ui=create(React.createElement(Probe))});
    const box=ui.root.findAllByType("input").find(x=>x.props.type==="checkbox");
    const button=()=>ui.root.findAllByType("button").find(x=>x.props.className==="button primary full");
    assert.equal(box.props.checked,false);assert.equal(button().props.disabled,true);
    assert.ok(JSON.stringify(ui.toJSON()).includes(catalog.assistantTrialConsent[lang]));
    await act(()=>box.props.onChange({target:{checked:true}}));
    assert.equal(button().props.disabled,false);
    await act(()=>button().props.onClick());assert.equal(calls,1);
    await act(()=>ui.unmount());
  }
});

test("AI assistant creates root nodes and earlier-add child hierarchies using only reserved aliases",async()=>{
  const {requestTreeEditPlan,treeEditRequest,treeEditResult}=await import("../src/infrastructure/ai/tree-edit-plan.ts");
  const {applyPlan}=await import("../src/shared/assistant/assistant-model.ts");
  const input={language:"ar",scope:null,message:"أضف صنفاً جديداً في الجذر باسم «اختبار المساعد»",nodes:[]};
  const add={action:"add",id:"new1",parentId:null,kind:"category",name:"اختبار المساعد",description:null,color:null};
  const child={...add,id:"new2",parentId:"new1",kind:"item",name:"فرع"};
  const mocked = operations => async (url,opt)=>{
    assert.equal(url,"https://api.openai.com/v1/responses");
    const body=JSON.parse(opt.body), parsed=JSON.parse(body.input);
    assert.deepEqual(parsed.nodes,[]);assert.equal(parsed.scope,null);
    assert.equal(parsed.newAliases.length,30);
    assert.equal(parsed.newAliases[0],"new1");
    assert.equal(body.text.format.schema.properties.operations.items.properties.id.enum.includes("new1"),true);
    assert.equal(body.text.format.schema.properties.operations.items.properties.parentId.enum.includes(null),true);
    assert.match(body.instructions,/server allocates the real new node ID/);
    assert.match(body.instructions,/"parentId":null/);
    return okResponse({summary:"إضافة صنف",operations,fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[]});
  };
  const rootPlan=await requestTreeEditPlan("test-only-key",input,new AbortController().signal,mocked([add]));
  const rootTree=applyPlan([],rootPlan.operations);
  assert.equal(rootTree.length,1);assert.equal(rootTree[0].parentId,null);
  assert.equal(rootTree[0].name,"اختبار المساعد");
  const plan=await requestTreeEditPlan("test-only-key",input,new AbortController().signal,mocked([add,child]));
  const candidate=applyPlan([],plan.operations);
  assert.equal(candidate[1].parentId,candidate[0].id);
  assert.deepEqual(applyPlan([],plan.operations),candidate,"same IDs on preview and confirmed application");
  assert.notEqual(candidate[0].id,candidate[1].id);
  assert.match(candidate[0].id,/^[a-f0-9-]{36}$/);
  for(const rows of [
    [{...add,id:"new31"}],
    [{...add,id:"malicious-real-uuid"}],
    [{...add,id:null}],
    [add,{...child,id:"new1"}],
    [child,add],
    [{...add,parentId:"new1"}],
    [add,{...child,parentId:"nonexistent"}],
    [add,{...child,kind:"item"}, {...child,id:"new3",parentId:"new2",kind:"category"}],
    Array.from({length:31},(_,i)=>({...add,id:"new"+(i+1)})),
    [{...add,id:"n0"}],
  ])await assert.rejects(requestTreeEditPlan("test-only-key",input,new AbortController().signal,mocked(rows)));
  const existing={...input,scope:"branch",nodes:[{id:"branch",parentId:null,kind:"category",name:"Existing",color:"#123456"}]};
  assert.throws(()=>treeEditResult({fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[],summary:"Invalid",operations:[add]},existing),"scope cannot add at global root");
  const scoped=treeEditResult({fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[],summary:"Scoped",operations:[{...add,parentId:"n0"},child]},existing);
  assert.equal(scoped.operations[0].parentId,"branch");
  assert.equal(scoped.operations[1].parentId,scoped.operations[0].id);
  assert.throws(()=>treeEditResult({fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[],summary:"Invalid",operations:[{...add,id:"n0",parentId:"n0"}]},existing),"existing alias cannot be used for add");
  assert.throws(()=>treeEditResult({fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[],summary:"Invalid",operations:[{...add,parentId:"n1"}]},existing),"out-of-scope alias");
  assert.throws(()=>applyPlan(candidate,plan.operations),"cannot reuse already committed IDs");
  assert.ok(new TextEncoder().encode(treeEditRequest(input)).length<=semanticLimits.providerBytes);
});
test("AI assistant creates typed property fields and separate AR EN DE variants without modifying names or existing data",async()=>{
  const {requestTreeEditPlan,treeEditResult}=await import("../src/infrastructure/ai/tree-edit-plan.ts");
  const {assistantFields,applyAssistantPlan}=await import("../src/shared/assistant/property-plan.ts");
  const {translatedTreeText}=await import("../src/domain/trees/translated-tree-text.ts");
  const {localizedPropertyValue}=await import("../src/domain/properties/localized-tree-properties.ts");
  const existing={id:"price",name:"السعر",type:"number",children:[],options:[]};
  const tree={nodes:[{...n("original",null,"أصل"),props:[{id:"price",name:"السعر",value:"9",children:[]}]}],propertyDefinitions:[existing]};
  const before=structuredClone(tree);
  const input={language:"ar",scope:null,message:"أضف صنفاً وخصائصه وترجمها بالعربية والإنجليزية والألمانية",nodes:[{id:"original",parentId:null,kind:"category",name:"أصل",color:"#123456"}],definitions:assistantFields([existing])};
  const blank={ar:null,en:null,de:null};
  const response={summary:"صنف وخصائص",operations:[{action:"add",id:"new1",parentId:null,kind:"item",name:"كرسي",description:null,color:null}],fieldEdits:[],fields:[
    {id:"field1",name:"اللون",type:"text",options:[],multiple:false,translatable:true,variants:{ar:"اللون",en:"Color",de:"Farbe"}}
  ],fieldWrites:[{nodeId:"new1",propertyId:"p0",values:["12"],variants:blank},{nodeId:"new1",propertyId:"field1",values:["أبيض"],variants:{ar:"أبيض",en:"White",de:"Weiß"}}],
  nodeVariants:[{nodeId:"new1",field:"name",variants:{ar:"كرسي",en:"Chair",de:"Stuhl"}}]};
  const plan=await requestTreeEditPlan("test-only-key",input,new AbortController().signal,async(url,opt)=>{
    const b=JSON.parse(opt.body),payload=JSON.parse(b.input);
    assert.deepEqual(payload.definitions.map(d=>[d.id,d.name,d.type]),[["p0","السعر","number"]]);
    assert(!b.input.includes('"value":"9"'));assert(!b.input.includes('"props"'));
    assert.match(b.instructions,/never append translations/);
    return okResponse(response);
  });
  const result=applyAssistantPlan(tree,plan);
  const node=result.nodes.find(n=>n.name==="كرسي");
  const color=result.propertyDefinitions.find(d=>d.name==="اللون");
  assert.equal(node.props.find(p=>p.id==="price").value,"12");
  assert.equal(localizedPropertyValue(node,node.props.find(p=>p.id===color.id),"de","text",undefined,color),"Weiß");
  assert.equal(translatedTreeText(node,node.name,"en"),"Chair");
  assert.equal(translatedTreeText(node,node.name,"de"),"Stuhl");
  assert.equal(color.dataTranslations[0].values.de,"Farbe");
  assert.deepEqual(tree,before);assert.equal(result.nodes.find(n=>n.id==="original").props[0].value,"9");
  for(const broken of [
    {...response,fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[]},
    {...response,nodeVariants:[]},
    {...response,operations:[{...response.operations[0],name:"كرسي / Chair / Stuhl"}]},
    {...response,fields:[{...response.fields[0],name:"السعر"}]},
    {...response,fieldWrites:[{...response.fieldWrites[0],values:["not-a-number"]}]},
    {...response,nodeVariants:[{...response.nodeVariants[0],variants:{...blank,fr:"Chair"}}]},
    {...response,fieldWrites:[{...response.fieldWrites[0],propertyId:"field50"}]},
    {...response,fieldWrites:[{...response.fieldWrites[0],nodeId:"outside"}]},
  ])assert.throws(()=>treeEditResult(broken,input));
  assert.throws(()=>treeEditResult({...response,nodeVariants:[]},{...input,message:"أضف كرسي وخصائصه بال٣ لغات"}));
});
