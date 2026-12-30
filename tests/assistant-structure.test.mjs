import assert from "node:assert/strict";
import test from "node:test";
import { applyAssistantStructure } from "../src/domain/trees/assistant-structure.ts";
import { validateTreeCandidate } from "../src/domain/trees/validate-tree-candidate.ts";
import { messages as m } from "../src/shared/i18n/translations.ts";
const n=(id,parentId,kind='item',extra={})=>({id,parentId,kind,name:id,description:'',image:'',color:'#abcdef',props:[],order:0,...extra});
function fixture(extra={}){
 const raw={id:'owned',nodes:[n('root',null,'category'),n('a','root','item',{order:0,props:[{id:'p',name:'Memo',value:'keep this',children:[]}],description:'memo text',dataTranslations:[{source:'a',values:{de:'Aaa'}}]}),n('b','root','item',{order:1}),n('other',null,'category',{order:1}),n('private','other')],propertyDefinitions:[{id:'p',name:'Memo',type:'text',options:[],children:[]}],examPlan:{count:5},...extra};
 return {...raw,...validateTreeCandidate({nodes:raw.nodes,definitions:raw.propertyDefinitions,nodeLevels:raw.nodeLevels,relationTypes:raw.relationTypes})};
}
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}

test('Assistant structure creates renames assigns and removes levels with stable IDs and untouched data',()=>{
 const before=freeze(fixture()),snapshot=structuredClone(before);
 const plan=[{action:'levelAdd',id:'topic',label:'Topic',kind:'category'}, {action:'levelAdd',id:'detail',label:'Detail',kind:'item',localizedName:{source:'Detail',variants:{de:'Einzelheit'}}}, {action:'levelAssign',nodeId:'a',levelId:'detail'}, {action:'levelRename',id:'detail',label:'Detail row'}];
 const {candidate,impacts}=applyAssistantStructure(before,plan);
 assert.deepEqual(candidate.nodeLevels.map(l=>l.id),['category','topic','item','detail']);
 assert.equal(candidate.nodeLevels.at(-1).localizedName.variants.de,'Einzelheit');assert.equal(candidate.nodeLevels.at(-1).localizedName.source,'Detail row');
 assert.deepEqual(candidate.nodes.find(n=>n.id==='a'),{...snapshot.nodes.find(n=>n.id==='a'),levelId:'detail'});
 assert.deepEqual(candidate.nodes.find(n=>n.id==='private'),snapshot.nodes.find(n=>n.id==='private'));
 assert.deepEqual(candidate.examPlan,snapshot.examPlan);assert.deepEqual(before,snapshot);
 assert.deepEqual(impacts.at(-1).affectedNodeIds,['a']);
 const result=applyAssistantStructure(candidate,[{action:'levelAssign',nodeId:'a',levelId:'item'},{action:'levelDelete',id:'detail'},{action:'levelDelete',id:'topic'}]);
 assert.deepEqual(result.candidate.nodeLevels.map(l=>l.id),['category','item']);assert.deepEqual(result.candidate.nodes,snapshot.nodes);
});
test('Assistant structure rejects built-in level changes used levels property dependencies and unsafe assignments',()=>{
 const tree=fixture({nodeLevels:[{id:'category'},{id:'item'},{id:'detail',label:'Detail'}],nodes:[n('root',null,'category'),n('child','root','item',{levelId:'detail'}),n('grandchild','child','item',{levelId:'detail'})],propertyDefinitions:[{id:'p',name:'Memo',type:'text',options:[],children:[],levelIds:['detail']}]});
 for(const row of [{action:'levelDelete',id:'category'},{action:'levelRename',id:'item',label:'New'},{action:'levelDelete',id:'detail'},{action:'levelAssign',nodeId:'child',levelId:'category'},{action:'levelAssign',nodeId:'grandchild',levelId:'item'},{action:'levelAdd',id:'invalid',label:'Invalid',kind:'category',beforeId:null,localizedName:{source:'wrong',variants:{de:'x'}}}])assert.throws(()=>applyAssistantStructure(tree,[row]));
 assert.throws(()=>applyAssistantStructure(tree,[{action:'levelAssign',nodeId:'child',levelId:'item'},{action:'levelAssign',nodeId:'grandchild',levelId:'item'},{action:'levelDelete',id:'detail'}]),{message:m.invalidPropertyLevels});
 assert.throws(()=>applyAssistantStructure(tree,[{action:'levelAdd',id:'new',label:'Detail',kind:'item'}]),{message:m.duplicateNamedEntry});
 assert.throws(()=>applyAssistantStructure(tree,[{action:'levelAdd',id:'new',label:'New',kind:'item',beforeId:'category'}]),{message:m.invalidBaseOrder});
});
test('Assistant structure creates manages and clears typed parent relations and allowed lists explicitly',()=>{
 const tree=freeze(fixture()),snapshot=structuredClone(tree);
 const plan=[{action:'relationAdd',id:'belongs',label:'Belongs'},{action:'relationAdd',id:'uses',label:'Uses'}, {action:'allowedChildRelationsSet',nodeId:'root',relationTypeIds:['belongs']},{action:'allowedParentRelationsSet',nodeId:'a',relationTypeIds:['belongs']},{action:'parentRelationSet',nodeId:'a',relationTypeId:'belongs'},{action:'relationRename',id:'belongs',label:'Part of'}];
 const {candidate,impacts}=applyAssistantStructure(tree,plan);
 assert.deepEqual(candidate.relationTypes.map(r=>[r.id,r.label]),[['belongs','Part of'],['uses','Uses']]);
 assert.equal(candidate.nodes.find(n=>n.id==='a').relationTypeId,'belongs');assert.deepEqual(candidate.nodes.find(n=>n.id==='root').allowedChildRelationTypeIds,['belongs']);
 assert.deepEqual(impacts.at(-1).affectedNodeIds,['root','a']);assert.deepEqual(tree,snapshot);
 assert.throws(()=>applyAssistantStructure(candidate,[{action:'relationDelete',id:'belongs'}]),{message:m.invalidRelationType});
 const clear=applyAssistantStructure(candidate,[{action:'parentRelationSet',nodeId:'a',relationTypeId:null},{action:'allowedParentRelationsSet',nodeId:'a',relationTypeIds:null},{action:'allowedChildRelationsSet',nodeId:'root',relationTypeIds:[]},{action:'relationDelete',id:'belongs'},{action:'relationDelete',id:'uses'}]).candidate;
 assert.equal(clear.relationTypes,undefined);assert.equal(clear.nodes.find(n=>n.id==='a').relationTypeId,undefined);assert.equal(clear.nodes.find(n=>n.id==='a').allowedParentRelationTypeIds,undefined);assert.deepEqual(clear.nodes.find(n=>n.id==='root').allowedChildRelationTypeIds,[]);
 assert.deepEqual(clear.nodes.find(n=>n.id==='private'),snapshot.nodes.find(n=>n.id==='private'));
});
test('Assistant structure refuses invalid relationship constraints and cannot write outside the selected branch',()=>{
 const tree=fixture({relationTypes:[{id:'r',label:'Relation'},{id:'s',label:'Other'}]});
 for(const bad of [{action:'parentRelationSet',nodeId:'root',relationTypeId:'r'},{action:'parentRelationSet',nodeId:'a',relationTypeId:'missing'},{action:'allowedChildRelationsSet',nodeId:'root',relationTypeIds:['r','r']},{action:'allowedParentRelationsSet',nodeId:'a',relationTypeIds:['unknown']},{action:'parentRelationSet',nodeId:'private',relationTypeId:'r'},{action:'relationAdd',id:'extra',label:'Extra'},{action:'levelDelete',id:'item'}])assert.throws(()=>applyAssistantStructure(tree,[bad],'root'));
 assert.throws(()=>applyAssistantStructure(tree,[{action:'parentRelationSet',nodeId:'a',relationTypeId:'r'},{action:'allowedChildRelationsSet',nodeId:'root',relationTypeIds:['s']}]),{message:m.parentRejectsRelation});
 assert.throws(()=>applyAssistantStructure(tree,[{action:'parentRelationSet',nodeId:'a',relationTypeId:'r'},{action:'allowedParentRelationsSet',nodeId:'a',relationTypeIds:[]}]),{message:m.childRejectsRelation});
 const scoped=applyAssistantStructure(tree,[{action:'parentRelationSet',nodeId:'a',relationTypeId:'r'}],'root').candidate;
 assert.equal(scoped.nodes.find(n=>n.id==='a').relationTypeId,'r');assert.deepEqual(scoped.nodes.find(n=>n.id==='private'),tree.nodes.find(n=>n.id==='private'));
});
test('Assistant structure manages shortcut references without deleting or overwriting originals',()=>{
 const tree=freeze(fixture()),snapshot=structuredClone(tree);
 const created=applyAssistantStructure(tree,[{action:'shortcutAdd',id:'shortcut',targetId:'a',parentId:'root',name:'Reference'}],'root');
 assert.equal(created.candidate.nodes.find(n=>n.id==='shortcut').shortcutTo,'a');
 assert.deepEqual(created.candidate.nodes.find(n=>n.id==='a'),snapshot.nodes.find(n=>n.id==='a'));
 const renamed=applyAssistantStructure(created.candidate,[{action:'shortcutRetarget',nodeId:'shortcut',targetId:'b'}],'root');
 assert.equal(renamed.candidate.nodes.find(n=>n.id==='shortcut').shortcutTo,'b');assert.equal(renamed.impacts[0].before,'a');
 const deleted=applyAssistantStructure(renamed.candidate,[{action:'shortcutDelete',nodeId:'shortcut'}],'root');
 assert.deepEqual(deleted.candidate.nodes,snapshot.nodes);assert.deepEqual(tree,snapshot);
 assert.throws(()=>applyAssistantStructure(tree,[{action:'shortcutDelete',nodeId:'a'}]),{message:m.invalidNodeShortcut});
 for(const bad of [{action:'shortcutRetarget',nodeId:'a',targetId:'b'},{action:'shortcutRetarget',nodeId:'shortcut',targetId:'shortcut'},{action:'shortcutAdd',id:'new',parentId:'root',targetId:'shortcut'},{action:'shortcutAdd',id:'new',parentId:'shortcut',targetId:'a'},{action:'shortcutAdd',id:'new',parentId:'root',targetId:'private'},{action:'shortcutAdd',id:'a',parentId:'root',targetId:'b'},{action:'shortcutAdd',id:'new',parentId:null,targetId:'a'},{action:'shortcutAdd',id:'new',parentId:'root',targetId:'foreign/tree'},{action:'shortcutDelete',nodeId:'shortcut',targetId:'a'}])assert.throws(()=>applyAssistantStructure(created.candidate,[bad],'root'));
 assert.throws(()=>applyAssistantStructure(created.candidate,[{action:'shortcutDelete',nodeId:'shortcut'}],'shortcut'));
 assert.throws(()=>applyAssistantStructure(created.candidate,[{action:'shortcutDelete',nodeId:'shortcut'},{action:'shortcutAdd',id:'shortcut',parentId:'root',targetId:'a'}]));
});

test("Assistant structured provider aliases add edit and delete levels relations and shortcuts without exposing real IDs",async()=>{
 const {assistantContext}=await import("../src/shared/assistant/trial-context.ts");
 const {assistantStructureContext}=await import("../src/shared/assistant/structure-context.ts");
 const {requestTreeEditPlan,treeEditResult}=await import("../src/infrastructure/ai/tree-edit-plan.ts");
 const {applyAssistantPlan}=await import("../src/shared/assistant/property-plan.ts");
 const n=(id,name,parentId=null,kind="category")=>({id,name,parentId,kind,description:"Private description",props:[],image:"",order:0,color:"#123456"});
 const tree={id:"owned",owner:"owner",type:"content",nodes:[n("real-root","Root"),n("real-child","Child","real-root","item"),n("real-child2","Child 2","real-root","item")],propertyDefinitions:[]};
 const context=(tree,message)=>({message,language:"en",scope:null,nodes:assistantContext(tree.nodes,null),structure:assistantStructureContext(tree,null)});
 const blank={ar:null,en:null,de:null};
 const row=(action,fields)=>({action,id:null,nodeId:null,targetId:null,parentId:null,label:null,name:null,kind:null,beforeId:null,levelId:null,relationTypeId:null,relationTypeIds:null,color:null,variants:blank,...fields});
 const response=structureActions=>({summary:"Structure",operations:[],fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[],structureActions});
 const mock=(rows)=>async(url,opt)=>{
   const body=JSON.parse(opt.body),input=JSON.parse(body.input);
   assert.equal(url,"https://api.openai.com/v1/responses");
   assert.equal(input.structure.levels[0].id,"l0");assert.equal(input.structure.assignments[0].id,"n0");
   assert.ok(!body.input.includes("real-root")&&!body.input.includes("Private description"));
   assert.ok(body.text.format.schema.required.includes("structureActions"));
   return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(response(rows))}]}]});
 };
 const addRows=[row("levelAdd",{id:"newLevel1",label:"Section",kind:"category",variants:{ar:"قسم",en:"Section",de:"Abschnitt"}}),
  row("relationAdd",{id:"newRelation1",label:"Contains"}),
  row("shortcutAdd",{id:"new1",targetId:"n1",parentId:"n0",name:"Reference"})];
 const input=context(tree,"Add a level, relation and shortcut");
 const proposal=await requestTreeEditPlan("test-only",input,new AbortController().signal,mock(addRows));
 const original=structuredClone(tree),created=applyAssistantPlan(tree,proposal);
 assert.deepEqual(tree,original);assert.equal(created.nodeLevels.find(l=>l.label==="Section").localizedName.variants.de,"Abschnitt");
 assert.equal(created.relationTypes[0].label,"Contains");assert.equal(created.nodes.find(n=>n.name==="Reference").shortcutTo,"real-child");
 assert.equal(created.structureImpacts.length,3);
 const updated={...tree,...created};
 const renameInput=context(updated,"Rename a level and relation; change shortcut");
 const renameRows=[row("levelRename",{id:"l1",label:"Section renamed"}),row("relationRename",{id:"r0",label:"Includes"}),row("shortcutRetarget",{nodeId:"s0",targetId:"n2"})];
 const renamed=applyAssistantPlan(updated,treeEditResult(response(renameRows),renameInput));
 assert.equal(renamed.nodeLevels.some(l=>l.label==="Section renamed"),true);assert.equal(renamed.relationTypes[0].label,"Includes");assert.equal(renamed.nodes.find(n=>n.name==="Reference").shortcutTo,"real-child2");
 const deleteInput=context({...tree,...renamed},"Delete level, relation and shortcut");
 const deleted=applyAssistantPlan({...tree,...renamed},treeEditResult(response([row("levelDelete",{id:"l1"}),row("relationDelete",{id:"r0"}),row("shortcutDelete",{nodeId:"s0"})]),deleteInput));
 assert.equal(deleted.nodes.length,3);assert.equal(deleted.nodeLevels.length,2);assert.equal(deleted.relationTypes,undefined);
 assert.throws(()=>treeEditResult(response([row("levelAdd",{id:"malicious",label:"X",kind:"item"})]),input));
 assert.throws(()=>treeEditResult(response([row("shortcutAdd",{id:"new1",targetId:"outside",parentId:"n0"})]),input));
 assert.throws(()=>treeEditResult(response([row("levelDelete",{id:"l1"})]),renameInput),"no explicit delete intent");
 assert.throws(()=>treeEditResult(response([row("levelDelete",{id:"l0"})]),deleteInput),"protected level");
});
test("Assistant structure preview confirms one combined editor commit and rejects stale structural revision",async()=>{
 const React=await import("react");const {act,create}=await import("react-test-renderer");
 const {useWorkspaceAssistant}=await import("../src/features/assistant/useWorkspaceAssistant.ts");
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const tree={id:"owned",owner:"owner",type:"content",nodes:[],propertyDefinitions:[]};
 const latest={current:tree};let hook,ui,commits=0,calls=0;
 const actual=globalThis.fetch;
 globalThis.fetch=async(path,opt)=>{
   calls++;const body=JSON.parse(opt.body);assert.ok(body.structure);assert.deepEqual(body.structure.assignments,[]);
   return Response.json({mode:"ai",plan:{summary:"Changes",operations:[],structureActions:[
     {action:"levelAdd",id:"level-test",label:"Section",kind:"category"},
     {action:"relationAdd",id:"relation-test",label:"Contains"},
   ]}});
 };
 function Probe(){hook=useWorkspaceAssistant({tree,owned:true,scope:null,latestTree:latest,language:"en",modal:"chat",run:f=>f(),setNotice(){},
   commit:(nodes,defs,relations,levels)=>{commits++;assert.equal(nodes.length,0);assert.equal(relations[0].label,"Contains");assert.ok(levels.some(l=>l.label==="Section"));return true;}
 });return null;}
 try{
   await act(()=>{ui=create(React.createElement(Probe))});await act(()=>hook.setChatMode("ai"));await act(()=>hook.setChatMessage("Add level and relation"));
   await act(()=>hook.chat());assert.equal(calls,0);await act(()=>hook.setChatConsent(true));await act(()=>hook.chat());
   assert.equal(calls,1);assert.equal(commits,0);assert.equal(hook.chatStructureImpacts.length,2);
   await act(()=>hook.cancelChatPlan());assert.equal(commits,0);
   await act(()=>hook.setChatConsent(true));await act(()=>hook.chat());latest.current={...tree,nodeLevels:[{id:"category"},{id:"item"}]};
   await assert.rejects(hook.confirmChatPlan());assert.equal(commits,0);
   latest.current=tree;await act(()=>hook.confirmChatPlan());assert.equal(commits,1);
 }finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=actual}
});
test("Assistant creates typed URL properties using only request-local address aliases and preserves display labels",async()=>{
 const {assistantInput,assistantContext}=await import("../src/shared/assistant/trial-context.ts");
 const {assistantFields,applyAssistantPlan}=await import("../src/shared/assistant/property-plan.ts");
 const {requestTreeEditPlan,treeEditResult}=await import("../src/infrastructure/ai/tree-edit-plan.ts");
 const {readPropertyLink,validPropertyLink}=await import("../src/domain/properties/link-property-value.ts");
 const tree={id:"owned",nodes:[{id:"node",parentId:null,kind:"item",name:"Record",description:"",color:"#123456",image:"",order:0,props:[{id:"old-link",name:"Existing",value:"https://private.example/old?secret=old",children:[]}]}],
   propertyDefinitions:[{id:"old-link",name:"Existing",type:"link",options:[],children:[]}]};
 const url="https://example.test/path?token=private-value#section";
 const input=assistantInput({treeId:"owned",consent:true,language:"en",mode:"ai",scope:null,
   message:"Create a link property Website; set "+url+" with display label My site",nodes:assistantContext(tree.nodes,null),definitions:assistantFields(tree.propertyDefinitions)});
 assert.equal(input.suppliedLinks.suppliedUrl1,url);assert.ok(!input.message.includes(url));
 const blank={ar:null,en:null,de:null};
 const response={summary:"Create website",operations:[],fieldEdits:[],fields:[{id:"field1",name:"Website",type:"link",options:[],multiple:false,translatable:false,variants:blank}],
   fieldWrites:[{nodeId:"n0",propertyId:"field1",values:["suppliedUrl1 | My site"],variants:blank}],nodeVariants:[]};
 const result=await requestTreeEditPlan("test-only-key",input,new AbortController().signal,async(url,opt)=>{
   assert.equal(url,"https://api.openai.com/v1/responses");
   const body=JSON.parse(opt.body),payload=JSON.parse(body.input);
   assert.deepEqual(payload.suppliedUrlAliases,["suppliedUrl1"]);
   assert.ok(!body.input.includes("example.test")&&!body.input.includes("private-value")&&!body.input.includes("private.example"));
   return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(response)}]}]});
 });
 const before=structuredClone(tree),candidate=applyAssistantPlan(tree,result);
 const d=candidate.propertyDefinitions.find(p=>p.name==="Website"),p=candidate.nodes[0].props.find(p=>p.id===d.id);
 assert.equal(d.type,"link");assert.ok(validPropertyLink(p.value));assert.deepEqual(readPropertyLink(p.value),{url,label:"My site"});
 assert.deepEqual(tree,before);assert.equal(candidate.nodes[0].props.find(p=>p.id==="old-link").value,tree.nodes[0].props[0].value);
 for(const values of [["https://invented.example"],["suppliedUrl2"],["javascript:alert(1)"]])
   assert.throws(()=>treeEditResult({...response,fieldWrites:[{...response.fieldWrites[0],values}]},input));
 assert.throws(()=>treeEditResult({...response,fieldWrites:[{...response.fieldWrites[0],values:["suppliedUrl1"],variants:{...blank,en:"Translation"}}]},input));
 assert.throws(()=>assistantInput({treeId:"owned",consent:true,language:"en",mode:"ai",scope:null,message:"Link https://user:password@example.test",nodes:assistantContext(tree.nodes,null)}));
 const update=treeEditResult({...response,fields:[],fieldWrites:[{nodeId:"n0",propertyId:"p0",values:["suppliedUrl1 | Updated site"],variants:blank}]},input);
 const edited=applyAssistantPlan(tree,update);assert.deepEqual(readPropertyLink(edited.nodes[0].props[0].value),{url,label:"Updated site"});
 const {parseManagementRequest,resolveManagementAction,previewManagementAction}=await import("../src/shared/assistant/management-plan.ts");
 const owned={...tree,owner:"owner",type:"content",visibility:"private",name:"Links",version:1};const intent=parseManagementRequest("clear values of property Existing",null);
 const cleared=previewManagementAction(owned,resolveManagementAction(owned,intent));
 assert.equal(cleared.propertyDefinitions[0].type,"link");assert.equal(cleared.nodes[0].props.find(p=>p.id==="old-link")?.value??"","");
 assert.equal(tree.nodes[0].props[0].value,"https://private.example/old?secret=old");

});
test("Assistant edits existing property definitions using stable aliases and refuses type or option changes that lose existing values",async()=>{
 const {assistantInput,assistantContext}=await import("../src/shared/assistant/trial-context.ts");
 const {assistantFields,applyAssistantPlan}=await import("../src/shared/assistant/property-plan.ts");
 const {requestTreeEditPlan,treeEditResult}=await import("../src/infrastructure/ai/tree-edit-plan.ts");
 const status={id:"status-field",name:"Status",type:"select",options:["Open","Closed"],children:[],dataTranslations:[{source:"Status",values:{de:"Status"}},{source:"Open",values:{de:"Offen"}}]};
 const price={id:"price-field",name:"Price",type:"number",options:[],children:[]};
 const note={id:"note-field",name:"Note",type:"text",options:[],children:[]};
 const property=(d,value)=>({id:d.id,name:d.name,value,children:[]});
 const tree={id:"owned",nodes:[{id:"node",parentId:null,kind:"item",name:"Record",description:"",color:"#123456",image:"",order:0,props:[property(status,"Open"),property(price,"12"),property(note,"Hello")]}],propertyDefinitions:[status,price,note]};
 const context=message=>assistantInput({treeId:"owned",consent:true,language:"en",mode:"ai",scope:null,message,nodes:assistantContext(tree.nodes,null),definitions:assistantFields(tree.propertyDefinitions)});
 const input=context("Rename property Status to State, edit allowed options and translate label");
 const blank={ar:null,en:null,de:null};
 const edit={propertyId:"p0",name:"State",type:null,options:["Open","Closed","Pending"],variants:{ar:"الحالة",en:"State",de:"Zustand"}};
 const response=fieldEdits=>({summary:"Edit schema",operations:[],fields:[],fieldEdits,fieldWrites:[],nodeVariants:[]});
 const plan=await requestTreeEditPlan("test-only-key",input,new AbortController().signal,async(url,opt)=>{
   const body=JSON.parse(opt.body),payload=JSON.parse(body.input);
   assert.ok(!body.input.includes("status-field")&&!body.input.includes('"value":"Open"')&&!body.input.includes("Hello"));
   assert.ok(payload.definitions[0].schemaEditable);
   return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(response([edit]))}]}]});
 });
 const before=structuredClone(tree),candidate=applyAssistantPlan(tree,plan);
 const changed=candidate.propertyDefinitions.find(p=>p.id==="status-field");
 assert.equal(changed.name,"State");assert.deepEqual(changed.options,["Open","Closed","Pending"]);
 assert.equal(changed.dataTranslations.find(t=>t.source==="State").values.de,"Zustand");
 assert.equal(changed.dataTranslations.find(t=>t.source==="Open").values.de,"Offen");
 assert.equal(candidate.nodes[0].props[0].name,"State");assert.equal(candidate.nodes[0].props[0].value,"Open");
 assert.deepEqual(tree,before);
 const compatible=treeEditResult(response([{propertyId:"p1",name:null,type:"text",options:null,variants:blank}]),context("Change property type Price to text"));
 assert.equal(applyAssistantPlan(tree,compatible).nodes[0].props.find(p=>p.id==="price-field").value,"12");
 const incompatible=treeEditResult(response([{propertyId:"p2",name:null,type:"number",options:null,variants:blank}]),context("Change property type Note to number"));
 assert.throws(()=>applyAssistantPlan(tree,incompatible));
 const removesInUse=treeEditResult(response([{...edit,name:null,options:["Closed"],variants:blank}]),input);
 assert.throws(()=>applyAssistantPlan(tree,removesInUse));
 assert.throws(()=>treeEditResult(response([{...edit,propertyId:"unknown"}]),input));
 assert.throws(()=>treeEditResult(response([edit]),context("Add a new node")));
 assert.throws(()=>treeEditResult(response([edit]),{...input,scope:"node"}));
 const protectedInput={...input,definitions:input.definitions.map((d,i)=>i===0?{...d,schemaEditable:false}:d)};
 assert.throws(()=>treeEditResult(response([edit]),protectedInput));
});
test("Assistant URL aliases populate category and new item links and reject incomplete or ambiguous model plans",async()=>{
 const {assistantInput,assistantContext}=await import("../src/shared/assistant/trial-context.ts");
 const {assistantFields,applyAssistantPlan}=await import("../src/shared/assistant/property-plan.ts");
 const {requestTreeEditPlan,treeEditResult,treeEditRequest,exactArabicLinkWrite}=await import("../src/infrastructure/ai/tree-edit-plan.ts");
 const {readPropertyLink}=await import("../src/domain/properties/link-property-value.ts");
 const {messages}=await import("../src/shared/i18n/translations.ts");
 const tree={id:"owned",nodes:[{id:"trip",parentId:null,kind:"category",name:"رحلة ليوم واحد",description:"",color:"#123456",image:"",order:0,props:[]}],propertyDefinitions:[]};
 const url="https://example.com/trip";
 const categoryPrompt="أضف خاصية من نوع رابط باسم موقع الرحلة، وللعقدة رحلة ليوم واحد خلي قيمتها "+url+" ونص فتح الرابط دليل الرحلة";
 const itemPrompt="أضف عنصرًا باسم دليل الرحلة وخاصية من نوع رابط باسم الموقع، وقيمتها "+url+" ونص فتح الرابط دليل الرحلة";
 const input=message=>assistantInput({treeId:"owned",consent:true,language:"ar",mode:"ai",scope:null,message,nodes:assistantContext(tree.nodes,null),definitions:assistantFields(tree.propertyDefinitions)});
 const blank={ar:null,en:null,de:null};
 const field=name=>({id:"field1",name,type:"link",options:[],multiple:false,translatable:false,variants:blank});
 const response={summary:"Requested link",operations:[],fields:[],fieldEdits:[],fieldWrites:[],nodeVariants:[]};
 const mock=(result)=>async(address,opt)=>{
  const body=JSON.parse(opt.body),metadata=JSON.parse(body.input);
  assert.equal(address,"https://api.openai.com/v1/responses");
  assert.deepEqual(metadata.suppliedUrlAliases,["suppliedUrl1"]);
  assert.ok(!body.input.includes(url));assert.match(body.instructions,/BOTH ordinary categories AND items/);
  assert.match(body.instructions,/VALID OPAQUE REFERENCES TO REAL USER-PROVIDED HTTP\(S\) ADDRESSES/);
  assert.match(body.instructions,/"values":\["suppliedUrl1 \| Trip guide"\]/);
  return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(result)}]}]});
 };
 const category=input(categoryPrompt);
 assert.deepEqual(exactArabicLinkWrite(category),{nodeName:"رحلة ليوم واحد",fieldName:"موقع الرحلة",alias:"suppliedUrl1",label:"دليل الرحلة"});
 const complete={...response,fields:[field("موقع الرحلة")],fieldWrites:[{nodeId:"n0",propertyId:"field1",values:["suppliedUrl1 | دليل الرحلة"],variants:blank}]};
 const result=await requestTreeEditPlan("test-only-key",category,new AbortController().signal,mock(complete));
 const candidate=applyAssistantPlan(tree,result);
 assert.equal(candidate.nodes[0].kind,"category");
 assert.deepEqual(readPropertyLink(candidate.nodes[0].props[0].value),{url,label:"دليل الرحلة"});
 assert.equal(tree.nodes[0].props.length,0);
 // Refusal/partial response: repair only a fully specified, unique target and
 // definition already present in the proposal; no guessing or hidden writes.
 const missingWrite={...complete,summary:"Partial refusal",fieldWrites:[]};
 const recovered=treeEditResult(missingWrite,category);
 assert.notEqual(recovered.summary,missingWrite.summary);
 assert.deepEqual(readPropertyLink(recovered.fieldWrites[0].values[0]),{url,label:"دليل الرحلة"});
 assert.throws(()=>treeEditResult({...response,summary:"Refused category"},category),e=>e.message===messages.assistantLinkValueMissing);
 const item=input(itemPrompt);
 assert.deepEqual(exactArabicLinkWrite(item),{nodeName:"دليل الرحلة",fieldName:"الموقع",alias:"suppliedUrl1",label:"دليل الرحلة"});
 const newItem={...response,operations:[{action:"add",id:"new1",parentId:null,kind:"item",name:"دليل الرحلة",description:null,color:null}],fields:[field("الموقع")]};
 const repaired=await requestTreeEditPlan("test-only-key",item,new AbortController().signal,mock(newItem));
 const expanded=applyAssistantPlan(tree,repaired),node=expanded.nodes.find(n=>n.name==="دليل الرحلة");
 assert.equal(node.kind,"item");assert.deepEqual(readPropertyLink(node.props[0].value),{url,label:"دليل الرحلة"});
 assert.throws(()=>treeEditResult({...newItem,fields:[]},item),e=>e.message===messages.assistantLinkValueMissing);
 const ambiguous={...category,nodes:[...category.nodes,{...category.nodes[0],id:"second",parentId:null}]};
 assert.throws(()=>treeEditResult(missingWrite,ambiguous),e=>e.message===messages.assistantLinkValueMissing);
 const wrongTarget={...complete,operations:[{action:"add",id:"new1",parentId:null,kind:"item",name:"Elsewhere",description:null,color:null}],fieldWrites:[{...complete.fieldWrites[0],nodeId:"new1"}]};
 assert.throws(()=>treeEditResult(wrongTarget,category),e=>e.message===messages.assistantLinkValueMissing);
 assert.throws(()=>treeEditResult({...wrongTarget,fieldWrites:[...complete.fieldWrites,...wrongTarget.fieldWrites]},category),e=>e.message===messages.assistantLinkValueMissing);
 assert.equal(exactArabicLinkWrite({...category,message:category.message+" suppliedUrl1"}),null);
 const missingCaption={...complete,fieldWrites:[{...complete.fieldWrites[0],values:["suppliedUrl1"]}]};
 assert.deepEqual(readPropertyLink(treeEditResult(missingCaption,category).fieldWrites[0].values[0]),{url,label:"دليل الرحلة"});
 const english=input("Create a link property called Website and set its value to "+url);
 assert.throws(()=>treeEditResult({...response,fields:[field("Website")]},english),e=>e.message===messages.assistantLinkValueMissing);
 const payload=JSON.parse(treeEditRequest(category));assert.ok(!JSON.stringify(payload).includes(url));
});
