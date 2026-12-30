import test from "node:test";
import assert from "node:assert/strict";
import {
  readPrivateRichExpressions,readGeneralRichExpressions,readRichExpressions,privateRichExpressionsKey,generalRichExpressionsKey,
  richExpressionFields,richExpressionDependencies,validateRichExpression,richExpressionCompatible,richExpressionApplies,selectRichExpressionForLevel,
  expandRichExpressionSource,renderRichExpression,associatedRichExpressions,mergeRichExpressionFallback,richExpressionDependents,
  normalizeStoredRichExpressions,richExpressionReferenceKey,
} from "../src/domain/trees/rich-expressions.ts";
import {validPreferenceKey,validatePreferenceValue} from "../src/shared/preferences/preference-keys.ts";
import {extractPortableSettings,parsePortableSettings,portablePreferenceChanges} from "../src/shared/preferences/portable-settings.ts";
import {adaptTreeSettings} from "../src/features/import/tree-settings.ts";
import {richExpressionsUsingSavedLogic,savedExpressionPreferenceCleanup} from "../src/domain/filtering/saved-expressions.ts";
import {applyPreferenceReset} from "../src/shared/preferences/reset-preferences.ts";

const property=(id,levelIds,children=[],type="text")=>({id,name:id,type,options:[],children,...(levelIds?{levelIds}:{})});
const defs=[property("common"),property("group",["item"],[property("child"),property("untrusted",["category"])],"heading"),property("local")];
const levels=[{id:"category"},{id:"item"}];
const tree={id:"t",type:"custom-type",nodeLevels:levels,propertyDefinitions:defs};
const ctx={tree,types:[{id:"custom-type",semantics:"content",propertyDefinitions:[property("common"),property("group",["item"],[property("child")],"heading")]},{id:"other",propertyDefinitions:[property("other")]}],
  fields:[{key:"nodeCreatedBy",label:"Owner"},{key:"name",label:"Name"},{key:"p:common",label:"Common"},{key:"p:missing",label:"Not authorized"}],logicalReferences:["Tax"]};
const item=(id,expression,extra={})=>({id,name:id,expression,scope:"private",...extra});
const global=item("global","{{name}}",{scope:"general"});
const typed=item("typed","{{p:common}}",{scope:"general",treeTypeId:"custom-type"});
const keys=(definition,context=ctx)=>richExpressionFields(definition,context).map(field=>field.key);
test("rich expression picker uses type scope, actual private schema and intersection of every ancestor's selected levels",()=>{
  assert(keys(global).includes("name"));
  assert(!keys(global).includes("nodeCreatedBy"));
  assert(!keys(global).some(key=>key.startsWith("p:")));
  assert(keys(typed).includes("p:common"));
  assert(!keys(typed).includes("p:local"));
  assert(!keys(typed).includes("p:child"));
  assert(keys({...typed,levelIds:["item"]}).includes("p:child"));
  const privateItem=item("private","{{p:local}}");
  assert(keys(privateItem).includes("p:local"));
  assert(keys(privateItem).includes("nodeCreatedBy"));
  assert(!keys(privateItem).includes("p:missing"));
  assert(!keys({...privateItem,levelIds:["category","item"]}).includes("p:child"));
  assert(keys({...privateItem,levelIds:["item"]}).includes("p:child"));
  assert(!keys({...privateItem,levelIds:["category"]}).includes("p:untrusted"));
  assert(!keys({...privateItem,levelIds:["item"]}).includes("p:untrusted"));
  assert.equal(validateRichExpression(global,[global],ctx),undefined);
  assert.equal(validateRichExpression({...global,expression:"{{p:local}}"},[global],ctx),"field");
  assert.equal(validateRichExpression({...typed,expression:"{{p:local}}"},[typed],ctx),"field");
  assert.equal(validateRichExpression(item("private","{{p:child}}"),[],ctx),"field");
  assert.equal(validateRichExpression(item("private","{{p:child}}",{levelIds:["item"]}),[],ctx),undefined);
  assert.equal(validateRichExpression(item("private","{{expr:Tax}}"),[],ctx),undefined);
  assert.equal(validateRichExpression({...global,expression:"{{expr:Tax}}"},[global],ctx),"field");
});
test("rich composition uses stable separate IDs, blocks cycles, type and level mismatches and renders nested marks/data tokens",()=>{
  assert.equal(richExpressionReferenceKey("global"),"rich:global");
  const child=item("child","Hello {{name}}",{scope:"general",richText:{text:"Hello {{name}}",marks:[{start:0,end:5,color:"#FF0000"},{start:6,end:14,bold:true}]}});
  const outerText="Prefix {{rich:child}} End";
  const outer=item("outer",outerText,{richText:{text:outerText,marks:[{start:7,end:21,italic:true}]}});
  const library=[child,outer,typed];
  assert.equal(validateRichExpression(outer,library,ctx),undefined);
  assert(richExpressionDependencies(outer,library,ctx).some(item=>item.id==="child"));
  assert(richExpressionDependencies(outer,library,ctx).some(item=>item.id==="typed"));
  assert.equal(validateRichExpression({...child,expression:"{{rich:outer}}",richText:undefined},library,ctx),"dependency");
  const a=item("a","{{rich:b}}"),b=item("b","{{rich:a}}");
  assert.equal(validateRichExpression(a,[a,b],ctx),"cycle");
  assert(!richExpressionCompatible(a,[a,b],["name"],[],"item"));
  assert.deepEqual(expandRichExpressionSource(a,[a,b],"item"),{text:""});
  const scoped={...child,levelIds:["category"]};
  assert.equal(validateRichExpression(outer,[scoped,outer],ctx),"dependency");
  assert(!richExpressionCompatible(outer,[scoped,outer],["name"],[],"item"));
  const expanded=expandRichExpressionSource(outer,library,"item");
  assert.equal(expanded.text,"Prefix Hello {{name}} End");
  assert(expanded.richText.marks.some(mark=>mark.start===7&&mark.end===12&&mark.color==="#FF0000"));
  assert(expanded.richText.marks.some(mark=>mark.start===13&&mark.end===21&&mark.bold));
  assert(expanded.richText.marks.some(mark=>mark.start===7&&mark.end===21&&mark.italic));
  const rendered=renderRichExpression(outer,library,"item",field=>field==="name"?"Invoice":"");
  assert.equal(rendered.text,"Prefix Hello Invoice End");
  assert(rendered.marks.some(mark=>rendered.text.slice(mark.start,mark.end)==="Invoice"&&mark.bold));
  assert(!richExpressionCompatible(outer,library,[],[],"item"));
  assert.deepEqual(associatedRichExpressions(["outer"],library).map(x=>x.id),["child","outer"]);
  assert.deepEqual(richExpressionDependents("child",library).map(x=>x.id),["outer"]);
  assert.equal(selectRichExpressionForLevel(["global","scoped"],[global,{...scoped,id:"scoped"}],"category").id,"scoped");
  assert.equal(selectRichExpressionForLevel(["global","scoped"],[global,{...scoped,id:"scoped"}],"item").id,"global");
  assert(!richExpressionApplies(scoped,"item"));
});
test("legacy card libraries migrate stable formatted IDs only until authoritative private storage exists",()=>{
  const rich=item("legacy","Value",{richText:{text:"Value",marks:[{start:0,end:5,bold:true}]},levelIds:["item"]});
  const legacy={front:[],back:[],expressionLibrary:[rich]};
  const values={"tree:t:cardFaces":legacy,[generalRichExpressionsKey]:[global,typed,{...typed,id:"wrong",treeTypeId:"other"}]};
  assert.deepEqual(readPrivateRichExpressions(values,"t"),[rich]);
  assert.deepEqual(readRichExpressions(values,"t","custom-type").map(x=>x.id),["legacy","global","typed"]);
  assert.deepEqual(readPrivateRichExpressions({...values,[privateRichExpressionsKey("t")]:[]},"t"),[]);
  const collision={...global,id:"legacy"};
  const both={...values,[generalRichExpressionsKey]:[collision]};
  assert.deepEqual(readRichExpressions(both,"t","custom-type"),[rich]);
  const imported=mergeRichExpressionFallback([],[],[typed],undefined);
  assert.equal(imported[0].scope,"private");
  assert.equal(imported[0].sourceTreeTypeId,"custom-type");
  assert.equal(imported[0].treeTypeId,undefined);
  assert.equal(readRichExpressions({[privateRichExpressionsKey("t")]:imported},"t","other").length,0);
  assert.equal(readRichExpressions({[privateRichExpressionsKey("t")]:imported},"t","custom-type").length,1);
  assert.deepEqual(mergeRichExpressionFallback([], [typed], [typed], "custom-type"),[]);
});
test("rich library preferences validate owner-scope keys, bounded IDs, marks, composition and cross-scope references",()=>{
  assert(validPreferenceKey(generalRichExpressionsKey));assert(validPreferenceKey(privateRichExpressionsKey("t")));
  assert.deepEqual(JSON.parse(validatePreferenceValue([global],generalRichExpressionsKey)),[global]);
  assert.deepEqual(JSON.parse(validatePreferenceValue([item("p","{{p:local}}")],privateRichExpressionsKey("t"))),[item("p","{{p:local}}")]);
  assert.throws(()=>validatePreferenceValue([item("p","{{p:local}}")],generalRichExpressionsKey));
  assert.throws(()=>validatePreferenceValue([{...global,expression:"{{p:local}}"}],generalRichExpressionsKey));
  assert.throws(()=>validatePreferenceValue([{...global,expression:"{{expr:Tax}}"}],generalRichExpressionsKey));
  assert.throws(()=>validatePreferenceValue([{...global,expression:"{{rich:missing}}"}],generalRichExpressionsKey));
  assert.throws(()=>validatePreferenceValue([global,global],generalRichExpressionsKey));
  assert.throws(()=>normalizeStoredRichExpressions([item("a","{{rich:b}}"),item("b","{{rich:a}}")],"private"));
  assert.doesNotThrow(()=>normalizeStoredRichExpressions([item("p","{{rich:global}}")],"private"));
  assert.throws(()=>validatePreferenceValue({expressionIds:["a","a"]},"tree:t:export"));
  assert.deepEqual(JSON.parse(validatePreferenceValue({expressionIds:["a","b"]},"tree:t:export")).expressionIds,["a","b"]);
});
test("portable scoped expression library carries only associated general closure and never stale historical definitions",()=>{
  const local=item("local","{{rich:typed}} {{p:local}}",{usage:"export"});
  const unused={...global,id:"unused",name:"Unrelated",expression:"Other private account literal"};
  const wrong={...typed,id:"wrong",treeTypeId:"other"};
  const stale=item("stale","Deleted stale literal");
  const cardField=id=>({key:"card-expr:"+id,showName:false,expression:""});
  const values={
    [generalRichExpressionsKey]:[global,typed,unused,wrong],
    [privateRichExpressionsKey("t")]:[local],
    "tree:t:cardFaces":{front:[cardField("local"),cardField("global"),cardField("wrong")],back:[],expressionLibrary:[local,stale]},
    "tree:t:export":{template:"{{name}}",expressionIds:["typed"]},
  };
  const portable=extractPortableSettings(values,"t",undefined,"custom-type");
  assert.deepEqual(portable.values.richExpressions,[local]);
  assert.deepEqual(portable.values.richExpressionFallbacks.map(item=>item.id),["global","typed"]);
  assert.deepEqual(portable.values.cardFaces.expressionLibrary.map(item=>item.id),["local","global","typed"]);
  assert(!JSON.stringify(portable).includes("Deleted stale literal"));
  assert(!JSON.stringify(portable).includes("Other private account literal"));
  assert(!portable.values.richExpressionFallbacks.some(item=>item.id==="wrong"));
  const app=extractPortableSettings(values);
  assert.deepEqual(app.values.richExpressions,values[generalRichExpressionsKey]);
  const imported=portablePreferenceChanges({[generalRichExpressionsKey]:[global]},portable,"merge","new");
  assert(!Object.hasOwn(imported,generalRichExpressionsKey));
  assert(!Object.hasOwn(imported,"tree:new:richExpressionFallbacks"));
  const localImported=imported[privateRichExpressionsKey("new")];
  assert(localImported.some(item=>item.id==="local"&&item.usage==="export"));
  assert(localImported.some(item=>item.id==="typed"&&item.sourceTreeTypeId==="custom-type"&&item.scope==="private"));
  assert(!localImported.some(item=>item.id==="global"),"existing general definition wins");
  assert.deepEqual(imported["tree:new:export"].expressionIds,["typed"]);
  const remapped=adaptTreeSettings(portable,{nodes:[],propertyDefinitions:[property("new-local"),property("new-common")]},new Map(),new Map([["local","new-local"],["common","new-common"]]));
  assert.equal(remapped.values.richExpressions[0].expression,"{{rich:typed}} {{p:new-local}}");
  assert.equal(remapped.values.richExpressionFallbacks.find(item=>item.id==="typed").expression,"{{p:new-common}}");
  assert.deepEqual(remapped.values["export"].expressionIds,["typed"]);
  const parsed=parsePortableSettings(remapped,"tree");assert.equal(parsed.values.richExpressions[0].id,"local");
});
test("numeric expression deletion blocks authoritative formatted definitions and reset clears only selected expression preferences",()=>{
  const privateItem=item("private","{{expr:Tax}}"),dependent=item("dependent","{{rich:private}}");
  const values={[generalRichExpressionsKey]:[global],[privateRichExpressionsKey("t")]:[privateItem,dependent],
    "tree:t:cardFaces":{front:[],back:[],expressionLibrary:[privateItem]},
    "tree:t:export":{template:"{{name}}",expressionIds:["private"]},
    "tree:other:richExpressions":[privateItem]};
  const removed=new Set(["tax"]);
  assert.deepEqual(richExpressionsUsingSavedLogic(values,"t",removed).map(item=>item.id),["private","dependent"]);
  assert.equal(richExpressionsUsingSavedLogic({"tree:t:cardFaces":values["tree:t:cardFaces"]},"t",removed).length,0);
  const current={...values,[privateRichExpressionsKey("t")]:[item("private","{{name}}")]};
  assert.equal(richExpressionsUsingSavedLogic(current,"t",removed).length,0);
  assert(!Object.hasOwn(savedExpressionPreferenceCleanup(current,"t",removed).patches,"tree:t:cardFaces"),"stale card fallback cannot remove valid authoritative definition placements");
  const reset=applyPreferenceReset(values,["expressions"],"t");
  assert.equal(reset[privateRichExpressionsKey("t")],undefined);
  assert.deepEqual(reset[generalRichExpressionsKey],[global]);
  assert.deepEqual(reset["tree:other:richExpressions"],[privateItem]);
  assert.equal(reset["tree:t:export"].expressionIds,undefined);
});

test("definition usage defaults to both, persists and rejects incompatible direct or indirect placement",()=>{
  const card=item("card","{{name}}",{usage:"card"});
  const exp=item("export","{{name}}",{usage:"export"});
  const both=item("both","{{name}}");
  const outer=item("outer","{{rich:card}}",{usage:"card"});
  const lib=[card,exp,both,outer];
  assert.deepEqual(normalizeStoredRichExpressions(lib,"private"),lib);
  assert.throws(()=>normalizeStoredRichExpressions([{...card,usage:"invalid"}],"private"));
  assert.equal(validateRichExpression({...outer,usage:"both"},lib,ctx),"dependency");
  assert.equal(validateRichExpression({...card,usage:"export"},lib,ctx),"dependency");
  assert.equal(validateRichExpression(outer,lib,ctx),undefined);
  assert.deepEqual(richExpressionDependencies(outer,lib,ctx).map(x=>x.id),["card","both"]);
  const bad={...outer,usage:"export"};
  assert(!richExpressionCompatible(bad,[card,bad],["name"],[],"item"));
  assert.deepEqual(expandRichExpressionSource(bad,[card,bad],"item"),{text:""});
  assert.equal(selectRichExpressionForLevel(["card","export","both"],lib,"item","export").id,"export");
  assert.equal(selectRichExpressionForLevel(["export","card","both"],lib,"item","card").id,"card");
  assert.equal(selectRichExpressionForLevel(["both"],lib,"item","export").id,"both");
  assert.equal(selectRichExpressionForLevel(["both"],lib,"item","card").id,"both");
  assert.throws(()=>normalizeStoredRichExpressions([card,bad],"private"));
  const backup=mergeRichExpressionFallback([],[],[{...exp,scope:"general"}]);
  assert.equal(backup[0].usage,"export");
  assert.equal(readPrivateRichExpressions({[privateRichExpressionsKey("t")]:backup},"t")[0].usage,"export");
});
