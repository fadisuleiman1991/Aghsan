import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
registerHooks({resolve(s,c,next){
 if(s.startsWith(".")&&!/\.[a-z]+$/i.test(s)){
  const u=new URL(s+".ts",c.parentURL);
  if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true};
 }return next(s,c);
}});
const { externalLinkPackage,identifyExternalLink }=await import("../src/domain/external-sources/link-source.ts");
const { previewExternalSync,previewExternalRestore,applyExternalSyncMoves }=await import("../src/domain/external-sources/source-reconciliation.ts");
const { children }=await import("../src/domain/trees/model.ts");
const video="https://www.youtube.com/watch?v=abcdefghijk";
const videoAlias="https://youtu.be/abcdefghijk?t=120";
const other="https://example.org/article?view=1#heading";
const newLink="https://example.org/article?view=2#heading";
const scope="owner-connection-1:collection";
function makeTree(){
 const group=(id,name,order)=>({id,name,kind:"category",parentId:null,props:[],color:"#718096",description:"",image:"",order});
 const bundle=externalLinkPackage([{...identifyExternalLink(video),title:"Video"},{...identifyExternalLink(other),title:"Article"}],"en");
 const nodes=bundle.data.nodes.map((n,i)=>({...n,id:i?"manual":"managed",parentId:"live",name:i?"My article":"My edited video",description:"User-authored notes",color:"#123456",order:i}));
 return {id:"tree",owner:"owner",folder:null,name:"Links",type:"content",visibility:"private",pending:0,version:1,updated:1,nodes:[group("live","Active",0),group("archive","Archive",1),...nodes],propertyDefinitions:bundle.data.propertyDefinitions};
}
const binding=(overrides={})=>({treeId:"tree",scope,nodeId:"managed",key:identifyExternalLink(video).key,linkPropertyId:"external-source-url",observedAt:100,...overrides});
const snapshot=(records,overrides={})=>({scope,observedAt:200,status:"complete",records,...overrides});
const active=url=>({url,state:"active"});
const inactive=url=>({url,state:"inactive",proof:"provider-disabled"});
const byId=(nodes,id)=>nodes.find(n=>n.id===id);

test("external reconciliation deduplicates canonical identity and preserves exact arbitrary URL query and fragment",async()=>{
 const tree=makeTree(),before=structuredClone(tree);
 const result=await previewExternalSync(tree,snapshot([active(videoAlias),active(other),active(newLink),active(newLink)]),[binding()],"archive");
 assert.deepEqual(result.duplicates,[identifyExternalLink(video).key,identifyExternalLink(other).key]);
 assert.equal(result.additions.length,1);assert.equal(result.additions[0].url,newLink);
 assert.equal(result.moves.length,0);assert.deepEqual(tree,before);
 assert.deepEqual(result.observedBindings,[binding({observedAt:200})]);
 const olderInactive=await previewExternalSync(tree,snapshot([inactive(video)],{observedAt:150}),result.observedBindings,"archive");
 assert.equal(olderInactive.moves.length,0);assert.equal(olderInactive.issues[0].reason,"staleObservation");
 // The ordinary import still ignores exact matches, including archived links.
 assert.equal(externalLinkPackage(result.additions,"en",tree.nodes).data.nodes.length,1);
});
test("external reconciliation never archives missing items, partial results, failed reads or unsupported tombstones",async()=>{
 const tree=makeTree();
 for(const source of [snapshot([]),snapshot([inactive(video)],{status:"partial"}),snapshot([inactive(video)],{status:"failed"}),snapshot([{url:video,state:"inactive",proof:"http-404"}])]){
  const result=await previewExternalSync(tree,source,[binding()],"archive");
  assert.equal(result.moves.length,0);assert.equal((await applyExternalSyncMoves(tree,result,[])).nodes,tree.nodes);
 }
 const partial=await previewExternalSync(tree,snapshot([active(newLink),inactive(video)],{status:"partial"}),[binding()],"archive");
 assert.equal(partial.additions.length,1);assert.equal(partial.moves.length,0);
 const conflict=await previewExternalSync(tree,snapshot([active(video),inactive(videoAlias)]),[binding()],"archive");
 assert.equal(conflict.moves.length,0);assert.equal(conflict.issues[0].reason,"conflictingRecord");
});
test("external archive requires current source scope and intact managed node rather than a manual link or title",async()=>{
 const tree=makeTree();
 const unmanaged=await previewExternalSync(tree,snapshot([inactive(other),inactive(video)]),[binding({scope:"another-owner:collection"})],"archive");
 assert.equal(unmanaged.moves.length,0);assert.equal(unmanaged.issues.length,2);
 const stale=await previewExternalSync(tree,snapshot([inactive(video)],{observedAt:100}),[binding()],"archive");
 assert.equal(stale.issues[0].reason,"staleObservation");
 const changed={...tree,nodes:tree.nodes.map(n=>n.id!=="managed"?n:{...n,props:n.props.map(p=>p.id!=="external-source-url"?p:{...p,value:newLink})})};
 const result=await previewExternalSync(changed,snapshot([inactive(video)]),[binding()],"archive");
 assert.equal(result.moves.length,0);assert.equal(result.issues[0].reason,"changedLink");
 const sameTitle=await previewExternalSync(tree,snapshot([active("https://example.net" )]),[binding()],"archive");
 assert.equal(sameTitle.additions.length,1);
});
test("external archive is a preview and reversible exact node movement, preserving manually edited values and deduplication",async()=>{
 const tree=makeTree(),original=structuredClone(tree),before=byId(tree.nodes,"managed");
 const preview=await previewExternalSync(tree,snapshot([inactive(videoAlias)]),[binding()],"archive");
 assert.equal(preview.moves.length,1);assert.equal(preview.moves[0].name,before.name);
 assert.equal((await applyExternalSyncMoves(tree,preview,[])).nodes,tree.nodes);
 await assert.rejects(applyExternalSyncMoves(tree,preview,["manual"]),/invalid_source_approval/);
 await assert.rejects(applyExternalSyncMoves({...tree,version:2},preview,["managed"]),/stale_source_preview/);
 await assert.rejects(applyExternalSyncMoves({...tree,nodes:tree.nodes.map(n=>n.id==="managed"?{...n,description:"Unsaved edit"}:n)},preview,["managed"]),/stale_source_preview/);
 const archived=await applyExternalSyncMoves(tree,preview,["managed"]);
 assert.equal(archived.receipts.length,1);assert.equal(archived.nodes.length,tree.nodes.length);
 assert.deepEqual(byId(archived.nodes,"managed"),{...before,parentId:"archive",order:0});
 assert.deepEqual(tree,original);
 const nextTree={...tree,nodes:archived.nodes,version:2};
 const rescan=await previewExternalSync(nextTree,snapshot([active(videoAlias)]),[binding()],"archive");
 assert.equal(rescan.additions.length,0);assert.deepEqual(rescan.alreadyArchived,[binding().key]);
 assert.equal(externalLinkPackage([identifyExternalLink(videoAlias)],"en",nextTree.nodes).skipped,1);
 const restore=await previewExternalRestore(nextTree,archived.receipts);
 assert.equal(restore.moves.length,1);
 const restored=await applyExternalSyncMoves(nextTree,restore,["managed"]);
 assert.deepEqual(children(restored.nodes,"live").map(n=>n.id),["managed","manual"]);
 assert.deepEqual(restored.nodes,original.nodes);
 const editedArchive={...nextTree,nodes:nextTree.nodes.map(n=>n.id==="managed"?{...n,description:"Notes added while archived"}:n)};
 const restoreEdited=await previewExternalRestore(editedArchive,archived.receipts);
 const restoredEdited=await applyExternalSyncMoves(editedArchive,restoreEdited,["managed"]);
 assert.equal(byId(restoredEdited.nodes,"managed").description,"Notes added while archived");
});
test("external archive refuses ambiguous duplicate bindings, name collisions, missing archive and nonleaf nodes",async()=>{
 const tree=makeTree(),prior=byId(tree.nodes,"managed");
 const withDuplicate={...tree,nodes:[...tree.nodes,{...prior,id:"duplicate",name:"Other duplicate",order:2}]};
 let result=await previewExternalSync(withDuplicate,snapshot([inactive(video)]),[binding()],"archive");
 assert.equal(result.issues[0].reason,"ambiguousBinding");assert.equal(result.moves.length,0);
 const nameCollision={...tree,nodes:[...tree.nodes,{...prior,id:"other-in-archive",parentId:"archive",props:[],order:0}]};
 result=await previewExternalSync(nameCollision,snapshot([inactive(video)]),[binding()],"archive");
 assert.equal(result.issues[0].reason,"nameCollision");assert.equal(result.moves.length,0);
 const withChild={...tree,nodes:[...tree.nodes,{...prior,id:"child",parentId:"managed",props:[],name:"Manual child",order:0}]};
 result=await previewExternalSync(withChild,snapshot([inactive(video)]),[binding()],"archive");
 assert.equal(result.issues[0].reason,"notLeaf");assert.equal(result.moves.length,0);
 result=await previewExternalSync(tree,snapshot([inactive(video)]),[binding()],null);
 assert.equal(result.issues[0].reason,"archiveUnavailable");assert.equal(result.moves.length,0);
 const archive=await applyExternalSyncMoves(tree,await previewExternalSync(tree,snapshot([inactive(video)]),[binding()],"archive"),["managed"]);
 const missing={...tree,version:2,nodes:archive.nodes.filter(n=>!["live","manual"].includes(n.id))};
 const restore=await previewExternalRestore(missing,archive.receipts);
 assert.equal(restore.moves.length,0);assert.equal(restore.issues[0].reason,"restoreUnavailable");
 const ambiguous=await previewExternalRestore({...tree,nodes:archive.nodes},[...archive.receipts,...archive.receipts]);
 assert.equal(ambiguous.moves.length,0);assert.equal(ambiguous.issues[0].reason,"restoreUnavailable");
});
test("reconciliation rejects locally modified previews and inconsistent complete snapshots",async()=>{
 const tree=makeTree();
 const bad=await previewExternalSync(tree,snapshot([{url:other,state:"inactive",proof:"unknown"},inactive(video)]),[binding()],"archive");
 assert.equal(bad.moves.length,0);
 const preview=await previewExternalSync(tree,snapshot([inactive(video)]),[binding()],"archive");
 const copied=structuredClone(preview);copied.moves[0].nodeId="manual";
 await assert.rejects(applyExternalSyncMoves(tree,copied,["manual"]),/invalid_source_preview/);
 preview.moves[0].nodeId="manual";
 await assert.rejects(applyExternalSyncMoves(tree,preview,["manual"]),/invalid_source_preview/);
});
test("authorized Google page snapshots deduplicate exact records and never infer inactivity",async()=>{
 const {googleReadSnapshot,mergeGoogleSourceItems}=await import("../src/infrastructure/external-sources/google-snapshot.ts");
 const tree=makeTree(),oldItem={id:"abcdefghijk",url:video,name:"Old title"},updated={...oldItem,name:"New title"};
 const first={page:{items:[oldItem],nextPageToken:"opaque"}},second={requestedToken:"opaque",page:{items:[updated]}};
 const result=googleReadSnapshot(scope,"youtube",200,[first,second]);
 assert.equal(result.status,"complete");assert.equal(result.records.length,1);assert.equal(result.records[0].title,"New title");assert.equal(result.records[0].state,"active");
 assert.deepEqual(mergeGoogleSourceItems(first.page.items,second.page.items),[updated]);
 assert.equal(googleReadSnapshot(scope,"youtube",200,[first]).status,"partial");
 assert.equal(googleReadSnapshot(scope,"youtube",200,[first,{...second,requestedToken:"wrong"}]).status,"partial");
 assert.equal(googleReadSnapshot(scope,"youtube",200,[first,{...second,page:{items:[],nextPageToken:"opaque"}}]).status,"partial");
 assert.equal(googleReadSnapshot(scope,"youtube",200,[first],true).status,"failed");
 const empty=googleReadSnapshot(scope,"youtube",200,[{page:{items:[]}}]);
 assert.equal(empty.status,"complete");
 assert.equal((await previewExternalSync(tree,empty,[binding()],"archive")).moves.length,0);
 const spoof=googleReadSnapshot(scope,"youtube",200,[{page:{items:[{...oldItem,url:"https://example.net"}]}}]);
 assert.equal(spoof.status,"partial");assert.deepEqual(spoof.records,[]);
});
