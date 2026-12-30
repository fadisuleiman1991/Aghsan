import {children,descendants,type Node,type Tree} from "../../domain/trees/model";
import {selectedBranchRoots} from "../../domain/trees/bulk-branches";
import type {PermissionAssetTarget} from "./permission-asset-tree";

export type PermissionAssetKind=PermissionAssetTarget["kind"];
export function permissionAssetCanManage(target:PermissionAssetTarget|undefined,ownedGroups:ReadonlySet<string>){
 return !!target&&(target.kind==="folder"||ownedGroups.has(target.groupId));
}
/** The root and folders accept folders/groups; owned groups accept only trees.
 * Incoming groups and attached tree occurrences cannot receive children. */
export function permissionAssetChildKinds(parent:PermissionAssetTarget|undefined,ownedGroups:ReadonlySet<string>):PermissionAssetKind[]{
 if(!parent||parent.kind==="folder")return ["folder","group"];
 return parent.kind==="group"&&ownedGroups.has(parent.groupId)?["tree"]:[];
}
export function permissionAssetAddCommand(kind:PermissionAssetKind,parent:PermissionAssetTarget|undefined,name:string,treeId:string,ownedGroups:ReadonlySet<string>){
 if(!permissionAssetChildKinds(parent,ownedGroups).includes(kind))return null;
 const folderId=parent?.kind==="folder"?parent.folderId:null;
 if(kind==="folder")return name.trim()?{action:"createFolder",name:name.trim(),parentId:folderId}:null;
 if(kind==="group")return name.trim()?{action:"createGroup",name:name.trim(),folderId}:null;
 return parent?.kind==="group"&&treeId?{action:"attachTree",groupId:parent.groupId,treeId}:null;
}
export function permissionAssetParent(tree:Tree,node:Node|null){return node?.parentId?tree.nodes.find(n=>n.id===node.parentId)??null:null;}

/** Move a folder or group in viewer-owned organization only. Interpret a
 * selected branch as one root; never silently move part of a multi-root selection. */
export function permissionAssetMoveCommand(
 tree:Tree,targets:ReadonlyMap<string,PermissionAssetTarget>,ownedGroups:ReadonlySet<string>,
 selected:ReadonlySet<string>,id:string,direction:"indent"|"outdent",
){
 const node=tree.nodes.find(n=>n.id===id),target=targets.get(id);
 if(!node||!target||target.kind==="tree")return null;
 if(selected.has(id)){
  const roots=selectedBranchRoots(tree.nodes,selected);
  if(roots.length!==1||roots[0].id!==id)return null;
 }
 let destination:Node|null;
 if(direction==="indent"){
  const siblings=children(tree.nodes,node.parentId),index=siblings.findIndex(n=>n.id===id);
  if(index<1)return null;destination=siblings[index-1];
 }else{
  const parent=permissionAssetParent(tree,node);
  if(!parent||targets.get(parent.id)?.kind!=="folder")return null;
  destination=permissionAssetParent(tree,parent);
 }
 const folder=destination?targets.get(destination.id):null;
 if(destination&&folder?.kind!=="folder")return null;
 if(destination&&descendants(tree.nodes,id).has(destination.id))return null;
 const folderId=folder?.kind==="folder"?folder.folderId:null;
 const command=target.kind==="folder"
  ?{action:"updateFolder",folderId:target.folderId,name:node.name,parentId:folderId}
  :ownedGroups.has(target.groupId)
   ?{action:"updateGroup",groupId:target.groupId,name:node.name,folderId}
   :{action:"moveIncomingGroup",groupId:target.groupId,folderId};
 return {command,destinationId:destination?.id??null};
}
