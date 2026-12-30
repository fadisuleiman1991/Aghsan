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
const {identifyExternalLink,extractExternalLinks,externalLinkPackage}=await import("../src/domain/external-sources/link-source.ts");
const {metadataEndpoint,resolveExternalMetadata}=await import("../src/infrastructure/external-sources/public-metadata.ts");
const {validateTreeCandidate}=await import("../src/domain/trees/validate-tree-candidate.ts");
const {readImportSource,previewImport}=await import("../src/features/import/import-source.ts");
const {defaultImportSettings}=await import("../src/features/import/import-mapping.ts");
const {importIntoTree}=await import("../src/features/import/import-into-tree.ts");
const youtube="https://www.youtube.com/watch?v=abcdefghijk";
const tiktok="https://www.tiktok.com/@example/video/123456789012345";
test("external links deduplicate provider identities and preserve arbitrary links",()=>{
 const links=extractExternalLinks("Video https://youtu.be/abcdefghijk?si=test\n"+youtube+"&t=5\nhttps://www.youtube.com/shorts/abcdefghijk\n"+tiktok+"?tracking=example\nhttps://drive.google.com/file/d/example/view?resourcekey=secret#page=2");
 assert.equal(links.length,3);
 assert.equal(links[0].url,youtube);
 assert.equal(links[1].url,tiktok);
 assert.equal(links[2].url,"https://drive.google.com/file/d/example/view?resourcekey=secret#page=2");
 assert.equal(links[2].source,"Google Drive");
 assert.equal(identifyExternalLink("javascript:alert(1)"),undefined);
 assert.equal(identifyExternalLink("https://user:password@www.youtube.com/watch?v=abcdefghijk"),undefined);
 assert.throws(()=>extractExternalLinks("nothing"));
 assert.throws(()=>extractExternalLinks(Array(101).fill(youtube).join("\n")));
});
test("Manual title and optional description remain independent from provider metadata",()=>{
 const links=extractExternalLinks("My own title | "+youtube+" | A useful lecture\n"+tiktok+" | My notes");
 assert.equal(links[0].title,"My own title");assert.equal(links[0].description,"A useful lecture");
 assert.equal(links[1].description,"My notes");
 const data=externalLinkPackage(links,"en").data;
 assert.equal(data.nodes[0].name,"My own title");assert.equal(data.nodes[0].description,"A useful lecture");
 assert.equal(extractExternalLinks(youtube+" | "+tiktok)[0].description,undefined);
});
test("metadata retrieval is limited to fixed provider endpoints and sanitized text",async()=>{
 const link=identifyExternalLink(youtube);
 assert.equal(new URL(metadataEndpoint(link)).hostname,"www.youtube.com");
 assert.equal(metadataEndpoint(identifyExternalLink("https://www.youtube.com.evil.example/watch?v=abcdefghijk")),undefined);
 assert.equal(metadataEndpoint(identifyExternalLink("https://127.0.0.1/admin")),undefined);
 let requests=0;
 const mock=async(address,options)=>{
   requests++; assert.equal(options.redirect,"error");assert.equal(new URL(address).hostname,"www.youtube.com");
   return Response.json({title:"Example\nTitle",author_name:"Creator",html:"<script>alert(1)</script>"});
 };
 assert.deepEqual(await resolveExternalMetadata(link,mock),{...link,title:"Example Title",author:"Creator"});
 const generic=identifyExternalLink("https://drive.google.com/file/d/ex?resourcekey=private");
 assert.deepEqual(await resolveExternalMetadata(generic,mock),generic);
 assert.equal(requests,1);
 assert.equal((await resolveExternalMetadata({...link,title:"My own title"},mock)).title,"My own title");
 assert.deepEqual(await resolveExternalMetadata(link,async()=>Response.json({title:"x".repeat(70000)})),link);
 assert.deepEqual(await resolveExternalMetadata(link,async()=>{throw Error("blocked");}),link);
});
test("external links use the normal validated import and skip existing links without changing data",async()=>{
 globalThis.location={origin:"https://site.test"};
 globalThis.window={location};
 const links=extractExternalLinks(youtube+"\n"+tiktok).map(x=>({...x,title:"Identical title",author:"Creator"}));
 const bundle=externalLinkPackage(links,"de");
 assert.equal(bundle.data.nodes.length,2);
 assert.notEqual(bundle.data.nodes[0].name,bundle.data.nodes[1].name);
 assert.equal(bundle.data.propertyDefinitions[0].type,"link");
 const source=await readImportSource(new File([JSON.stringify(bundle.data)],"links.json"),"json",defaultImportSettings);
 assert.equal(source.metadata,true);
 const preview=previewImport(source,defaultImportSettings);
 assert.equal(preview.nodes.length,2);
 validateTreeCandidate({nodes:preview.nodes,priorDefinitions:preview.definitions});
 const tree={id:"owned",name:"Links",type:"content",nodes:preview.nodes,propertyDefinitions:preview.definitions};
 const edited={...tree,nodes:tree.nodes.map(n=>({...n,name:n.name+" custom",description:"My notes"}))};
 const prior=structuredClone(edited);
 const next=externalLinkPackage([...links,identifyExternalLink("https://example.org/article")],"ar",edited.nodes);
 assert.equal(next.skipped,2);
 assert.equal(next.data.nodes.length,1);
 const result=importIntoTree(edited,next.data.nodes,next.data.propertyDefinitions,null,2);
 assert.equal(result.nodes.length,3);
 assert.deepEqual(result.nodes.slice(0,2),prior.nodes);
 assert.equal(result.propertyDefinitions.length,4);
 assert.deepEqual(edited,prior);
});
test("automatic link classification matches multilingual topics and preserves unknown links",()=>{
 const links=extractExternalLinks("تعلّم بايثون | https://example.org/a\nDeutsch lernen | https://example.org/b\nBasketball workout | https://example.org/c\nUnclear | https://example.org/d");
 const result=externalLinkPackage(links,"ar",undefined,null,true);
 const categories=result.data.nodes.filter(n=>n.kind==="category");
 assert.deepEqual(categories.filter(n=>!n.parentId).map(n=>n.name),["برمجة","لغات","رياضة","غير مصنّف"]);
 assert.ok(categories.some(n=>n.name==="بايثون")&&categories.some(n=>n.name==="الألمانية"));
 assert.equal(result.classified,3);
 assert.equal(result.unclassified,1);
 assert.equal(result.data.nodes.filter(n=>n.kind==="item").length,4);
 assert.equal(extractExternalLinks("Playlist | https://www.youtube.com/playlist?list=PLexample")[0].kind,"playlist");
 assert.equal(metadataEndpoint(identifyExternalLink("https://www.youtube.com/playlist?list=PLexample")),undefined);
 assert.equal(extractExternalLinks(Array.from({length:100},(_,i)=>"https://example.org/"+i).join("\n")).length,100);
});
test("automatic classification reuses the most specific existing category without editing its contents",async()=>{
 globalThis.location={origin:"https://site.test"};
 globalThis.window={location};
 const make=(id,name,parentId=null,order=0)=>({id,name,parentId,kind:"category",order,color:"#789abc",description:"My categories",image:"",props:[]});
 const tree={id:"owned",name:"Knowledge",type:"content",nodes:[make("program","Programming"),make("python","Python","program"),make("language","Languages",null,1)],propertyDefinitions:[]};
 const links=extractExternalLinks("Python programming basics | https://example.org/a\nDeutsch lernen | https://example.org/b\nUnknown title | https://example.org/c");
 const before=structuredClone(tree);
 const bundle=externalLinkPackage(links,"en",tree.nodes,null,true);
 const names=bundle.data.nodes.map(n=>n.name);
 assert.ok(names.includes("Programming")&&names.includes("Python")&&names.includes("Languages")&&names.includes("Unclassified"));
 const source=await readImportSource(new File([JSON.stringify(bundle.data)],"links.json"),"json",defaultImportSettings);
 const preview=previewImport(source,defaultImportSettings,tree.propertyDefinitions,true);
 const {planMatchedImport}=await import("../src/features/import/import-match.ts");
 const presence=Object.fromEntries(Object.entries(preview.presence).map(([id,value])=>[id,preview.nodes.find(n=>n.id===id)?.kind==="category"?{fields:["kind"],properties:[]}:value]));
 const result=planMatchedImport(tree,preview.nodes,preview.definitions,null,presence,"merge");
 assert.equal(result.nodes.find(n=>n.name==="Python programming basics").parentId,"python");
 assert.equal(result.nodes.find(n=>n.name==="Deutsch lernen").parentId,"language");
 for(const n of before.nodes){
   const after=result.nodes.find(x=>x.id===n.id);
   assert.equal(after.description,n.description);assert.equal(after.color,n.color);
   assert.equal(after.name,n.name);
 }
 assert.deepEqual(tree,before);
 assert.equal(externalLinkPackage(links,"en",result.nodes,null,true).skipped,3);
});
test("progressive classification previews only imported unclassified links and creates categories for shared topics",async()=>{
  const {previewProgressiveClassification,confirmProgressiveClassification,canProgressivelyClassify}=await import("../src/domain/external-sources/progressive-classification.ts");
  const {externalLinkKeys}=await import("../src/domain/external-sources/link-source.ts");
  const links=extractExternalLinks("Python tutorial | https://example.test/a\nCooking recipe | https://example.test/b\nBaking bread recipe | https://example.test/c\nMathematics | https://example.test/d\nUnknown | https://example.test/e\nPython duplicate | https://example.test/f");
  const bundle=externalLinkPackage(links,"en");
  const cat=(id,name,parentId=null,order=0)=>({id,name,parentId,kind:"category",order,color:"#789abc",description:"My manual category",image:"",props:[]});
  const unknown=cat("unclassified","Unclassified"),programming=cat("programming","Programming",null,1);
  const items=bundle.data.nodes.map(n=>({...n,parentId:unknown.id}));
  const moving=items[0];moving.dataTranslations=[{source:moving.name,values:{de:"Python Anleitung"}}];moving.color="#ff0000";
  const duplicate={...structuredClone(items[5]),id:"duplicate-classified",parentId:programming.id,name:"Previously classified duplicate",order:0};
  const manual={...cat("manual","Cooking recipe manual",unknown.id,8),kind:"item",props:[]};
  const already={...structuredClone(items[1]),id:"already",name:"Previously categorized recipe",parentId:programming.id,order:1,props:[]};
  const tree={id:"external-source-"+"a".repeat(64),type:"content",owner:"owner",visibility:"private",pending:0,version:4,name:"Example source",folder:"sources",nodes:[unknown,programming,...items,duplicate,manual,already],propertyDefinitions:bundle.data.propertyDefinitions};
  const before=structuredClone(tree);
  assert.equal(canProgressivelyClassify(tree,"owner"),true);
  assert.equal(canProgressivelyClassify({...tree,visibility:"public"},"owner"),false);
  assert.equal(canProgressivelyClassify(tree,"other"),false);
  const preview=await previewProgressiveClassification(tree,"owner","en");
  assert.deepEqual(tree,before);
  assert.equal(preview.groups.length,2);
  assert.equal(preview.groups.reduce((n,g)=>n+g.moves.length,0),3);
  assert.equal(preview.groups.find(g=>g.category)?.category.name,"Cooking");
  assert.equal(preview.groups.find(g=>g.category)?.category.dataTranslations[0].values.de,"Kochen");
  assert.ok(preview.groups.flatMap(g=>g.moves).some(m=>m.from==="Unclassified › Python tutorial"&&m.to==="Programming › Python tutorial"));
  const edited={...tree,nodes:tree.nodes.map(n=>n.id===moving.id?{...n,description:"changed during preview"}:n)};
  await assert.rejects(confirmProgressiveClassification(edited,"owner",preview));
  await assert.rejects(confirmProgressiveClassification(tree,"other",preview));
  const result=await confirmProgressiveClassification(tree,"owner",preview);
  const {parentId,order,...actual}=result.find(n=>n.id===moving.id);
  const {parentId:oldParent,order:oldOrder,...expected}=moving;
  assert.equal(parentId,programming.id);assert.deepEqual(actual,expected);
  assert.equal(result.find(n=>n.id===items[3].id).parentId,unknown.id);
  assert.equal(result.find(n=>n.id===items[4].id).parentId,unknown.id);
  assert.equal(result.find(n=>n.id===items[5].id).parentId,unknown.id);
  assert.equal(result.find(n=>n.id==="manual").parentId,unknown.id);
  assert.equal(result.find(n=>n.id==="duplicate-classified").parentId,programming.id);
  assert.deepEqual(result.find(n=>n.id===programming.id),programming);
  assert.deepEqual(tree,before);
  assert.equal(result.length,tree.nodes.length+1);
  assert.deepEqual([...externalLinkKeys(result.find(n=>n.id===moving.id))],[...externalLinkKeys(moving)]);
  await assert.rejects(confirmProgressiveClassification(tree,"owner",preview),"one preview cannot be reused");
  const again=await previewProgressiveClassification({...tree,nodes:result},"owner","en");
  assert.equal(again.groups.length,0);
});
test("progressive classification rejects tampered previews and leaves conflicting, archived or singleton groups unchanged",async()=>{
  const {previewProgressiveClassification,confirmProgressiveClassification}=await import("../src/domain/external-sources/progressive-classification.ts");
  const bundle=externalLinkPackage(extractExternalLinks("Python tutorial | https://example.test/a\nCooking recipe | https://example.test/b\nBaking recipe | https://example.test/c"),"en");
  const base=(id,name,parentId=null)=>({id,name,parentId,kind:"category",order:0,color:"#789abc",description:"",image:"",props:[]});
  const tree={id:"external-source-"+"b".repeat(64),owner:"owner",type:"content",visibility:"private",pending:0,version:1,
    propertyDefinitions:bundle.data.propertyDefinitions,nodes:[base("unclassified","Nicht kategorisiert"),base("archive","Archive"),base("python","Python","archive"),...bundle.data.nodes.map(n=>({...n,parentId:"unclassified"}))]};
  const preview=await previewProgressiveClassification(tree,"owner","de");
  assert.equal(preview.groups.length,1);assert.equal(preview.groups[0].category.name,"Kochen");assert.equal(preview.groups[0].moves.length,2);
  preview.groups[0].moves[0].parentId="archive";
  await assert.rejects(confirmProgressiveClassification(tree,"owner",preview));
  await assert.rejects(previewProgressiveClassification({...tree,id:"manual-tree"},"owner","de"));
  const conflicted={...tree,nodes:[...tree.nodes,{...base("other","Cooking"),kind:"item"}]};
  const blocked=await previewProgressiveClassification(conflicted,"owner","en");
  assert.equal(blocked.groups.length,0);
});
test("progressive classification shows explicit localized path preview and only confirms on a separate action",async()=>{
 const React=await import("react");const {act,create}=await import("react-test-renderer");
 const {default:Preview}=await import("../src/features/tree-editor/components/tree-settings/ProgressiveClassificationPreview.tsx");
 const {catalog,messages}=await import("../src/shared/i18n/translations.ts");
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const data={treeId:"source",baseline:"test",considered:2,remaining:1,groups:[{moves:[{nodeId:"n",name:"Link",parentId:"p",from:"Unclassified › Link",to:"Python › Link"}]}]};
 for(const lang of ["ar","en","de"]){
   let ok=0,cancelled=0,ui;
   const t=value=>Object.values(catalog).find(v=>v.ar===value)?.[lang]??value;
   await act(()=>{ui=create(React.createElement(Preview,{preview:data,busy:false,t,confirm:()=>ok++,cancel:()=>cancelled++}))});
   assert.equal(ok,0);assert.equal(cancelled,0);
   const content=JSON.stringify(ui.toJSON());
   assert.ok(content.includes("Unclassified › Link")&&content.includes("Python › Link"));
   assert.ok(content.includes(t(messages.progressiveClassificationHelp)));
   const buttons=ui.root.findAllByType("button");
   await act(()=>buttons[1].props.onClick());assert.equal(cancelled,1);assert.equal(ok,0);
   await act(()=>buttons[0].props.onClick());assert.equal(ok,1);
   await act(()=>ui.unmount());
 }
});

test("User playlist exports accept only documented video IDs and deduplicate existing links",async()=>{
 const {parseExternalExport}=await import("../src/domain/external-sources/source-export.ts");
 const result=parseExternalExport("playlist.csv",'\uFEFF"Video ID","Playlist Video Creation Timestamp"\r\nabcdefghijk,2026-01-02T10:00:00Z\r\nxxxxxxxxxxx,2026-01-03T10:00:00Z\r\nabcdefghijk,2026-01-04T10:00:00Z');
 assert.equal(result.source,"YouTube");assert.equal(result.duplicates,1);assert.deepEqual(result.links.map(l=>l.url),[youtube,"https://www.youtube.com/watch?v=xxxxxxxxxxx"]);
 const existing=externalLinkPackage([identifyExternalLink(youtube)],"en").data.nodes;
 const next=externalLinkPackage(result.links,"en",existing);
 assert.equal(next.skipped,1);assert.equal(next.data.nodes.length,1);
 for(const csv of ["Video ID,Title\nabcdefghijk,secret","Video ID\nhttps://evil.example","Video ID\nnot-valid","Video ID,Video ID\nabcdefghijk,xxxxxxxxxxx","Title\nabcdefghijk","Video ID\n\"abcdefghijk"])assert.throws(()=>parseExternalExport("playlist.csv",csv));
});
test("TikTok exports isolate only likes and favourites and fail closed for foreign or ambiguous records",async()=>{
 const {parseExternalExport}=await import("../src/domain/external-sources/source-export.ts");
 const second="https://www.tiktok.com/@second/video/111112222233333";
 const ignored="https://www.tiktok.com/@private/video/999999999999999";
 const root={"Likes and Favourites":{"Like List":{"ItemFavoriteList":[{"Date":"2026-12-01","Link":tiktok+"?tracking=secret","Other":"never imported"}]},"Favourite Videos":[{"Date":"2026-12-02","Video landing page link":second},{"Link":tiktok}]},
 "Direct Messages":{"Like List":[{"Link":ignored}]},"Your Activity":{"Watch History":[{"Link":ignored}]},"Profile and Settings":{"email":"private@example.test"}};
 const result=parseExternalExport("user.json",JSON.stringify(root));
 assert.equal(result.duplicates,1);assert.equal(result.source,"TikTok");assert.deepEqual(result.links.map(l=>l.url),[tiktok,second]);
 for(const secret of ["ignored","never imported","private@example.test","tracking","999999999999999"])assert.ok(!JSON.stringify(result).includes(secret));
 const parse=value=>parseExternalExport("file.json",JSON.stringify(value));
 for(const url of ["https://evil.example/@a/video/123456","https://www.tiktok.com.evil.example/@a/video/123456","https://www.tiktok.com/@a","https://vt.tiktok.com/example","https://www.tiktok.com/@a/photo/123456","https://foo@www.tiktok.com/@a/video/123456"])assert.throws(()=>parse({"Like List":[{"Link":url}]}));
 assert.throws(()=>parse({"Like List":[{"Link":tiktok,"Video landing page link":second}]}));
 assert.throws(()=>parse({"Like List":[{"Link":tiktok}],"Likes and Favourites":{"Like List":[{"Link":second}]}}));
 assert.throws(()=>parse({"Direct Messages":{"Like List":[{"Link":ignored}]}}));
 assert.throws(()=>parse({"Like List":{"first":[{"Link":tiktok}],"second":[{"Link":second}]}}));
});
test("User source export limits reject oversized unsupported or overfull files without reading them",async()=>{
 const {parseExternalExport,readExternalExport,externalExportByteLimit}=await import("../src/domain/external-sources/source-export.ts");
 let read=false;
 await assert.rejects(readExternalExport({name:"file.json",size:externalExportByteLimit+1,text(){read=true;throw Error("unexpected");}}));
 await assert.rejects(readExternalExport({name:"profile.zip",size:10,text(){read=true;throw Error("unexpected");}}));
 assert.equal(read,false);
 assert.throws(()=>parseExternalExport("video.txt",youtube));
 assert.throws(()=>parseExternalExport("video.json","x".repeat(externalExportByteLimit+1)));
 assert.throws(()=>parseExternalExport("playlist.csv","Video ID\n"+Array.from({length:101},(_,i)=>String(i).padStart(11,"0")).join("\n")));
 assert.throws(()=>parseExternalExport("playlist.csv","Video ID\n"+Array(1001).fill("abcdefghijk").join("\n")));
 assert.equal(parseExternalExport("playlist.csv","Video ID\n"+Array(100).fill("abcdefghijk").join("\n")).duplicates,99);
});
test("User source export UI previews only parsed canonical links privately in three languages",async()=>{
 const React=(await import("react")).default;
 const {act,create}=await import("react-test-renderer");
 const {WorkspaceContext}=await import("../src/workspace/context.tsx");
 const {default:SourceExportImport}=await import("../src/features/external-sources/components/SourceExportImport.tsx");
 const {catalog}=await import("../src/shared/i18n/translations.ts");
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>{throw Error("No provider or AI requests allowed");};
 try{
  for(const lang of ["ar","en","de"]){
   const previews=[];let ui;
   const tr=text=>Object.values(catalog).find(v=>v.ar===text)?.[lang]??text;
   const value={user:{id:"owner"},$tr:tr,busy:false,folders:[],importFlow:{async previewPreparedSourceLinks(links,folderId,stillActive){assert.equal(stillActive(),true);previews.push({links,folderId});}}};
   await act(async()=>{ui=create(React.createElement(WorkspaceContext.Provider,{value},React.createElement(SourceExportImport)));});
   const button=label=>ui.root.findAllByType("button").find(b=>b.children.includes(label));
   const input=()=>ui.root.findByType("input");
   assert.ok(button(catalog.externalExportChoose[lang]));assert.equal(input().props.accept,".csv,.json");
   await act(async()=>input().props.onChange({target:{files:[new File([JSON.stringify({"Like List":[{"Link":tiktok},{"Link":tiktok}],"Direct Messages":{"secret":"do not send"}})],"export.json")],value:"export.json"}}));
   assert.equal(previews.length,0);assert.ok(ui.root.findAll(node=>node.props.role==="status").length);
   await act(async()=>button(catalog.externalLinksPreview[lang]).props.onClick());
   assert.equal(previews.length,1);assert.deepEqual(previews[0].links.map(l=>l.url),[tiktok]);assert.ok(!JSON.stringify(previews).includes("secret"));
   await act(async()=>button(catalog.cancel[lang]).props.onClick());
   assert.equal(button(catalog.externalLinksPreview[lang]),undefined);
   await act(async()=>input().props.onChange({target:{files:[new File(["bad data"],"export.json")],value:"file"}}));
   assert.ok(ui.root.findAll(node=>node.props.role==="alert").length);assert.equal(previews.length,1);
   await act(async()=>ui.unmount());
  }
 }finally{globalThis.fetch=originalFetch;}
});

function duplicateArchiveTree(withArchive=true){
 const root=(id,name,order)=>({id,name,kind:"category",parentId:null,props:[],color:"#718096",description:"",image:"",order});
 const bundle=externalLinkPackage([{...identifyExternalLink(youtube),title:"Original video"},{...identifyExternalLink("https://example.org/a?view=1#heading"),title:"Article"}],"en");
 const model=bundle.data.nodes[0];
 const leaf=(id,name,parentId,order=0,overrides={})=>({...structuredClone(model),id,name,parentId,order,description:"Independent notes "+id,color:"#123456",...overrides});
 const nodes=[root("a","One",0),root("b","Two",1),...(withArchive?[root("archive","Archiv",2)]:[]),
  leaf("keeper","Original","a"),leaf("copy","Duplicate","b",0,{props:model.props.map(p=>p.id==="external-source-url"?{...p,value:"https://youtu.be/abcdefghijk?t=120"}:structuredClone(p))}),
  leaf("otherCopy","Different title","b",1),leaf("branch","With child","a",1),leaf("manual","Child","branch",0,{props:[]}),
  leaf("alias","Shortcut","a",2,{shortcutTo:"copy",props:[]}),
  {...bundle.data.nodes[1],id:"unrelated",parentId:"a",order:3}];
 if(withArchive)nodes.push(leaf("old","Archived copy","archive"));
 return {id:"external-source-"+"a".repeat(64),owner:"owner",folder:null,name:"YouTube",type:"content",visibility:"private",pending:0,version:1,updated:1,nodes,propertyDefinitions:bundle.data.propertyDefinitions};
}
test("Duplicate archive scans exact identities including archived paths and moves only explicitly selected leaves",async()=>{
 const {scanDuplicateLinks,previewDuplicateArchive,confirmDuplicateArchive}=await import("../src/domain/external-sources/duplicate-archive.ts");
 const {relocate}=await import("../src/domain/trees/node-movement.ts");
 const tree=duplicateArchiveTree();
 tree.relationTypes=[{id:"belongs",label:"Belongs"}];
 Object.assign(tree.nodes.find(n=>n.id==="copy"),{relationTypeId:"belongs",allowedParentRelationTypeIds:["belongs"],image:"/api/media?id=12345678-1234-1234-1234-123456789012"});
 const before=structuredClone(tree);
 const scan=await scanDuplicateLinks(tree,"owner");
 assert.equal(scan.groups.length,1);
 const group=scan.groups[0],byId=id=>group.records.find(r=>r.id===id);
 assert.deepEqual(group.records.map(r=>r.id),["keeper","copy","otherCopy","branch","old"]);
 assert.equal(byId("copy").path,"Two › Duplicate");assert.equal(byId("old").archived,true);assert.equal(byId("branch").eligible,false);
 assert.equal(byId("copy").eligible,true);assert.equal(byId("keeper").keeper,true);assert.equal(byId("old").keeper,false);
 const preview=await previewDuplicateArchive(tree,"owner",scan,group.key,"keeper",["copy"],"en");
 assert.equal(preview.createArchive,false);assert.deepEqual(preview.moves,[{id:"copy",from:"Two › Duplicate",to:"Archiv › Duplicate"}]);
 assert.deepEqual(tree,before);
 const result=await confirmDuplicateArchive(tree,"owner",preview);
 const moved=id=>result.find(n=>n.id===id),original=id=>before.nodes.find(n=>n.id===id);
 assert.equal(result.length,before.nodes.length);assert.equal(moved("copy").parentId,"archive");
 assert.deepEqual(moved("copy"),{...original("copy"),parentId:"archive",order:1});
 assert.deepEqual(moved("keeper"),original("keeper"));assert.equal(moved("otherCopy").parentId,"b");
 assert.deepEqual(moved("alias"),original("alias"));assert.deepEqual(moved("unrelated"),original("unrelated"));assert.deepEqual(tree,before);
 assert.equal(externalLinkPackage([identifyExternalLink(youtube)],"en",result).skipped,1);
 const next=await scanDuplicateLinks({...tree,nodes:result},"owner");assert.equal(next.groups[0].records.find(r=>r.id==="copy").archived,true);
 // The ordinary move restores it; no hidden tombstone or deletion.
 const restored=relocate(result,"copy","b","otherCopy",false,rows=>rows);assert.equal(restored.find(n=>n.id==="copy").parentId,"b");
 await assert.rejects(confirmDuplicateArchive(tree,"owner",preview));
});
test("Duplicate archive creates a localized root only on confirmed preview and rejects stale tampered or foreign actions",async()=>{
 const {scanDuplicateLinks,previewDuplicateArchive,confirmDuplicateArchive}=await import("../src/domain/external-sources/duplicate-archive.ts");
 const tree=duplicateArchiveTree(false),before=structuredClone(tree);
 const scan=await scanDuplicateLinks(tree,"owner"),key=scan.groups[0].key;
 for(const altered of [{...tree,owner:"other"},{...tree,visibility:"public"},{...tree,pending:1},{...tree,id:"manual"}])await assert.rejects(scanDuplicateLinks(altered,"owner"));
 for(const [keeper,selected] of [["",["copy"]],["keeper",["keeper"]],["keeper",["branch"]],["keeper",["copy","copy"]],["keeper",[]]])await assert.rejects(previewDuplicateArchive(tree,"owner",scan,key,keeper,selected,"de"));
 const preview=await previewDuplicateArchive(tree,"owner",scan,key,"keeper",["copy","otherCopy"],"de");
 assert.equal(preview.archive.name,"Archiv");assert.equal(preview.createArchive,true);assert.deepEqual(tree,before);
 await assert.rejects(confirmDuplicateArchive({...tree,version:2},"owner",preview));
 await assert.rejects(confirmDuplicateArchive({...tree,nodes:tree.nodes.map(n=>n.id==="keeper"?{...n,description:"changed draft"}:n)},"owner",preview));
 const clone=structuredClone(preview);await assert.rejects(confirmDuplicateArchive(tree,"owner",clone));
 const result=await confirmDuplicateArchive(tree,"owner",preview);
 assert.equal(result.length,tree.nodes.length+1);assert.equal(result.filter(n=>n.parentId===preview.archive.id).length,2);
 assert.deepEqual(tree,before);
 const p2=await previewDuplicateArchive(tree,"owner",scan,key,"keeper",["copy"],"en");p2.moves[0].id="otherCopy";
 await assert.rejects(confirmDuplicateArchive(tree,"owner",p2));
 scan.groups[0].records[0].eligible=false;
 await assert.rejects(previewDuplicateArchive(tree,"owner",scan,key,"keeper",["copy"],"en"));
});
test("Duplicate archive blocks conflicting destinations, keeps multi-link items and never rounds generic URL identity",async()=>{
 const {scanDuplicateLinks,previewDuplicateArchive}=await import("../src/domain/external-sources/duplicate-archive.ts");
 const make=()=>duplicateArchiveTree();
 const preview=async(tree,selected=["copy"])=>{const scan=await scanDuplicateLinks(tree,"owner");return previewDuplicateArchive(tree,"owner",scan,scan.groups[0].key,"keeper",selected,"en")};
 const conflict=make();conflict.nodes.find(n=>n.id==="old").name="Duplicate";
 await assert.rejects(preview(conflict));
 const rootConflict=make();rootConflict.nodes.find(n=>n.id==="archive").kind="item";await assert.rejects(preview(rootConflict));
 const relations=make();relations.relationTypes=[{id:"r",label:"Relation"}];relations.nodes.find(n=>n.id==="copy").relationTypeId="r";relations.nodes.find(n=>n.id==="archive").allowedChildRelationTypeIds=[];
 await assert.rejects(preview(relations));
 const selectedConflict=make();selectedConflict.nodes.find(n=>n.id==="otherCopy").name="Duplicate";await assert.rejects(preview(selectedConflict,["copy","otherCopy"]));
 const multiple=make();multiple.nodes.find(n=>n.id==="copy").props.push({id:"second-url",name:"Other link",value:"https://example.net/another",children:[]});
 const scan=await scanDuplicateLinks(multiple,"owner");assert.equal(scan.groups[0].records.find(r=>r.id==="copy").eligible,false);
 const arbitrary=make();const model=arbitrary.nodes.find(n=>n.id==="unrelated");
 arbitrary.nodes.push({...structuredClone(model),id:"query",parentId:"b",props:model.props.map(p=>p.id==="external-source-url"?{...p,value:"https://example.org/a?view=2#heading"}:p)});
 assert.equal((await scanDuplicateLinks(arbitrary,"owner")).groups.length,1);
});
test("Duplicate archive panel requires separate keeper selection, preview and local commit in three languages",async()=>{
 const React=(await import("react")).default;
 const {act,create}=await import("react-test-renderer");
 const {mockMenuDocument}=await import("./helpers/ui-controls.mjs");
 const {WorkspaceContext}=await import("../src/workspace/context.tsx");
 const {default:Panel}=await import("../src/features/tree-editor/components/tree-settings/DuplicateArchivePanel.tsx");
 const {catalog}=await import("../src/shared/i18n/translations.ts");
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;mockMenuDocument();
 const originalFetch=globalThis.fetch;globalThis.fetch=async()=>{throw Error("No fetch");};
 try{
  for(const lang of ["ar","en","de"]){
   const tree=duplicateArchiveTree(),commits=[];let ui,closed=0;
   const tr=text=>Object.values(catalog).find(v=>v.ar===text)?.[lang]??text;
   const value={user:{id:"owner"},tree,$tr:tr,busy:false,owned:true,canEdit:true,modal:"treeOps",language:lang,trees:[],commit:nodes=>{commits.push(nodes);return true;},setNotice:()=>{}};
   await act(async()=>{ui=create(React.createElement(WorkspaceContext.Provider,{value},React.createElement(Panel,{cancel:()=>closed++})));});
   const button=label=>ui.root.findAllByType("button").find(b=>b.children.includes(label));
   const radios=()=>ui.root.findAllByType("input").filter(n=>n.props.type==="radio");
   const checks=()=>ui.root.findAllByType("input").filter(n=>n.props.type==="checkbox");
   // Wait for the real async digest/scan state, not a fixed 10ms
   // deadline that depends on concurrent test-runner load.
   async function untilReady(predicate){
     for(let attempt=0;attempt<150&&!predicate();attempt++)
       await act(async()=>{await new Promise(r=>setTimeout(r,20));});
     assert.ok(predicate(),"duplicate archive UI did not reach expected state");
   }
   await untilReady(()=>!!button(catalog.duplicateArchivePreview[lang])&&radios().length>0);
   assert.equal(button(catalog.duplicateArchivePreview[lang]).props.disabled,true);
   assert.ok(radios().every(r=>!r.props.checked));assert.ok(checks().every(c=>c.props.disabled));
   await act(async()=>radios()[0].props.onChange());
   assert.equal(checks()[0].props.disabled,true);
   await act(async()=>checks()[1].props.onChange({target:{checked:true}}));
   assert.equal(commits.length,0);assert.equal(button(catalog.duplicateArchivePreview[lang]).props.disabled,false);
   await act(async()=>button(catalog.duplicateArchivePreview[lang]).props.onClick());
   await untilReady(()=>!!button(catalog.applyRequest[lang]));
   assert.equal(commits.length,0);assert.ok(JSON.stringify(ui.toJSON()).includes("Archiv › Duplicate"));
   await act(async()=>button(catalog.applyRequest[lang]).props.onClick());
   await untilReady(()=>commits.length===1&&closed===1);
   assert.equal(commits.length,1);assert.equal(commits[0].find(n=>n.id==="copy").parentId,"archive");assert.equal(closed,1);
   await act(async()=>ui.unmount());
  }
 }finally{globalThis.fetch=originalFetch;}
});

test("progressive classification learns a custom category from two independent local notes and doesn't guess from one",async()=>{
 const {previewProgressiveClassification,confirmProgressiveClassification}=await import("../src/domain/external-sources/progressive-classification.ts");
 const cat=(id,name,parentId=null)=>({id,name,parentId,kind:"category",order:0,color:"#789abc",description:"",image:"",props:[]});
 const bundle=externalLinkPackage(extractExternalLinks(
  "First sample | https://example.test/1 | ceramic glazing kiln\nSecond sample | https://example.test/2 | ceramic glazing porcelain\nhttps://example.test/3 | ceramic glazing techniques\nFourth sample | https://example.test/4 | ceramic material\nFifth sample | https://example.test/5 | ceramic glazing porcelain\nSixth sample | https://example.test/6 | ceramic glazing clay"
 ),"en");
 const items=bundle.data.nodes.map((n,i)=>({...n,parentId:i<2?"workshop":i<4?"unknown":"archive"}));
 const base={id:"external-source-"+ "c".repeat(64),owner:"owner",type:"content",visibility:"private",pending:0,version:1,propertyDefinitions:bundle.data.propertyDefinitions,nodes:[cat("unknown","Unclassified"),cat("workshop","My collection"),cat("archive","Archive"),...items]};
 const preview=await previewProgressiveClassification(base,"owner","en");
 assert.equal(preview.groups.length,1);assert.deepEqual(preview.groups[0].moves.map(m=>m.nodeId),[items[2].id]);
 const updated=await confirmProgressiveClassification(base,"owner",preview);
 assert.equal(updated.find(n=>n.id===items[2].id).parentId,"workshop");
 assert.deepEqual(updated.find(n=>n.id===items[0].id),items[0]);
 assert.equal(updated.find(n=>n.id===items[3].id).parentId,"unknown");
 const single={...base,nodes:base.nodes.filter(n=>n.id!==items[1].id)};
 assert.equal((await previewProgressiveClassification(single,"owner","en")).groups.length,0);
 const competing={...base,nodes:[...base.nodes.map(n=>[items[4].id,items[5].id].includes(n.id)?{...n,parentId:"other"}:n),cat("other","Other collection")]};
 assert.equal((await previewProgressiveClassification(competing,"owner","en")).groups.length,0);
 // Duplicate identities cannot act as two independent examples.
 const duplicate={...base,nodes:base.nodes.map(n=>n.id===items[1].id?{...n,props:items[0].props}:n)};
 assert.equal((await previewProgressiveClassification(duplicate,"owner","en")).groups.length,0);
});

test("progressive classification grows a nested topic only when multiple new links share it",async()=>{
 const {previewProgressiveClassification,confirmProgressiveClassification}=await import("../src/domain/external-sources/progressive-classification.ts");
 const cat=(id,name,parentId=null)=>({id,name,parentId,kind:"category",order:0,color:"#789abc",description:"",image:"",props:[]});
 const bundle=externalLinkPackage(extractExternalLinks("Python loops | https://example.test/1\nPython classes | https://example.test/2\nJava basics | https://example.test/3"),"en");
 const items=bundle.data.nodes.map(n=>({...n,parentId:"unknown"}));
 const base={id:"external-source-"+ "d".repeat(64),owner:"owner",type:"content",visibility:"private",pending:0,version:1,propertyDefinitions:bundle.data.propertyDefinitions,nodes:[cat("unknown","Unclassified"),cat("programming","Programming"),...items]};
 const preview=await previewProgressiveClassification(base,"owner","en");
 const nested=preview.groups.find(g=>g.category);
 assert.equal(nested.category.name,"Python");assert.equal(nested.category.parentId,"programming");
 assert.equal(nested.moves.length,2);
 assert.equal(preview.groups.find(g=>!g.category).moves[0].parentId,"programming");
 const result=await confirmProgressiveClassification(base,"owner",preview);
 assert.equal(result.find(n=>n.id===items[0].id).parentId,nested.category.id);
 assert.equal(result.find(n=>n.id===items[2].id).parentId,"programming");
 assert.deepEqual(result.find(n=>n.id==="programming"),base.nodes[1]);
 const one={...base,nodes:base.nodes.filter(n=>n.id!==items[1].id)};
 const single=await previewProgressiveClassification(one,"owner","en");
 assert.ok(single.groups.every(g=>!g.category));
 const existing={...base,nodes:[...base.nodes,cat("python","Python","programming")]};
 const reuse=await previewProgressiveClassification(existing,"owner","en");
 assert.ok(reuse.groups.every(g=>!g.category));
 assert.equal(reuse.groups.flatMap(g=>g.moves).filter(m=>m.parentId==="python").length,2);
});
