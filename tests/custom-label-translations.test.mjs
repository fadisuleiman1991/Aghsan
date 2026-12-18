import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import test from "node:test";

registerHooks({resolve(s,c,next) {
  if(s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s+".ts",c.parentURL);
    if(existsSync(fileURLToPath(file))) return {url:file.href,shortCircuit:true};
  }
  return next(s,c);
}});
const {libraryName,updateLocalizedName,normalizeLocalizedName} = await import("../src/domain/library/localized-library-name.ts");
const {normalizeRelationTypes,relationTypeLabel,validateNodeRelations} = await import("../src/domain/trees/node-relations.ts");
const {validateNodeLevels,nodeLevelName} = await import("../src/domain/trees/node-levels.ts");
const {validateTaskStages,orderedTaskStages,taskStageTitle,reorderTaskStage,maxTaskStageName} = await import("../src/domain/trees/task-stages.ts");
const local = (source,de) => ({source, variants:{de}});

test("custom labels fall back to source, isolate renamed text, and allow clearing a translation", () => {
  const name = "Review";
  const localizedName = updateLocalizedName(name,undefined,"de","  Prüfung  ");
  assert.equal(libraryName({name,localizedName},"de"),"Prüfung");
  assert.equal(libraryName({name,localizedName},"ar"),name);
  assert.equal(libraryName({name:"New",localizedName},"de"),"New");
  assert.equal(updateLocalizedName(name,localizedName,"de"," "),undefined);
  assert.throws(() => normalizeLocalizedName(local(name,"x".repeat(81)),name,80));
  assert.equal(Object.getPrototypeOf(normalizeLocalizedName({source:name,variants:JSON.parse('{"de":"Prüfung"}')},name).variants),Object.prototype);
});

test("relation names and level names round trip without altering structural IDs", () => {
  const relations = normalizeRelationTypes(JSON.parse(JSON.stringify([
    {id:"inside",label:"Part of",localizedName:local("Part of","Teil von")},
    {id:"other",label:"Other"},
  ])));
  assert.equal(relationTypeLabel(relations[0],"de"),"Teil von");
  assert.equal(relationTypeLabel(relations[0],"ar"),"Part of");
  validateNodeRelations([{id:"parent",parentId:null,allowedChildRelationTypeIds:["inside"]},
    {id:"child",parentId:"parent",relationTypeId:"inside"}],relations);
  const levels=validateNodeLevels([{id:"category",label:"Project",localizedName:local("Project","Projekt")},{id:"item"}]);
  assert.equal(nodeLevelName({kind:"category"},levels,key=>key,"de"),"Projekt");
  assert.equal(nodeLevelName({kind:"category"},levels,key=>key,"ar"),"Project");
});

test("translated stage names survive reordering and validation", () => {
  const id="stage-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const config=validateTaskStages({
    labels:{todo:"Backlog"},before:[],after:[{id,name:"Review"}],
    localizedNames:{todo:local("Backlog","Vorrat"),[id]:local("Review","Prüfung")},
  });
  const shifted=validateTaskStages(reorderTaskStage(config,id,"inProgress"));
  const stages=orderedTaskStages(shifted);
  assert.equal(stages[1].id,id);
  assert.equal(taskStageTitle(stages[1],key=>key,"de"),"Prüfung");
  assert.equal(taskStageTitle(stages[0],key=>key,"de"),"Vorrat");
  assert.throws(() => validateTaskStages({...config,localizedNames:{[id]:local("Review","x".repeat(maxTaskStageName+1))}}));
});

test("existing task types survive the additive migration; translations persist separately from original names", () => {
  const db=new DatabaseSync(":memory:");
  db.exec('CREATE TABLE task_types (id TEXT PRIMARY KEY, tree_id TEXT, name TEXT, color TEXT); INSERT INTO task_types VALUES (\'test\',\'tree\',\'Bug\',\'#224455\')');
  db.exec(readFileSync(new URL("../drizzle/0015_task_type_translations.sql",import.meta.url),"utf8"));
  assert.equal(db.prepare("SELECT localized_name FROM task_types").get().localized_name,null);
  db.prepare("UPDATE task_types SET localized_name=? WHERE id=? AND tree_id=?").run(JSON.stringify(local("Bug","Fehler")),"test","tree");
  const row=db.prepare("SELECT name,localized_name FROM task_types").get();
  assert.equal(row.name,"Bug");
  assert.equal(libraryName({name:row.name,localizedName:JSON.parse(row.localized_name)},"de"),"Fehler");
  db.close();
});
