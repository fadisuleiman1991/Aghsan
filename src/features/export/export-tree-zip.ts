import {archiveByteLimit,archiveMediaLimit,decodeLibraryArchive,encodeLibraryArchive,mediaPath,validateLibraryArchive,type LibraryArchive} from "../../domain/library/library-archive";
import {inferDefinitions} from "../../domain/properties/tree-properties";
import {treeMediaIds} from "../../domain/properties/typed-property-values";
import {baseTypes,type Tree} from "../../domain/trees/model";
import type {LocalizedLibraryName} from "../../domain/library/localized-library-name";
import {downloadFilename} from "../../infrastructure/browser/download";
import {maxMediaBytes} from "../../shared/files/media-kind";
import {messages} from "../../shared/i18n/translations";

export type PortableTreeType={id:string;name:string;icon:string;color?:string|null;semantics:string;localizedName?:LocalizedLibraryName};
const missing=()=>Error(messages.libraryArchiveMissingAttachment);
const large=()=>Error(messages.libraryArchiveTooLarge);

/** Encode just the already-authorized, projected tree. Avoid library-wide
 * reads and arbitrary URLs; every attachment goes through the normal media
 * authorization endpoint with the exact source tree context. */
export async function createTreeZip(tree:Tree,type?:PortableTreeType,read:typeof fetch=fetch){
 const refs=treeMediaIds(tree.nodes);
 if(refs.length>archiveMediaLimit)throw large();
 const custom=!baseTypes.some(t=>t.id===tree.type)&&type?.id===tree.type
  &&baseTypes.some(t=>t.id===type.semantics)?type:undefined;
 const archive:LibraryArchive={
  format:"aghsan-library",version:1,folders:[],types:custom?[{
   id:custom.id,name:custom.name,icon:custom.icon,color:custom.color??null,
   semantics:custom.semantics,variants:custom.localizedName?.variants,
  }]:[],
  trees:[{id:tree.id,folder:null,name:tree.name,color:tree.color??null,order:0,
   type:custom?custom.id:baseTypes.some(t=>t.id===tree.type)?tree.type:"content",
   variants:tree.localizedName?.variants,nodes:tree.nodes,definitions:tree.propertyDefinitions??inferDefinitions(tree.nodes),
   nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes,examPlan:tree.examPlan,taskStages:tree.taskStages}],
  media:[],
 };
 const files:Record<string,Uint8Array>=Object.create(null);
 let total=0;
 for(const id of refs){
  const response=await read("/api/media?"+new URLSearchParams({id,treeId:tree.id,download:"1"}),{
   credentials:"same-origin",redirect:"error",cache:"no-store",
  });
  if(!response.ok||!response.body)throw missing();
  const length=Number(response.headers.get("content-length")||0);
  if(length>maxMediaBytes||total+length>archiveByteLimit){await response.body.cancel();throw large();}
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];
  let size=0;
  try{
   for(;;){
    const part=await reader.read();if(part.done)break;
    size+=part.value.length;
    if(size>maxMediaBytes||total+size>archiveByteLimit){await reader.cancel();throw large();}
    chunks.push(part.value);
   }
  }finally{reader.releaseLock();}
  if(!size||length&&length!==size)throw missing();
  total+=size;
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const mime=(response.headers.get("content-type")||"application/octet-stream").split(";")[0].slice(0,100);
  const filename=downloadFilename(response.headers.get("content-disposition")||"","attachment").slice(0,160).toWellFormed();
  archive.media.push({id,mime,filename});files[mediaPath(id)]=bytes;
 }
 // Validate before writing: selected projections that cannot be imported
 // safely must never masquerade as successfully exported archives.
 validateLibraryArchive(archive);
 return encodeLibraryArchive(archive,files);
}

// A canonical library ZIP is already scoped by the authorized export endpoint.
// The optional shortcut exclusion must also discard files no longer referenced.
export function excludeLibraryZipShortcuts(bytes:Uint8Array){
 const {archive,files}=decodeLibraryArchive(bytes);
 const trees=archive.trees.map(tree=>({...tree,nodes:tree.nodes.filter(node=>!node.shortcutTo)}));
 const refs=new Set(trees.flatMap(tree=>treeMediaIds(tree.nodes)));
 const media=archive.media.filter(item=>refs.has(item.id));
 const next={...archive,trees,media};
 validateLibraryArchive(next);
 return encodeLibraryArchive(next,Object.fromEntries(media.map(item=>[mediaPath(item.id),files[mediaPath(item.id)]])));
}
