import {externalLinkLimit,identifyExternalLink,type ExternalLink} from "./link-source";
import {messages} from "../../shared/i18n/translations";

export const externalExportByteLimit=2_000_000;
const maxRows=1000;
type RecordValue=Record<string,unknown>;
const invalid=()=>Error(messages.externalExportInvalid);
const exceeds=()=>Error(messages.externalExportLimit);
const record=(value:unknown):value is RecordValue=>!!value&&typeof value==="object"&&!Array.isArray(value);
const own=(obj:RecordValue,key:string)=>Object.hasOwn(obj,key)?obj[key]:undefined;

// Deliberately narrow CSV dialect: the documented video-id and optional
// timestamp columns only. Quoted cells may contain commas and escaped quotes;
// multiline fields are neither needed nor accepted for these columns.
// https://developers.google.com/data-portability/schema-reference/youtube
function csvLine(line:string):string[]{
  const fields:string[]=[];let offset=0;
  while(offset<=line.length){
    let field="";
    if(line[offset]==='"'){
      offset++;let closed=false;
      while(offset<line.length){
        const c=line[offset++];
        if(c==='"'){if(line[offset]==='"'){field+='"';offset++;}else{closed=true;break;}}
        else field+=c;
      }
      if(!closed||offset<line.length&&line[offset]!==",")throw invalid();
    }else{
      const end=line.indexOf(",",offset);
      field=line.slice(offset,end<0?undefined:end);
      if(field.includes('"'))throw invalid();
      offset=end<0?line.length:end;
    }
    fields.push(field);
    if(offset===line.length)break;
    offset++;
  }
  return fields;
}
function youtubeCsv(text:string):ExternalLink[]{
  const rows=text.split(/\r?\n/).filter(line=>line.trim()!=="");
  if(rows.length>maxRows+1)throw exceeds();
  if(rows.length<2)throw invalid();
  const header=csvLine(rows[0]);
  if(header.length>2||header[0]!=="Video ID"||header.length===2&&header[1]!=="Playlist Video Creation Timestamp")throw invalid();
  return rows.slice(1).map(row=>{
    const cells=csvLine(row);
    if(cells.length!==header.length||! /^[A-Za-z0-9_-]{11}$/.test(cells[0]))throw invalid();
    return identifyExternalLink("https://www.youtube.com/watch?v="+cells[0])!;
  });
}

// Read ONLY exact liked/favourite-video sections. Do not recursively traverse,
// extract arbitrary URLs, or process watch history, DMs, shops, profile data,
// cookies, or any other category. The official schema documents Date and Video
// landing page link, but not every possible serialized wrapper.
// https://developers.tiktok.com/docs/en/data-portability-data-types
function tiktokJson(text:string):ExternalLink[]{
  let root:unknown;try{root=JSON.parse(text);}catch{throw invalid();}
  if(!record(root))throw invalid();
  const containerKey="Likes and Favourites";
  const places=[root];
  const activity=own(root,"Activity");
  if(record(activity))places.push(activity);
  for(const place of [...places]){
    const likes=own(place,containerKey);
    if(likes!==undefined){if(!record(likes))throw invalid();places.push(likes);}
  }
  const links:ExternalLink[]=[];let seenSection=false,total=0;
  for(const section of ["Like List","Favourite Videos"]){
    const matches=places.filter(place=>Object.hasOwn(place,section));
    if(matches.length>1)throw invalid();
    if(!matches.length)continue;
    seenSection=true;
    let rows=own(matches[0],section);
    // Allow unambiguous single-array section wrapper, not arbitrary fields.
    // Conflicting arrays and deeper nesting are rejected. Each record must
    // still carry exactly one known link field in the recognized section.
    if(record(rows)){
      const keys=Object.keys(rows);
      if(keys.length!==1||!Array.isArray(own(rows,keys[0])))throw invalid();
      rows=own(rows,keys[0]);
    }
    if(!Array.isArray(rows))throw invalid();
    total+=rows.length;if(total>maxRows)throw exceeds();
    for(const row of rows){
      if(!record(row))throw invalid();
      const names=["Video landing page link","Link"].filter(key=>Object.hasOwn(row,key));
      if(names.length!==1)throw invalid();
      const value=own(row,names[0]);
      // Exact full post links only; no redirect/short links, foreign hosts,
      // URL credentials, arbitrary query-only or non-video destination.
      const link=typeof value==="string"?identifyExternalLink(value):undefined;
      if(!link||link.source!=="TikTok"||!link.sourceId||!link.key.startsWith("tiktok:")||
        !/^https:\/\/www\.tiktok\.com\/@[^/]+\/video\/[0-9]+$/.test(link.url))throw invalid();
      links.push(link);
    }
  }
  if(!seenSection||!links.length)throw invalid();
  return links;
}

export type ExternalExport={links:ExternalLink[];duplicates:number;source:"YouTube"|"TikTok"};
export function parseExternalExport(name:string,text:string):ExternalExport{
  if(new TextEncoder().encode(text).length>externalExportByteLimit)throw exceeds();
  const cleaned=text.replace(/^\uFEFF/,"");
  const source=/\.csv$/i.test(name)?"YouTube":/\.json$/i.test(name)?"TikTok":undefined;
  if(!source)throw invalid();
  const found=source==="YouTube"?youtubeCsv(cleaned):tiktokJson(cleaned);
  const links=[...new Map(found.map(link=>[link.key,link])).values()];
  if(links.length>externalLinkLimit)throw exceeds();
  return {links,duplicates:found.length-links.length,source};
}
export async function readExternalExport(file:File):Promise<ExternalExport>{
  if(file.size>externalExportByteLimit)throw exceeds();
  if(!/\.(csv|json)$/i.test(file.name))throw invalid();
  // Only the parsed, canonical link subset ever leaves the browser.
  return parseExternalExport(file.name,await file.text());
}
