import test from "node:test";
import assert from "node:assert/strict";
import {compileSmartSearch,boundedDamerauDistance,smartSearchEnabled} from "../src/domain/filtering/smart-search.ts";
import {compileFilter,defaultRule} from "../src/domain/filtering/filtering.ts";
import {parsePortableSettings} from "../src/shared/preferences/portable-settings.ts";
import {adaptTreeSettings} from "../src/features/import/tree-settings.ts";

test("smart search ranks exact, word matches, inflections, typos and limited related tokens",()=>{
  const matcher=compileSmartSearch("invoice");
  assert.equal(matcher.score(["Invoice"]),0);
  assert.equal(matcher.score(["Invoice document"]),1);
  assert(matcher.score(["Invocie"])>1);
  assert.equal(matcher.score(["unrelated"]),undefined);
  assert.equal(boundedDamerauDistance([...("invocie")],[...("invoice")],1),1);
  assert.equal(boundedDamerauDistance(["😀","a"],["a","😀"],1),1);
  assert(compileSmartSearch("Rechung").score(["Rechnung"])!==undefined);
  assert(compileSmartSearch("مدرسه").score(["مدرسة"])!==undefined);
  assert(compileSmartSearch("acao").score(["Ação"])!==undefined);
  assert(compileSmartSearch("connecting").score(["connected"])!==undefined);
  const multi=compileSmartSearch("invoice payment receipt");
  assert.equal(multi.score(["invoice","payment","receipt"]),2);
  assert(multi.score(["invoice","payment"])>=20);
  assert.equal(multi.score(["invoice"]),undefined);
  assert.equal(compileSmartSearch("invoice payment 12").score(["invoice","payment","123"]),undefined);
  assert.equal(compileSmartSearch("invoice 12 13").score(["12","13"]),undefined);
  assert.equal(compileSmartSearch("12").score(["123"]),undefined);
  assert.equal(compileSmartSearch("ab").score(["abc"]),undefined);
  assert.equal(compileSmartSearch("invoice",true).score(["Invoice"]),undefined);
  assert.equal(compileSmartSearch("AB-12").score(["AB-123"]),undefined);
  assert.equal(compileSmartSearch("C++").score(["C"]),undefined);
  assert.equal(compileSmartSearch("a".repeat(200)).score(["b".repeat(200)]),undefined);
  // Exact tokens beyond a bounded fuzzy candidate list still participate.
  assert.equal(compileSmartSearch("invoice receipt").score([Array.from({length:400},(_,i)=>"word"+i).join(" ")+" invoice","receipt"]),2);
});
test("smart mode stays independent of column, typed, regex, negative and logical filters and persists through portable settings",()=>{
  const rule={...defaultRule(),field:"all",smart:true};
  assert(smartSearchEnabled(rule,"text"));
  for(const operator of ["equals","startsWith","endsWith","wholeWord","regex","empty","notEmpty"])assert(!smartSearchEnabled({...rule,operator},"text"));
  assert(!smartSearchEnabled({...rule,exclude:true},"text"));
  assert(!smartSearchEnabled({...rule,logic:{expressions:[],result:"true"}},"text"));
  for(const type of ["number","select","selectText","date","tree"])assert(!smartSearchEnabled(rule,type));
  assert(!smartSearchEnabled(rule,"text","link"));
  assert(!smartSearchEnabled({...rule,smart:undefined},"text"));
  assert(!compileFilter({...rule,value:"invocie"}).test("invoice"),"ordinary literal filter never becomes fuzzy");
  const session={search:"invocie",searchOptions:rule,sort:null,filters:{}};
  const bundle={format:"aghsan-settings-v1",scope:"tree",values:{},session};
  assert.equal(parsePortableSettings(bundle,"tree").session.searchOptions.smart,true);
  assert.equal(adaptTreeSettings(bundle,{nodes:[],propertyDefinitions:[]}).session.searchOptions.smart,true);
  assert.throws(()=>parsePortableSettings({...bundle,session:{...session,searchOptions:{...rule,smart:"true"}}},"tree"));
});
test("bounded smart matching processes 12,000 synthetic nodes without external calls",()=>{
  const query=compileSmartSearch("rechung versand");
  let hits=0;
  const start=performance.now();
  for(let i=0;i<12000;i++){
    const values=i%1000===0?["Rechnung "+i,"Versand"]:["Artikel "+i,"Andere Beschreibung "+i,"Lager"];
    if(query.score(values)!==undefined)hits++;
  }
  assert.equal(hits,12);
  const elapsed=performance.now()-start;
  console.log("Smart search 12k synthetic nodes:",Math.round(elapsed),"ms");
  assert(elapsed<5000,"bounded local matching should finish well below five seconds");
});
