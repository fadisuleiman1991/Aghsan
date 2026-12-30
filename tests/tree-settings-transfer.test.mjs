import assert from "node:assert/strict";
import test from "node:test";
import {adaptTreeSettings} from "../src/features/import/tree-settings.ts";
import {treeWithSettingsObject} from "../src/features/export/tree-settings-export.ts";
import {readImportSource} from "../src/features/import/import-source.ts";
import {defaultImportSettings} from "../src/features/import/import-mapping.ts";
globalThis.location = {origin:"https://example.test"};
const sourceNode={id:"old-node",name:"Name",parentId:null,kind:"item",color:"#123456",description:"",image:"",order:0,props:[],preserveSiblingOrder:true};
const bundle={format:"aghsan-settings-v1",scope:"tree",values:{
  view:{view:"grid",selected:"old-node",scope:"missing",expanded:["old-node","missing"]},
  columns:{pinned:[],hidden:["p:old-field"],pinnedOrder:[],freeOrder:[],widths:{"p:old-field":100}},
  export:{template:"{{p:old-field}}",fields:["name","p:old-field"]},
}};
const def={id:"old-field",name:"Field",type:"text",options:[],children:[]};
test("tree JSON settings exports preserve node and property identity and exclude ownership",async()=>{
  const tree={id:"t",name:"Tree",owner:"private-owner",folder:"private-folder",type:"content",nodes:[sourceNode],propertyDefinitions:[def],visibility:"private"};
  const result=treeWithSettingsObject(tree,bundle,location.origin);
  assert.equal(result.nodes[0].preserveSiblingOrder,true);
  assert.equal(result.owner,undefined); assert.equal(result.folder,undefined);
  assert.equal(result.propertyDefinitions[0].id,"old-field");
  const parsed=await readImportSource(new File([JSON.stringify(result)],"tree.json"),"auto",defaultImportSettings);
  assert.equal(parsed.metadata,true);
  assert.equal(parsed.nodes[0].id,sourceNode.id);
  assert.equal(parsed.settings.scope,"tree");
  const settingsOnly=await readImportSource(new File([JSON.stringify(bundle)],"settings.json"),"auto",defaultImportSettings);
  assert.equal(settingsOnly.settingsOnly,true);assert.equal(settingsOnly.nodes,undefined);
});
test("tree preference references map to copied properties and nodes, never unrelated trees",()=>{
  const target={nodes:[{...sourceNode,id:"new-node"}],propertyDefinitions:[{...def,id:"new-field"}]};
  const mapped=adaptTreeSettings(bundle,target,new Map([["old-node","new-node"]]),new Map([["old-field","new-field"]]));
  assert.deepEqual(mapped.values.view,{view:"grid",selected:"new-node",scope:null,expanded:["new-node"]});
  assert.equal(mapped.values.columns.widths["p:new-field"],100);
  assert.equal(mapped.values.export.template,"{{p:new-field}}");
  const unrelated=adaptTreeSettings(bundle,target);
  assert.equal(unrelated.values.view.selected,null);
  assert.equal(unrelated.values.columns,undefined);
  assert.equal(unrelated.values.export,undefined);
  assert.equal(bundle.values.view.selected,"old-node");
});

test("settings-only import uses the active destination and does not insert tree nodes",async()=>{
  const React = (await import("react")).default;
  const {create,act} = await import("react-test-renderer");
  const {TransientSettings,useSettings} = await import("../src/features/preferences/settings-store.tsx");
  const {useImportWorkflow} = await import("../src/features/import/useImportWorkflow.ts");
  const {useTreeFilterSession} = await import("../src/features/tree-editor/hooks/useTreeFilterSession.ts");
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const errors=[], applied=[];
  const tree={id:"target",name:"Target",owner:"owner",folder:null,type:"content",nodes:[sourceNode],propertyDefinitions:[def],visibility:"private"};
  let flow,prefs,filterSession,instance;
  const previousFetch = globalThis.fetch;
  let createFails=true;
  globalThis.fetch=async (url,options)=>{assert.equal(url,"/api/trees");assert.equal(options.method,"POST");if(createFails)return Response.json({error:"failed"},{status:500});return Response.json({id:"created"});};
  function Probe(){
    prefs=useSettings();
    filterSession=useTreeFilterSession("owner");
    flow=useImportWorkflow({tree,scope:null,definitions:[def],owned:true,dirty:false,busy:false,language:"ar",newTreeType:"content",
      isCurrentTree:t=>t===tree,protect:()=>true,run:async fn=>{try{await fn();return true;}catch(error){errors.push(error);return false;}},
      requestLeave:fn=>void fn(),openImportDialog:()=>{},closeImportDialog:()=>{},applyInsertion:()=>{applied.push("insertion");return true;},refreshLibrary:async()=>{},
      openImportedTree:async()=>{applied.push("new");},refreshManagement:async()=>{},setNotice:()=>{},filterSession});
    return null;
  }
  try {
    await act(async()=>{instance=create(React.createElement(TransientSettings,{owner:"owner"},React.createElement(Probe)));});
    await act(async()=>prefs.set("tree:target:outlineFormat",{density:"compact",spacing:"normal",guides:true}));
    await act(async()=>flow.start());
    const file=new File([JSON.stringify({format:"aghsan-settings-v1",scope:"tree",values:{gridFlipOnClick:true},session:{search:"abc",searchOptions:{field:"all",value:"",operator:"contains",exclude:false,caseSensitive:false,smart:true},sort:null,filters:{}}})],"settings.json");
    await act(async()=>flow.selectFile(file));
    assert.equal(flow.importSource.settingsOnly,true);
    assert.equal(flow.importTarget,"current");
    assert.equal(flow.settingsMode,"merge");
    await act(async()=>flow.confirmImport());
    assert.equal(prefs.values["tree:target:gridFlipOnClick"],true);
    assert.equal(prefs.values["tree:target:outlineFormat"].density,"compact");
    assert.equal(filterSession.forTree("target").search,"abc");
    assert.equal(filterSession.forTree("target").searchOptions.smart,true);
    assert.deepEqual(applied,[]);
    assert.deepEqual(tree.nodes,[sourceNode]);
    await act(async()=>flow.start(true));
    await act(async()=>flow.selectFile(new File([JSON.stringify({format:"aghsan-settings-v1",scope:"tree",values:{gridFlipOnClick:"bad"}})],"settings.json")));
    assert.equal(flow.importSource,null);
    assert.equal(errors.length,1); errors.length=0;
    await act(async()=>flow.selectFile(file));
    await act(async()=>flow.setSettingsMode("replace"));
    await act(async()=>flow.confirmImport());
    assert.equal(prefs.values["tree:target:outlineFormat"],undefined);
    assert.deepEqual(applied,[]);
    assert.deepEqual(errors,[]);
    const combined=new File([JSON.stringify({format:"aghsan-v1",nodes:[{...sourceNode,name:"Imported name"}],propertyDefinitions:[def],settings:bundle})],"combined.json");
    await act(async()=>flow.start(true));
    await act(async()=>flow.selectFile(combined));
    assert.equal(flow.settingsMode,"ignore");
    await act(async()=>flow.confirmImport());
    assert.deepEqual(applied,["insertion"]);
    assert.equal(prefs.values["tree:target:columns"],undefined);
    await act(async()=>flow.start(true));
    await act(async()=>flow.selectFile(combined));
    await act(async()=>flow.setSettingsMode("merge"));
    await act(async()=>flow.confirmImport());
    assert.deepEqual(applied,["insertion","insertion"]);
    assert.equal(prefs.values["tree:target:columns"].widths["p:old-field"],100);
    assert.notEqual(prefs.values["tree:target:view"].selected,sourceNode.id);
    // Create fails: preferences may never be applied to a guessed or existing ID.
    await act(async()=>flow.start());
    await act(async()=>flow.selectFile(combined));
    await act(async()=>flow.setSettingsMode("merge"));
    await act(async()=>flow.confirmImport());
    assert.equal(errors.length,1); errors.length=0;
    assert.equal(prefs.values["tree:created:columns"],undefined);
    createFails=false;
    await act(async()=>flow.confirmImport());
    assert.deepEqual(applied,["insertion","insertion","new"]);
    assert.equal(prefs.values["tree:created:columns"].widths["p:old-field"],100);
    assert.equal(prefs.values["tree:created:view"].selected,sourceNode.id);
    assert.deepEqual(errors,[]);
    const duplicates={...bundle,values:{logicExpressions:[{name:"Duplicate",expression:"TRUE"},{name:" duplicate ",expression:"FALSE"}]}};
    const invalidCombined=new File([JSON.stringify({format:"aghsan-v1",nodes:[sourceNode],propertyDefinitions:[def],settings:duplicates})],"invalid-combined.json");
    await act(async()=>flow.start(true));
    await act(async()=>flow.selectFile(invalidCombined));
    await act(async()=>flow.setSettingsMode("merge"));
    await act(async()=>flow.confirmImport());
    assert.equal(errors.length,1);
    assert.deepEqual(applied,["insertion","insertion","new"]);
    assert.equal(prefs.values["tree:target:logicExpressions"],undefined);
  } finally {globalThis.fetch=previousFetch;if(instance)await act(async()=>instance.unmount());}
});

test("portable saved view keeps scoped card-expression IDs, associated rich definitions and property remapping",async()=>{
  const {snapshotCardFacesForSavedView,applyCardLayoutWithSharedLibrary}=await import('../src/domain/trees/card-faces.ts');
  const {parsePortableSettings}=await import('../src/shared/preferences/portable-settings.ts');
  const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
  const text='Value: {{p:old-field}}';
  const expr={id:'card-x',name:'Formatted value',expression:text,levelIds:['category'],richText:{text,marks:[{start:7,end:text.length,color:'#123456',bold:true}]}};
  const field={key:'card-expr:card-x',showName:true,expression:'',expressionLevelIds:['item'],format:{align:'end',fontSize:18}};
  const cardFaces=snapshotCardFacesForSavedView({front:[field],back:[],expressionLibrary:[expr]});
  const view={id:'a',name:'Format',view:'grid',search:'invocie',searchOptions:{...defaultRule(),field:'all',smart:true},sort:null,filters:{},formats:{
    outline:{density:'default',spacing:'normal',guides:true},slides:{counter:true,image:'contain',transition:true},gridColumns:3,taskBoardLayout:'auto',cardFaces,gridFlipOnClick:false,slideFlipOnClick:false}};
  const portable=parsePortableSettings({format:'aghsan-settings-v1',scope:'tree',values:{views:[view]}});
  const mapped=adaptTreeSettings(portable,{nodes:[sourceNode],propertyDefinitions:[{...def,id:'new-field'}]},new Map(),new Map([['old-field','new-field']]));
  assert.equal(mapped.values.views[0].searchOptions.smart,true);
  assert.equal(mapped.values.views[0].search,'invocie');
  const layout=mapped.values.views[0].formats.cardFaces;
  assert.deepEqual(layout.front,[field]);
  assert.equal(layout.expressionLibrary[0].expression,'Value: {{p:new-field}}');
  assert.deepEqual(layout.expressionLibrary[0].richText,{text:'Value: {{p:new-field}}',marks:[{start:7,end:'Value: {{p:new-field}}'.length,color:'#123456',bold:true}]});
  const restored=applyCardLayoutWithSharedLibrary({front:[],back:[]},layout);
  assert.deepEqual(restored.expressionLibrary,layout.expressionLibrary,'destination missing definition imports associated fallback');
  assert.deepEqual(restored.front,[field]);
  const existing={...expr,expression:'Existing expression',richText:undefined};
  const reused=applyCardLayoutWithSharedLibrary({front:[],back:[],expressionLibrary:[existing]},layout);
  assert.deepEqual(reused.expressionLibrary,[existing],'existing ID never overwritten by portable fallback');
  assert.deepEqual(reused.front,[field]);
});

test("exporting old personal views enriches their missing associated definition without changing source preferences",async()=>{
  const {extractPortableSettings}=await import('../src/shared/preferences/portable-settings.ts');
  const {defaultRule}=await import('../src/domain/filtering/filtering.ts');
  const expr={id:'legacy',name:'Legacy',expression:'{{name}}',levelIds:['item']};
  const field={key:'card-expr:legacy',showName:false,expression:''};
  const view={id:'v',name:'Legacy view',view:'grid',search:'',searchOptions:{...defaultRule(),field:'all'},sort:null,filters:{},formats:{
    outline:{density:'default',spacing:'normal',guides:true},slides:{counter:true,image:'contain',transition:true},gridColumns:3,taskBoardLayout:'auto',
    cardFaces:{front:[field],back:[]},gridFlipOnClick:false,slideFlipOnClick:false}};
  const values={'tree:t:views':[view],'tree:t:cardFaces':{front:[],back:[],expressionLibrary:[expr,{id:'unused',name:'Unrelated',expression:'Private draft'}]}};
  const old=structuredClone(values);
  const portable=extractPortableSettings(values,'t');
  const layout=portable.values.views[0].formats.cardFaces;
  assert.deepEqual(layout.front,[{...field,expressionLevelIds:['item']}]);
  assert.deepEqual(layout.expressionLibrary,[expr]);
  assert.deepEqual(values,old);
});
