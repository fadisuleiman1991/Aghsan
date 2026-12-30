import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";

registerHooks({ resolve(s, c, next) {
  if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s + ".ts", c.parentURL);
    if (existsSync(fileURLToPath(file))) return { url: file.href, shortCircuit: true };
  }
  return next(s, c);
} });
const { applyBulkEdits } = await import("../src/domain/trees/bulk-edits.ts");
const { validateTreeCandidate } = await import("../src/domain/trees/validate-tree-candidate.ts");
const { validateMetaNodes } = await import("../src/domain/meta/meta-tree.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");

const node = (id, parentId, kind = "category", order = 0, extra = {}) => ({
  id, parentId, kind, order, name: id, description:"", image:"", props:[], color:"#123456", ...extra,
});
const nodes = [
  node("Kitchen", null),
  node("Cooking", "Kitchen"),
  node("Utensils", "Cooking"),
  node("Spoon", "Utensils", "item"),
  node("Pot", "Cooking", "item", 1),
  node("Bedroom", null, "category", 1),
  node("Pillow", "Bedroom", "item"),
  node("Other", null, "category", 2),
];
const selected = new Set(["Kitchen","Cooking","Utensils","Bedroom"]);
const tree = {id:"household", nodes, propertyDefinitions:[]};
const check = (nodes, before = tree) => validateTreeCandidate({
  nodes, baseline:before.nodes, definitions:before.propertyDefinitions,
  nodeLevels:before.nodeLevels, priorNodeLevels:before.nodeLevels,
  priorDefinitions:before.propertyDefinitions,
}).nodes;

test("bulk converts all selected nested categories against the final whole tree", () => {
  const snapshot = structuredClone(nodes);
  for (const order of [nodes, [...nodes].reverse()]) {
    const next = applyBulkEdits({...tree,nodes:order}, selected, {kind:"item", levelId:"item"}, []);
    assert.deepEqual(next.map(n => [n.id,n.parentId,n.order]),order.map(n => [n.id,n.parentId,n.order]));
    assert.ok(next.filter(n=>selected.has(n.id)).every(n=>n.kind==="item" && !n.levelId));
    assert.equal(next.find(n=>n.id==="Other").kind,"category");
    check(next);
  }
  assert.deepEqual(nodes,snapshot);
});

test("incomplete or incompatible selection fails without changing any record", () => {
  const snapshot = structuredClone(nodes);
  assert.throws(()=>applyBulkEdits(tree,new Set(["Kitchen","Bedroom"]),{kind:"item"},[]),
    {message:messages.aCategoryCannotBePlacedUnderAn});
  assert.deepEqual(nodes,snapshot);
  const items = check(applyBulkEdits(tree,selected,{kind:"item"},[]));
  assert.throws(()=>applyBulkEdits({...tree,nodes:items},new Set(["Utensils"]),{kind:"category"},[]),
    {message:messages.aCategoryCannotBePlacedUnderAn});
  assert.throws(()=>check(nodes.map(n=>n.id==="Kitchen"?{...n,kind:"item"}:n)),
    {message:messages.aCategoryCannotBePlacedUnderAn});
});

test("same-role and cross-role custom levels still obey rank and role", () => {
  const custom = {id:"custom",propertyDefinitions:[],nodeLevels:[
    {id:"category"}, {id:"section",label:"Section"}, {id:"item"}, {id:"detail",label:"Detail"},
  ],nodes:[node("A",null),node("B","A","category",0,{levelId:"section"}),node("C","B","item",0,{levelId:"detail"})]};
  check(custom.nodes,custom);
  const next=applyBulkEdits(custom,new Set(["A","B"]),{kind:"item",levelId:"item"},[]);
  check(next,custom);
  assert.equal(next.find(n=>n.id==="C").levelId,"detail");
  const ranked={...custom,nodes:[...custom.nodes,node("D","B","item",1)]};
  assert.throws(()=>applyBulkEdits(ranked,new Set(["A","B"]),{kind:"item",levelId:"detail"},[]),
    {message:messages.invalidParentLevel});
  assert.throws(()=>applyBulkEdits(custom,new Set(["A","B"]),{kind:"category",levelId:"detail"},[]),
    {message:messages.invalidNodeLevel});
});

test("saved quiz rules and quiz questions cannot be discarded by representation changes", () => {
  const quizCategory={...tree,nodes:nodes.map(n=>n.id==="Kitchen"?{...n,quizPassMinimum:0}:n)};
  assert.throws(()=>applyBulkEdits(quizCategory,selected,{kind:"item"},[]),{message:messages.bulkRepresentationConflict});
  const question={...tree,nodes:nodes.map(n=>n.id==="Spoon"?{...n,quiz:{kind:"choice",prompt:"Question",choices:["A","B"],correct:"0",points:1}}:n)};
  assert.throws(()=>applyBulkEdits(question,new Set(["Spoon"]),{kind:"category"},[]),{message:messages.bulkRepresentationConflict});
  assert.equal(question.nodes.find(n=>n.id==="Spoon").quiz.prompt,"Question");
});

test("library folder/tree rules remain unchanged", () => {
  const meta={id:"meta_owner",nodes:[node("new-folder",null),node("new-tree","new-folder","item")],propertyDefinitions:[]};
  validateMetaNodes(meta.nodes);
  assert.throws(()=>applyBulkEdits(meta,new Set(["new-folder"]),{kind:"item"},[]),{message:messages.bulkRepresentationConflict});
  assert.throws(()=>applyBulkEdits({...meta,nodes:[node("folder:123",null)]},new Set(["folder:123"]),{kind:"item"},[]),
    {message:messages.bulkRepresentationConflict});
});

test("bulk rich description replacement is atomic and independently validated", () => {
  const prior={text:"Same",marks:[{start:0,end:4,italic:true}]};
  const nextDoc={text:"Same",marks:[{start:0,end:4,bold:true,color:"#123456"}]};
  const richTree={...tree,nodes:nodes.map(n=>({...n,description:prior.text,descriptionRichText:prior}))};
  const both=new Set(["Kitchen","Bedroom"]);
  const untouched=applyBulkEdits(richTree,both,{color:"#654321"},[]);
  assert.ok(untouched.every(n=>JSON.stringify(n.descriptionRichText)===JSON.stringify(prior)));
  const formatted=check(applyBulkEdits(richTree,both,{description:nextDoc.text,descriptionRichText:nextDoc},[]),richTree);
  for(const n of formatted) assert.deepEqual(n.descriptionRichText,both.has(n.id)?nextDoc:prior);
  // Plain replacement, even for the same string, explicitly clears formatting.
  const plain=applyBulkEdits(richTree,both,{description:"Same"},[]);
  assert.ok(plain.filter(n=>both.has(n.id)).every(n=>!n.descriptionRichText));
  const cleared=check(applyBulkEdits(richTree,both,{description:""},[]),richTree);
  assert.ok(cleared.filter(n=>both.has(n.id)).every(n=>!n.description&&!n.descriptionRichText));
  assert.throws(()=>applyBulkEdits(richTree,both,{kind:"item",description:"Invalid",descriptionRichText:nextDoc},[]),
    {message:messages.aCategoryCannotBePlacedUnderAn});
  assert.ok(richTree.nodes.every(n=>n.description===prior.text&&n.descriptionRichText===prior));
  const meta={id:"meta_owner",nodes:[node("folder:123",null),node("shared:foreign",null,"item")],propertyDefinitions:[]};
  const annotated=applyBulkEdits(meta,new Set(["folder:123"]),{description:nextDoc.text,descriptionRichText:nextDoc},[]);
  assert.deepEqual(validateMetaNodes(annotated)[0].descriptionRichText,nextDoc);
  assert.throws(()=>applyBulkEdits(meta,new Set(["folder:123","shared:foreign"]),{description:nextDoc.text,descriptionRichText:nextDoc},[]),
    {message:messages.collabSharedLibraryRow});
});
