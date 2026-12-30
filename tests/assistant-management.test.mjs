import {registerHooks} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {act,create} from "react-test-renderer";
registerHooks({resolve(s,c,next){if(s==="cloudflare:workers")return{url:"data:text/javascript,export const env=globalThis.__env",shortCircuit:true};return next(s,c)}});
const sqlite=new DatabaseSync(":memory:");for(const file of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort())sqlite.exec(readFileSync("drizzle/"+file,"utf8"));
// Unrelated route fixtures represent users who have already accepted the current conduct terms.
const {termsVersion:fixtureTermsVersion}=await import("../src/shared/accounts/moderation.ts");
sqlite.exec(`CREATE TRIGGER test_fixture_accept_terms AFTER INSERT ON users BEGIN INSERT OR IGNORE INTO accepted_terms(user_id,version,accepted_at) VALUES (NEW.id,'${fixtureTermsVersion}',0); END`);
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async run(){if(/^SELECT/i.test(this.sql))return{results:sqlite.prepare(this.sql).all(...this.args),success:true,meta:{changes:0}};const r=sqlite.prepare(this.sql).run(...this.args);return{success:true,meta:{changes:Number(r.changes)}}}async first(){return sqlite.prepare(this.sql).get(...this.args)||null}async all(){return{results:sqlite.prepare(this.sql).all(...this.args)}}}
const DB={prepare(sql){return new Statement(sql)},async batch(statements){sqlite.exec("BEGIN");try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec("COMMIT");return results}catch(e){sqlite.exec("ROLLBACK");throw e}}};
globalThis.__env={DB,ADMIN_EMAIL:"admin@example.test",ADMIN_PASSWORD_SALT:"test-salt",AUTH_PEPPER:"fake-test-only",OPENAI_API_KEY:"fake-key-never-used",OPENAI_TREE_EDIT_ENABLED:"1"};
const {hashPassword}=await import("../src/infrastructure/cloudflare/server.ts");
globalThis.__env.ADMIN_PASSWORD_HASH=await hashPassword("temporary-admin-test-password","test-salt");
const auth=await import("../app/api/auth/route.ts");
const trees=await import("../app/api/trees/route.ts");
const route=await import("../app/api/assistant/route.ts");
const {parseManagementRequest,resolveManagementAction,previewManagementAction,manageableTree,explicitNodeDeletion}=await import("../src/shared/assistant/management-plan.ts");
const m=(id,name,parentId=null,kind="category",props=[])=>({id,name,parentId,kind,props,color:"#123456",description:"",image:"",order:0});
const def={id:"price",name:"السعر",type:"number",options:[],children:[]};
const title={id:"title",name:"الوصف",type:"text",options:[],children:[],translatable:true};
const property=(d,value)=>({id:d.id,name:d.name,value,children:[]});
const root=m("root","Root"),child=m("child","Child","root","item",[property(def,"8"),property(title,"Hello")]);
const outside=m("outside","Outside",null,"item",[property(def,"1")]);
const tree={id:"owned",owner:"owner",type:"content",name:"Tree",visibility:"private",nodes:[root,child,outside],propertyDefinitions:[def,title],version:1};
const prepare=(tree,message,scope=null)=>previewManagementAction(tree,resolveManagementAction(tree,parseManagementRequest(message,scope)));
test("assistant management clears whole tree contents or branch descendants only with explicit scope and preserves definitions",()=>{
 const before=structuredClone(tree);
 for(const command of ["احذف كل شيء","please delete all of the nodes in the tree","lösche alle Knoten"]){
  const result=prepare(tree,command);assert.deepEqual(result.nodes,[]);assert.equal(result.preview.nodeCount,3);assert.equal(result.preview.valueCount,3);
  assert.deepEqual(result.propertyDefinitions,[def,title]);assert.deepEqual(tree,before);
 }
 assert.throws(()=>prepare(tree,"احذف كل شي","root"));
 const branch=prepare(tree,"احذف محتويات الفرع المحدد","root");assert.deepEqual(branch.nodes.map(n=>n.id),["root","outside"]);assert.equal(branch.preview.nodeCount,1);
 assert.equal(prepare({...tree,nodes:[]},"delete all nodes").preview.nodeCount,0);
 assert.equal(parseManagementRequest("do not delete all nodes",null),null);
 assert.equal(explicitNodeDeletion("do not delete any nodes"),false);
 assert.equal(manageableTree({...tree,id:"system-code"},"owner"),false);
 assert.equal(manageableTree(tree,"other"),false);
 assert.throws(()=>prepare({...tree,nodes:[...tree.nodes,{...m("alias","Alias",null,"item"),shortcutTo:"child"}]},"clear contents of the selected branch","root"));
});
test("assistant management uses ordinary schema deletion and safely clears values without corrupting unrelated data or dependencies",()=>{
 const before=structuredClone(tree);
 const removed=prepare(tree,"احذف خاصية السعر");
 assert.deepEqual(removed.propertyDefinitions,[title]);
 assert.equal(removed.preview.definitionCount,1);assert.equal(removed.preview.valueCount,2);
 assert.equal(removed.nodes.find(n=>n.id==="child").props.some(p=>p.id==="price"),false);
 assert.equal(removed.nodes.find(n=>n.id==="child").props.find(p=>p.id==="title").value,"Hello");
 const clear=prepare(tree,"clear values of property السعر","root");
 assert.deepEqual(clear.propertyDefinitions,[def,title]);assert.equal(clear.nodes.find(n=>n.id==="child").props.find(p=>p.id==="price")?.value??"","");
 assert.equal(clear.nodes.find(n=>n.id==="outside").props.find(p=>p.id==="price").value,"1");
 assert.throws(()=>prepare(tree,"delete property السعر","root"));
 assert.throws(()=>prepare({...tree,propertyDefinitions:[{...def,readOnly:true,defaultMode:"constant",defaultValue:"1"},title]},"delete property السعر"));
 assert.throws(()=>prepare({...tree,propertyDefinitions:[def,{...title,type:"number",defaultMode:"expression",defaultValue:"{{p:price}}"}]},"delete property السعر"));
 assert.throws(()=>prepare({...tree,propertyDefinitions:[{...def,required:true},title]},"clear values of property السعر","root"));
 assert.deepEqual(tree,before);
});
const base="https://test.example";
async function request(module,method,body,cookie="",query=""){const response=await module[method](new Request(base+"/api/test"+query,{method,headers:{"Content-Type":"application/json",Origin:base,...(cookie?{Cookie:cookie}:{})},body:method==="GET"?undefined:JSON.stringify(body)}));return {status:response.status,body:await response.json(),cookie:response.headers.get("set-cookie")?.split(";")[0]}}
test("assistant management server verifies ownership and intent, sends no provider request, and returns a read-only proposal",async()=>{
 const owner=(await request(auth,"POST",{action:"register",email:"owner@example.test",password:"owner-test-password"})).cookie;
 const foreign=(await request(auth,"POST",{action:"register",email:"other@example.test",password:"other-test-password"})).cookie;
 const result=await request(trees,"POST",{name:"Management",type:"content",nodes:tree.nodes,propertyDefinitions:tree.propertyDefinitions},owner);
 assert.equal(result.status,201,JSON.stringify(result.body));
 const id=result.body.id;const before=(await request(trees,"GET",null,owner,"?id="+id)).body;
 let calls=0;const real=globalThis.fetch;globalThis.fetch=async()=>{calls++;throw Error("provider call forbidden")};
 try{
  const cmd={treeId:id,mode:"management",scope:null,message:"احذف كل العقد",language:"ar"};
  assert.equal((await request(route,"POST",cmd,foreign)).status,403);
  assert.equal((await request(route,"POST",{...cmd,message:"maybe delete everything"},owner)).status,400);
  assert.equal((await request(route,"POST",{...cmd,nodes:[]},owner)).status,400);
  const p=await request(route,"POST",cmd,owner);assert.equal(p.status,200,JSON.stringify(p.body));
  assert.deepEqual(p.body.plan.management,{kind:"clearTree",scope:null});
  const schema=await request(route,"POST",{...cmd,message:"احذف خاصية السعر"},owner);assert.equal(schema.status,200,JSON.stringify(schema.body));
  assert.equal(schema.body.plan.management.kind,"deleteDefinitions");
  assert.deepEqual(schema.body.plan.management.definitionIds,["price"]);
  assert.equal(calls,0);
  assert.deepEqual((await request(trees,"GET",null,owner,"?id="+id)).body,before);
 }finally{globalThis.fetch=real}
});
test("assistant management preview permits large-tree clear without sending node data; cancel and stale confirmation never commit",async()=>{
 const {useWorkspaceAssistant}=await import("../src/features/assistant/useWorkspaceAssistant.ts");
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const huge={...tree,nodes:Array.from({length:321},(_,i)=>m("n"+i,"Node "+i,null,"item")),propertyDefinitions:[]};
 let hook,ui,calls=0,commits=0;const latest={current:huge};
 const real=globalThis.fetch;
 globalThis.fetch=async(path,opt)=>{calls++;assert.equal(path,"/api/assistant");
   const body=JSON.parse(opt.body);assert.deepEqual(Object.keys(body).sort(),["language","message","mode","scope","treeId"]);
   return Response.json({mode:"management",plan:{summary:"Deletion",operations:[],management:{kind:"clearTree",scope:null}}});
 };
 function Probe(){hook=useWorkspaceAssistant({tree:huge,owned:true,commit:nodes=>{commits++;assert.deepEqual(nodes,[]);return true;},scope:null,latestTree:latest,language:"en",modal:"chat",run:f=>f(),setNotice(){}});return null;}
 try{
  await act(()=>{ui=create(React.createElement(Probe))});await act(()=>hook.setChatMode("ai"));await act(()=>hook.setChatMessage("delete all nodes"));
  await act(()=>hook.chat());assert.equal(calls,1);assert.equal(commits,0);assert.equal(hook.chatManagementPreview.nodeCount,321);
  await act(()=>hook.cancelChatPlan());assert.equal(commits,0);
  await act(()=>hook.chat());latest.current={...huge,nodes:[...huge.nodes]};
  await assert.rejects(hook.confirmChatPlan());assert.equal(commits,0);
  latest.current=huge;await act(()=>hook.confirmChatPlan());assert.equal(commits,1);
 }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=real}
});
test("assistant destructive preview is explicit and localized with counts and separate confirmation",async()=>{
 const {default:ChatDialog}=await import("../src/features/assistant/components/ChatDialog.tsx");
 const {WorkspaceContext}=await import("../src/workspace/context.tsx");
 const {catalog,messages}=await import("../src/shared/i18n/translations.ts");
 const {mockMenuDocument}=await import("./helpers/ui-controls.mjs");
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;mockMenuDocument();
 for(const lang of ["ar","en","de"]){
  const t=value=>Object.values(catalog).find(v=>v.ar===value)?.[lang]??value;
  let ui,confirmed=0,cancelled=0;
  const props={modal:"chat",tree,$tr:t,scope:null,chatMode:"ai",setChatMode(){},capabilities:{aiEnabled:true},chatMessage:"delete all nodes",setChatMessage(){},busy:false,chat(){},chatConsent:false,setChatConsent(){},
    chatPlan:{summary:"Deletion",operations:[],management:{kind:"clearTree",scope:null}},chatPreview:true,
    chatManagementPreview:{kind:"clearTree",nodeCount:3,definitionCount:0,valueCount:3,paths:["Root","Outside"],more:0},confirmChatPlan(){confirmed++},cancelChatPlan(){cancelled++}};
  await act(()=>{ui=create(React.createElement(WorkspaceContext.Provider,{value:props},React.createElement(ChatDialog)))});
  const body=JSON.stringify(ui.toJSON());assert.ok(body.includes(t(messages.assistantManagementClearTree)));assert.ok(body.includes(t(messages.assistantManagementNodeCount)));
  assert.equal(confirmed,0);assert.equal(cancelled,0);
  const buttons=ui.root.findAllByType("button");
  const confirm=buttons.find(b=>b.props.className==="button danger");assert.ok(confirm);assert.equal(confirm.props.disabled,false);
  await act(()=>confirm.props.onClick());assert.equal(confirmed,1);
  await act(()=>ui.unmount());
 }
});
