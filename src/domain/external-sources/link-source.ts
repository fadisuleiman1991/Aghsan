import { safeTextLink } from "../trees/rich-text";
import { readPropertyLink } from "../properties/link-property-value";
import { classifySource } from "./source-classifier";
import { validSemanticPath, type SemanticPath } from "./semantic-classification";
import { canonicalListName } from "../trees/unique-list-name";
import type { Node, Property } from "../trees/model";
import type { PropertyDefinition } from "../properties/tree-properties";
import { dataColors } from "../../shared/theme/colors";
import { messages, catalog } from "../../shared/i18n/translations";
import type { Language } from "../../shared/i18n/locales";

export type ExternalLink = { url: string; key: string; source: string; sourceId?: string; kind?: "playlist"|"video"; title?: string; description?: string; author?: string; folderPath?: string; semanticPath?: SemanticPath };
export const externalLinkLimit = 100;
export const externalMetadataBatchLimit = 20;
const ytHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);
const ttHosts = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);
export function identifyExternalLink(value: string): ExternalLink | undefined {
  const href = safeTextLink(value.trim());
  if (!href) return;
  const u = new URL(href), host = u.hostname.toLowerCase();
  if (ytHosts.has(host) && !u.port) {
    const playlist=u.pathname==="/playlist"?u.searchParams.get("list"):null;
    if(playlist&&/^[\w-]{2,100}$/.test(playlist))return {url:"https://www.youtube.com/playlist?list="+playlist,key:"youtube:playlist:"+playlist,source:"YouTube",sourceId:playlist,kind:"playlist"};
    const id = host === "youtu.be" ? u.pathname.split("/")[1] :
      u.pathname === "/watch" ? u.searchParams.get("v") : /^\/(?:shorts|live|embed)\/([\w-]{11})(?:\/|$)/.exec(u.pathname)?.[1];
    if (id && /^[\w-]{11}$/.test(id)) return { url: "https://www.youtube.com/watch?v=" + id, key: "youtube:" + id, source: "YouTube", sourceId: id };
  }
  if (ttHosts.has(host) && !u.port) {
    const match = /^\/@([A-Za-z0-9._]{1,48})\/(?:video|photo)\/(\d{5,24})\/?$/.exec(u.pathname);
    if (match) return { url: "https://www.tiktok.com" + u.pathname.replace(/\/$/, ""), key: "tiktok:" + match[2], source: "TikTok", sourceId: match[2] };
    return { url: href, key: "url:" + href, source: "TikTok" };
  }
  // For arbitrary links, preserve the entire URL: removing a query or
  // fragment could break a Drive permission link or a document anchor.
  return { url: href, key: "url:" + href, source: host === "drive.google.com" || host === "docs.google.com" ? "Google Drive" : ytHosts.has(host) ? "YouTube" : host };
}

export function extractExternalLinks(text: string): ExternalLink[] {
  if (text.length > 220000) throw Error(messages.externalLinksLimit);
  const candidates = text.match(/https?:\/\/[^\s<>"\u0000-\u001f]+/gi) || [];
  if (candidates.length > externalLinkLimit) throw Error(messages.externalLinksLimit);
  const found = new Map<string, ExternalLink>();
  for (const candidate of candidates) {
    const raw = candidate.replace(/[.,!?;،؛]+$/u, "").replace(/\)+$/u, tail => {
      const open = (candidate.match(/\(/g)||[]).length;
      const close = (candidate.match(/\)/g)||[]).length;
      return tail.slice(0, Math.max(0, tail.length-Math.max(0,close-open)));
    });
    const identified = identifyExternalLink(raw);
    if (!identified) throw Error(messages.externalLinksInvalid);
    if (!found.has(identified.key)) {
      // Explicit human-supplied titles are useful even when a provider
      // does not expose a public title. Format: Title | https://...
      const line=text.split(/\r?\n/).find(row=>row.includes(candidate));
      const prefix=line?.split(candidate,1)[0]?.trim();
      const title=prefix&&/\|$/.test(prefix)?boundedText(prefix.replace(/\|$/,"")):undefined;
      // Optional description follows the URL after a separate | delimiter.
      // Avoid interpreting another link on the same line as a description.
      const suffix=line?.slice(line.indexOf(candidate)+candidate.length).trim();
      const description=suffix?.startsWith("|")&&!/https?:\/\//i.test(suffix)?boundedText(suffix.slice(1)):undefined;
      found.set(identified.key,{...identified,...(title?{title}:{}),...(description?{description}:{})});
    }
  }
  if (!found.size) throw Error(messages.externalLinksInvalid);
  return [...found.values()];
}

export function canResolveExternalMetadata(link: ExternalLink) {return !!link.sourceId&&link.kind!=="playlist"&&(link.source==="YouTube"||link.source==="TikTok");}
export function boundedText(value: unknown): string | undefined {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g," ").trim().slice(0,200) || undefined : undefined;
}
const fieldNames = [
  ["external-source-url","externalLinkUrl","link"],
  ["external-source-name","externalLinkSource","text"],
  ["external-source-id","externalLinkId","text"],
  ["external-source-author","externalLinkAuthor","text"],
] as const;
export function externalLinkKeys(node: Node, propertyId?: string) {
  const keys=new Set<string>();
  function visit(props: readonly Property[]) {
    for(const prop of props){
      for(const value of !propertyId||prop.id===propertyId ? prop.values ?? [prop.value] : []){
        const link=identifyExternalLink(readPropertyLink(value).url);
        if(link)keys.add(link.key);
      }
      visit(prop.children);
    }
  }
  visit(node.props);
  return keys;
}
/** An archived link still exists and must not be re-imported as a duplicate. */
export function externalLinkIndex(nodes: readonly Node[]) {
  const byKey=new Map<string,Node[]>();
  for(const node of nodes)for(const key of externalLinkKeys(node)){
    const matches=byKey.get(key)??[];matches.push(node);byKey.set(key,matches);
  }
  return byKey;
}
export function externalLinkPackage(links: readonly ExternalLink[],language: Language, existing?: readonly Node[],parentId: string|null=null, classify=false) {
  const currentKeys=new Set(externalLinkIndex(existing??[]).keys());
  const namesByParent=new Map<string|null,Set<string>>();
  const groups=new Map<string,{incoming:string;existing:string|null}>();
  function namesFor(id:string|null){
    let names=namesByParent.get(id);
    if(!names){names=new Set((existing??[]).filter(n=>n.parentId===id).map(n=>canonicalListName(n.name)));namesByParent.set(id,names);}
    return names;
  }
  function uniqueName(base:string,names:Set<string>){
    let name=base.slice(0,200), suffix=1;
    while(names.has(canonicalListName(name))){const ending=" ("+(++suffix)+")";name=base.slice(0,200-ending.length)+ending;}
    names.add(canonicalListName(name));return name;
  }
  const declaredFields:ReadonlyArray<readonly [string,keyof typeof catalog,"link"|"text"]>=links.some(entry=>identifyExternalLink(entry.url)?.source==="Google Drive"&&boundedText(entry.folderPath))?[...fieldNames,["external-source-folder-path","externalSourceFolderPath","text"]]:fieldNames;
  const definitions:PropertyDefinition[]=declaredFields.map(([id,label,type])=>{
    const names=catalog[label],name=names.ar;
    return {id,name,type,options:[],children:[],dataTranslations:[{source:name,values:{ar:names.ar,en:names.en,de:names.de}}]};
  });
  const nodes:Node[]=[];
  let skipped=0,classified=0,unclassified=0;
  for(const entry of links){
    const link=identifyExternalLink(entry.url);
    if(!link||currentKeys.has(link.key)){skipped++;continue;}
    currentKeys.add(link.key);
    const title=boundedText(entry.title) || (link.sourceId?link.source+" "+link.sourceId:link.url);
    let incomingParent:string|null=null,destinationParent=parentId;
    if(classify){
      const suggested=entry.semanticPath;
      const validScope=!parentId||(existing??[]).some(n=>n.id===parentId&&n.kind==="category"&&!n.shortcutTo);
      const result=validScope&&validSemanticPath(suggested)?{path:suggested,matched:true}:classifySource([boundedText(entry.title),boundedText(entry.description)].filter(Boolean).join(" "),language,existing,parentId);
      if(result.matched)classified++;else unclassified++;
      for(const segment of result.path){
        const groupKey=JSON.stringify([incomingParent,canonicalListName(segment)]);
        let group=groups.get(groupKey);
        if(!group){
          const siblings:Node[]=(existing??[]).filter(n=>n.parentId===destinationParent);
          const matches:Node[]=siblings.filter(n=>n.kind==="category"&&!n.shortcutTo&&canonicalListName(n.name)===canonicalListName(segment));
          const match:Node|undefined=matches.length===1?matches[0]:undefined;
          // If a noncategory already owns this name, choose a distinct
          // proposed category name rather than overwriting the old node.
          const groupName=match?match.name:uniqueName(segment,namesFor(destinationParent));
          const id=crypto.randomUUID();
          nodes.push({id,parentId:incomingParent,kind:"category",name:groupName,description:"",color:match?.color??dataColors.node,image:"",order:nodes.length,props:[]});
          group={incoming:id,existing:match?.id??id};groups.set(groupKey,group);
        }
        incomingParent=group.incoming;destinationParent=group.existing;
      }
    }
    const name=uniqueName(title,namesFor(destinationParent));
    const values=[link.url,link.source,link.sourceId??link.key.slice(0,2048),boundedText(entry.author)??"",link.source==="Google Drive"?boundedText(entry.folderPath)??"":""];
    nodes.push({id:crypto.randomUUID(),parentId:incomingParent,kind:"item",name,description:boundedText(entry.description)??"",color:dataColors.node,image:"",order:nodes.length,props:definitions.map((d,i)=>({id:d.id,name:d.name,value:values[i],children:[]}))});
  }
  return {skipped, classified, unclassified, data:{format:"aghsan-v1",propertyDefinitions:definitions,nodes}};
}

/** Filter already-present canonical source identities before a paid classification call. */
export function newExternalLinks(links: readonly ExternalLink[], existing: readonly Node[] = []) {
  const keys=new Set(externalLinkIndex(existing).keys());
  return links.filter(entry=>{
    const link=identifyExternalLink(entry.url);
    if(!link||keys.has(link.key))return false;
    keys.add(link.key);return true;
  });
}
