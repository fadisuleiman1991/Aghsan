"use client";
import {useEffect,useMemo,useState} from "react";
import {api} from "../../infrastructure/browser/workspace-api";
import {projectPermissionAssetTree,type PermissionAssetIndex,type PermissionAssetDetail} from "./permission-asset-tree";
import type {Translate} from "../../workspace/contracts";

export function usePermissionAssetTree(enabled:boolean,userId:string|undefined,ownerName:string|undefined,t:Translate){
 const [generation,setGeneration]=useState(0);
 const [snapshot,setSnapshot]=useState<{userId:string;index:PermissionAssetIndex;details:PermissionAssetDetail[]}|null>(null);
 const [pending,setPending]=useState(false);
 const [error,setError]=useState<{userId:string;message:string}|null>(null);
 useEffect(()=>{
  setSnapshot(old=>old?.userId===userId?old:null);setError(null);
  if(!enabled||!userId){setPending(false);return;}
  setPending(true);
  let active=true;
  void (async()=>{
   try{
    const {details,...index}=await api("/api/permission-groups?collection=asset") as PermissionAssetIndex&{details:PermissionAssetDetail[]};
    if(active)setSnapshot({userId,index,details});
   }catch(e){if(active){setSnapshot(null);setError({userId,message:(e as Error).message});}}
   finally{if(active)setPending(false);}
  })();
  return()=>{active=false;};
 },[enabled,userId,generation]);
 const valid=enabled&&snapshot?.userId===userId?snapshot:null;
 const projection=useMemo(()=>projectPermissionAssetTree(valid?.index??{folders:[],groups:[]},valid?.details??[],t,ownerName),[valid,t,ownerName]);
 return {...projection,loading:enabled&&!valid&&error?.userId!==userId,error:enabled&&error?.userId===userId?error?.message??"":"",refreshing:enabled&&pending,refresh:()=>{setPending(true);setGeneration(n=>n+1);}};
}
