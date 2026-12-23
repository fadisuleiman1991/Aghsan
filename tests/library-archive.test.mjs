import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { test } from "node:test";
import { zipSync, strToU8 } from "fflate";

registerHooks({resolve(specifier,context,next){
  if(specifier==="cloudflare:workers") return {url:"data:text/javascript,export const env=globalThis.__env",shortCircuit:true};
  if(specifier.startsWith(".")&&!/\.[a-z]+$/i.test(specifier)){
    const url=new URL(specifier+".ts",context.parentURL);
    if(existsSync(fileURLToPath(url))) return {url:url.href,shortCircuit:true};
  }
  return next(specifier,context);
}});
const sqlite = new DatabaseSync(":memory:");
for (const f of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort()) sqlite.exec(readFileSync("drizzle/"+f,"utf8"));
class Statement {
  constructor(sql,args=[]) { this.sql=sql; this.args=args; }
  bind(...args) { return new Statement(this.sql,args); }
  async all(){return {results:sqlite.prepare(this.sql).all(...this.args)};}
  async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
  async run(){
    if(/^SELECT/i.test(this.sql)) return this.all();
    return {meta:sqlite.prepare(this.sql).run(...this.args)};
  }
}
const objects = new Map();
let failBatch = false;
globalThis.__env = {
  AUTH_PEPPER:"archive-test",
  DB: { prepare: sql=>new Statement(sql), async batch(stmts) {
    if(failBatch) throw Error("DB failed");
    sqlite.exec("BEGIN");
    try { const result=[]; for(const stm of stmts) result.push(await stm.run()); sqlite.exec("COMMIT"); return result; }
    catch(e){sqlite.exec("ROLLBACK");throw e;}
  }},
  BUCKET:{
    async put(id,bytes,options){const copy=Uint8Array.from(bytes);objects.set(id,{size:copy.length,customMetadata:options?.customMetadata,arrayBuffer:async()=>copy.buffer});},
    async get(id){return objects.get(id)||null;},
    async delete(ids){for (const id of ids) objects.delete(id);},
  },
};
const { session } = await import("../src/infrastructure/cloudflare/server.ts");
const { POST } = await import("../app/api/library-archive/route.ts");
const { decodeLibraryArchive, encodeLibraryArchive, mediaPath } = await import("../src/domain/library/library-archive.ts");
const origin="https://aghsan.test";
async function call(action,cookie,body,contentType,requestOrigin=origin){
  const headers={Origin:requestOrigin,Cookie:cookie||""};
  if(contentType) headers["Content-Type"]=contentType;
  return POST(new Request(origin+"/api/library-archive?action="+action,{method:"POST",headers,body}));
}
const n=(id,parentId,kind,image="")=>({id,parentId,kind,name:id,color:"#123456",image,description:"",props:[],order:0});
const photo="01234567-0123-0123-0123-012345678900";
const jpg=new Uint8Array([255,216,255,1,2]);
const bodyFor=(bytes,selection)=>{const body=new FormData();body.set("archive",new Blob([bytes]),"library.zip");body.set("selection",JSON.stringify(selection));return body;};
const base={name:"My folder",color:null,order:0};
const folder=(id,parent=null)=>({ ...base,id,parent });
const tree=(id,at,type="content",nodes=[])=>({...base,id,name:id,folder:at,type,definitions:[],nodes});
const initial={
  format:"aghsan-library", version:1,
  folders:[folder("outer"),folder("inner","outer"),folder("empty")],
  types:[{id:"custom",name:"Custom",color:"#123456",icon:"X",semantics:"tasks",variants:{de:"Benutzerdefiniert"}}],
  trees:[tree("photoTree","inner","custom",[n("branch",null,"category"),n("leaf","branch","item","/api/media?id="+photo)]), tree("another","outer")],
  media:[{id:photo,mime:"image/jpeg",filename:"photo.jpg"}],
};
const makeInitial=()=>encodeLibraryArchive(initial,{[mediaPath(photo)]:jpg});

test("library ZIP: authentication, selective import/export, empty folders, translations, order and owned data only",async()=>{
  for (const id of ["ownerA","ownerB"]) sqlite.prepare("INSERT INTO users(id,email,salt,hash,role,must_change,created) VALUES (?,?,?,?, 'user',0,0)").run(id,id+"@test.example","s","h");
  const a=(await session("ownerA")).split(";")[0], b=(await session("ownerB")).split(";")[0];
  assert.equal((await call("export",null,"null","application/json")).status,401);
  assert.equal((await call("export",a,"null","application/json","https://other.test")).status,403);
  const zip=makeInitial();
  const prev=await call("preview",a,zip,"application/zip");
  assert.equal(prev.status,200);
  const manifest=await prev.json();
  assert.equal(manifest.folders.length,3);
  assert.equal(manifest.trees.length,2);
  assert(!JSON.stringify(manifest).includes("dataTranslations"));
  sqlite.prepare("INSERT INTO folders(id,owner,parent,name,sort_order) VALUES ('existing','ownerB',NULL,'Existing',7)").run();
  const first=await call("import",b,bodyFor(zip,{folders:[],trees:["photoTree"]}));
  assert.equal(first.status,201,JSON.stringify(await first.clone().json()));
  assert.deepEqual(await first.json(),{folders:2,trees:1,media:1});
  assert.equal(sqlite.prepare("SELECT sort_order FROM folders WHERE id='existing'").get().sort_order,7);
  const folderRows=sqlite.prepare("SELECT * FROM folders WHERE owner='ownerB' AND id!='existing'").all();
  assert.equal(folderRows.find(f=>f.parent).parent,folderRows.find(f=>!f.parent).id);
  const stored=sqlite.prepare("SELECT * FROM trees WHERE owner='ownerB'").get();
  assert.equal(stored.visibility,"private");
  assert.notEqual(stored.id,"photoTree");
  assert.notEqual(stored.type,"custom");
  const ownZip=await call("export",b,"null","application/json");
  assert.equal(ownZip.status,200);
  const own=decodeLibraryArchive(new Uint8Array(await ownZip.arrayBuffer()));
  assert.equal(own.archive.trees.length,1);
  assert.equal(own.archive.trees[0].nodes[1].parentId,"branch");
  assert.equal(own.archive.types[0].variants.de,"Benutzerdefiniert");
  assert.notEqual(own.archive.media[0].id,photo);
  assert.deepEqual(own.files[mediaPath(own.archive.media[0].id)],jpg);
  const result=await call("export",b,JSON.stringify({folders:["existing"],trees:[]}),"application/json");
  const empty=decodeLibraryArchive(new Uint8Array(await result.arrayBuffer()));
  assert.deepEqual(empty.archive.folders.map(x=>x.name),["Existing"]);
  assert.equal(empty.archive.trees.length,0);
  sqlite.prepare("UPDATE trees SET visibility='public' WHERE owner='ownerB'").run();
  const unowned=await call("export",a,"null","application/json");
  assert.equal(decodeLibraryArchive(new Uint8Array(await unowned.arrayBuffer())).archive.trees.length,0);
  const another=await call("import",b,bodyFor(zip,{folders:["outer"],trees:[]}));
  assert.deepEqual(await another.json(),{folders:2,trees:2,media:1});
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM trees WHERE owner='ownerB'").get().n,3);
});

test("library ZIP: malformed archives, outside paths and rescued failed import",async()=>{
  const cookie=(await session("ownerA")).split(";")[0];
  const malformed=zipSync({"../file.txt":strToU8("invalid")});
  assert.equal((await call("preview",cookie,malformed,"application/zip")).status,400);
  const cyclic={...initial,folders:[folder("outer","inner"),folder("inner","outer")]};
  assert.throws(()=>decodeLibraryArchive(encodeLibraryArchive(cyclic,{[mediaPath(photo)]:jpg})));
  assert.throws(()=>decodeLibraryArchive(encodeLibraryArchive(initial,{})));
  failBatch=true;
  const before=objects.size;
  try {
    assert.equal((await call("import",cookie,bodyFor(makeInitial(),null))).status,500);
    assert.equal(objects.size,before);
    assert.equal(sqlite.prepare("SELECT count(*) AS n FROM trees WHERE owner='ownerA'").get().n,0);
  } finally { failBatch=false; }
});

test("advanced management selects only persisted checked rows and distinguishes all five scopes", async () => {
  const { selectionFromManagement, libraryArchiveMode } = await import("../src/features/library/archive-dialog-mode.ts");
  const rows = [
    {id:"folder:root",kind:"category"}, {id:"tree:treeA",kind:"item"},
    {id:"tree:ignored",kind:"item"}, {id:"draft-id",kind:"item"},
    {id:"folder:not-a-folder",kind:"item"}, {id:"tree:not-a-tree",kind:"category"},
  ];
  const checked = new Set(rows.filter(r => r.id !== "tree:ignored").map(r => r.id));
  assert.deepEqual(selectionFromManagement(rows,checked), {folders:["root"], trees:["treeA"]});
  assert.equal(libraryArchiveMode("export"),null);
  assert.equal(libraryArchiveMode("import"),null);
  assert.deepEqual(libraryArchiveMode("exportLibrarySelected"),{operation:"export",scope:"selected"});
  assert.deepEqual(libraryArchiveMode("exportLibraryAll"),{operation:"export",scope:"all"});
  assert.equal(libraryArchiveMode("importLibrarySelected"),null);
  assert.equal(libraryArchiveMode("importLibraryAll"),null);
});

test("real ZIP folders, independent document names, safe paths and no duplicate Word/PDF import for a paired export", async () => {
  const {documentZipLayout, packageDocuments, readDocumentZip, reserveDocumentName}=await import("../src/features/library/document-zip.ts");
  const used=new Set();
  reserveDocumentName("Demo.pdf","Main library/",used);
  assert.equal(reserveDocumentName("Demo","Main library/",used,[".pdf"]),"Main library/Demo (2)");
  const entries={
    "Main library/":new Uint8Array(),
    "Main library/أسماء/":new Uint8Array(),
    "Main library/أسماء/A.docx":strToU8("payload"),
    "Main library/أسماء/A.pdf":strToU8("payload"),
    "Main library/Empty/":new Uint8Array(),
    "Main library/.aghsan/archive.json":strToU8('{"format":"aghsan-documents","version":1}'),
    "Main library/B.txt":strToU8("literal text"),
  };
  const decoded=readDocumentZip(packageDocuments(entries));
  const result=documentZipLayout(decoded,"المكتبة الرئيسية");
  assert.deepEqual(result.folders,["أسماء","Empty"]);
  assert.deepEqual(result.documents.map(d=>[d.folder,d.name]),[["أسماء","A.docx"],["","B.txt"]]);
  assert.throws(()=>readDocumentZip(zipSync({"../../private.txt":strToU8("x")})));
  assert.throws(()=>readDocumentZip(zipSync({"C:/tree.txt":strToU8("x")})));
  assert.throws(()=>readDocumentZip(packageDocuments(entries).subarray(0,20)));
  const foreign=documentZipLayout(readDocumentZip(zipSync({"Folder/A.docx":strToU8("x"),"Folder/A.pdf":strToU8("x")})),"Main library");
  assert.equal(foreign.documents.length,2);
});

test("normal document formats in ZIP pass the ordinary parser; matching folders are reused on repeat import",async()=>{
  const {prepareLibraryImport}=await import("../src/features/import/import-library.ts");
  const {defaultImportSettings}=await import("../src/features/import/import-mapping.ts");
  const {createWord}=await import("../src/features/export/word.ts");
  const {createExcel}=await import("../src/features/export/excel.ts");
  const {createStructured}=await import("../src/features/export/structured.ts");
  const {packageDocuments,readDocumentZip}=await import("../src/features/library/document-zip.ts");
  globalThis.window={location:{origin}};
  globalThis.location={origin};
  const options={font:"Arial",size:12,color:"#142134",pageColumns:1,pageNumbers:false,toc:false,rtl:false,template:"{{name}}",imageMode:"link",fields:["id","parentId","kind","name","description","props","image","order"]};
  const t={...tree("T",null,"content",[n("Heading",null,"category"),n("Entry","Heading","item")]), propertyDefinitions:[]};
  const read=async(blob)=>new Uint8Array(await blob.arrayBuffer());
  const word = await read(await createWord(t,options));
  const mammoth = await import("mammoth");
  assert.match((await mammoth.extractRawText({buffer:Buffer.from(word)})).value,/Entry/);
  const output=packageDocuments({
    "Main library/":new Uint8Array(),
    "Main library/Mixed/":new Uint8Array(),
    "Main library/Mixed/Sheet.xlsx":await read(await createExcel(t,["name"],false,"en",options)),
    "Main library/Mixed/Source.json":await read(await createStructured(t,"json",options)),
    "Main library/Mixed/Text.txt":await read(await createStructured(t,"txt",options)),
    "Main library/Empty/":new Uint8Array(),
  });
  assert.equal(readDocumentZip(output)["Main library/Empty/"].length,0);
  const zipped=new File([output],"folder.zip");
  const prepared=await prepareLibraryImport(zipped,defaultImportSettings,{ocrLanguage:"eng",forceOcr:false},"en","content");
  assert.equal(prepared.trees.length,3);
  const imported=decodeLibraryArchive(new Uint8Array(await prepared.file.arrayBuffer()));
  assert.deepEqual(imported.archive.folders.map(f=>f.name),["Mixed","Empty"]);
  for(const entry of imported.archive.trees) assert(entry.nodes.some(n=>n.name==="Entry"),entry.name);
  const cookie=(await session("ownerA")).split(";")[0];
  const send=()=>{
    const data=new FormData();
    data.set("archive",prepared.file);
    data.set("selection","null");
    data.set("matchFolders","1");
    return call("import",cookie,data);
  };
  assert.deepEqual(await (await send()).json(),{folders:2,trees:3,media:0});
  assert.deepEqual(await (await send()).json(),{folders:0,trees:3,media:0});
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM folders WHERE owner='ownerA' AND name='Mixed'").get().n,1);
});

test("batch PDF serializes an individual valid document with an importable UTF-8 attachment",async()=>{
  const {pdfFromImages}=await import("../src/features/export/archive-pdf.ts");
  const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
  const text="عنوان:\n    - مثال\n";
  const dummyJpeg=new Uint8Array([0xff,0xd8,0xff,0xd9]);
  const pdf=pdfjs.getDocument({data:new Uint8Array(await pdfFromImages([dummyJpeg],text).arrayBuffer())});
  try{
    const doc=await pdf.promise;
    assert.equal(doc.numPages,1);
    assert.equal(new TextDecoder().decode(await doc.getAttachmentContent("aghsan-tree.txt")),text);
  }finally{await pdf.destroy();}
});

test("ordered node levels survive storage and ZIP import, and invalid ancestry is rejected before save", async () => {
  const { POST: create, PUT: save, GET: get } = await import("../app/api/trees/route.ts");
  const user = "levels-test";
  sqlite.prepare("INSERT INTO users(id,email,salt,hash,role,must_change,created) VALUES (?,?,?,?, 'user',0,0)").run(user,user+"@test.example","s","h");
  const cookie = (await session(user)).split(";")[0];
  const headers = { Origin: origin, Cookie: cookie, "Content-Type":"application/json" };
  const make = (method, body, path = "") => new Request(origin+"/api/trees"+path, {method, headers, ...(body ? {body:JSON.stringify(body)} : {})});
  const nodeLevels = [{id:"category",label:"System"},{id:"project",label:"Project"},{id:"item",label:"Task"},{id:"subtask",label:"Subtask"}];
  const nodes = [n("system",null,"category"),{...n("project","system","category"),levelId:"project",temporaryLevel:2},{...n("subtask","project","item"),levelId:"subtask"},n("task","project","item")];
  const relationTypes = [{id:"part",label:"Part of"},{id:"reference",label:"Reference"}];
  nodes.find(row=>row.id === "task").relationTypeId = "part";
  nodes.find(row=>row.id === "task").allowedParentRelationTypeIds = ["part"];
  nodes.find(row=>row.id === nodes.find(child=>child.id === "task").parentId).allowedChildRelationTypeIds = ["part"];
  nodes.push({...n("alias","project","item"),shortcutTo:"subtask",relationTypeId:"part",allowedParentRelationTypeIds:["part"]});
  const createBody = {name:"four levels",type:"tasks",nodeLevels,relationTypes,nodes};
  const created = await create(make("POST",createBody));
  assert.equal(created.status,201,await created.clone().text());
  const {id} = await created.json();
  const read = async () => await (await get(make("GET",null,"?id="+id))).json();
  assert.deepEqual((await read()).nodeLevels,nodeLevels);
  assert.deepEqual((await read()).relationTypes,relationTypes);
  assert.equal((await read()).nodes.find(row=>row.id === "task").relationTypeId,"part");
  assert.equal((await read()).nodes.find(row=>row.id === "project").temporaryLevel,2);
  const alias = (await read()).nodes.find(row=>row.id === "alias");
  assert.equal(alias.parentId,"project");
  assert.equal(alias.shortcutTo,"subtask");
  assert.equal(alias.relationTypeId,"part");
  assert.equal((await read()).nodes.find(row=>row.id === "subtask").relationTypeId,undefined);
  const illegalAlias = nodes.map(row=>row.id === "alias" ? {...row,relationTypeId:"reference"} : row);
  assert.equal((await save(make("PUT",{...createBody,nodes:illegalAlias,id,version:1}))).status,400);
  const badRelation = nodes.map(row=>row.id === "task" ? {...row,relationTypeId:"reference"} : row);
  assert.equal((await save(make("PUT",{...createBody,nodes:badRelation,id,version:1}))).status,400);
  assert.equal((await save(make("PUT",{...createBody,relationTypes:null,id,version:1}))).status,400);
  const childRejects = nodes.map(row=>row.id === "task" ? {...row,allowedParentRelationTypeIds:[]} : row);
  const rejectedChild = await save(make("PUT",{...createBody,nodes:childRejects,id,version:1}));
  assert.equal(rejectedChild.status,400);
  const noTypedLink = childRejects.map(row=>row.id === "task" ? {...row,relationTypeId:undefined} : row);
  const untyped = await create(make("POST",{...createBody,name:"Untyped links",nodes:noTypedLink}));
  assert.equal(untyped.status,201,await untyped.clone().text());
  const illegal = nodes.map(row=>row.id === "task" ? {...row,parentId:"subtask"} : row);
  const invalid = await save(make("PUT",{...createBody,nodes:illegal,id,version:1}));
  assert.equal(invalid.status,400);
  assert.equal((await read()).nodes.find(row=>row.id==="task").parentId,"project");
  const good = await save(make("PUT",{...createBody,nodeLevels:undefined,id,version:1}));
  assert.equal(good.status,200,await good.clone().text());
  assert.deepEqual((await read()).nodeLevels,nodeLevels);
  const contents = await (await call("export",cookie,"null","application/json")).arrayBuffer();
  const exported = decodeLibraryArchive(new Uint8Array(contents)).archive.trees.find(row=>row.name === createBody.name);
  assert.deepEqual(exported.nodeLevels,nodeLevels);
  assert.deepEqual(exported.relationTypes,relationTypes);
  assert.equal(exported.nodes.find(row=>row.id === "project").temporaryLevel,2);
  assert.equal(exported.nodes.find(row=>row.id === "task").relationTypeId,"part");
  assert.deepEqual(exported.nodes.find(row=>row.id === "task").allowedParentRelationTypeIds,["part"]);
  assert.equal(exported.nodes.find(row=>row.id === "alias").relationTypeId,"part");
  assert.equal(exported.nodes.find(row=>row.id === "alias").shortcutTo,"subtask");
  assert.equal(exported.nodes.find(row=>row.id==="subtask").levelId,"subtask");
  assert.equal((await call("import",cookie,bodyFor(contents,null))).status,201);
});
