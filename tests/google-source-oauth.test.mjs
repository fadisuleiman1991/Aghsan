import test from "node:test";
import assert from "node:assert/strict";
import {parseGoogleConfiguration,normalizeGoogleSources,googleSourceScopes,googleScopes,makeGooglePkce,googleAuthorizeUrl,sealGoogleSecret,openGoogleSecret,exchangeGoogleCode,getGooglePage} from "../src/infrastructure/external-sources/google-oauth.ts";
const config=parseGoogleConfiguration({GOOGLE_OAUTH_CLIENT_ID:"test.apps.googleusercontent.com",GOOGLE_OAUTH_CLIENT_SECRET:"test-only",GOOGLE_OAUTH_ENCRYPTION_KEY:"ab".repeat(32),GOOGLE_OAUTH_REDIRECT_URI:"https://site.test/api/google-sources/callback",GOOGLE_OAUTH_TEST_EMAIL:"owner@example.org"});
test("Google source connection is disabled without complete configuration and uses restricted scopes with PKCE",async()=>{
 assert.ok(config);assert.equal(parseGoogleConfiguration({}),undefined);
 assert.throws(()=>normalizeGoogleSources(["drive","drive"]));
 assert.throws(()=>normalizeGoogleSources(["write"]));
 const scope=googleSourceScopes(normalizeGoogleSources(["drive","youtube"]));
 assert.ok(scope.includes(googleScopes.drive)&&scope.includes(googleScopes.youtube));
 const pkce=await makeGooglePkce();
 assert.match(pkce.verifier,/^[\w-]{64}$/);assert.notEqual(pkce.challenge,pkce.verifier);
 const url=new URL(googleAuthorizeUrl(config,"test-state",pkce.challenge,scope));
 assert.equal(url.origin,"https://accounts.google.com");assert.equal(url.searchParams.get("code_challenge_method"),"S256");assert.equal(url.searchParams.get("state"),"test-state");assert.equal(url.searchParams.get("scope"),scope);
});
test("Google refresh tokens are encrypted and bound to the owner and purpose",async()=>{
 const token=await sealGoogleSecret(config,"owner","refresh","test-token");
 assert.notEqual(token,await sealGoogleSecret(config,"owner","refresh","test-token"));
 assert.ok(!token.includes("test-token"));assert.equal(await openGoogleSecret(config,"owner","refresh",token),"test-token");
 await assert.rejects(openGoogleSecret(config,"different","refresh",token));
 await assert.rejects(openGoogleSecret(config,"owner","verifier",token));
});
test("Google OAuth rejects and revokes an unexpected scope grant",async()=>{
 const urls=[];
 const mock=async(u,opts)=>{
  urls.push(u);assert.equal(opts.redirect,"error");
  return u.endsWith("/token")?Response.json({access_token:"test-access",token_type:"Bearer",refresh_token:"test-refresh",scope:"unexpected"}):new Response("",{status:200});
 };
 await assert.rejects(exchangeGoogleCode(config,"code","verifier",googleScopes.drive,mock),/scope_mismatch/);
 assert.deepEqual(urls,["https://oauth2.googleapis.com/token","https://oauth2.googleapis.com/revoke"]);
});
test("Google read-only previews fetch only whitelisted metadata and preserve folder relationships",async()=>{
 const request=async(u,opts)=>{
  const url=new URL(u);assert.equal(url.hostname,"www.googleapis.com");assert.equal(opts.redirect,"error");assert.equal(opts.headers.Authorization,"Bearer test-only");
  if(url.pathname.includes("/youtube/")){
   assert.equal(url.searchParams.get("myRating"),"like");assert.equal(url.searchParams.get("maxResults"),"50");
   return Response.json({items:[{id:"abcdefghijk",snippet:{title:"Example",channelTitle:"Example author"}},{id:"bad",snippet:{title:"Bad"}}],nextPageToken:"next"});
  }
  assert.equal(url.searchParams.get("q"),"trashed = false");assert.ok(!url.searchParams.get("fields").includes("content"));
  return Response.json({files:[{id:"folder",name:"Folder",mimeType:"application/vnd.google-apps.folder"},{id:"file",name:"File",parents:["folder"],mimeType:"application/pdf"}]});
 };
 const yt=await getGooglePage("youtube","test-only",undefined,request);
 assert.equal(yt.items.length,1);assert.equal(yt.nextPageToken,"next");assert.equal(yt.items[0].url,"https://www.youtube.com/watch?v=abcdefghijk");
 const drive=await getGooglePage("drive","test-only",undefined,request);
 assert.equal(drive.items[0].folder,true);assert.equal(drive.items[1].parentId,"folder");assert.equal(drive.items[1].url,"https://drive.google.com/open?id=file");
});

test("Google selected import is positive-only with exact URLs and a known folder path",async()=>{
 const {googleSelectedLinks}=await import('../src/infrastructure/external-sources/google-snapshot.ts');
 const yt=[{id:'abcdefghijk',name:'A video',url:'https://www.youtube.com/watch?v=abcdefghijk',subtitle:'A channel'},{id:'zzzzzzzzzzz',name:'Another',url:'https://www.youtube.com/watch?v=zzzzzzzzzzz'}];
 const video=googleSelectedLinks('youtube',yt,new Set(['abcdefghijk']));
 assert.deepEqual(video.map(v=>[v.source,v.url,v.title,v.author]),[['YouTube',yt[0].url,'A video','A channel']]);
 assert.throws(()=>googleSelectedLinks('youtube',yt,new Set(['absent'])));
 assert.throws(()=>googleSelectedLinks('youtube',[{...yt[0],url:'https://other.invalid/video'}],new Set(['abcdefghijk'])));
 assert.throws(()=>googleSelectedLinks('youtube',yt,new Set()));
 assert.throws(()=>googleSelectedLinks('youtube',yt,new Set(Array.from({length:101},(_,i)=>String(i)))));
 const folder=(id,name,parentId)=>({id,name,parentId,folder:true,url:'https://drive.google.com/drive/folders/'+id});
 const file=(id,name,parentId)=>({id,name,parentId,url:'https://drive.google.com/open?id='+id});
 const drive=[folder('outer','Projects','unseen'),folder('inner','2026','outer'),file('doc1','Report','inner'),file('doc2','Report','missing'),folder('a','CycleA','b'),folder('b','CycleB','a'),file('cyclic','Invalid ancestry','a')];
 const links=googleSelectedLinks('drive',drive,new Set(['doc1','doc2','cyclic']));
 assert.deepEqual(links.map(l=>[l.source,l.title,l.url,l.folderPath]),[
  ['Google Drive','Report',drive[2].url,'Projects › 2026'],['Google Drive','Report',drive[3].url,undefined],['Google Drive','Invalid ancestry',drive[6].url,undefined]
 ]);
 assert.throws(()=>googleSelectedLinks('drive',[...drive,drive[0]],new Set(['doc1'])));
});

test("Google sources dialog requires explicit row selection before local import preview",async()=>{
 const React=(await import('react')).default;
 const {act,create}=await import('react-test-renderer');
 const {mockMenuDocument}=await import('./helpers/ui-controls.mjs');
 const {WorkspaceContext}=await import('../src/workspace/context.tsx');
 const {default:GoogleSourcesDialog}=await import('../src/features/external-sources/components/GoogleSourcesDialog.tsx');
 const {catalog}=await import('../src/shared/i18n/translations.ts');
 const original=globalThis.fetch;
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;mockMenuDocument();
 const items=[{id:'p',name:'Folder',url:'https://drive.google.com/drive/folders/p',folder:true},{id:'f',name:'File',url:'https://drive.google.com/open?id=f',parentId:'p'},{id:'g',name:'Second file',url:'https://drive.google.com/open?id=g'}];
 try{
  for(const lang of ['ar','en','de']){
   let ui;const reads=[],previews=[];
   const tr=text=>Object.values(catalog).find(v=>v.ar===text)?.[lang]??text;
   globalThis.fetch=async(path,options)=>{
    assert.equal(path,'/api/google-sources');
    if(options.method==='GET')return Response.json({configured:true,connected:true,sources:['drive'],pending:false});
    const request=JSON.parse(options.body);reads.push(request);assert.deepEqual(request,{action:'read',source:'drive'});
    return Response.json({items});
   };
   const h=React.createElement;
   const value={user:{id:'owner',role:'admin',must_change:0},modal:'googleSources',$tr:tr,busy:false,folders:[],importFlow:{async previewPreparedSourceLinks(links,folderId,stillActive){previews.push({links,folderId});assert.equal(stillActive(),true);}}};
   await act(async()=>{ui=create(h(WorkspaceContext.Provider,{value},h(GoogleSourcesDialog)));});
   const button=label=>ui.root.findAllByType('button').find(b=>b.children.includes(label));
   const preview=()=>button(catalog.googleSourceImportPreview[lang]);
   const row=name=>ui.root.findAllByType('input').find(i=>i.props['aria-label']===name);
   assert.equal(reads.length,1);assert.equal(previews.length,0);assert.equal(preview().props.disabled,true);assert.equal(row('File').props.checked,false);
   await act(async()=>row('File').props.onChange({target:{checked:true}}));
   assert.equal(preview().props.disabled,false);assert.equal(previews.length,0);
   await act(async()=>preview().props.onClick());
   assert.equal(previews.length,1);assert.equal(previews[0].links.length,1);assert.deepEqual(previews[0].links.map(l=>[l.source,l.title,l.url,l.folderPath]),[['Google Drive','File',items[1].url,'Folder']]);
   assert.equal(reads.length,1);
   await act(async()=>button(catalog.googleSourceRefresh[lang]).props.onClick());
   assert.equal(reads.length,2);assert.equal(preview().props.disabled,true);assert.equal(row('File').props.checked,false);
   await act(async()=>ui.unmount());
  }
 } finally {globalThis.fetch=original;}
});

test("Prepared Google links use the shared preview and confirmation flow with private-only local imports",async()=>{
 const React=(await import('react')).default;
 const {act,create}=await import('react-test-renderer');
 const {TransientSettings}=await import('../src/features/preferences/settings-store.tsx');
 const {useImportWorkflow}=await import('../src/features/import/useImportWorkflow.ts');
 const {googleSelectedLinks}=await import('../src/infrastructure/external-sources/google-snapshot.ts');
 const original=globalThis.fetch;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const calls=[],dialogs=[],errors=[],opens=[];let flow,ui;
 const links=googleSelectedLinks('youtube',[{id:'abcdefghijk',name:'Private liked video',url:'https://www.youtube.com/watch?v=abcdefghijk'}],new Set(['abcdefghijk']));
 const preview={token:'preview-token',folderName:'External Links',groups:[{source:'YouTube',id:'source-tree',existing:false,added:1,skipped:0,paths:['Private liked video']}]};
 globalThis.fetch=async(path,options)=>{
  assert.equal(path,'/api/external-source-library');const body=JSON.parse(options.body);calls.push(body);
  assert.equal(body.classify,false);assert.equal(body.privateOnly,true);assert.equal(body.folderId,'owner-folder');assert.equal(body.links[0].url,links[0].url);
  if(body.action==='commit')assert.equal(body.token,'preview-token');else assert.equal(body.action,'preview');
  return Response.json(preview);
 };
 function Probe(){flow=useImportWorkflow({tree:null,scope:null,definitions:[],owned:true,dirty:false,busy:false,language:'en',newTreeType:'content',isCurrentTree:()=>false,protect:()=>true,
    run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},requestLeave:fn=>void fn(),openImportDialog:name=>dialogs.push(name),closeImportDialog:()=>dialogs.push('closed'),
    applyInsertion:()=>{assert.fail('wrong import branch')},refreshLibrary:async()=>{},openImportedTree:async(id)=>{opens.push(id)},refreshManagement:async()=>{},setNotice(){}});return null;}
 try{
  await act(async()=>{ui=create(React.createElement(TransientSettings,{owner:'owner'},React.createElement(Probe)))});
  await act(async()=>flow.previewPreparedSourceLinks(links,'owner-folder',()=>false));assert.equal(calls.length,0);
  await act(async()=>flow.previewPreparedSourceLinks(links,'owner-folder'));
  assert.deepEqual(calls.map(c=>c.action),['preview']);assert.deepEqual(flow.sourceLibraryPreview,preview);assert.deepEqual(dialogs,['importPreview']);assert.equal(opens.length,0);
  await act(async()=>flow.confirmSourceLibraryImport());
  assert.deepEqual(calls.map(c=>c.action),['preview','commit']);assert.equal(flow.sourceLibraryPreview,null);assert.deepEqual(opens,['source-tree']);assert.deepEqual(dialogs,['importPreview','closed']);assert.equal(errors.length,0);
 }finally{if(ui)await act(async()=>ui.unmount());globalThis.fetch=original;}
});
