import type {Role,FieldKey} from "./policy";
import {validFieldKey} from "./policy";
export const operations=["read","add","edit","delete"] as const;
export type Operation=typeof operations[number];
export type OperationMode="none"|"propose"|"direct";
export type OperationMatrix=Record<Operation,OperationMode>;
export type MatrixPolicy={tree:OperationMatrix;fields:Record<string,OperationMatrix>};
export const legacyOperations=(role:Role):OperationMatrix=>({
 read:role==="none"?"none":"direct",
 add:role==="edit"?"direct":role==="propose"?"propose":"none",
 edit:role==="edit"?"direct":role==="propose"?"propose":"none",
 delete:role==="edit"?"direct":role==="propose"?"propose":"none"
});
/** Conservative summary for the simplified permission editor. A historic read
 * approval or mixed mutation matrix is not a simple role; displaying this
 * summary never grants rights or persists any change. An explicitly chosen
 * simple role can then be encoded with legacyOperations. */
export function simplePermissionRole(m:OperationMatrix):Role{
 if(m.read!=="direct")return "none";
 if(m.add==="direct"&&m.edit==="direct"&&m.delete==="direct")return "edit";
 if(m.add!=="none"&&m.edit!=="none"&&m.delete!=="none")return "propose";
 return "read";
}
export function isSimplePermissionMatrix(m:OperationMatrix):boolean{
 const simple=legacyOperations(simplePermissionRole(m));
 return operations.every(op=>m[op]===simple[op]);
}
function validMode(v:unknown):v is OperationMode{return v==="none"||v==="propose"||v==="direct";}
export function parseOperations(value:unknown):OperationMatrix{
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==4||!operations.every(k=>Object.hasOwn(value,k)&&validMode((value as Record<string,unknown>)[k])))throw Error("invalid operations");
 return Object.fromEntries(operations.map(k=>[k,(value as OperationMatrix)[k]])) as OperationMatrix;
}
export function parseMatrix(tree:unknown,fields:unknown,known:ReadonlySet<string>,whole:boolean):MatrixPolicy{
 if(!fields||typeof fields!=="object"||Array.isArray(fields)||Object.keys(fields).length>1000||whole&&Object.keys(fields).length)throw Error("invalid field operations");
 const result:Record<string,OperationMatrix>=Object.create(null);
 for(const [k,v] of Object.entries(fields)){
  if(!validFieldKey(k,known))throw Error("invalid field key");
  result[k]=parseOperations(v);
 }
 return {tree:parseOperations(tree),fields:result};
}
export function fieldOperations(matrix:MatrixPolicy,key:FieldKey):OperationMatrix{return Object.hasOwn(matrix.fields,key)?matrix.fields[key]:matrix.tree;}
/** Read must be independently authorized. Without it no content is returned by scoped projection. */
export function matrixRole(m:OperationMatrix,readApproved=false):Role{
 if(m.read!=="direct"&&!(m.read==="propose"&&readApproved))return "none";
 if(operations.slice(1).some(k=>m[k]==="direct"))return "edit";
 if(operations.slice(1).some(k=>m[k]==="propose"))return "propose";
 return "read";
}
/** Only truly uniform matrices may enter the legacy raw mutation surface. */
export function broadMatrixRole(m:OperationMatrix,readApproved=false):Role{
 if(matrixRole(m,readApproved)==="none")return "none";
 if(m.add==="direct"&&m.edit==="direct"&&m.delete==="direct")return "edit";
 if(m.add==="propose"&&m.edit==="propose"&&m.delete==="propose")return "propose";
 // Do not return broad read for a mixed mutation matrix: legacy clients would
 // miss scoped edit controls. Use the projected endpoint instead.
 if(m.add==="none"&&m.edit==="none"&&m.delete==="none")return "read";
 return "none";
}
const empty=(v:unknown)=>v===undefined||v===null||v==="";
export function valueOperations(oldValue:unknown,newValue:unknown):Operation[]{
 if(JSON.stringify(oldValue)===JSON.stringify(newValue))return [];
 if(Array.isArray(oldValue)&&Array.isArray(newValue)){
   const old=new Set(oldValue.map(v=>JSON.stringify(v))),next=new Set(newValue.map(v=>JSON.stringify(v)));
   const added=[...next].some(v=>!old.has(v)),removed=[...old].some(v=>!next.has(v));
   if(added&&removed){
     // Replacement of one value with one other value is edit; growing/shrinking
     // simultaneously requires the additional explicit operation as well.
     return newValue.length===oldValue.length?["edit"]:newValue.length>oldValue.length?["edit","add"]:["edit","delete"];
   }
   if(added||removed){
     const oldShared=oldValue.map(v=>JSON.stringify(v)).filter(v=>next.has(v));
     const nextShared=newValue.map(v=>JSON.stringify(v)).filter(v=>old.has(v));
     // An insertion/removal does not authorize reordering retained values.
     return [added?"add":"delete",...(JSON.stringify(oldShared)===JSON.stringify(nextShared)?[]:["edit"] as Operation[])];
   }
   return ["edit"];
 }
 if(empty(oldValue)&&!empty(newValue))return ["add"];
 if(!empty(oldValue)&&empty(newValue))return ["delete"];
 return ["edit"];
}
