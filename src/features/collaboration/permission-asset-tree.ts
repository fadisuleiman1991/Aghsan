import type {SystemEntry} from "../app-management/system-tree-builder";
import type {Node,Tree} from "../../domain/trees/model";
import type {PropertyDefinition} from "../../domain/properties/tree-properties";
import type {Translate} from "../../workspace/contracts";
import {messages as m} from "../../shared/i18n/translations";

export type PermissionAssetFolder={id:string;name:string;parentId:string|null};
export type PermissionAssetGroup={id:string;name:string;folderId:string|null;placementFolderId?:string|null;own:number;ownerName?:string;memberCount?:number};
export type PermissionAssetTreeRow={treeId:string;name:string|null;scopeMode?:"whole"|"scoped"};
export type PermissionAssetIndex={folders:PermissionAssetFolder[];groups:PermissionAssetGroup[]};
export type PermissionAssetDetail={group:PermissionAssetGroup;trees:PermissionAssetTreeRow[]};
export type PermissionAssetTarget={kind:"folder";folderId:string}|{kind:"group";groupId:string}|{kind:"tree";groupId:string;treeId:string};
export const permissionFolderId=(id:string)=>"permission-folder:"+id;
export const permissionGroupId=(id:string)=>"permission-group:"+id;
const permissionTreeId=(group:string,id:string)=>"permission-tree:"+encodeURIComponent(group)+":"+encodeURIComponent(id);

export function projectPermissionAssetTree(index:PermissionAssetIndex,details:readonly PermissionAssetDetail[],t:Translate,ownerName?:string){
 const ownedGroups=new Set(index.groups.filter(g=>Boolean(g.own)).map(g=>g.id));
 const nodes:Node[]=[],targets=new Map<string,PermissionAssetTarget>(),entries=new Map<string,SystemEntry>();
 const propertyDefinitions:PropertyDefinition[]=[
  {id:"permission-users",name:t(m.permissionGroupUsers),type:"number",options:[],children:[]},
  {id:"permission-owner",name:t(m.permissionGroupOwner),type:"text",options:[],children:[]},
  {id:"permission-scope",name:t(m.permissionOperationScope),type:"text",options:[],children:[]},
 ];
 const folderIds=new Set(index.folders.map(f=>f.id));
 const insert=(id:string,parentId:string|null,name:string,kind:Node["kind"],target:PermissionAssetTarget,glyph:string,values:Record<string,string>={})=>{
  nodes.push({id,parentId,name,kind,levelId:target.kind==="group"?"permission-group":undefined,order:nodes.length,color:"#226d55",image:"",description:"",props:propertyDefinitions.flatMap(d=>values[d.id]===undefined?[]:[{id:d.id,name:d.name,value:values[d.id],children:[]}])});
  targets.set(id,target);entries.set(id,{glyph});
 };
 for(const f of index.folders)insert(permissionFolderId(f.id),f.parentId&&folderIds.has(f.parentId)?permissionFolderId(f.parentId):null,f.name,"category",{kind:"folder",folderId:f.id},"Folder");
 for(const g of index.groups){
  const detail=details.find(d=>d.group.id===g.id);
  const own=Boolean(g.own);
  const groupOwner=g.ownerName||(own?ownerName:undefined);
  const count=own?g.memberCount:undefined;
  const values:Record<string,string>={};
  if(groupOwner)values["permission-owner"]=groupOwner;
  // Never infer or expose counts for incoming groups, even if a response includes one.
  if(count!==undefined)values["permission-users"]=String(count);
  const localFolderId=own?g.folderId:g.placementFolderId;
  insert(permissionGroupId(g.id),localFolderId&&folderIds.has(localFolderId)?permissionFolderId(localFolderId):null,g.name,"category",{kind:"group",groupId:g.id},"Users",values);
  for(const x of detail?.trees??[]){
   const scope=x.name!==null&&x.scopeMode?t(x.scopeMode==="whole"?m.permissionGroupWhole:m.permissionGroupScoped):undefined;
   insert(permissionTreeId(g.id,x.treeId),permissionGroupId(g.id),x.name??t(m.permissionOperationProtectedTree),"item",{kind:"tree",groupId:g.id,treeId:x.treeId},"GitBranch",scope?{"permission-scope":scope}:{});
  }
 }
 const tree:Tree={id:"system-permissions",owner:"aghsan-system",folder:null,name:t(m.permissionGroupsTree),type:"stem",visibility:"private",pending:0,version:0,updated:0,nodes,propertyDefinitions,nodeLevels:[{id:"category",label:t(m.folder)},{id:"permission-group",label:t(m.permissionAssetGroupLevel)},{id:"item",label:t(m.tree2)}]};
 return {tree,targets,entries,ownedGroups,sourceReview:{missing:[],checked:0}};
}
