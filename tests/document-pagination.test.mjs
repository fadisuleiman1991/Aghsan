import test from "node:test";
import assert from "node:assert/strict";
import {planDocumentColumns} from "../src/features/export/document-pagination.ts";

const row=(id,parent=null,more={})=>({id,parent,depth:parent?1:0,level:parent?"item":"category",leaf:true,heading:false,height:10,width:20,available:100,mergeable:true,...more});
const header=(id,parent=null,more={})=>row(id,parent,{heading:true,leaf:false,mergeable:false,height:5,...more});
const ids=plan=>plan.columns.map(col=>col.flatMap(line=>line.rows.map(r=>r.id)));
const countMerged=plan=>plan.columns.flat().filter(line=>line.rows.length>1).map(l=>l.rows.map(r=>r.id));
const verify=(plan,rows,cap=100)=>{
  assert.deepEqual(ids(plan).flat(),rows.map(r=>r.id));
  for(const col of plan.columns){
    assert(col.reduce((sum,line)=>sum+line.height,0)<=cap);
    assert(col.length>0);
    for(const line of col) if(line.rows.length>1){
      assert(line.width<=line.rows[0].available);
      assert(line.rows.every(r=>r.leaf&&r.mergeable&&r.parent===line.rows[0].parent&&r.depth===line.rows[0].depth&&r.level===line.rows[0].level));
    }
  }
};
test("pagination moves a small branch prefix only within adjacent columns",()=>{
  const rows=[...Array.from({length:9},(_,i)=>row("p"+i,null,{mergeable:false})),header("g"),row("a","g",{height:5}),row("b","g",{height:10}),row("c","g",{height:10}),row("q",null,{height:70,mergeable:false})];
  const plan=planDocumentColumns(rows,100,5);
  assert(plan.changed);
  assert.deepEqual(ids(plan),[rows.slice(0,9).map(r=>r.id),rows.slice(9).map(r=>r.id)]);
  verify(plan,rows);
});
test("pagination compacts consecutive siblings before the original break",()=>{
  const rows=[header("g",null,{height:10}),...Array.from({length:10},(_,i)=>row("leaf"+i,"g")),row("after",null,{height:90,mergeable:false}),row("later",null,{height:100,mergeable:false})];
  const plan=planDocumentColumns(rows,100,5);
  assert(plan.changed);
  assert.deepEqual(countMerged(plan),[["leaf0","leaf1"]]);
  assert.deepEqual(ids(plan)[2],["later"]);
  verify(plan,rows);
});
test("pagination extends pairs to triples only when required and fits the measured width",()=>{
  const rows=[header("g",null,{height:90}),row("a","g",{height:3,width:25}),row("b","g",{height:3,width:25}),row("c","g",{height:3,width:25}),row("d","g",{height:6,width:80,mergeable:false})];
  const plan=planDocumentColumns(rows,100,5);
  assert(plan.changed);
  assert.deepEqual(countMerged(plan),[["a","b","c"]]);
  assert.equal(plan.columns.length,1);
  verify(plan,rows);
});
test("pagination does not merge across a parent or level or an oversized line",()=>{
  const rows=[header("g",null,{height:90}),row("a","g",{height:5,width:60}),row("b","g",{height:5,width:60}),row("c","g",{height:5,width:60})];
  const plan=planDocumentColumns(rows,100,5);
  assert.equal(plan.changed,false);
  assert.deepEqual(countMerged(plan),[]);
  verify(plan,rows);
  const mixed=[header("g",null,{height:90}),row("a","g",{height:5}),row("b","g",{height:5,level:"other"}),row("c","g",{height:5})];
  assert.equal(planDocumentColumns(mixed,100,5).changed,false);
});
test("pagination rejects a move that would displace later columns or create a large gap",()=>{
  const rows=[...Array.from({length:8},(_,i)=>row("p"+i,null,{mergeable:false})),header("g",null,{height:10}),row("a","g"),row("b","g"),row("c","g"),row("q",null,{height:80,mergeable:false}),row("later",null,{height:100,mergeable:false})];
  const plan=planDocumentColumns(rows,100,5);
  assert.equal(plan.changed,false);
  verify(plan,rows);
});
test("pagination leaves one-column documents and unsupported metrics unchanged",()=>{
  const rows=[header("g"),row("a","g"),row("b","g")];
  const plan=planDocumentColumns(rows,100,5);
  assert.equal(plan.changed,false);
  assert.equal(planDocumentColumns([row("big",null,{height:101})],100,5),undefined);
  assert.equal(planDocumentColumns(rows,0,5),undefined);
  verify(plan,rows);
});

test("document optimization uses explicit breaks and preserves exact exported text without empty paragraphs",async()=>{
  const {createWord}=await import("../src/features/export/word.ts");
  const {printTree}=await import("../src/features/export/pdf.ts");
  const {measureDocumentPlan}=await import("../src/features/export/document-format-plan.ts");
  const {default:JSZip}=await import("jszip");
  global.window={location:{origin:"https://test.example"}};
  global.document={createElement:()=>({getContext:()=>({measureText:value=>({width:value.length*5})})})};
  const options={balanceDocumentColumns:true,compact:false,color:"#203549",font:"Arial",size:12,rtl:false,sum:false,language:"en",pageColumns:2,pageNumbers:false,toc:false,template:"{{name}}",imageMode:"link",excelStyled:true,fields:["name"]};
  const node=(id,parentId,kind,order)=>({id,parentId,kind,name:id,order,color:"#226d55",description:"",image:"",props:[],done:false});
  // Find a deliberately near-boundary split using the renderer's actual
  // geometry rather than coupling this fixture to hardcoded line counts.
  for(const kind of ["word","print"]){
    let tree,plan;
    for(let n=16;n<80&&!plan?.omitted.size;n++){
      tree={id:"test",name:"Test",type:"content",nodes:[node("group",null,"category",0),...Array.from({length:n},(_,i)=>node("leaf"+i,"group","item",i))]};
      plan=measureDocumentPlan(tree,options,kind);
    }
    assert(plan,kind);
    assert(plan.omitted.size>0);
    if(kind==="word"){
      const zip=await JSZip.loadAsync(await (await createWord(tree,options)).arrayBuffer());
      const xml=await zip.file("word/document.xml").async("string");
      assert(xml.includes(" | "));
      assert(!/<w:p>(?:<w:pPr>.*?<\/w:pPr>)?<\/w:p>/.test(xml));
      const texts=[...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].flatMap(match=>match[1].split(" | "));
      assert.deepEqual(texts,tree.nodes.map(n=>n.name));
      for(const paragraph of xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)){const v=paragraph[0];if(v.includes('w:type="column"')) assert(v.indexOf('w:type="column"')<v.indexOf("<w:t"),"column break is before its target text");}
      const old=await JSZip.loadAsync(await (await createWord(tree,{...options,balanceDocumentColumns:false})).arrayBuffer());
      assert(!(await old.file("word/document.xml").async("string")).includes(" | "));
    }else{
      let html="";
      const popup={document:{write:s=>html=s,close(){},images:[]},focus(){},print(){}};
      printTree(tree,options,popup);
      assert(html.includes('class="planned-page'));
      assert(html.includes(" | "));
      assert(!/<li>\s*<\/li>/.test(html));
      for(const {name} of tree.nodes)assert(html.includes(name),name);
      printTree(tree,{...options,balanceDocumentColumns:false},popup);
      assert(!html.includes('class="planned-page'));
    }
  }
});

test("pagination tolerates progressively larger gaps at higher level transitions",async()=>{
  const {permittedColumnGap}=await import("../src/features/export/document-pagination.ts");
  assert.equal(permittedColumnGap(row("a"),row("b")),.15);
  assert.equal(permittedColumnGap(row("a",null,{depth:2}),row("b",null,{depth:1})),.20);
  assert.equal(permittedColumnGap(row("a",null,{depth:4}),row("b")),.30);
  assert.equal(permittedColumnGap(row("a",null,{depth:99}),row("b")),.30);
});

test("deep item to higher category prefers the new page over a mixed column",()=>{
  // The new top-level heading is near the end of the last column on page 1.
  const rows=[
    ...Array.from({length:10},(_,i)=>row("earlier"+i,null,{depth:3,mergeable:false})),
    ...Array.from({length:8},(_,i)=>row("low"+i,"lower",{depth:4,mergeable:false})),
    header("new-root",null,{height:5}),
    row("new-child","new-root",{height:5,mergeable:false}),
    ...Array.from({length:8},(_,i)=>row("next"+i,"new-root",{height:10,mergeable:false})),
  ];
  const plan=planDocumentColumns(rows,100,5,100,[10,10,8],2);
  assert(plan.changed);
  assert.equal(ids(plan)[2][0],"new-root");
  assert.deepEqual(ids(plan)[0],rows.slice(0,10).map(r=>r.id));
  verify(plan,rows);
});
test("higher heading at the top of a page absorbs lower spill by merging earlier siblings",()=>{
  const rows=[
    ...Array.from({length:10},(_,i)=>row("first"+i,null,{depth:3,mergeable:false})),
    ...Array.from({length:10},(_,i)=>row("low"+i,"lower",{depth:4,width:15})),
    row("spill","lower",{depth:4,width:15}),
    header("new-root",null,{height:10}),
    ...Array.from({length:8},(_,i)=>row("child"+i,"new-root",{height:10,mergeable:false})),
    row("last",null,{height:100,mergeable:false}),
  ];
  const plan=planDocumentColumns(rows,100,5,100,[10,10,10,1],2);
  assert(plan.changed);
  assert.equal(ids(plan)[2][0],"new-root");
  assert.deepEqual(ids(plan)[0],rows.slice(0,10).map(r=>r.id));
  assert.deepEqual(ids(plan)[3],["last"]);
  assert.deepEqual(countMerged(plan),[["low0","low1"]]);
  verify(plan,rows);
  const unmerged=rows.map(r=>({...r,mergeable:false}));
  const disabled=planDocumentColumns(unmerged,100,5,100,[10,10,10,1],2);
  assert.equal(countMerged(disabled).length,0);
  assert.equal(ids(disabled)[2][0],"spill");
  verify(disabled,unmerged);
});
test("early gap rules stay strict while final sibling separation may use whitespace on the same page",async()=>{
  const {permittedColumnGap}=await import("../src/features/export/document-pagination.ts");
  const rows=[header("section",null,{height:10}),row("a","section",{height:50,mergeable:false}),header("sub","section",{height:5,depth:1}),row("b","sub",{height:25,depth:2,mergeable:false})];
  const plan=planDocumentColumns(rows,100,5,100,[4],2);
  assert(plan.changed);
  // Earlier sibling separation may introduce a lower-level break. The
  // final hierarchy-first pass rejoins this 90-unit parent without changing
  // the strict gap rules or adding a page.
  assert.deepEqual(ids(plan),[["section","a","sub","b"]]);
  assert.equal(Math.ceil(plan.columns.length/2),1);
  assert.equal(permittedColumnGap(header("p"),row("c","p",{depth:4})),.15);
  assert.equal(permittedColumnGap(row("x","old",{depth:3}),header("root")),.30);
  verify(plan,rows);
});
test("document merge preference is default on and remains separate from the layout opt in",async()=>{
  const {parsePortableSettings}=await import("../src/shared/preferences/portable-settings.ts");
  const settings={format:"aghsan-settings-v1",scope:"tree",values:{export:{balanceDocumentColumns:true,allowDocumentItemMerging:false}}};
  assert.deepEqual(parsePortableSettings(settings,"tree").values.export,settings.values.export);
  assert.throws(()=>parsePortableSettings({...settings,values:{export:{allowDocumentItemMerging:"false"}}},"tree"));
  const {measureDocumentPlan}=await import("../src/features/export/document-format-plan.ts");
  global.window={location:{origin:"https://test.example"}};
  global.document={createElement:()=>({getContext:()=>({measureText:value=>({width:value.length*5})})})};
  const options={balanceDocumentColumns:true,compact:false,color:"#203549",font:"Arial",size:12,rtl:false,sum:false,language:"en",pageColumns:2,pageNumbers:false,toc:false,template:"{{name}}",imageMode:"link",excelStyled:true,fields:["name"]};
  const node=(id,parentId,kind,order)=>({id,parentId,kind,name:id,order,color:"#226d55",description:"",image:"",props:[],done:false});
  let tree,plan;
  for(let n=16;n<80&&!plan?.omitted.size;n++){
    tree={id:"test",name:"Test",type:"content",nodes:[node("group",null,"category",0),...Array.from({length:n},(_,i)=>node("leaf"+i,"group","item",i))]};
    plan=measureDocumentPlan(tree,options,"word");
  }
  assert(plan?.omitted.size>0);
  assert.equal(measureDocumentPlan(tree,{...options,balanceDocumentColumns:false,allowDocumentItemMerging:true},"word"),undefined);
  assert.equal(measureDocumentPlan(tree,{...options,allowDocumentItemMerging:false},"word")?.omitted.size??0,0);
});

test("major page boundary may allow a shorter final column but no blank column",()=>{
  const rows=[
    ...Array.from({length:10},(_,i)=>row("top"+i,null,{depth:4,mergeable:false})),
    ...Array.from({length:6},(_,i)=>row("lower"+i,"old",{depth:4,mergeable:false})),
    header("new-root",null,{height:10}),
    row("new-child","new-root",{height:30,mergeable:false}),
    ...Array.from({length:8},(_,i)=>row("other"+i,"new-root",{height:10,mergeable:false})),
  ];
  const plan=planDocumentColumns(rows,100,5,100,[10,8,8],2);
  assert(plan.changed);
  assert.equal(ids(plan)[2][0],"new-root");
  // Retain the intact 100-unit top sibling run and 60-unit lower run;
  // the new hierarchy-first final pass must not split them to get 80/80.
  assert.equal(plan.columns[0].reduce((n,l)=>n+l.height,0),100);
  assert.equal(plan.columns[1].reduce((n,l)=>n+l.height,0),60);
  assert.equal(countMerged(plan).length,0);
  verify(plan,rows);
});

test("a small branch may start on the second column without forcing a fresh page",()=>{
  const rows=[
    ...Array.from({length:10},(_,i)=>row("prior"+i,"lower",{height:10,depth:4,mergeable:false})),
    header("small-root",null,{height:10}),
    row("small-child","small-root",{height:20,mergeable:false}),
    ...Array.from({length:7},(_,i)=>row("next"+i,"other",{height:10,mergeable:false})),
  ];
  const plan=planDocumentColumns(rows,100,5,100,[10,9],2);
  assert.equal(ids(plan)[1][0],"small-root");
  assert.equal(plan.columns.length,2);
  verify(plan,rows);
});

test("final sibling pass separates multi-column branches without increasing page count",()=>{
  // These are actual item nodes with children, not category headings.
  // The earlier passes leave b's title in a's column.
  const rows=[
    row("a",null,{leaf:false,height:10,mergeable:false}),
    row("a1","a",{height:70,mergeable:false}),
    row("b",null,{leaf:false,height:5,mergeable:false}),
    ...Array.from({length:5},(_,i)=>row("b"+i,"b",{height:30,mergeable:false})),
  ];
  const initial=[3,3,2];
  const plan=planDocumentColumns(rows,100,5,100,initial,2);
  assert(plan.changed);
  // The new final page-alignment pass may skip the unused second column
  // on page 1 while preserving the original two-page budget.
  assert.deepEqual(ids(plan),[["a","a1"],[],["b","b0","b1"],["b2","b3","b4"]]);
  assert.equal(Math.ceil(plan.columns.length/2),Math.ceil(initial.length/2));
  verify({...plan,columns:plan.columns.filter(c=>c.length)},rows);
  assert.equal(countMerged(plan).length,0);
});

test("final sibling pass does not grow the page budget or disturb unrelated columns",()=>{
  const rows=[
    row("a",null,{leaf:false,height:10,mergeable:false}),
    row("a1","a",{height:70,mergeable:false}),
    row("b",null,{leaf:false,height:5,mergeable:false}),
    ...Array.from({length:5},(_,i)=>row("b"+i,"b",{height:30,mergeable:false})),
    row("later","different",{height:100,mergeable:false}),
  ];
  const plan=planDocumentColumns(rows,100,5,100,[3,3,2,1],2);
  assert.deepEqual(ids(plan).at(-1),["later"]);
  assert(Math.ceil(plan.columns.length/2)<=2);
  assert.deepEqual(ids(plan)[0],["a","a1"]);
  verify(plan,rows);
});

test("final sibling pass keeps mixed columns if separation would require another page",()=>{
  const rows=[
    row("a",null,{leaf:false,height:10,mergeable:false}),
    row("a1","a",{height:70,mergeable:false}),
    row("b",null,{leaf:false,height:20,mergeable:false}),
    ...Array.from({length:4},(_,i)=>row("b"+i,"b",{height:25,mergeable:false})),
  ];
  const plan=planDocumentColumns(rows,100,5,100,[3,4],2);
  assert.deepEqual(ids(plan),[["a","a1","b"],["b0","b1","b2","b3"]]);
  assert.equal(plan.changed,false);
  verify(plan,rows);
});

test("page alignment moves a multi-column branch to the next page without requiring another page",()=>{
  const rows=[
    row("first","x",{depth:2,height:100,mergeable:false}),
    row("previous","x",{depth:2,height:55,mergeable:false}),
    row("branch","y",{depth:1,height:5,leaf:false,mergeable:false}),
    ...Array.from({length:7},(_,i)=>row("child"+i,"branch",{depth:2,height:15,mergeable:false})),
  ];
  const input=planDocumentColumns(rows,100,5,100,undefined,2);
  assert(input.changed);
  assert.equal(ids(input)[2][0],"branch");
  assert.equal(Math.ceil(input.columns.length/2),2);
  assert.deepEqual(ids(input).flat(),rows.map(r=>r.id));
  // The original first page contains as little as 55% of its second
  // column after the move; the final stage is bounded by pages, not gaps.
  assert.deepEqual(ids(input)[1],["previous"]);
  verify(input,rows);
});

test("page alignment leaves a later-column branch alone if moving it needs another page",()=>{
  const rows=[
    row("first",null,{height:100,mergeable:false}),
    row("branch","other",{height:20,leaf:false,depth:0,mergeable:false}),
    ...Array.from({length:14},(_,i)=>row("child"+i,"branch",{height:20,mergeable:false})),
  ];
  const plan=planDocumentColumns(rows,100,5,100,[1,5,5,5],2);
  // This branch occupies three full columns. Skipping the second column
  // of page 1 would force page 3, so keep its existing start.
  assert.equal(ids(plan)[1][0],"branch");
  assert.equal(plan.columns.length,4);
  assert.equal(Math.ceil(plan.columns.length/2),2);
  verify(plan,rows);
});

test("Word browser PDF and archive PDF honor page skips without empty text paragraphs",async()=>{
  const {createWord}=await import("../src/features/export/word.ts");
  const {printTree}=await import("../src/features/export/pdf.ts");
  const {createArchivePdf}=await import("../src/features/export/archive-pdf.ts");
  const {measureDocumentPlan}=await import("../src/features/export/document-format-plan.ts");
  const {default:JSZip}=await import("jszip");
  global.window={location:{origin:"https://test.example"}};
  let savedPages=0,draws=[];
  const ctx={measureText:value=>({width:value.length*5}),scale(){},fillRect(){},fillText(value,x,y){draws.push({value,x,y,page:savedPages});}};
  global.document={createElement:()=>({getContext:()=>ctx,toBlob:callback=>{savedPages++;callback(new Blob([new Uint8Array([0xff,0xd8,0xff,0xd9])],{type:"image/jpeg"}));}})};
  const options={balanceDocumentColumns:true,allowDocumentItemMerging:false,compact:false,color:"#203549",font:"Arial",size:12,rtl:false,sum:false,language:"en",pageColumns:2,pageNumbers:false,toc:false,template:"{{name}}",imageMode:"link",excelStyled:true,fields:["name"]};
  const node=(id,parentId,order)=>({id,parentId,kind:"item",name:id,order,color:"#226d55",description:"",image:"",props:[],done:false});
  const tree=n=>({id:"test",name:"Test",type:"content",nodes:[node("rootA",null,0),...Array.from({length:15},(_,i)=>node("a"+i,"rootA",i)),node("rootB",null,1),...Array.from({length:n},(_,i)=>node("b"+i,"rootB",i))]});
  const wordTree=tree(48);
  const wp=measureDocumentPlan(wordTree,options,"word");
  assert.equal(wp.lines.get("rootB").before,"page");
  assert.equal(wp.columns[1].length,0);
  const zip=await JSZip.loadAsync(await (await createWord(wordTree,options)).arrayBuffer());
  const xml=await zip.file("word/document.xml").async("string");
  const paragraph=[...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(m=>m[0]).find(p=>p.includes(">rootB</w:t>"));
  assert(paragraph.includes("<w:pageBreakBefore"));
  assert(!/<w:p>(?:<w:pPr>.*?<\/w:pPr>)?<\/w:p>/.test(xml));
  const texts=[...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map(m=>m[1]);
  assert.deepEqual(texts,wordTree.nodes.map(n=>n.name));

  const printTreeData=tree(64);
  let html="";
  printTree(printTreeData,options,{document:{write:s=>html=s,close(){},images:[]},focus(){},print(){}});
  assert.equal((html.match(/<main class="planned-page/g)||[]).length,2);
  assert(html.includes('class="planned-page planned-page-break"'));
  assert(!/<li>\s*<\/li>/.test(html));

  const archiveTree=tree(62);
  const archive=await createArchivePdf(archiveTree,options);
  assert.equal(archive.type,"application/pdf");
  assert.equal(savedPages,2);
  const rootB=draws.find(d=>d.value.includes("rootB"));
  assert.equal(rootB.page,1);
  assert.equal(rootB.x,72);
});

test("long branch can use the unused column on the same final page budget",()=>{
  const rows=[
    row("first","other",{height:100,mergeable:false}),
    row("branch","different",{height:20,leaf:false,depth:0,mergeable:false}),
    ...Array.from({length:49},(_,i)=>row("child"+i,"branch",{height:20,mergeable:false})),
  ];
  const initial=[1,...Array(10).fill(5)];
  const plan=planDocumentColumns(rows,100,5,100,initial,2);
  assert.equal(plan.columns.length,12);
  assert.equal(Math.ceil(plan.columns.length/2),Math.ceil(initial.length/2));
  assert.equal(plan.columns[1].length,0);
  assert.equal(ids(plan)[2][0],"branch");
  verify({...plan,columns:plan.columns.filter(c=>c.length)},rows);
});


test("page cohesion prioritizes a whole higher branch over its descendant column breaks",()=>{
  // The final root fits two columns but the previous algorithm started
  // it in column 2 and preserved the descendant's clean break on page 2.
  const layout=[
    [19,[[9,[6,8,26]],[10,[5,23,17,11]]]] ,
    [6,[[7,[12,18]],[13,[25,11,25,23]]]]
  ];
  const rows=layout.flatMap(([rootHeight,children],b)=>[
    header("root"+b,null,{height:rootHeight,depth:0}),
    ...children.flatMap(([childHeight,items],c)=>[
      header("child"+b+"-"+c,"root"+b,{height:childHeight,depth:1}),
      ...items.map((height,i)=>row("leaf"+b+"-"+c+"-"+i,"child"+b+"-"+c,{depth:2,height,mergeable:false}))
    ])
  ]);
  const plan=planDocumentColumns(rows,100,5,100,undefined,2);
  assert(plan.changed);
  const own=ids(plan).map((col,i)=>col.some(id=>id==="root1"||id.startsWith("child1-")||id.startsWith("leaf1-"))?i:-1).filter(i=>i>=0);
  assert.deepEqual(own,[2,3]);
  assert.equal(ids(plan)[2][0],"root1");
  assert.equal(Math.ceil(plan.columns.length/2),2);
  assert.deepEqual(ids(plan).slice(0,2).flat(),rows.slice(0,10).map(r=>r.id));
  assert.equal(countMerged(plan).length,0);
  verify(plan,rows);
});

test("page cohesion tries another legal break instead of splitting an item parent",()=>{
  const layout=[
    [14,[[18,true,[5,7,17,31]],[18,false,[29,31,9,23]]]],
    [17,[[15,false,[11,29,15]],[13,false,[13,31,9,23]]]]
  ];
  const rows=layout.flatMap(([rootHeight,children],b)=>[
    header("root"+b,null,{height:rootHeight,depth:0}),
    ...children.flatMap(([height,heading,items],c)=>[
      row("child"+b+"-"+c,"root"+b,{height,heading,leaf:false,depth:1,mergeable:false}),
      ...items.map((height,i)=>row("leaf"+b+"-"+c+"-"+i,"child"+b+"-"+c,{depth:2,height,mergeable:false}))
    ])
  ]);
  const plan=planDocumentColumns(rows,100,5,100,undefined,2);
  assert(plan.changed);
  const own=ids(plan).map((col,i)=>col.some(id=>id==="root1"||id.startsWith("child1-")||id.startsWith("leaf1-"))?i:-1).filter(i=>i>=0);
  assert.deepEqual(own,[4,5]);
  assert.equal(ids(plan)[4][0],"root1");
  assert.equal(ids(plan)[5][0],"child1-1");
  assert.equal(Math.ceil(plan.columns.length/2),3);
  assert.equal(countMerged(plan).length,0);
  verify({...plan,columns:plan.columns.filter(c=>c.length)},rows);
});


test("final column balancing repartitions only within each fixed page",()=>{
  const rows=Array.from({length:18},(_,i)=>row("row"+i,"unrelated"+i,{height:10,mergeable:false}));
  const plan=planDocumentColumns(rows,100,5,100,[8,2,7,1],2);
  assert(plan.changed);
  assert.deepEqual(plan.columns.map(c=>c.reduce((sum,line)=>sum+line.height,0)),[50,50,40,40]);
  assert.deepEqual(ids(plan).slice(0,2).flat(),rows.slice(0,10).map(r=>r.id));
  assert.deepEqual(ids(plan).slice(2,4).flat(),rows.slice(10).map(r=>r.id));
  assert.equal(countMerged(plan).length,0);
  verify(plan,rows);
});

test("final page balance preserves intact sibling groups over minor height gains",()=>{
  const rows=[
    header("parentA",null,{height:10}),
    row("a1","parentA",{height:20,mergeable:false}),
    row("a2","parentA",{height:30,mergeable:false}),
    header("parentB",null,{height:10}),
    row("b1","parentB",{height:10,mergeable:false}),
    row("b2","parentB",{height:20,mergeable:false})
  ];
  const plan=planDocumentColumns(rows,100,5,100,[3,3],2);
  assert.deepEqual(ids(plan),[["parentA","a1","a2"],["parentB","b1","b2"]]);
  assert.equal(plan.changed,false);
  verify(plan,rows);
  // No protected start here: moving the last child would make 50/50,
  // but 60/40 is preferable to splitting a parent and its leaf run.
  const smallGain=[
    header("parent",null,{height:10}),
    row("first","parent",{height:20,mergeable:false}),
    row("second","parent",{height:20,mergeable:false}),
    row("third","parent",{height:10,mergeable:false}),
    row("unrelated","elsewhere",{height:40,mergeable:false}),
  ];
  const kept=planDocumentColumns(smallGain,100,5,100,[4,1],2);
  assert.deepEqual(ids(kept),[["parent","first","second","third"],["unrelated"]]);
  assert.equal(kept.changed,false);
});

test("final balance keeps the highest fitting complete branch before equalizing column heights",()=>{
  // The old final pass tore an intact 90-unit branch into 50/50 columns.
  // It also failed to restore the branch from a balanced initial partition.
  const branch=[
    header("root",null,{height:10}),
    ...Array.from({length:8},(_,i)=>row("leaf"+i,"root",{height:10,mergeable:false})),
  ];
  const rows=[...branch,row("other","elsewhere",{height:10,mergeable:false})];
  for(const initial of [[9,1],[5,5]]){
    const plan=planDocumentColumns(rows,100,5,100,initial,2);
    assert.deepEqual(ids(plan),[branch.map(r=>r.id),["other"]]);
    assert.equal(plan.changed,initial[0]===5);
    assert.equal(Math.ceil(plan.columns.length/2),1);
    verify(plan,rows);
  }
  // With no unrelated content, one intact column is preferable to two
  // equal halves. A later page may not shift, even if a slot is unused.
  const whole=branch.slice(0,8);
  const reunited=planDocumentColumns(whole,100,5,100,[4,4],2);
  assert.deepEqual(ids(reunited),[whole.map(r=>r.id)]);
  assert(reunited.changed);
  verify(reunited,whole);
  // Earlier compaction makes this formerly oversized root fit in one
  // measured column. Final balancing must not undo the grouping or merge.
  const compacted=[header("compact",null,{height:10}),
    ...Array.from({length:10},(_,i)=>row("short"+i,"compact",{height:10,width:20}))];
  const merged=planDocumentColumns(compacted,100,5,100,[10,1],2);
  assert.deepEqual(ids(merged),[compacted.map(r=>r.id)]);
  assert.deepEqual(countMerged(merged),[["short0","short1"]]);
  verify(merged,compacted);
  const following=Array.from({length:12},(_,i)=>row("following"+i,"other"+i,{height:10,mergeable:false}));
  const multi=planDocumentColumns([...whole,...following],100,5,100,[4,4,6,6],2);
  assert.deepEqual(ids(multi).slice(0,2),[whole.map(r=>r.id),[]]);
  assert.deepEqual(ids(multi).slice(2).flat(),following.map(r=>r.id));
  assert.equal(Math.ceil(multi.columns.length/2),2);
  verify({...multi,columns:multi.columns.filter(c=>c.length)},[...whole,...following]);
});

test("final balance descends into fitting child groups when their ancestor exceeds a column",()=>{
  const inner=[
    header("inner","outer",{height:10,depth:1}),
    ...Array.from({length:8},(_,i)=>row("inside"+i,"inner",{depth:2,height:10,mergeable:false})),
  ];
  const rows=[header("outer",null,{height:10}),...inner,
    row("tail1","outer",{depth:1,height:10,mergeable:false}),
    row("tail2","outer",{depth:1,height:10,mergeable:false})];
  // The 120-unit outer branch cannot fit. Its inner 90-unit branch can;
  // retaining that lower group outranks the former 60/60 visual balance.
  const plan=planDocumentColumns(rows,100,5,100,[6,6],2);
  assert.deepEqual(ids(plan),[rows.slice(0,10).map(r=>r.id),["tail1","tail2"]]);
  assert(plan.changed);
  assert.equal(Math.ceil(plan.columns.length/2),1);
  verify(plan,rows);
});

test("final hierarchy priority uses measured column capacity including the first-page title",()=>{
  const branch=[header("root",null,{height:10}),...Array.from({length:8},(_,i)=>row("leaf"+i,"root",{height:10,mergeable:false}))];
  const rows=[row("prefix","other",{height:20,mergeable:false}),...branch];
  const plan=planDocumentColumns(rows,100,5,70,[5,5],2);
  assert.deepEqual(ids(plan),[["prefix"],branch.map(r=>r.id)]);
  assert.equal(plan.columns[0].reduce((n,l)=>n+l.height,0),20);
  assert.equal(plan.columns[1].reduce((n,l)=>n+l.height,0),90);
  assert(plan.changed);
  verify(plan,rows);
});

test("final balance includes the title height and uses remaining columns on the same last page",()=>{
  const rows=Array.from({length:6},(_,i)=>row("row"+i,"unrelated"+i,{height:10,mergeable:false}));
  const plan=planDocumentColumns(rows,100,5,70,[6],2);
  assert.equal(plan.changed,true);
  // First-column title occupies 30; the discrete best balance is a
  // 10/50 or 20/40 division of the existing six lines.
  const content=plan.columns.map(c=>c.reduce((sum,line)=>sum+line.height,0));
  assert.equal(content.length,2);
  assert.equal(content[0]+content[1],60);
  assert(Math.abs(content[0]+30-content[1])<=10);
  assert(content[0]<=70);
  verify(plan,rows);
  const singleColumn=planDocumentColumns(rows,100,5,70,[6],1);
  assert.equal(singleColumn.changed,false);
  assert.deepEqual(ids(singleColumn),[rows.map(r=>r.id)]);
});

const wordParagraphs=xml=>Array.from(xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g),match=>({
  xml:match[0],
  style:match[0].match(/<w:pStyle w:val="([^"]+)"\/>/)?.[1],
  text:Array.from(match[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g),r=>r[1]).join(""),
}));
const wordFixtureNode=(id,parentId,kind,order,description="",extra={})=>({
  id,parentId,kind,order,name:id,description,color:"#226d55",image:"",props:[],done:false,...extra,
});
const wordFixtureOptions={compact:false,color:"#203549",font:"Arial",size:12,rtl:false,sum:false,language:"en",pageColumns:2,pageNumbers:false,toc:true,template:"{{name}}",imageMode:"link",excelStyled:true,fields:["name"],balanceDocumentColumns:true};
async function wordFixtureXml(nodes,options){
  const {createWord}=await import("../src/features/export/word.ts");
  const {default:JSZip}=await import("jszip");
  global.window={location:{origin:"https://test.example"}};
  global.document={createElement:()=>({getContext:()=>({measureText:value=>({width:value.length*5})})})};
  const zip=await JSZip.loadAsync(await(await createWord({id:"test",name:"Test",type:"content",nodes},options)).arrayBuffer());
  return {
    document:await zip.file("word/document.xml").async("string"),
    styles:await zip.file("word/styles.xml").async("string"),
    numbering:await zip.file("word/numbering.xml").async("string"),
  };
}
test("Word native bullet symbols cycle by structural depth in both text directions",async()=>{
  // Every item is a sibling of the next category, exercising real tree depth
  // without turning category headings into list items. Deeper levels cap at 8.
  const nodes=Array.from({length:11},(_,depth)=>[
    wordFixtureNode("item"+depth,depth?"category"+(depth-1):null,"item",0),
    wordFixtureNode("category"+depth,depth?"category"+(depth-1):null,"category",1),
  ]).flat();
  for(const rtl of [false,true]){
    const {document,numbering}=await wordFixtureXml(nodes,{...wordFixtureOptions,rtl,balanceDocumentColumns:false});
    const paragraphs=wordParagraphs(document);
    const items=paragraphs.filter(p=>/^item\d+$/.test(p.text));
    assert.equal(items.length,11);
    const numIds=new Set(items.map(p=>p.xml.match(/<w:numId w:val="(\d+)"\/>/)?.[1]));
    assert.equal(numIds.size,1,"all depths are one native multilevel numbering reference");
    const [numId]=numIds;assert(numId);
    const num=Array.from(numbering.matchAll(/<w:num w:numId="(\d+)">([\s\S]*?)<\/w:num>/g)).find(m=>m[1]===numId);
    const abstractId=num?.[2].match(/<w:abstractNumId w:val="(\d+)"\/>/)?.[1];assert(abstractId);
    const list=Array.from(numbering.matchAll(/<w:abstractNum w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)).find(m=>m[1]===abstractId);assert(list);
    const levels=Array.from(list[2].matchAll(/<w:lvl w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g));
    assert.equal(levels.length,9);
    for(const [i,level] of levels.entries()){
      assert.equal(Number(level[1]),i);
      assert.match(level[2],/<w:numFmt w:val="bullet"\/>/);
      assert(level[2].includes('<w:lvlText w:val="'+["•","○","▪"][i%3]+'"/>'));
      assert(level[2].includes('<w:lvlJc w:val="'+(rtl?"right":"left")+'"/>'));
      assert.match(level[2],new RegExp('<w:ind[^>]*w:start="'+240*(i+1)+'"[^>]*/>'));
      assert.match(level[2],/w:hanging="120"/);
    }
    for(const depth of Array.from({length:11},(_,i)=>i)){
      const item=items.find(p=>p.text==="item"+depth);assert(item);
      assert.match(item.xml,new RegExp('<w:ilvl w:val="'+Math.min(depth,8)+'"/>'));
      assert.equal(item.xml.includes('<w:bidi/>'),rtl);
    }
    const headings=paragraphs.filter(p=>/^Heading[1-9]$/.test(p.style??""));
    assert.equal(headings.length,11);
    for(const [depth,h] of headings.entries()){
      assert.equal(h.style,"Heading"+Math.min(depth+1,9));
      assert(!h.xml.includes('<w:numPr>'));
    }
  }
});

test("Word rich category expressions assign the heading to the first nonempty aligned paragraph",async()=>{
  const rich="{{description}}\n{{name}}\nSubtitle";
  const nameStart=rich.indexOf("{{name}}"),subtitleStart=rich.indexOf("Subtitle");
  const options={...wordFixtureOptions,levelTemplates:{category:{template:rich,richText:{text:rich,marks:[
    {start:nameStart,end:nameStart+"{{name}}".length,align:"center",italic:true,color:"#123456"},
    {start:subtitleStart,end:rich.length,align:"end",underline:true},
  ]}}}};
  const nodes=[
    wordFixtureNode("root",null,"category",0,"Main title"),
    wordFixtureNode("child","root","category",0,""),
    wordFixtureNode("grandchild","child","category",0,"   "),
    wordFixtureNode("leaf","grandchild","item",0),
    wordFixtureNode("alias","grandchild","item",1,"",{shortcutTo:"child"}),
  ];
  const {document,styles}=await wordFixtureXml(nodes,options);
  const paragraphs=wordParagraphs(document);
  const headings=paragraphs.filter(p=>/^Heading[1-9]$/.test(p.style??""));
  assert.deepEqual(headings.map(p=>[p.style,p.text]),[
    ["Heading1","Main title"],["Heading2","child"],["Heading3","grandchild"],
  ]);
  assert.deepEqual(paragraphs.filter(p=>/^TOC[1-9]$/.test(p.style??"")).map(p=>[p.style,p.text]),[
    ["TOC1","Main title"],["TOC2","child"],["TOC3","grandchild"],
  ]);
  assert(document.includes('TOC \\o &quot;1-9&quot;'));
  assert.match(headings[1].xml,/<w:jc w:val="center"\/>/);
  assert.match(headings[1].xml,/<w:i\/>/);
  assert.match(headings[1].xml,/<w:color w:val="123456"\/>/);
  assert.match(headings[1].xml,/<w:bookmarkStart[^>]*w:name="AghsanNode1"/);
  assert.match(document,/<w:hyperlink[^>]*w:anchor="AghsanNode1"/);
  assert.equal(paragraphs.filter(p=>p.text==="Subtitle").length,3);
  assert(paragraphs.filter(p=>p.text==="Subtitle").every(p=>!/^Heading[1-9]$/.test(p.style??"")&&/<w:jc w:val="right"\/>/.test(p.xml)));
  assert.match(paragraphs.find(p=>p.text==="leaf").xml,/<w:numPr>/);
  for(let i=1;i<=9;i++){
    const style=styles.match(new RegExp('<w:style[^>]*w:styleId="Heading'+i+'"[\\s\\S]*?<\\/w:style>'))?.[0];
    assert(style&&style.includes('<w:outlineLvl w:val="'+(i-1)+'"/>'));
  }
  assert(!/<w:br w:type="column"\/>|<w:pageBreakBefore\/>/.test(document),"multiline fallback adds no artificial breaks");
});

test("Word entirely empty category expressions do not create blank headings or stray contents entries",async()=>{
  const nodes=[
    wordFixtureNode("empty",null,"category",0),
    wordFixtureNode("real",null,"category",1,"Visible title"),
    wordFixtureNode("item","real","item",0),
  ];
  const options={...wordFixtureOptions,levelTemplates:{category:{template:"{{description}}"}}};
  const {document}=await wordFixtureXml(nodes,options);
  const paragraphs=wordParagraphs(document);
  const headings=paragraphs.filter(p=>/^Heading[1-9]$/.test(p.style??""));
  assert.deepEqual(headings.map(p=>[p.style,p.text]),[["Heading1","Visible title"]]);
  assert.match(headings[0].xml,/<w:spacing[^>]*w:before="0"/,"the first real heading retains zero before-spacing");
  assert.deepEqual(paragraphs.filter(p=>/^TOC[1-9]$/.test(p.style??"")).map(p=>[p.style,p.text]),[["TOC1","Visible title"]]);
  assert.match(paragraphs.find(p=>p.text==="item").xml,/<w:numPr>/);
});

test("Presentation items-before-categories groups only included siblings and preserves complete subtrees",async()=>{
  const {presentationExportRows,exportRows,projectExportScope}=await import("../src/features/export/export-scope.ts");
  const node=(id,parentId,kind,order)=>({id,parentId,kind,order,name:id,color:"#226d55",description:"",image:"",props:[],done:false});
  const nodes=[
    node("cat1",null,"category",0),
    node("innerCat","cat1","category",0),
    node("innerChild","innerCat","item",0),
    node("itemA","cat1","item",1),
    node("itemACat","itemA","category",0),
    node("itemAChild","itemA","item",1),
    node("itemB","cat1","item",2),
    node("rootItem1",null,"item",1),
    node("rootItemCat","rootItem1","category",0),
    node("rootItemChild","rootItem1","item",1),
    node("rootItem2",null,"item",2),
    node("cat2",null,"category",3),
    node("cat2Child","cat2","item",0),
  ];
  const before=JSON.stringify(nodes);
  const names=rows=>rows.map(r=>r.node.id);
  const canonical=names(exportRows(nodes));
  assert.deepEqual(names(presentationExportRows(nodes)),canonical);
  assert.deepEqual(names(presentationExportRows(nodes,false,false)),canonical);
  assert.deepEqual(names(presentationExportRows(nodes,false,true)),[
    "rootItem1","rootItemChild","rootItemCat","rootItem2",
    "cat1","itemA","itemAChild","itemACat","itemB","innerCat","innerChild","cat2","cat2Child"
  ]);
  assert.equal(presentationExportRows(nodes,false,true).find(r=>r.node.id==="itemACat").depth,2);
  assert.equal(JSON.stringify(nodes),before);

  // The explicitly ordered view contains no cat2; its included child is
  // promoted by the scope projector, not silently recovered from hidden data.
  const ordered=["cat1","itemB","innerCat","itemA","cat2Child","rootItem2","itemAChild"];
  const tree={id:"test",name:"Test",type:"content",nodes};
  const scope=projectExportScope(tree,"view",{
    visible:ordered.map(id=>nodes.find(n=>n.id===id)),matches:()=>true,favorites:new Set(),selected:new Set(),
  });
  assert.equal(scope.ordered,true);
  assert.equal(scope.tree.nodes.find(n=>n.id==="cat2Child").parentId,null);
  assert.deepEqual(names(presentationExportRows(scope.tree.nodes,true,false)),ordered);
  const grouped=presentationExportRows(scope.tree.nodes,true,true);
  assert.deepEqual(names(grouped),["cat2Child","rootItem2","cat1","itemB","itemA","itemAChild","innerCat"]);
  assert.equal(grouped.find(r=>r.node.id==="cat2Child").depth,0);
  assert.equal(grouped.find(r=>r.node.id==="itemAChild").depth,2);
  assert.equal(JSON.stringify(nodes),before);

  const sorted=projectExportScope(tree,"filtered",{
    visible:[],matches:n=>["cat1","itemA","itemB","innerCat","innerChild"].includes(n.id),
    favorites:new Set(),selected:new Set(),compare:(a,b)=>b.name.localeCompare(a.name),
  });
  assert.deepEqual(names(presentationExportRows(sorted.tree.nodes,true,true)),["cat1","itemB","itemA","innerCat","innerChild"]);
});

test("Presentation items-before-categories matches DOCX PDF and XLSX while direct table and archive stay independent",async()=>{
  const {createWord}=await import("../src/features/export/word.ts");
  const {measureDocumentPlan}=await import("../src/features/export/document-format-plan.ts");
  const {printTree}=await import("../src/features/export/pdf.ts");
  const {exportRows,presentationExportRows}=await import("../src/features/export/export-scope.ts");
  const {parsePortableSettings}=await import("../src/shared/preferences/portable-settings.ts");
  const {validatePreferenceValue}=await import("../src/shared/preferences/preference-keys.ts");
  const {createExcel}=await import("../src/features/export/excel.ts");
  const {default:ExcelJS}=await import("exceljs");
  const {toTxt, exportObject, exportFields}=await import("../src/features/export/export-data.ts");
  const {default:JSZip}=await import("jszip");
  global.window={location:{origin:"https://test.example"}};
  global.document={createElement:()=>({getContext:()=>({measureText:value=>({width:value.length*5})})})};
  const options={balanceDocumentColumns:true,allowDocumentItemMerging:true,compact:false,color:"#203549",font:"Arial",size:12,rtl:false,sum:false,language:"en",pageColumns:2,pageNumbers:false,toc:false,template:"{{name}}",imageMode:"link",excelStyled:true,fields:["name"]};
  const node=(id,parentId,kind,order)=>({id,parentId,kind,name:id,order,color:"#226d55",description:"",image:"",props:[],done:false});
  const enabled={...options,wordItemsBeforeCategories:true};
  let tree,plan;
  for(let n=24;n<90&&!plan;n++){
    tree={id:"test",name:"Test",type:"content",nodes:[
      node("rootCat",null,"category",0),node("subCat","rootCat","category",0),
      ...Array.from({length:n},(_,i)=>node("sub"+i,"subCat","item",i)),
      ...Array.from({length:6},(_,i)=>node("direct"+i,"rootCat","item",i+1)),
      node("rootItem",null,"item",1),node("rootItemCat","rootItem","category",0),node("rootItemChild","rootItemCat","item",0)
    ]};
    plan=measureDocumentPlan(tree,enabled,"word");
  }
  assert(plan,"fixture has a real optimized Word layout");
  const baseline=exportRows(tree.nodes).map(r=>r.node.id);
  const expected=presentationExportRows(tree.nodes,false,true).map(r=>r.node.id);
  assert.notDeepEqual(expected,baseline);
  assert.deepEqual(plan.columns.flat().flatMap(l=>l.rows.map(r=>r.node.id)),expected);
  const readWord=async(o)=>{
    const zip=await JSZip.loadAsync(await (await createWord(tree,o)).arrayBuffer());
    const xml=await zip.file("word/document.xml").async("string");
    const texts=[...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].flatMap(match=>match[1].split(" | "));
    return {xml,texts};
  };
  assert.deepEqual((await readWord({...options,balanceDocumentColumns:false})).texts,baseline);
  assert.deepEqual((await readWord({...options,wordItemsBeforeCategories:false})).texts,baseline);
  assert.deepEqual((await readWord({...enabled,balanceDocumentColumns:false})).texts,expected);
  const optimized=await readWord(enabled);
  assert.deepEqual(optimized.texts,expected);
  assert(!/<w:p>(?:<w:pPr>.*?<\/w:pPr>)?<\/w:p>/.test(optimized.xml));
  // Ordinary PDF uses exactly the same order in the native fallback,
  // optimized geometry, and TOC, while archive PDF preserves old behavior.
  const printPlan=measureDocumentPlan(tree,enabled,"print");
  assert(printPlan,"fixture has a real optimized print layout");
  assert.deepEqual(printPlan.columns.flat().flatMap(l=>l.rows.map(r=>r.node.id)),expected);
  assert.deepEqual(measureDocumentPlan(tree,enabled,"archive"),measureDocumentPlan(tree,options,"archive"));
  const print=o=>{let html="";printTree(tree,o,{document:{write:s=>html=s,close(){},images:[]},focus(){},print(){}});return html;};
  const textIds=html=>html.replace(/<[^>]+>/g," ").match(/\b(?:rootItemChild|rootItemCat|rootItem|rootCat|subCat|sub\d+|direct\d+)\b/g)??[];
  const documentIds=html=>textIds(html.slice(html.indexOf("<main")));
  const without=print({...options,balanceDocumentColumns:false});
  assert.deepEqual(documentIds(without),baseline);
  const withItems=print({...enabled,balanceDocumentColumns:false,toc:true});
  assert.deepEqual(documentIds(withItems),expected);
  const toc=withItems.slice(withItems.indexOf("<nav"),withItems.indexOf("</nav>"));
  assert.deepEqual(textIds(toc),expected.filter(id=>tree.nodes.find(n=>n.id===id).kind==="category"));
  const planned=print(enabled);
  assert.match(planned,/<main class="planned-page/);
  assert.deepEqual(documentIds(planned),expected);
  // An explicitly ordered export shares its projected order with Word, PDF,
  // and Excel. With the option off, exact flat order remains unchanged.
  const sortedTree={...tree,nodes:[...tree.nodes].reverse()};
  const orderedExpected=presentationExportRows(sortedTree.nodes,true,true).map(r=>r.node.id);
  let orderedHtml="";printTree(sortedTree,{...enabled,orderedRows:true,balanceDocumentColumns:false},{document:{write:s=>orderedHtml=s,close(){},images:[]},focus(){},print(){}});
  assert.deepEqual(documentIds(orderedHtml),orderedExpected);
  const readExcel=async(o,source=tree,presentation)=>{
    const workbook=new ExcelJS.Workbook();
    await workbook.xlsx.load(await(await createExcel(source,["name"],false,"en",o,source,undefined,source.nodes,presentation)).arrayBuffer());
    const sheet=workbook.worksheets[0];
    const headers=sheet.getRow(1).values;
    const ids=[],names=[],parents=[],orders=[];
    sheet.eachRow((row,index)=>{
      if(index===1)return;
      names.push(row.getCell(1).value);
      if(headers.includes("__id")){
        ids.push(row.getCell(headers.indexOf("__id")).value);
        parents.push(row.getCell(headers.indexOf("__parent")).value);
        orders.push(row.getCell(headers.indexOf("__order")).value);
      }
    });
    return {names,ids,parents,orders,headers};
  };
  assert.deepEqual((await readExcel(options)).ids,baseline);
  const xlsx=await readExcel(enabled);
  assert.deepEqual(xlsx.names,expected); assert.deepEqual(xlsx.ids,expected);
  assert.deepEqual(xlsx.parents,expected.map(id=>tree.nodes.find(n=>n.id===id).parentId??""));
  assert.deepEqual(xlsx.orders,expected.map(id=>tree.nodes.find(n=>n.id===id).order));
  assert.deepEqual((await readExcel({...enabled,orderedRows:true},sortedTree)).ids,orderedExpected);
  const directRows=exportRows(tree.nodes).reverse();
  const direct=await readExcel(enabled,tree,{rows:directRows});
  assert.deepEqual(direct.names,directRows.map(r=>r.node.id));assert(!direct.headers.includes("__id"));
  assert.equal(toTxt(tree,enabled,window.location.origin),toTxt(tree,options,window.location.origin));
  assert.deepEqual(exportObject(tree,exportFields).nodes.map(n=>n.id),baseline);

  for(const scope of ["tree","application"]){
    const bundle={format:"aghsan-settings-v1",scope,values:{export:{wordItemsBeforeCategories:true}}};
    assert.deepEqual(parsePortableSettings(bundle,scope).values.export,{wordItemsBeforeCategories:true});
    assert.throws(()=>parsePortableSettings({...bundle,values:{export:{wordItemsBeforeCategories:"true"}}},scope));
  }
  assert.equal(JSON.parse(validatePreferenceValue({wordItemsBeforeCategories:true},"tree:test:export")).wordItemsBeforeCategories,true);
  assert.throws(()=>validatePreferenceValue({wordItemsBeforeCategories:"true"},"account:export"));
});

test("late hierarchy arbitration restores a major page start over lower column grouping",()=>{
  // The earlier passes leave a small lower-level continuation in the
  // second column of page 1 and begin Mensch immediately after it.
  // A full two-page comparison can move that continuation back without
  // adding a page, then put Mensch at the top of page 2.
  const metrics=[
    [null,0,19,30,true,false],[0,1,7,34,false,true],[0,1,17,46,false,true],
    [0,1,19,32,true,false],[3,2,20,43,false,false],[0,1,22,29,false,false],
    [null,0,7,38,true,false],[6,1,22,16,true,false],[7,2,17,20,false,true],
    [7,2,14,44,false,false],[6,1,3,31,false,false],[6,1,13,44,false,false],
    [null,0,15,49,true,false],[12,1,4,39,false,false],[12,1,11,18,false,false],
    [12,1,19,33,true,false],[15,2,10,20,false,true],[15,2,18,33,false,true],
    [15,2,3,34,true,false],[18,3,4,36,false,true],[18,3,3,47,false,false]
  ];
  const rows=metrics.map(([parent,depth,height,width,heading,mergeable],i)=>
    row("n"+i,parent===null?null:"n"+parent,{depth,height,width,heading,mergeable,leaf:!heading,level:heading?"category":"item"}));
  const plan=planDocumentColumns(rows,94,5,94,undefined,2);
  assert.deepEqual(ids(plan),[["n0","n1","n2"],["n3","n4","n5"],["n6","n7","n8","n9","n10","n11"],["n12","n13","n14","n15","n16","n17","n18","n19","n20"]]);
  assert.equal(Math.ceil(plan.columns.length/2),2);
  assert.equal(countMerged(plan).length,0);
  verify(plan,rows,94);
});

test("late hierarchy arbitration keeps same-depth chapter starts while relaxing a lower one",()=>{
  const metrics=[
    [null,0,12,15,true,false],[0,1,14,29,false,true],[null,0,13,38,true,false],
    [2,1,16,32,false,true],[2,1,6,19,false,false],[null,0,24,22,true,false],
    [5,1,18,36,true,false],[6,2,16,17,false,true],[5,1,22,15,false,false],
    [5,1,14,32,true,false],[9,2,4,41,false,false],[9,2,5,27,false,true],
    [9,2,24,15,false,true],[5,1,7,39,false,false]
  ];
  const rows=metrics.map(([parent,depth,height,width,heading,mergeable],i)=>
    row("n"+i,parent===null?null:"n"+parent,{depth,height,width,heading,mergeable,leaf:!heading,level:heading?"category":"item"}));
  const plan=planDocumentColumns(rows,92,5,92,undefined,4);
  assert.deepEqual(ids(plan),[["n0","n1"],["n2","n3","n4"],["n5","n6","n7"],["n8","n9","n10","n11","n12","n13"]]);
  assert.equal(plan.columns.length,4);
  assert.equal(countMerged(plan).length,0);
  verify(plan,rows,92);
});
