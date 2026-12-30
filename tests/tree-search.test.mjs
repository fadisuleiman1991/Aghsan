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

const { allNodeSearchValues, compileTreeColumnFilter, matchingAncestorIds, searchValuesMatch } =
  await import("../src/features/tree-editor/tree-search.ts");
const { compileFilter, defaultRule } = await import("../src/domain/filtering/filtering.ts");
const node = (id, parentId, more = {}) => ({ id, parentId, kind: "item", name: id, order: 0, description: "", props: [], ...more });

test("global search includes raw and translated text, nested properties and quiz prompts, not answer keys", () => {
  const item = node("Original", null, { quiz: {
    prompt: "question", choices: ["option"], correctAnswer: "private key", correctExplanation: "right", wrongExplanation: "wrong",
  } });
  const values = allNodeSearchValues(item, {
    cell: (_, key) => "displayed " + key,
    propertyEntries: (_, localized) => [["Group / Property", localized ? "translated" : "raw"]],
    translate: (_, source) => "localized " + source,
    hasTaskStatus: true, meta: true, quiz: true,
  });
  for (const value of ["Original", "displayed name", "displayed status", "displayed metaType", "Group / Property", "raw", "translated", "localized question"])
    assert.ok(values.includes(value), value);
  assert.ok(!values.includes("private key"));
});

test("empty search checks every field; exclusion is applied once", () => {
  const empty = { ...defaultRule(), operator: "empty" };
  const positive = compileFilter(empty);
  assert.equal(searchValuesMatch(["", "x"], empty, positive.test), false);
  assert.equal(searchValuesMatch(["", " "], empty, positive.test), true);
  assert.equal(searchValuesMatch(["", "x"], { ...empty, exclude: true }, positive.test), true);
});

test("saved code filters accept former localized text rules and current enum rules", () => {
  const labels = [{ source: "interface", values: { de: "Oberfläche", ar: "واجهة" } }];
  const old = { ...defaultRule(), value: "oberfl" };
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", old, labels).test("interface"), true);
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", { ...old, exclude: true }, labels).test("interface"), false);
  const current = { ...defaultRule("select"), values: ["interface"] };
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", current, labels).test("interface"), true);
  assert.equal(compileTreeColumnFilter("system-code", "p:sys-file-role", "select", current, labels).test("Oberfläche"), false);
});

test("outline and export preserve ancestor paths through and above the current scope", () => {
  const root = node("root", null), scope = node("scope", "root"), leaf = node("leaf", "scope"), other = node("other", "root");
  const kept = matchingAncestorIds([root, scope, leaf, other], [{ node: leaf }, { node: other }], n => n.id === "leaf");
  assert.deepEqual([...kept], ["leaf", "scope", "root"]);
});

const { projectFavoriteRows, projectFilteredExport, projectSearchOutline, projectShortcutRows, projectContextualFilteredHierarchy, visibleFilteredHierarchy } =
  await import("../src/features/tree-editor/tree-row-projections.ts");
const { flatten } = await import("../src/domain/trees/model.ts");
const hierarchy = rows => rows.map(({ node, parentId, depth }) => [node.id, parentId, depth]);

test("favorite rows skip nonmatches without mutating branch structure", () => {
  const nodes = [node("root", null), node("gap", "root"), node("fav", "gap"), node("other", null)];
  const matching = n => n.id === "root" || n.id === "fav";
  assert.deepEqual(hierarchy(projectFavoriteRows(flatten(nodes), matching)), [["root", null, 0], ["fav", "root", 1]]);
  assert.deepEqual(hierarchy(projectFavoriteRows(flatten(nodes, "root"), matching)), [["fav", null, 0]]);
  assert.equal(nodes[2].parentId, "gap");
});

test("shortcut-only and grouped rows use display ancestry, not original placement", () => {
  const nodes = [node("root", null), node("original", "root"), node("alias", null, { shortcutTo: "original" }), node("missing", null, { shortcutTo: "unknown" })];
  const matching = n => !!n.shortcutTo;
  assert.deepEqual(hierarchy(projectShortcutRows(nodes, matching, false)), [["alias", null, 0], ["missing", null, 0]]);
  assert.deepEqual(hierarchy(projectShortcutRows(nodes, matching, true)), [["original", null, 0], ["alias", "original", 1], ["missing", null, 0]]);
  assert.equal(nodes[2].parentId, null);
});

test("scoped outline and export share the match while export retains ancestors outside the scope", () => {
  const nodes = [node("outside", null), node("scope", "outside"), node("parent", "scope"), node("leaf", "parent"), node("nonmatch", "scope")];
  const rows = flatten(nodes, "scope");
  const matches = n => n.id === "leaf";
  assert.deepEqual(projectSearchOutline(nodes, rows, matches).map(({ node, depth }) => [node.id, depth]), [["parent", 0], ["leaf", 1]]);
  assert.deepEqual(projectFilteredExport(nodes, rows, matches).map(({ id, parentId }) => [id, parentId]),
    [["outside", null], ["scope", "outside"], ["parent", "scope"], ["leaf", "parent"]]);
  assert.deepEqual(projectFilteredExport(nodes, rows, () => false), []);
  const contextual=projectContextualFilteredHierarchy(nodes,rows,matches,false);
  assert.deepEqual(hierarchy(contextual.rows),[["parent",null,0],["leaf","parent",1]]);
  assert.deepEqual([...contextual.contextualIds],["parent"]);
  assert.deepEqual([...contextual.matchingIds],["leaf"]);
  assert.deepEqual([...contextual.branches],["parent"]);
  assert.deepEqual(visibleFilteredHierarchy(contextual.rows,new Set(["parent"])).map(row=>row.node.id),["parent"]);
  assert.deepEqual(visibleFilteredHierarchy(contextual.rows,new Set()).map(row=>row.node.id),["parent","leaf"]);
  const hidden=projectContextualFilteredHierarchy(nodes,rows,matches,true);
  assert.deepEqual(hierarchy(hidden.rows),[["leaf",null,0]]);
  assert.equal(hidden.contextualIds.size,0);
  assert.equal(nodes.find(n=>n.id==="leaf").parentId,"parent");
});

const { createTreeNodeComparator } = await import("../src/features/tree-editor/tree-sort.ts");

test("tree sorting uses raw numbers and dates, with missing values last in both directions", () => {
  const values = [node("high", null, { order: 10 }), node("missing", null), node("low", null, { order: 2 })];
  const options = {
    groupedShortcutView: false,
    language: "de",
    fieldInfo: () => ({ type: "number", options: [] }),
    cell: () => "display label",
    filterValue: ({ id, order }) => id === "missing" ? "" : String(order),
    auditFor: id => id === "missing" ? undefined : { createdAt: id === "high" ? 1700000000000 : 1600000000000 },
  };
  for (const key of ["p:score", "nodeCreatedAt"]) {
    for (const [dir, expected] of [[1, ["low", "high", "missing"]], [-1, ["high", "low", "missing"]]]) {
      const compare = createTreeNodeComparator({ ...options, sort: { key, dir } });
      assert.deepEqual([...values].sort(compare).map(({ id }) => id), expected);
    }
  }
});

test("shortcut-group roots sort by their original name and render natural numeric text order", () => {
  const roots = [node("large", null, { name: "Original 10" }), node("small", null, { name: "Original 2" })];
  const compare = createTreeNodeComparator({
    sort: { key: "shortcutOriginal", dir: 1 },
    groupedShortcutView: true,
    language: "en",
    fieldInfo: () => ({ type: "text", options: [] }),
    cell: (node, key) => key === "name" ? node.name : "same placeholder",
    filterValue: () => "",
    auditFor: () => undefined,
  });
  assert.deepEqual([...roots].sort(compare).map(({ id }) => id), ["small", "large"]);
});
test("value presence works for every filter type and across multiple values, ignoring stale comparison criteria",async()=>{
 const {togglePresenceRule,filterActive}=await import("../src/domain/filtering/filtering.ts");
 for(const [type,populated] of [["text","word"],["number","0"],["date","2026-12-25"],["select","option"],["selectText","free"],["tree","/path"]]){
   const initial={...defaultRule(type),value:"old",upperValue:"9",values:["old"],otherValues:true,exclude:true,join:"or"};
   const filled=togglePresenceRule(initial,type,"notEmpty");
   assert.equal(filled.join,"or");assert.equal(filled.value,"");assert.equal(filled.exclude,false);assert.equal(filled.values,undefined);
   const p=compileFilter({...filled,values:["old"],otherValues:true},type,["old"]);
   assert(p.test(populated));assert(!p.test(""));assert(!p.test("  "));
   assert(searchValuesMatch(["",populated],filled,p.test));
   const empty=togglePresenceRule(filled,type,"empty");
   const e=compileFilter({...empty,values:["old"]},type,["old"]);assert(e.test(""));assert(!e.test(populated));
   assert(!searchValuesMatch(["",populated],empty,e.test));assert(searchValuesMatch(["","  "],empty,e.test));
   assert(!filterActive(togglePresenceRule(empty,type,"empty")));
 }
});

test("Arabic harakat are ignored in real node searches, property filters, expressions and library search", async () => {
  const item = node("one", null, { name: "الْكِتَابُ", description: "مَدْرَسَةٌ" });
  const values = allNodeSearchValues(item, {
    cell: (n, key) => n[key] ?? "",
    propertyEntries: (_, localized) => [["التَّصْنِيفُ", localized ? "مَعْرِفَةٌ" : "عِلْمٌ"]],
    translate: (_, source) => source, hasTaskStatus: false, meta: false, quiz: false,
  });
  const rule = (value, operator="contains", caseSensitive=false) => ({...defaultRule(),value,operator,caseSensitive});
  for (const q of ["الكتاب","مَدرسة","التصنيف","علم","معرفة"])
    assert(searchValuesMatch(values,rule(q),compileFilter(rule(q)).test),q);
  for(const [op,query,value] of [
    ["equals","كِتَاب","كتابُ"],["startsWith","الكتاب","الْكِتَابُ مفيد"],
    ["endsWith","كِتَاب","هذا كتابٌ"],["wholeWord","كِتاب","هذا كِتَابٌ مفيد"],
    ["regex","^كِتَاب$","كتابٌ"],
  ]) assert(compileTreeColumnFilter("sample","p:text","text",rule(query,op,true)).test(value),op);
  assert(!compileFilter(rule("علم","wholeWord")).test("مُعَلِّمٌ"));
  assert(!compileFilter(rule("كتاب","equals")).test("كتابة"));
  assert(compileFilter(rule("Mädchen")).test("Madchen"));
  assert(compileFilter(rule("CAFE","equals")).test("Café"));
  assert(compileFilter(rule("cat")).test("CAT"));
  assert(!compileFilter(rule("cat","contains",true)).test("CAT"));
  assert(compileFilter(rule("امل","equals")).test("أمل"));
  assert(compileFilter(rule("كتاب","contains")).test("كِتَابۖ"));
  assert(!compileFilter({...rule("كتاب"),exclude:true}).test("كِتَابٌ"));
  assert(compileFilter(rule("كتاب","contains")).test("كتاب"));
  assert(!compileFilter({...defaultRule("select"),values:["كِتَاب"]},"select").test("كتاب"),"choice identity stays exact");
  const {compileLogicFilter}=await import("../src/domain/filtering/advanced-filter.ts");
  assert(compileLogicFilter({expressions:[],result:'{{name}} CONTAINS "كتاب" AND {{p:tag}} = "عِلْم"'},["name","p:tag"]).test(k=>k==="name"?"كِتَابٌ":"علم"));
  const {selectLibraryTrees}=await import("../src/domain/library/library-tree-selection.ts");
  const lib=[{id:"one",name:"كُتُبٌ",visibility:"public",owner:"u",folder:null},{id:"two",name:"Mädchen",owner:"u",visibility:"public",folder:null}];
  assert.deepEqual(selectLibraryTrees(lib,{language:"ar",search:"كتب"}).map(t=>t.id),["one"]);
  assert.deepEqual(selectLibraryTrees(lib,{language:"de",search:"Madchen"}).map(t=>t.id),["two"]);
  assert.equal(item.name,"الْكِتَابُ");
});

test("Unicode accent folding is shared by literal search, regex literals, saved expressions, outline, shortcuts and help",async()=>{
  const {foldSearchText}=await import("../src/domain/filtering/search-text.ts");
  const rule=(value,operator="equals",caseSensitive=false)=>({...defaultRule(),value,operator,caseSensitive});
  for(const [query,value] of [
    ["ا","أ"],["ا","إ"],["ا","آ"],["ا","ا\u0654"],["o","ö"],["o","õ"],["o","o\u0303"],
    ["cafe","CAFÉ"],["acao","ação"],["Mädchen","Ma\u0308dchen"],["हिंदी","हिदी"],["σ","σ"],
    ["😀 Cafe","😀 Café"],["שָׁלוֹם","שלום"],
  ]){
    assert(compileFilter(rule(query)).test(value),query+" = "+value);
    assert.equal(foldSearchText(query),foldSearchText(value));
  }
  assert(!compileFilter(rule("SS")).test("ß"),"no compatibility transliteration");
  assert(!compileFilter(rule("o")).test("ø"));
  assert(!compileFilter(rule("o","equals",true)).test("Ö"));
  assert(compileFilter(rule("O","equals",true)).test("Ö"));
  assert(compileFilter(rule("^Mädchen$","regex")).test("Madchen"));
  assert(compileFilter(rule("^أمل$","regex")).test("امل"));
  assert(compileFilter(rule("^õ$","regex")).test("ö"));
  assert(!compileFilter(rule("^[ö]$","regex")).test("o"));
  assert(compileFilter(rule("^[ö]$","regex")).test("ö"));
  assert(compileFilter(rule("\\p{M}","regex")).test("o\u0303"));
  assert(!compileFilter(rule("\\p{M}","regex")).test("o"));
  const {compileLogicFilter}=await import("../src/domain/filtering/advanced-filter.ts");
  assert(compileLogicFilter({expressions:[],result:'{{name}} CONTAINS "acao" AND {{p:tag}} = "امل"'},["name","p:tag"]).test(k=>k==="name"?"Ação":"أمل"));
  const {visibleOutline}=await import("../src/domain/trees/tree-traversal.ts");
  const {searchShortcutNodes}=await import("../src/domain/trees/node-shortcuts.ts");
  const tree=[node("root",null,{name:"Folder"}),node("child","root",{name:"Mädchen Ação"})];
  assert.deepEqual(visibleOutline(tree,null,new Set(["root"]),"Madchen").map(r=>r.node.id),["root","child"]);
  assert.deepEqual(searchShortcutNodes(tree,"madchen acao",n=>n.name).map(n=>n.id),["child"]);
  const {findHelpTopics}=await import("../src/workspace/help-topics.ts");
  const {messages}=await import("../src/shared/i18n/translations.ts");
  assert(findHelpTopics("Übersicht",msg=>msg===messages.helpSearchTitle?"Übersicht":msg).includes("search"));
  assert(findHelpTopics("Ubersicht",msg=>msg===messages.helpSearchTitle?"Übersicht":msg).includes("search"));
});
