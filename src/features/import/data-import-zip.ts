import {unzipSync} from "fflate";
import {identifyMedia} from "../../shared/files/identify-media";
import {maxMediaBytes} from "../../shared/files/media-kind";
import {messages} from "../../shared/i18n/translations";
import {isValidNodeMediaReference} from "../../domain/trees/example-media";
import {propertyFileMediaId} from "../../domain/properties/typed-property-values";
import {importImageAliases,importPathAliases} from "./import-mapping";
import {checkDataGraph} from "./import-source";
import {readImagePathArchive,imagePathFormat,type ImagePathRow} from "./image-path-archive";
export type ArchiveMedia=Record<string,File>;
const limit=24*1024*1024,totalLimit=32*1024*1024,entryLimit=200;
const validPath=(path:string)=>!!path&&path===path.normalize("NFC")&&!path.includes("\\")&&!path.includes("\0")&&!path.startsWith("/")&&!/^[a-z]:/i.test(path)&&path.split("/").every(p=>!!p&&p!=="."&&p!=="..");
const invalid=()=>Error(messages.importArchiveInvalid);
function claimedMime(name:string){const ext=name.split(".").at(-1)?.toLowerCase();return ext==="ogg"?"audio/ogg":ext==="mp3"?"audio/mpeg":"";}
export async function readDataImportZip(file:File):Promise<{manifest:File;media:ArchiveMedia;imagePathRows?:ImagePathRow[]}>{
 const exact=await readImagePathArchive(file);if(exact)return exact;
 if(file.size>limit)throw Error(messages.libraryArchiveTooLarge);
 const bytes=new Uint8Array(await file.arrayBuffer());if(bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)throw invalid();
 const names=new Set<string>();let total=0;
 const entries=unzipSync(bytes,{filter(entry){
  // Directory entries are optional; nothing in this archive is written to disk.
  const path=entry.name.endsWith("/")?entry.name.slice(0,-1):entry.name;
  if(!validPath(path)||names.has(entry.name.normalize("NFC"))||![0,8].includes(entry.compression)||entry.originalSize<0||entry.size<0||entry.size>bytes.length)throw invalid();
  names.add(entry.name.normalize("NFC"));total+=entry.originalSize;
  if(total>totalLimit||names.size>entryLimit||entry.originalSize>maxMediaBytes)throw Error(messages.libraryArchiveTooLarge);
  return !entry.name.endsWith("/");
 }});
 const keys=Object.keys(entries);
 const root=keys.filter(k=>/^(?:data|tree|manifest)\.(?:json|ya?ml|csv|tsv)$/i.test(k));
 const manifests=root.length?root:keys.filter(k=>!k.includes("/")&&/\.(?:json|ya?ml|csv|tsv)$/i.test(k));
 if(manifests.length!==1)throw invalid();
 const path=manifests[0],source=new TextDecoder("utf-8",{fatal:true}).decode(entries[path]);
 let data:any;
 if(/\.json$/i.test(path))data=JSON.parse(source);
 else if(/\.(?:csv|tsv)$/i.test(path)){const {parseBulkUpdates}=await import("../tree-editor/node-form/bulk-property-updates");data=parseBulkUpdates(source);}
 else{const yaml=await import("js-yaml");data=yaml.load(source,{schema:yaml.JSON_SCHEMA});checkDataGraph(data);}
 // A special manifest must pass the dedicated stored/sliced profile, never fall back.
 if(data?.format===imagePathFormat)throw invalid();
 const media:ArchiveMedia=Object.create(null),refByPath=new Map<string,string>();
 function reference(v:unknown,required=false):unknown{
  if(typeof v!=="string"||!v)return v;
  if(isValidNodeMediaReference(v)||propertyFileMediaId(v))return v;
  const explicit=v.startsWith("file:"),name=explicit?v.slice(5):v;
  if(!Object.hasOwn(entries,name)||name===path){
   if(required||explicit)throw Error(messages.importSafetyMissingMedia+" / "+name);
   return v;
  }
  if(!validPath(name))throw invalid();
  const existing=refByPath.get(name);if(existing)return existing;
  const b=entries[name];if(!b.length||b.length>maxMediaBytes)throw invalid();
  const url="/api/media?id="+crypto.randomUUID();
  media[url]=new File([new Uint8Array(b)],name.split("/").at(-1)!,{type:identifyMedia(b,claimedMime(name))});
  refByPath.set(name,url);return url;
 }
 const sourceRows=Array.isArray(data)?data:Array.isArray(data?.nodes)?data.nodes:Array.isArray(data?.items)?data.items:Array.isArray(data?.rows)?data.rows:[data];
 if(sourceRows.some((row:any)=>!row||Array.isArray(row)||typeof row!=="object"))throw invalid();
 const types=new Map<string,string>();
 function index(defs:any){if(Array.isArray(defs))for(const d of defs||[]){if(d?.id&&d?.type)types.set(String(d.id),String(d.type));index(d?.children);}}
 index(data?.propertyDefinitions);
 function properties(props:any){if(!Array.isArray(props))return;for(const p of props){
   if(!p||typeof p!=="object")throw invalid();
   const file=types.get(p.id)==="file";
   if(file||typeof p.value==="string"&&(p.value.startsWith("file:")||Object.hasOwn(entries,p.value)))p.value=reference(p.value,file);
   if(Array.isArray(p.values))p.values=p.values.map((v:unknown)=>reference(v,file));
   properties(p.children);
 }}
 const nonFiles=new Set(["name","__name","id","__id","parentId","__parent","kind","__kind","depth","level","description","__description","color","__color","order","done","status","quiz","quizPrompt","quizOptions","dataTranslations","relationTypeId","levelId"]);
 for(const row of sourceRows){
   if(data?.format==="aghsan-v1"){
     if(Object.hasOwn(row,"image"))row.image=reference(row.image,true);
     properties(row.props);
   }else for(const [key,value] of Object.entries(row)){
     if(nonFiles.has(key)||importPathAliases.includes(key.toLocaleLowerCase()))continue;
     const image=importImageAliases.includes(key);
     row[key]=Array.isArray(value)?value.map(v=>reference(v,image)):reference(value,image);
   }
 }
 // Reject disconnected files: a typo must not silently lose an attachment.
 if(keys.some(k=>k!==path&&!refByPath.has(k)))throw Error(messages.importArchiveUnused+" / "+keys.filter(k=>k!==path&&!refByPath.has(k)).join(", "));
 return {manifest:new File([JSON.stringify(data)],path.replace(/\.[^.]+$/,".json"),{type:"application/json"}),media};
}
