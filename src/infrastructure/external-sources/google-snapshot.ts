import type { GoogleItem, GooglePage, GoogleSource } from "./google-oauth";
import { boundedText, externalLinkLimit, identifyExternalLink, type ExternalLink } from "../../domain/external-sources/link-source";
import { messages } from "../../shared/i18n/translations";
import type { SourceRecord, SourceSnapshot } from "../../domain/external-sources/source-reconciliation";

/** Within one authorized source, Google's exact item id is stable over pages.
 * Do not compare titles or normalize unrelated providers' URLs here. */
export function mergeGoogleSourceItems(previous: readonly GoogleItem[],next:readonly GoogleItem[]) {
  return [...new Map([...previous,...next].map(item=>[item.id,item])).values()];
}
export type GoogleReadPage = {requestedToken?:string;page:GooglePage};

/** Convert fetched authorized metadata into local reconciliation input; no IO.
 * Existing APIs read liked videos and non-trashed Drive files only, so every
 * record is positive evidence. Even the last page is NOT removal/deletion
 * evidence. To emit an inactive record a separate provider-specific confirmed
 * status lookup is required. A failed/interrupted chain cannot archive. */
export function googleReadSnapshot(scope:string,source:GoogleSource,observedAt:number,pages:readonly GoogleReadPage[],failed=false):SourceSnapshot {
  if(failed)return {scope,observedAt,status:"failed",records:[]};
  let complete=pages.length>0,expected:string|undefined,items:GoogleItem[]=[];
  const tokens=new Set<string>();
  for(const [i,{requestedToken,page}] of pages.entries()){
    if(requestedToken!==expected||i>0&&expected===undefined)complete=false;
    if(requestedToken!==undefined){if(tokens.has(requestedToken))complete=false;tokens.add(requestedToken);}
    expected=page.nextPageToken;
    if(expected!==undefined&&(!expected||tokens.has(expected)))complete=false;
    items=mergeGoogleSourceItems(items,page.items);
  }
  if(expected!==undefined)complete=false;
  const records:SourceRecord[]=[];
  for(const item of items){
    const validId=source==="youtube"?/^[\w-]{11}$/.test(item.id):/^[\w-]{1,200}$/.test(item.id);
    const expectedUrl=source==="youtube"?"https://www.youtube.com/watch?v="+item.id:item.folder?"https://drive.google.com/drive/folders/"+item.id:"https://drive.google.com/open?id="+item.id;
    if(!validId||item.url!==expectedUrl){complete=false;continue;}
    records.push({url:item.url,state:"active",title:item.name,author:source==="youtube"?item.subtitle:undefined});
  }
  return {scope,observedAt,status:complete?"complete":"partial",records};
}

/** Positive-only, local conversion of selected rows from a fetched provider page.
 * Names and IDs originate in the already authorized read, not a second request.
 * A Drive folder path is descriptive metadata, never a category identity. */
export function googleSelectedLinks(source:GoogleSource,items:readonly GoogleItem[],selected:ReadonlySet<string>):ExternalLink[]{
  if(!selected.size||selected.size>externalLinkLimit)throw Error(messages.externalLinksLimit);
  const byId=new Map<string,GoogleItem>();
  for(const item of items){
    const validId=source==="youtube"?/^[\w-]{11}$/.test(item.id):/^[\w-]{1,200}$/.test(item.id);
    const expected=source==="youtube"?"https://www.youtube.com/watch?v="+item.id:item.folder?"https://drive.google.com/drive/folders/"+item.id:"https://drive.google.com/open?id="+item.id;
    if(!validId||item.url!==expected||!boundedText(item.name)||byId.has(item.id))throw Error(messages.externalLinksInvalid);
    byId.set(item.id,item);
  }
  if([...selected].some(id=>!byId.has(id)))throw Error(messages.externalLinksInvalid);
  function folderPath(item:GoogleItem){
    const path:string[]=[];const visited=new Set([item.id]);let parent=item.parentId;
    while(parent){
      if(visited.has(parent))return undefined;
      visited.add(parent);
      const folder=byId.get(parent);
      // A missing root/parent does not supply a label. Keep only the known
      // contiguous suffix, explicitly described in the UI as a known path.
      if(!folder)break;
      if(!folder.folder||!boundedText(folder.name))return undefined;
      path.unshift(boundedText(folder.name)!);parent=folder.parentId;
      if(path.length>32)return undefined;
    }
    const joined=path.join(" › ");
    return joined&&joined.length<=200?joined:undefined;
  }
  return items.filter(item=>selected.has(item.id)).map(item=>{
    const link=identifyExternalLink(item.url)!;
    return {...link,title:boundedText(item.name),...(source==="youtube"?{author:boundedText(item.subtitle)}:{folderPath:folderPath(item)})};
  });
}
