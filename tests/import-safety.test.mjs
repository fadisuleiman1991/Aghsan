import {test} from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {act,create} from "react-test-renderer";
import {readImportSource,previewImport} from "../src/features/import/import-source.ts";
import {defaultImportSettings,detectMapping} from "../src/features/import/import-mapping.ts";
import {importApproved} from "../src/features/import/import-safety.ts";
import ImportSafetyReport from "../src/features/import/components/ImportSafetyReport.tsx";
import {prepareLibraryImport} from "../src/features/import/import-library.ts";
import {zipSync,strToU8} from "fflate";
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.location={origin:"https://test.example"};
const settings=defaultImportSettings;
const valid={id:"one",parentId:null,kind:"item",name:"One",description:"",color:"#123456",image:"",order:0,props:[]};
const native=(nodes)=>new File([JSON.stringify({format:"aghsan-v1",nodes})],"tree.json");
test("invalid native imports are blocked without generic fallback",async()=>{
  for(const rows of [[valid,{...valid,name:"Duplicate id"}],[{...valid,kind:"unknown"}],[{...valid,parentId:"missing"}],[{...valid,name:""}],[{...valid,status:"invalid"}]]){
    const source=await readImportSource(native(rows),"auto",settings);
    assert.ok(source.issues.some(issue=>issue.severity==="block"));
    assert.throws(()=>previewImport(source,settings));
    assert.equal(importApproved(source.issues,true),false);
  }
});
test("partial imports and skipped records require explicit approval",async()=>{
  const partial=await readImportSource(native([{name:"One"}]),"auto",settings);
  const projected=previewImport(partial,{...settings,mapping:detectMapping(partial.columns)});
  assert.equal(projected.nodes[0].name,"One");
  assert.equal(importApproved(projected.issues,false),false);
  assert.equal(importApproved(projected.issues,true),true);
  const records=await readImportSource(new File([JSON.stringify([{name:"Good"},{name:"",description:"Cannot be silently dropped"}])],"data.json"),"auto",settings);
  const result=previewImport(records,{...settings,mapping:detectMapping(records.columns)});
  assert.equal(result.nodes.length,1);
  assert.equal(importApproved(result.issues,false),false);
  assert.ok(result.issues.some(issue=>issue.original?.includes("Cannot be silently dropped")));
});
test("safety report exposes grouped original and proposed values and approval",async()=>{
  let checked=false,view;
  const issue={severity:"repair",message:"Repair",affected:"Source row 2",original:"Before",proposed:"After"};
  await act(async()=>{view=create(React.createElement(ImportSafetyReport,{issues:[issue],approved:false,onApprove:value=>checked=value,t:s=>s}));});
  assert.ok(view.root.findAllByType("summary").some(x=>x.children.includes("Repair")));
  view.root.findByType("input").props.onChange({target:{checked:true}});
  assert.equal(checked,true);
  await act(async()=>view.update(React.createElement(ImportSafetyReport,{issues:[{...issue,severity:"block"}],approved:true,onApprove:()=>{},t:s=>s})));
  assert.equal(view.root.findAllByType("input").length,0);
  await act(async()=>view.unmount());
});
test("ZIP review lists skipped files and refuses invalid native trees",async()=>{
  const file=bytes=>new File([bytes],"batch.zip");
  const opts={ocrLanguage:"eng",forceOcr:false};
  const source=JSON.stringify({format:"aghsan-v1",nodes:[valid]});
  const result=await prepareLibraryImport(file(zipSync({"valid.json":strToU8(source),"unrecognized.bin":strToU8("ignored")})),settings,opts,"en","content");
  assert.ok(result.issues.some(issue=>issue.affected.includes("unrecognized.bin")));
  assert.equal(importApproved(result.issues,false),false);
  const broken=JSON.stringify({format:"aghsan-v1",nodes:[{...valid,parentId:"missing"}]});
  await assert.rejects(prepareLibraryImport(file(zipSync({"bad.json":strToU8(broken)})),settings,opts,"en","content"));
});
