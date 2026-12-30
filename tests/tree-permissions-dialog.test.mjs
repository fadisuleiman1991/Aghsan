import { mockMenuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
import {registerHooks} from "node:module";
import {readFileSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import ts from "typescript";
import React from "react";
import {act,create} from "react-test-renderer";
import test from "node:test";
import assert from "node:assert/strict";
registerHooks({resolve(s,c,next){if(s.startsWith(".")&&!/\.[a-z]+$/i.test(s)){for(const ext of [".tsx",".ts"]){const u=new URL(s+ext,c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}}return next(s,c)},load(url,c,next){if(url.startsWith("file:")&&/\.tsx?$/.test(url)&&!url.includes("node_modules")){const file=fileURLToPath(url);return {format:"module",source:ts.transpileModule(readFileSync(file,"utf8"),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true}}return next(url,c)}});
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { default: TreePermissionsDialog } = await import("../src/features/collaboration/components/TreePermissionsDialog.tsx");
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
const { treeAccessMessage } = await import("../src/features/collaboration/collaboration-ui-model.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const { translateText } = await import("../src/shared/i18n/i18n.ts");
const promptWrap = await makePromptWrapper();

test("tree permissions directs owner to permission groups, never individual grant editing", async () => {
 const original=globalThis.fetch;
 try {
  for(const language of ["ar","en","de"]){
   const t=message=>translateText(message,language);
   const actions=[];let ui;
   globalThis.fetch=async(path,options)=>{assert.notEqual(options.method,"PUT");return new Response(JSON.stringify({access:"owner",grants:[{userId:"guest",name:"Guest",role:"read"}],emailGrants:[{email:"private@example.test",role:"edit"}],proposals:[]}));};
   const child=React.createElement(WorkspaceContext.Provider,{value:{
    tree:{id:"tree-probe",visibility:"private"},user:{id:"owner"},language,$tr:t,openChildModal:(name)=>actions.push(name)
   }},React.createElement(TreePermissionsDialog,{onPermissions:()=>actions.push("asset:permissions")}));
   await act(async()=>{ui=create(promptWrap(child,{confirmAction:async()=>true}));});
   assert.equal(ui.root.findAllByType(FieldMenu).length,0);
   assert.equal(ui.root.findAllByType("form").length,0);
   assert.doesNotMatch(JSON.stringify(ui.toJSON()),/private@example.test/);
   assert.ok(ui.root.findByProps({"data-focus-group":"collab-proposals"}));
   const button=ui.root.findAllByType("button")[0];await act(async()=>button.props.onClick());
   assert.deepEqual(actions,["asset:permissions"]);
   await act(async()=>ui.unmount());
   const publicContext={tree:{id:"tree-probe",visibility:"public"},user:{id:"owner"},language,$tr:t,openChildModal(){}};
   const publicChild=React.createElement(WorkspaceContext.Provider,{value:publicContext},React.createElement(TreePermissionsDialog,{onPermissions:()=>{}}));
   await act(async()=>{ui=create(promptWrap(publicChild,{confirmAction:async()=>true}));});
   // The workspace dialog header now merges public-tree information with
   // contextual help. No separate button or explanatory body text remains.
   assert.equal(ui.root.findAllByProps({className:"icon-button transfer-info-button"}).length,0);
   assert.equal(ui.root.findAllByType("p").some(p=>p.props.children===t(messages.collaborationPublic)),false);
   await act(async()=>ui.unmount());
  }
 } finally {globalThis.fetch=original;}
});

test("permission asset refresh preserves the current hierarchy and uses a single authorized request",async()=>{
 const {usePermissionAssetTree}=await import("../src/features/collaboration/usePermissionAssetTree.ts");
 const original=globalThis.fetch,requests=[];let respond,ui,latest;
 globalThis.fetch=async(path)=>{requests.push(String(path));return new Promise(resolve=>{respond=resolve;});};
 const snapshot=(id,name)=>({folders:[],groups:[{id,name,own:1,folderId:null}],details:[{group:{id,name,own:1,folderId:null},trees:[]}]});
 function Harness({enabled,userId}){latest=usePermissionAssetTree(enabled,userId,"Owner",x=>x);return null;}
 const deliver=async value=>act(async()=>{respond(new Response(JSON.stringify(value)));});
 try{
   await act(async()=>{ui=create(React.createElement(Harness,{enabled:true,userId:"one"}));});
   assert.deepEqual(requests,["/api/permission-groups?collection=asset"]);
   await deliver(snapshot("g","Before"));assert.equal(latest.tree.nodes[0].name,"Before");
   await act(async()=>latest.refresh());assert.equal(latest.tree.nodes[0].name,"Before");assert.equal(latest.refreshing,true);
   assert.equal(requests.length,2);
   await deliver(snapshot("g","After"));assert.equal(latest.tree.nodes[0].name,"After");assert.equal(latest.refreshing,false);
   await act(async()=>ui.update(React.createElement(Harness,{enabled:false,userId:"one"})));
   await act(async()=>ui.update(React.createElement(Harness,{enabled:true,userId:"one"})));
   assert.equal(latest.tree.nodes[0].name,"After","opening the same asset retains the previous hierarchy while refreshing");
   await act(async()=>ui.update(React.createElement(Harness,{enabled:true,userId:"two"})));
   assert.equal(latest.tree.nodes.length,0,"no data crosses accounts");
   await deliver(snapshot("g2","Other account"));assert.equal(latest.tree.nodes[0].name,"Other account");
 }finally{if(ui)await act(async()=>ui.unmount());globalThis.fetch=original;}
});
test("permissions asset maps folders groups and per-group tree occurrences without exposing member data",async()=>{
 const {projectPermissionAssetTree,permissionFolderId,permissionGroupId}=await import("../src/features/collaboration/permission-asset-tree.ts");
 const {canOpenSystemTree}=await import("../src/features/app-management/system-tree-options.ts");
 const groups=[{id:"g1",name:"Mine",folderId:"f1",own:1,ownerName:"Owner",memberCount:2},{id:"g2",name:"Incoming",folderId:"f1",own:0,ownerName:"Other owner",memberCount:99}];
 const index={folders:[{id:"f1",name:"Folder",parentId:null}],groups};
 const {tree,targets,ownedGroups}=projectPermissionAssetTree(index,groups.map((group,i)=>({group,trees:[{treeId:"tree1",name:i===0?"Visible":null,scopeMode:"scoped"}]})),m=>m);
 assert.equal(tree.id,"system-permissions");
 assert.equal(tree.type,"stem");
 assert.equal(tree.nodes.length,5);
 assert.deepEqual(tree.nodeLevels.map(x=>x.label),[messages.folder,messages.permissionAssetGroupLevel,messages.tree2]);
 assert.equal(tree.nodes.find(n=>n.id===permissionGroupId("g1")).levelId,"permission-group");
 assert.deepEqual([...ownedGroups],["g1"]);
 const {permissionAssetChildKinds,permissionAssetAddCommand,permissionAssetCanManage}=await import("../src/features/collaboration/permission-asset-operations.ts");
 assert.deepEqual(permissionAssetChildKinds(undefined,ownedGroups),["folder","group"]);
 const folder=targets.get(permissionFolderId("f1")), own=targets.get(permissionGroupId("g1")), incomingGroup=targets.get(permissionGroupId("g2"));
 assert.deepEqual(permissionAssetChildKinds(folder,ownedGroups),["folder","group"]);
 assert.deepEqual(permissionAssetChildKinds(own,ownedGroups),["tree"]);
 assert.deepEqual(permissionAssetChildKinds(incomingGroup,ownedGroups),[]);
 assert.deepEqual(permissionAssetAddCommand("folder",folder," Sub ","",ownedGroups),{action:"createFolder",name:"Sub",parentId:"f1"});
 assert.deepEqual(permissionAssetAddCommand("group",folder," Team ","",ownedGroups),{action:"createGroup",name:"Team",folderId:"f1"});
 assert.deepEqual(permissionAssetAddCommand("tree",own,"","tree2",ownedGroups),{action:"attachTree",groupId:"g1",treeId:"tree2"});
 assert.equal(permissionAssetAddCommand("tree",incomingGroup,"","tree2",ownedGroups),null);
 assert.equal(permissionAssetCanManage(incomingGroup,ownedGroups),false);
 assert.equal(tree.nodes.find(n=>n.id===permissionGroupId("g1")).parentId,permissionFolderId("f1"));
 assert.equal(tree.nodes.find(n=>n.id===permissionGroupId("g2")).parentId,null);
 const placed=projectPermissionAssetTree({...index,groups:groups.map(g=>g.id==="g2"?{...g,placementFolderId:"f1"}:g)},[],m=>m).tree;
 assert.equal(placed.nodes.find(n=>n.id===permissionGroupId("g2")).parentId,permissionFolderId("f1"));
 const incoming=tree.nodes.find(n=>n.id===permissionGroupId("g2"));
 assert.equal(incoming.props.find(p=>p.id==="permission-users"),undefined);
 assert.equal(incoming.props.find(p=>p.id==="permission-owner").value,"Other owner");
 const leaves=tree.nodes.filter(n=>n.kind==="item");
 assert.equal(new Set(leaves.map(n=>n.id)).size,2);
 assert.equal(leaves[1].name,messages.permissionOperationProtectedTree);
 assert.equal(leaves[1].props.length,0);
 assert.deepEqual(targets.get(leaves[0].id),{kind:"tree",groupId:"g1",treeId:"tree1"});
 assert.equal(canOpenSystemTree("permissions",false,false),false);
 assert.equal(canOpenSystemTree("permissions",false,true),true);
});

test("permission asset add and node operation forms use level constraints and owner-only commands",async()=>{
 const {projectPermissionAssetTree,permissionGroupId,permissionFolderId}=await import("../src/features/collaboration/permission-asset-tree.ts");
 const {default:Operations}=await import("../src/features/collaboration/components/PermissionAssetOperations.tsx");
 const h=React.createElement, original=globalThis.fetch, calls=[], events=[];
 const groups=[{id:"g",name:"Mine",folderId:"f",own:1},{id:"foreign",name:"Other",folderId:null,own:0}];
 const {tree,targets,ownedGroups}=projectPermissionAssetTree({folders:[{id:"f",name:"Folder",parentId:null}],groups},groups.map(group=>({group,trees:[]})),m=>m);
 const context={user:{id:"owner"},trees:[{id:"owned",name:"Owned",owner:"owner",folder:null},{id:"other",name:"Other tree",owner:"someone",folder:null}],folders:[],workspace:async()=>{},$tr:x=>x};
 const show=(mode,id)=>promptWrap(h(WorkspaceContext.Provider,{value:context},h(Operations,{key:mode+":"+id,dialog:{mode,id},asset:tree,targets,ownedGroups,onChange:d=>events.push(d),onClose:()=>events.push("close"),onRefresh:()=>events.push("refresh"),onDetail:()=>{},onDepth:()=>{},onAdvanced:x=>events.push(x)})),{confirmAction:async()=>true});
 globalThis.fetch=async(path,options)=>{assert.equal(path,"/api/permission-groups");calls.push(JSON.parse(options.body));return new Response(JSON.stringify({ok:true,id:"created"}));};
 let ui;
 try{
  await act(async()=>{ui=create(show("add",permissionFolderId("f")));});
  const fields=ui.root.findAllByType(FieldMenu);
  assert.equal(fields.length,1);
  assert.deepEqual(optionsOf(fields[0]),["folder","group"]);
  await act(async()=>fields[0].props.onValueChange("group"));
  await act(async()=>ui.root.findAllByType("input").find(x=>x.props.required).props.onChange({target:{value:"New team"}}));
  const clickSave=async()=>act(async()=>{const save=ui.root.findAllByType("button").find(b=>b.props.children===messages.save);assert(save&&!save.props.disabled);await save.props.onClick();});
  await clickSave();
  assert.deepEqual(calls[0],{action:"createGroup",name:"New team",folderId:"f"});
  await act(async()=>ui.update(show("add",permissionGroupId("g"))));
  const pickers=ui.root.findAllByType(FieldMenu);
  assert.deepEqual(optionsOf(pickers[0]),["tree"]);
  assert.deepEqual(optionsOf(pickers[1]),["","owned"]);
  await act(async()=>pickers[1].props.onValueChange("owned"));
  await clickSave();
  assert.deepEqual(calls[1],{action:"attachTree",groupId:"g",treeId:"owned"});
  assert(events.some(x=>x?.kind==="tree"&&x.treeId==="owned"));
  await act(async()=>ui.update(show("node",permissionGroupId("foreign"))));
  const visible=JSON.stringify(ui.toJSON());
  for(const name of [messages.permissionGroupUsers,messages.permissionGroupDelete,messages.addBranch])assert(!visible.includes(name));
  assert(visible.includes(messages.permissionGroupMoveIncoming));assert(visible.includes(messages.permissionGroupLeave));
  const leave=ui.root.findAllByType("button").find(b=>Array.isArray(b.props.children)&&b.props.children.includes(messages.permissionGroupLeave));
  await act(async()=>leave.props.onClick());
  assert.deepEqual(calls[2],{action:"leaveGroup",groupId:"foreign"});
  await act(async()=>ui.update(show("move",permissionGroupId("foreign"))));
  const mover=ui.root.findByType(FieldMenu);
  assert.deepEqual(optionsOf(mover),["","f"]);
  await act(async()=>mover.props.onValueChange("f"));
  await clickSave();
  assert.deepEqual(calls[3],{action:"moveIncomingGroup",groupId:"foreign",folderId:"f"});
  await act(async()=>ui.update(show("tree",null)));
  assert(!JSON.stringify(ui.toJSON()).includes(messages.permissionGroupRefresh));
 }finally{if(ui)await act(async()=>ui.unmount());globalThis.fetch=original;}
});

test("permission tree indent and outdent use only legal viewer-local folder moves",async()=>{
 const {projectPermissionAssetTree,permissionGroupId,permissionFolderId}=await import("../src/features/collaboration/permission-asset-tree.ts");
 const {permissionAssetMoveCommand}=await import("../src/features/collaboration/permission-asset-operations.ts");
 const folders=[{id:"f",name:"Parent",parentId:null},{id:"nest",name:"Nested",parentId:"f"},{id:"root2",name:"Second",parentId:null}];
 const groups=[{id:"g",name:"Mine",own:1,folderId:"f"},{id:"incoming",name:"Incoming",own:0,folderId:"foreign",placementFolderId:"nest"},{id:"last",name:"Another",own:0,folderId:null}];
 const {tree,targets,ownedGroups}=projectPermissionAssetTree({folders,groups},groups.map(group=>({group,trees:[{treeId:"some-tree",name:"Allowed"}]})),m=>m);
 const move=(id,direction,selected=new Set())=>permissionAssetMoveCommand(tree,targets,ownedGroups,selected,id,direction)?.command??null;
 const f=permissionFolderId("f"),nested=permissionFolderId("nest"),second=permissionFolderId("root2"),own=permissionGroupId("g"),incoming=permissionGroupId("incoming"),last=permissionGroupId("last");
 assert.deepEqual(move(second,"indent"),{action:"updateFolder",folderId:"root2",name:"Second",parentId:"f"});
 assert.deepEqual(move(nested,"outdent"),{action:"updateFolder",folderId:"nest",name:"Nested",parentId:null});
 assert.deepEqual(move(own,"indent"),{action:"updateGroup",groupId:"g",name:"Mine",folderId:"nest"});
 assert.deepEqual(move(own,"outdent"),{action:"updateGroup",groupId:"g",name:"Mine",folderId:null});
 assert.deepEqual(move(incoming,"outdent"),{action:"moveIncomingGroup",groupId:"incoming",folderId:"f"});
 assert.deepEqual(move(last,"indent"),{action:"moveIncomingGroup",groupId:"last",folderId:"root2"});
 assert.equal(move(f,"indent"),null);assert.equal(move(f,"outdent"),null);
 assert.equal(move(second,"outdent"),null);
 const leaf=tree.nodes.find(n=>n.parentId===incoming).id;
 assert.equal(move(leaf,"outdent"),null);assert.equal(move(leaf,"indent"),null);
 assert.deepEqual(move(incoming,"outdent",new Set([incoming,leaf])),{action:"moveIncomingGroup",groupId:"incoming",folderId:"f"});
 assert.equal(move(incoming,"outdent",new Set([incoming,own])),null);
 assert.equal(move(incoming,"outdent",new Set([nested,incoming,leaf])),null);
 assert.deepEqual(move(own,"outdent",new Set([incoming])),{action:"updateGroup",groupId:"g",name:"Mine",folderId:null});
});
