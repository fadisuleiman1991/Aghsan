import {fieldOperations,matrixRole,broadMatrixRole,legacyOperations,type MatrixPolicy,type Operation,type OperationMode,type OperationMatrix} from "./operations";
/** Pure, not yet deployed, group access policy. The legacy direct/public grant is independent. */
export type Role = "none" | "read" | "propose" | "edit";
const ranks:Record<Role,number>={none:0,read:1,propose:2,edit:3};
export const roleIs=(value:unknown):value is Role=>typeof value==="string"&&Object.hasOwn(ranks,value);
export const stronger=(a:Role,b:Role):Role=>ranks[a]>=ranks[b]?a:b;
export type FieldKey=`custom:${string}`|`builtin:${string}`;
export type ScopeMode="scoped"|"whole";
export type GroupRule={groupId:string;wholeRole:Role;scopeMode:ScopeMode;fields:Readonly<Record<string,Role>>;matrix?:MatrixPolicy;readApproved?:boolean};
export const builtinKeys=["name","description","image","color","done","status","taskStageId","quiz","quizPassMinimum"] as const;
export type BuiltinKey=(typeof builtinKeys)[number];
export function validFieldKey(key:unknown,customIds:ReadonlySet<string>):key is FieldKey {
  return typeof key==="string"&&(builtinKeys.some(k=>key==="builtin:"+k)||
    (key.startsWith("custom:")&&customIds.has(key.slice(7))));
}
export function normalizeRules(raw:unknown,customIds:ReadonlySet<string>):Record<string,Role> {
  if(!raw||typeof raw!=="object"||Array.isArray(raw)) throw Error("invalid field rules");
  const entries=Object.entries(raw);
  if(entries.length>1000)throw Error("too many field rules");
  const result:Record<string,Role>=Object.create(null);
  for(const [key,value] of entries) {
    if(!validFieldKey(key,customIds)||!roleIs(value))throw Error("invalid field rule");
    result[key]=value;
  }
  return result;
}
export function effectiveField(direct:Role,groups:readonly GroupRule[],key:FieldKey):Role {
  return groups.reduce((role,g)=>stronger(role,g.matrix?matrixRole(fieldOperations(g.matrix,key),g.readApproved):Object.hasOwn(g.fields,key)?g.fields[key]:g.wholeRole),direct);
}
export function effectiveOperation(groups:readonly GroupRule[],key:FieldKey,operation:Operation):OperationMode {
 const rank={none:0,propose:1,direct:2};
 return groups.reduce<OperationMode>((best,g)=>{
   const m=g.matrix?fieldOperations(g.matrix,key):legacyOperations(Object.hasOwn(g.fields,key)?g.fields[key]:g.wholeRole);
   // No blind writes, and read consent never changes mutation authorization.
   if(matrixRole(m,g.readApproved)==="none")return best;
   const mode=m[operation];
   return rank[mode]>rank[best]?mode:best;
 },"none");
}
export function effectiveOperations(groups:readonly GroupRule[],key:FieldKey):OperationMatrix{
 const visible=effectiveField("none",groups,key)!=="none";
 return {read:visible?"direct":"none",add:effectiveOperation(groups,key,"add"),edit:effectiveOperation(groups,key,"edit"),delete:effectiveOperation(groups,key,"delete")};
}
/** Full legacy endpoints are allowed only by an independent unrestricted grant.
 * A group with even one field exception is never converted into a broad role.
 * Combining scoped groups may permit every field but does not permit structure edits.
 */
export function unrestrictedRole(direct:Role,groups:readonly GroupRule[]):Role {
  return groups.reduce((role,g)=>g.scopeMode==="whole"&&Object.keys(g.fields).length===0?stronger(role,g.matrix?broadMatrixRole(g.matrix.tree,g.readApproved):g.wholeRole):role,direct);
}
export function canOpen(direct:Role,groups:readonly GroupRule[],keys:readonly FieldKey[]):boolean {
  return unrestrictedRole(direct,groups)!=="none"||keys.some(k=>effectiveField(direct,groups,k)!=="none");
}
export type Definition={id:string;name:string;type:string;options?:string[];children?:Definition[];readOnly?:boolean;defaultMode?:string;defaultValue?:string;[key:string]:unknown};
export type Property={id:string;name:string;value:string;children?:Property[];values?:string[];richText?:unknown;translations?:unknown;manualValue?:string;[key:string]:unknown};
export type ScopedNode={id:string;parentId:string|null;kind:string;order:number;props:Property[];[key:string]:unknown};
function flatten<T extends {children?:T[]}>(rows:readonly T[]):T[] {
  return rows.flatMap(x=>[x,...flatten(x.children??[])]);
}
export function visibleProjection(nodes:readonly ScopedNode[],definitions:readonly Definition[],direct:Role,groups:readonly GroupRule[]) {
  // A scoped audience receives only the explicitly allowed fields, not arbitrary fields
  // on the stored tree object (including audit, metadata, translations, or media refs).
  // Node IDs, parent IDs, kind and order are the minimal structural shell.
  const allowed=(key:FieldKey)=>effectiveField(direct,groups,key)!=="none";
  const defs=flatten(definitions);
  const known=new Map(defs.map(x=>[x.id,x]));
  return {
    propertyDefinitions:defs.filter(x=>allowed(`custom:${x.id}`)).map(x=>({
      id:x.id,name:x.name,type:x.type,options:x.options??[],children:[],
      readOnly:!!x.readOnly||x.defaultMode==="expression"||x.defaultMode==="childrenSum",
    })),
    nodes:nodes.map(n=>{
      const result:ScopedNode={id:n.id,parentId:n.parentId,kind:n.kind,order:n.order,props:[]};
      for(const field of builtinKeys) if(allowed(`builtin:${field}`)&&Object.hasOwn(n,field)){
        result[field]=structuredClone(n[field]);
        // Keep only authorized rich text for descriptions; no global translation maps.
        if(field==="description"&&Object.hasOwn(n,"descriptionRichText"))result.descriptionRichText=structuredClone(n.descriptionRichText);
      }
      result.props=flatten(n.props).filter(p=>known.has(p.id)&&allowed(`custom:${p.id}`)).map(p=>({
        id:p.id,name:known.get(p.id)!.name,value:p.value,
        ...(p.values?{values:[...p.values]}:{}),children:[],
        ...(p.richText===undefined?{}:{richText:structuredClone(p.richText)}),
        ...(p.translations===undefined?{}:{translations:structuredClone(p.translations)}),
      }));
      return result;
    }),
  };
}
export type FieldPatch={nodeId:string;field:FieldKey;value:string};
/** Preliminary custom-field patch gate. Actual type validation, ID versioning, required fields,
 * media ownership, permission recheck and atomic persistence must be integrated server-side. */
export function planScopedCustomPatch(nodes:readonly ScopedNode[],definitions:readonly Definition[],
  direct:Role,groups:readonly GroupRule[],patches:readonly FieldPatch[],intent:"edit"|"propose",
  validate:(def:Definition,value:string)=>boolean):ScopedNode[] {
  if(!patches.length||patches.length>1000)throw Error("invalid patch count");
  const defs=new Map(flatten(definitions).map(x=>[x.id,x]));
  const indexed=new Map(nodes.map(n=>[n.id,n]));
  const seen=new Set<string>();
  for(const patch of patches){
    if(!patch.field.startsWith("custom:"))throw Error("not a custom field patch");
    const id=patch.field.slice(7),def=defs.get(id),node=indexed.get(patch.nodeId);
    if(!node||!def||def.readOnly||def.defaultMode==="expression"||def.defaultMode==="childrenSum"||
        def.type==="heading"||def.type==="file"||typeof patch.value!=="string"||
        !validate(def,patch.value))throw Error("invalid patch");
    const role=effectiveField(direct,groups,patch.field);
    if(intent==="edit"?role!=="edit":ranks[role]<ranks.propose)throw Error("forbidden patch");
    if(!flatten(node.props).some(p=>p.id===id))throw Error("property absent");
    const key=JSON.stringify([patch.nodeId,id]);if(seen.has(key))throw Error("duplicate patch");seen.add(key);
  }
  const cloned=structuredClone(nodes) as ScopedNode[];
  const byId=new Map(cloned.map(n=>[n.id,n]));
  for(const p of patches){
    const value=flatten(byId.get(p.nodeId)!.props).find(x=>x.id===p.field.slice(7))!;
    value.value=p.value; delete value.richText;delete value.values;delete value.manualValue;delete value.translations;
  }
  return cloned;
}
