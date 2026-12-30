import { identifyMedia } from "../../shared/files/identify-media";
import { messages } from "../../shared/i18n/translations";
import { canonicalListName } from "../../domain/trees/unique-list-name";
import { nodeIndex, type Tree, type Node } from "../../domain/trees/model";
import { inferDefinitions } from "../../domain/properties/tree-properties";
import { validateTreeCandidate } from "../../domain/trees/validate-tree-candidate";
import type { ArchiveMedia } from "./data-import-zip";
import type { ImportInsertion } from "./prepare-import";
import type { ImportPlanRow } from "./import-match";

export const imagePathFormat="aghsan-image-paths-v1";
export const imagePathLimit=2500;
const archiveLimit=256*1024*1024, imageLimit=1024*1024, manifestLimit=8*1024*1024;
const directoryLimit=8*1024*1024, entryLimit=5001;
const decoder=new TextDecoder("utf-8",{fatal:true});
const invalid=()=>Error(messages.importArchiveInvalid);
const large=()=>Error(messages.libraryArchiveTooLarge);
const validPath=(path:string)=>path.length<=2048&&path===path.normalize("NFC")&&!/[\\\u0000-\u001f]/.test(path)&&!path.startsWith("/")&&!/^[a-z]:/i.test(path)&&path.split("/").every(p=>!!p&&p!=="."&&p!=="..");
const pathKey=(parts:readonly string[])=>JSON.stringify(parts.map(canonicalListName));
const read=async(file:Blob,start:number,length:number)=>{
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(length)||start<0||length<0||start+length>file.size)throw invalid();
 return new Uint8Array(await file.slice(start,start+length).arrayBuffer());
};
const view=(bytes:Uint8Array)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let bit=0;bit<8;bit++)c=(c>>>1)^((c&1)?0xedb88320:0);return c;});
function crc32(bytes:Uint8Array){let c=0xffffffff;for(const byte of bytes)c=(c>>>8)^crcTable[(c^byte)&255];return (c^0xffffffff)>>>0;}
export type ImagePathRow={path:string[];image:string};
type Entry={name:string;offset:number;size:number;crc:number;flags:number;directory:boolean};

/** A distinct, opt-in, uncompressed image container. The manifest must be
 * first; only its bounded slice is read before knowing whether this is the
 * special format. Normal ZIPs retain their existing reader and limits. */
export async function readImagePathArchive(file:File):Promise<{manifest:File;media:ArchiveMedia;imagePathRows:ImagePathRow[]}|null>{
 if(file.size<30)return null;
 const first=view(await read(file,0,30));
 if(first.getUint32(0,true)!==0x04034b50||first.getUint16(8,true)!==0||first.getUint16(26,true)!==13)return null;
 if(String.fromCharCode(...await read(file,30,13))!=="manifest.json")return null;
 const manifestSize=first.getUint32(22,true),manifestStart=43+first.getUint16(28,true);
 if(manifestSize>manifestLimit||manifestStart+manifestSize>file.size||first.getUint32(18,true)!==manifestSize)return null;
 const manifestBytes=await read(file,manifestStart,manifestSize);
 let data:unknown;try{data=JSON.parse(decoder.decode(manifestBytes));}catch{return null;}
 if(!data||typeof data!=="object"||(data as {format?:unknown}).format!==imagePathFormat)return null;
 if(file.size>archiveLimit)throw large();
 if(Object.keys(data).sort().join(",")!=="format,rows")throw invalid();
 const input=(data as {rows?:unknown}).rows;
 if(!Array.isArray(input)||!input.length||input.length>imagePathLimit)throw large();
 const targets=new Set<string>(),fileNames=new Set<string>();
 const rawRows=input.map(row=>{
  if(!row||Array.isArray(row)||typeof row!=="object"||Object.keys(row).sort().join(",")!=="image,path")throw invalid();
  const parts=Array.isArray(row.path)?row.path:typeof row.path==="string"?row.path.split("›").map((p:string)=>p.trim()):null;
  if(!parts||!parts.length||parts.length>128||parts.some((p:unknown)=>typeof p!=="string"||!p.trim()||p.length>200||/[\u0000-\u001f]/.test(p)))throw invalid();
  const key=pathKey(parts),name=typeof row.image==="string"&&row.image.startsWith("file:")?row.image.slice(5):"";
  if(!validPath(name)||!name.startsWith("images/")||! /\.(?:png|jpe?g|webp)$/i.test(name)||targets.has(key)||fileNames.has(name))throw invalid();
  targets.add(key);fileNames.add(name);return {path:parts as string[],name};
 });
 // Non-ZIP64, single disk, definitive central directory. No data descriptors,
 // encryption, compression or hidden local entries are accepted in this profile.
 const tailSize=Math.min(file.size,65557),tail=await read(file,file.size-tailSize,tailSize),tv=view(tail);
 let end=-1;
 for(let i=tail.length-22;i>=0;i--)if(tv.getUint32(i,true)===0x06054b50&&i+22+tv.getUint16(i+20,true)===tail.length){end=i;break;}
 if(end<0||tv.getUint16(end+4,true)!==0||tv.getUint16(end+6,true)!==0)throw invalid();
 const count=tv.getUint16(end+10,true),cdSize=tv.getUint32(end+12,true),cdOffset=tv.getUint32(end+16,true);
 if(count!==tv.getUint16(end+8,true)||count<1||count>entryLimit||cdSize>directoryLimit||cdOffset+cdSize!==file.size-tailSize+end)throw invalid();
 const cd=await read(file,cdOffset,cdSize),cv=view(cd),entries:Entry[]=[],names=new Set<string>();let pos=0;
 for(let i=0;i<count;i++){
  if(pos+46>cd.length||cv.getUint32(pos,true)!==0x02014b50)throw invalid();
  const flags=cv.getUint16(pos+8,true),method=cv.getUint16(pos+10,true),crc=cv.getUint32(pos+16,true),size=cv.getUint32(pos+24,true),
   nameLen=cv.getUint16(pos+28,true),extra=cv.getUint16(pos+30,true),comment=cv.getUint16(pos+32,true),offset=cv.getUint32(pos+42,true);
  if(flags&~0x800||method!==0||size!==cv.getUint32(pos+20,true)||cv.getUint16(pos+34,true)!==0||!nameLen||nameLen>8192||pos+46+nameLen+extra+comment>cd.length)throw invalid();
  const name=decoder.decode(cd.subarray(pos+46,pos+46+nameLen)),directory=name.endsWith("/");
  if(!validPath(directory?name.slice(0,-1):name)||names.has(name))throw invalid();
  if(directory?(!name.startsWith("images/")||size!==0||crc!==0):name==="manifest.json"?size!==manifestSize:!fileNames.has(name)||!size||size>imageLimit)throw invalid();
  names.add(name);entries.push({name,offset,size,crc,flags,directory});pos+=46+nameLen+extra+comment;
 }
 if(pos!==cd.length||!names.has("manifest.json")||[...fileNames].some(name=>!names.has(name)))throw invalid();
 entries.sort((a,b)=>a.offset-b.offset);
 if(entries[0].name!=="manifest.json")throw invalid();
 const media:ArchiveMedia=Object.create(null),urls=new Map<string,string>();let next=0;
 for(const entry of entries){
  if(entry.offset!==next||entry.offset+30>cdOffset)throw invalid();
  const local=view(await read(file,entry.offset,30)),nl=local.getUint16(26,true),el=local.getUint16(28,true),start=entry.offset+30+nl+el;
  if(local.getUint32(0,true)!==0x04034b50||local.getUint16(6,true)!==entry.flags||local.getUint16(8,true)!==0||local.getUint32(14,true)!==entry.crc||local.getUint32(18,true)!==entry.size||local.getUint32(22,true)!==entry.size||!nl||nl>8192||start+entry.size>cdOffset||decoder.decode(await read(file,entry.offset+30,nl))!==entry.name)throw invalid();
  next=start+entry.size;
  if(entry.directory)continue;
  const bytes=entry.name==="manifest.json"?manifestBytes:await read(file,start,entry.size);
  if(crc32(bytes)!==entry.crc)throw invalid();
  if(entry.name==="manifest.json"){if(start!==manifestStart)throw invalid();continue;}
  const mime=identifyMedia(bytes.subarray(0,128));
  const extension=entry.name.split(".").at(-1)!.toLowerCase();
  if(!((mime==="image/jpeg"&&["jpg","jpeg"].includes(extension))||(mime==="image/png"&&extension==="png")||(mime==="image/webp"&&extension==="webp")))throw invalid();
  const ref="/api/media?id="+crypto.randomUUID();
  // Blob slices are backed by the original File. Only one bounded image is
  // materialized for validation at a time; no complete ZIP or base64 buffer.
  media[ref]=new File([file.slice(start,next,mime)],entry.name.split("/").at(-1)!,{type:mime});urls.set(entry.name,ref);
 }
 if(next!==cdOffset)throw invalid();
 const imagePathRows=rawRows.map(row=>({path:row.path,image:urls.get(row.name)!}));
 return {manifest:new File([JSON.stringify({rows:imagePathRows})],"manifest.json",{type:"application/json"}),media,imagePathRows};
}

/** Dedicated plan never synthesizes ancestor nodes, changes metadata, or maps
 * properties. Every row must match exactly one canonical sibling path. */
export function planImagePathArchive(tree:Tree,rows:readonly ImagePathRow[],media:ArchiveMedia):ImportInsertion & {plan:ImportPlanRow[];previewNodes:Node[]} {
 if(!rows.length||rows.length>imagePathLimit||Object.keys(media).length!==rows.length)throw invalid();
 const index=nodeIndex(tree.nodes),changed=new Map<string,Node>(),images=new Set<string>(),plan:ImportPlanRow[]=[];
 for(const row of rows){
  let parent:string|null=null,found:Node|undefined;
  for(const segment of row.path){
   const matches:Node[]=(index.byParent.get(parent)??[]).filter(n=>!n.shortcutTo&&canonicalListName(n.name)===canonicalListName(segment));
   if(matches.length!==1)throw Error(messages.bulkImageUnmatched+" / "+row.path.join(" › "));
   found=matches[0];parent=matches[0].id;
  }
  if(!found||changed.has(found.id)||images.has(row.image)||!Object.hasOwn(media,row.image))throw invalid();
  images.add(row.image);changed.set(found.id,{...found,image:row.image});
  plan.push({path:row.path.join(" › "),action:"update",changes:[{field:messages.image,before:found.image,after:row.image}]});
 }
 const nodes=tree.nodes.map(n=>changed.get(n.id)??n),propertyDefinitions=tree.propertyDefinitions??inferDefinitions(tree.nodes);
 validateTreeCandidate({nodes,definitions:propertyDefinitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,baseline:tree.nodes,priorDefinitions:tree.propertyDefinitions,priorNodeLevels:tree.nodeLevels,priorRelationTypes:tree.relationTypes});
 const ids=new Map([...changed.keys()].map(id=>[id,id]));
 return {nodes,propertyDefinitions,idMap:ids,propertyMap:new Map(),roots:[],plan,previewNodes:[...changed.values()]};
}
