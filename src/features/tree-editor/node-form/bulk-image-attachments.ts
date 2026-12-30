import type {Node} from '../../../domain/trees/model';
import type {PropertyDefinition} from '../../../domain/properties/tree-properties';
import {inferDefinitions} from '../../../domain/properties/tree-properties';
import {validPropertyFile} from '../../../domain/properties/typed-property-values';
import {messages} from '../../../shared/i18n/translations';
import {canonicalNodePath} from '../../../domain/trees/unique-node-path';
import {maxMediaBytes,mediaKind} from '../../../shared/files/media-kind';
export const bulkImageLimit=150;
export type ImageTarget={id:string;name:string;path:string;hasImage:boolean};
export type ImageSelection={file:File;target:string;extra:boolean;skip:boolean};
export type ImageAssignment={nodeId:string;file:File;extra:boolean};
export function imageTargets(nodes:readonly Node[]):ImageTarget[]{
  const byId=new Map(nodes.map(n=>[n.id,n]));
  return nodes.filter(n=>!n.shortcutTo).map(n=>{
    const path=[n.name];const seen=new Set([n.id]);let parent=n.parentId;
    while(parent&&!seen.has(parent)){const p=byId.get(parent);if(!p)break;seen.add(parent);path.unshift(p.name);parent=p.parentId;}
    return {id:n.id,name:n.name,path:path.join(' › '),hasImage:!!n.image};
  });
}
const norm=(s:string)=>s.normalize('NFC').trim();
function matches(targets:readonly ImageTarget[],text:string){const value=canonicalNodePath(text);return value?targets.filter(t=>canonicalNodePath(t.path)===value):[];}
export function proposeImageSelection(file:File,targets:readonly ImageTarget[]):ImageSelection{
  const stem=file.name.replace(/\.[^.]+$/,'');const extra=stem.endsWith('__extra');const name=(extra?stem.slice(0,-7):stem).split('__').map(norm).join(' › ');const found=matches(targets,name);
  return {file,target:found.length===1?found[0].path:name,extra,skip:false};
}
export function planImageAssignments(rows:readonly ImageSelection[],targets:readonly ImageTarget[],replace:boolean){
  const problems=new Map<number,string>();const assigned:ImageAssignment[]=[];const main=new Set<string>();
  if(rows.length>bulkImageLimit)throw Error(messages.bulkImageLimit);
  rows.forEach((row,index)=>{
    if(row.skip)return;
    const found=matches(targets,row.target);
    if(found.length!==1){problems.set(index,messages.bulkImageUnmatched);return;}
    const target=found[0];
    if(!row.file.size||row.file.size>maxMediaBytes||mediaKind(row.file.type)==='file'){problems.set(index,messages.bulkImageInvalidFile);return;}
    if(!row.extra&&(main.has(target.id)||(!replace&&target.hasImage))){problems.set(index,main.has(target.id)?messages.bulkImageDuplicate:messages.bulkImageReplaceRequired);return;}
    if(!row.extra)main.add(target.id);
    assigned.push({nodeId:target.id,file:row.file,extra:row.extra});
  });
  return {problems,assigned};
}
export function additionalImageDefinition(definitions:readonly PropertyDefinition[],name:string){
  const existing=definitions.find(d=>d.id==='bulk-extra-images'||d.name===name);
  if(existing&&(existing.type!=='file'||!existing.multiple||existing.readOnly||existing.levelIds?.length))throw Error(messages.bulkImageExtraConflict);
  return existing??{id:'bulk-extra-images',name,type:'file' as const,options:[],children:[],multiple:true};
}
export function applyUploadedImages(nodes:readonly Node[],definitions:PropertyDefinition[]|undefined,uploads:readonly {nodeId:string;url:string;extra:boolean}[],extraName:string){
  const defs=definitions??inferDefinitions([...nodes]);const targetIds=new Set(nodes.filter(n=>!n.shortcutTo).map(n=>n.id));
  const main=new Map<string,string>(), extra=new Map<string,string[]>();
  for(const entry of uploads){
    if(!targetIds.has(entry.nodeId)||!entry.url||!validPropertyFile(entry.url))throw Error(messages.bulkImageUnmatched);
    if(entry.extra)extra.set(entry.nodeId,[...(extra.get(entry.nodeId)??[]),entry.url]);
    else{if(main.has(entry.nodeId))throw Error(messages.bulkImageDuplicate);main.set(entry.nodeId,entry.url);}
  }
  const additional=extra.size?additionalImageDefinition(defs,extraName):undefined;
  const nextDefinitions=additional&&!defs.some(d=>d.id===additional.id)?[...defs,additional]:defs;
  const next=nodes.map(n=>{
    const url=main.get(n.id);const added=extra.get(n.id);
    if(!url&&!added)return n;
    let props=n.props;
    if(added&&additional){const prev=props.find(p=>p.id===additional.id);const values=[...new Set([...(prev?.values??(prev?.value?[prev.value]:[])),...added])];const updated={...prev,id:additional.id,name:additional.name,value:values[0]??'',values,children:prev?.children??[]};props=prev?props.map(p=>p.id===prev.id?updated:p):[...props,updated];}
    return {...n,image:url??n.image,props};
  });
  return {nodes:next,definitions:nextDefinitions};
}
