import {db,readNodes} from "./server";
import {resolveProperties} from "../../domain/properties/tree-properties";
import {separateNodeAudit} from "../../domain/trees/node-audit";
import {roleIs,type GroupRule,type ScopeMode} from "../../domain/permissions/policy";
import {projectPermissionTree} from "../../domain/permissions/scoped-projection";
import {readTaskStages,orderedTaskStages} from "../../domain/trees/task-stages";
import {type MatrixPolicy} from "../../domain/permissions/operations";
import {fieldRulesSql} from "../../domain/permissions/queries";
type ReadRow={id:string;name:string;owner:string;data:string;property_schema:string|null;version:number;archived:number;task_stages:string|null};
type RuleRow={groupId:string;wholeRole:unknown;scopeMode:ScopeMode;fieldKey:string|null;role:unknown;matrix:string|null;readApproved:number};
async function readRules(treeId:string,userId:string){
 const rows=(await db().prepare(fieldRulesSql+" LIMIT 10001").bind(treeId,userId).all<RuleRow>()).results;
 if(!rows.length||rows.length>10_000)return null;
 const groups=new Map<string,GroupRule>();
 for(const x of rows){
   if(!roleIs(x.wholeRole)||!(x.scopeMode==="whole"||x.scopeMode==="scoped"))return null;
   let g=groups.get(x.groupId);if(!g){g={groupId:x.groupId,wholeRole:x.wholeRole,scopeMode:x.scopeMode,fields:Object.create(null),...(x.matrix?{matrix:JSON.parse(x.matrix) as MatrixPolicy,readApproved:!!x.readApproved}:{})};groups.set(x.groupId,g);}
   if(g.wholeRole!==x.wholeRole||g.scopeMode!==x.scopeMode)return null;
   if(x.fieldKey!==null&&!g.matrix){if(!roleIs(x.role))return null;(g.fields as Record<string,typeof x.role>)[x.fieldKey]=x.role;}
 }
 return {groups:[...groups.values()],fingerprint:JSON.stringify(rows)};
}
const source=(id:string)=>db().prepare("SELECT id,name,owner,data,property_schema,version,archived,task_stages FROM trees WHERE id=? AND archived=0 AND id<>'system-code'").bind(id).first<ReadRow>();
export async function readPermissionSnapshot(id:string,actorId:string){
 const rules=await readRules(id,actorId);if(!rules)return null;
 const tree=await source(id);if(!tree)return null;
 const raw=await readNodes(tree);
 const content=resolveProperties(tree,separateNodeAudit(raw).nodes);
 const projection=projectPermissionTree(content.nodes,content.propertyDefinitions,rules.groups);
 const taskStageOptions=projection.dto.fields.some(f=>f.fieldKey==="builtin:taskStageId")?
   orderedTaskStages(readTaskStages(tree.task_stages)).filter(s=>s.id.startsWith("stage-")).map(s=>({id:s.id,name:s.name??s.id})):undefined;
 if(projection.dto.wholeTreeRole==="none"&&!projection.dto.fields.length&&!projection.dto.propertyDefinitions.length)return null;
 // Recheck the exact tree revision and the full applicable policy; callers
 // repeat this before releasing a fetched file if R2 work intervenes.
 const stillCurrent=async()=>{
   const current=await source(id),latest=await readRules(id,actorId);
   return !!current&&current.owner===tree.owner&&current.version===tree.version&&current.data===tree.data&&current.property_schema===tree.property_schema&&current.name===tree.name&&current.task_stages===tree.task_stages&&!!latest&&latest.fingerprint===rules.fingerprint;
 };
 if(!await stillCurrent())return null;
 return {tree,projection,taskStageOptions,stillCurrent, policyFingerprint:rules.fingerprint,groups:rules.groups};
}
