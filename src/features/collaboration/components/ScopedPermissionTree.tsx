"use client";
import {useEffect,useMemo,useState} from "react";
import {ChevronDown,ChevronRight,Eye,FileCheck,Grid,Rows3,LayoutList,GalleryHorizontalEnd,PencilLine,RefreshCw,X,Plus,ChevronLeft} from "lucide-react";
import {useWorkspace} from "../../../workspace/context";
import {messages as m} from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {api} from "../../../infrastructure/browser/workspace-api";
import {propertyFileMediaId} from "../../../domain/properties/typed-property-values";
import {validatedPropertyLink} from "../../../domain/properties/link-property-value";
import {isValidNodeMediaReference} from "../../../domain/trees/example-media";
import {uploadNodeAttachment} from "../../tree-editor/node-form/upload-node-attachment";
import type {Role,FieldKey} from "../../../domain/permissions/policy";
import {treeAccessMessage} from "../collaboration-ui-model";
import ScopedStructureControls,{type StructuralOperations} from "./ScopedStructureControls";
import type {StructuralPatch} from "../../../domain/permissions/structural-patch";
import {valueOperations,type OperationMatrix} from "../../../domain/permissions/operations";
import {emptyPropertyLink} from "../../../domain/properties/link-property-value";
import {validatePropertyValueList} from "../../../domain/properties/multiple-property-values";
import {normalizeQuiz,normalizeQuizPassMinimum} from "../../../domain/trees/quiz";
import {isTaskStatus} from "../../../domain/trees/tasks";

export const builtinLabel:Record<string,string>={name:m.name,description:m.description,image:m.image,color:m.color,
 done:m.done,status:m.taskStatusLabel,taskStageId:m.permissionGroupStage,quiz:m.quizType,quizPassMinimum:m.quizPassMinimum};
export const roleLabel=(role:Role)=>role==="none"?m.permissionGroupNone:treeAccessMessage[role];
type Definition={id:string;name:string;type:string;options:string[];multiple:boolean;role:Role;operations?:OperationMatrix;readOnly:boolean;valueRestricted?:boolean};
type Value={id:string;name:string;value:string;values?:string[]};
type ScopedNode={id:string;parentId:string|null;order:number;kind:string;editableFields:FieldKey[];props:Value[];[key:string]:unknown};
type ScopeData={id:string;name:string;version:number;wholeTreeRole:Role;structuralOperations?:StructuralOperations;fields:{fieldKey:FieldKey;role:Role;operations?:OperationMatrix}[];propertyDefinitions:Definition[];nodes:ScopedNode[];taskStageOptions?:{id:string;name:string}[]};
type Field={key:FieldKey;label:string;role:Role;operations?:OperationMatrix;type:string;multiple?:boolean;options?:string[];readOnly?:boolean;valueRestricted?:boolean};
const roleIcon=(role:Role)=>role==="edit"?PencilLine:role==="propose"?FileCheck:Eye;
const valueOf=(n:ScopedNode,f:Field):unknown=>{
 if(!f.key.startsWith("custom:"))return n[f.key.slice(8)]??(f.type==="boolean"?false:f.type==="quiz"||f.type==="minimum"||f.type==="stage"?null:"");
 const p=n.props.find(p=>p.id===f.key.slice(7));return f.multiple?p?.values??(p?.value?[p.value]:[]):p?.value??"";
};
/** Match the server's canonical patch classification, including removal of
 * blank multi-valued entries and linked task-field side effects. The server
 * still independently validates typed values, permissions and revisions. */
export function scopedFieldSubmission(node:ScopedNode,field:Field,draft:unknown,fields:readonly Field[]):
 {value:unknown;intent:"edit"|"propose"}|null{
 if(field.readOnly||field.valueRestricted||!node.editableFields.includes(field.key))return null;
 let value=draft;
 try{
   if(field.key.startsWith("custom:")){
     if(field.multiple){
       if(!Array.isArray(value))return null;
       value=validatePropertyValueList(value,value[0]??"").filter(v=>v.trim()!==""&&(field.type!=="link"||!emptyPropertyLink(v)));
     }else{
       if(typeof value!=="string"||value.length>10000)return null;
       if(field.type==="link"&&emptyPropertyLink(value))value="";
     }
   }else switch(field.key){
     case "builtin:name":if(typeof value!=="string"||!value.trim()||value.length>200)return null;value=value.trim();break;
     case "builtin:description":if(typeof value!=="string"||value.length>20000)return null;break;
     case "builtin:color":if(typeof value!=="string"||!/^#[a-f0-9]{6}$/i.test(value))return null;break;
     case "builtin:image":if(typeof value!=="string"||value!==""&&!isValidNodeMediaReference(value))return null;break;
     case "builtin:done":if(typeof value!=="boolean")return null;break;
     case "builtin:status":if(!isTaskStatus(value))return null;break;
     case "builtin:taskStageId":if(value!==null&&typeof value!=="string")return null;break;
     case "builtin:quiz":if(typeof value==="string")value=JSON.parse(value);if(value!==null)value=normalizeQuiz(value);break;
     case "builtin:quizPassMinimum":if(value!==null)value=normalizeQuizPassMinimum(value);break;
     default:return null;
   }
 }catch{return null;}
 // Legacy projections have no per-operation data and retain their old
 // uniform role semantics. New matrix projections are operation-specific.
 if(!field.operations)return field.role==="edit"||field.role==="propose"?{value,intent:field.role==="edit"?"edit":"propose"}:null;
 const changed=valueOperations(valueOf(node,field),value);
 // Null/undefined/empty are all absent values in the server model. Avoid a
 // meaningless absent-to-absent update that could be misclassified as edit.
 if(!changed.length||field.operations.read!=="direct")return null;
 let intent:"edit"|"propose"="edit";
 function authorize(target:Field|undefined,oldValue:unknown,nextValue:unknown){
   const required=valueOperations(oldValue,nextValue);
   if(!required.length)return true;
   if(!target?.operations||target.operations.read!=="direct"||
      required.some(op=>target.operations![op]!=="direct"&&target.operations![op]!=="propose"))return false;
   if(required.some(op=>target.operations![op]==="propose"))intent="propose";
   return true;
 }
 if(!authorize(field,valueOf(node,field),value))return null;
 const fieldFor=(key:FieldKey)=>fields.find(f=>f.key===key);
 // A status edit also sets done, and a done edit can change the stored status.
 // If a task leaves In progress, its stage is removed. No hidden value is
 // inferred except the derived done bit from an actually visible status.
 const status=node.status,done=node.done,stage=node.taskStageId;
 let nextStatus=status,nextDone=done,nextStage=stage;
 if(field.key==="builtin:status"){nextStatus=value;nextDone=value==="done";}
 else if(field.key==="builtin:done"){
   nextDone=value;
   if(isTaskStatus(status))nextStatus=value?"done":status==="done"?"todo":status;
 }else if(field.key==="builtin:taskStageId"){
   if(value!==null&&isTaskStatus(status)&&status!=="inProgress")return null;
   nextStage=value??undefined;
 }
 if(field.key==="builtin:status"||field.key==="builtin:done"||field.key==="builtin:taskStageId"){
   if(nextStage!==undefined&&nextStatus!==undefined&&(node.kind!=="item"||nextStatus!=="inProgress")){
     if(field.key==="builtin:taskStageId")return null;
     nextStage=undefined;
   }
   const oldDone=done===undefined&&isTaskStatus(status)?status==="done":done;
   if(nextDone===undefined&&field.key!=="builtin:status")nextDone=oldDone;
   for(const [key,old,next] of [
     ["builtin:status",status,nextStatus],["builtin:done",oldDone,nextDone],
     ["builtin:taskStageId",stage,nextStage],
   ] as const){
     if(key===field.key)continue;
     // Unknown projected value stays unknown; the complete server baseline
     // may detect additional dependent changes and deny the request.
     if(old===undefined&&next===undefined)continue;
     if(!authorize(fieldFor(key),old,next))return null;
   }
 }
 return {value,intent};
}
function FieldValue({value,field,treeId}:{value:unknown;field:Field;treeId?:string}){
 const {$tr:t}=useWorkspace();
 if(field.valueRestricted)return <span className="muted">{t(m.permissionGroupUnavailableValue)}</span>;
 const media=(url:string)=>treeId&&propertyFileMediaId(url)?url+"&treeId="+encodeURIComponent(treeId):url;
 const render=(v:unknown)=>{
  if(v===null||v===undefined||v==="")return "—";
  if(field.type==="boolean")return v?"✓":"—";
  if(field.type==="image"&&typeof v==="string"&&isValidNodeMediaReference(v))return <a href={media(v)} target="_blank" rel="noreferrer"><img className="permission-thumbnail" src={media(v)} alt={t(m.image)}/></a>;
  if(field.type==="file"&&typeof v==="string"&&propertyFileMediaId(v))return <a href={media(v)} target="_blank" rel="noreferrer">{t(m.desktopOpen)}</a>;
  if(field.type==="link"&&typeof v==="string"){const link=validatedPropertyLink(v);if(link)return <a href={link.href} target="_blank" rel="noreferrer">{link.label}</a>;}
  return typeof v==="object"?JSON.stringify(v):String(v);
 };
 return Array.isArray(value)?<span className="permission-value-list">{value.map((v,i)=><span key={i}>{render(v)}</span>)}</span>:<span className="permission-value">{render(value)}</span>;
}
function FieldInput({field,value,initialValue,onChange,stages,disabled,onError}:{field:Field;value:unknown;initialValue:unknown;onChange:(v:unknown)=>void;stages:ScopeData["taskStageOptions"];disabled:boolean;onError:(s:string)=>void}){
 const {$tr:t}=useWorkspace();
 const [loading,setLoading]=useState(false);
 const item=(v:unknown,change:(v:unknown)=>void,index=0)=>{
   const str=typeof v==="string"?v:v==null?"":String(v);
   if(field.type==="file"||field.type==="image")return <div className="permission-line">
     <FieldValue value={v} field={field}/>
     <input aria-label={field.label} type="file" accept={field.type==="image"?"image/*":undefined} disabled={disabled||loading||!field.multiple&&!!field.operations&&field.operations[initialValue?"edit":"add"]==="none"} onChange={async e=>{
       const f=e.currentTarget.files?.[0];e.currentTarget.value="";if(!f)return;
       setLoading(true);try{change(await uploadNodeAttachment(f));}catch(err){onError(err instanceof Error?err.message:m.couldNotCompleteTheOperation);}finally{setLoading(false);}
     }}/>
     <ActionButton aria-label={t(m.removeAttachment)} disabled={disabled||loading||!field.multiple&&!!initialValue&&field.operations?.delete==="none"} onClick={()=>change("")}><X size={15}/></ActionButton>
   </div>;
   if(field.type==="boolean")return <input aria-label={field.label} type="checkbox" checked={!!v} disabled={disabled} onChange={e=>change(e.target.checked)}/>;
   if(field.type==="status"||field.type==="stage"||field.type==="select"){
     const options=field.type==="status"?["todo","inProgress","done","blocked"]:field.type==="stage"?(stages??[]).map(s=>s.id):field.options??[];
     const labels:Record<string,string>={todo:m.taskTodo,inProgress:m.taskInProgress,done:m.taskDone,blocked:m.taskBlocked};
     return <FieldMenu aria-label={field.label} value={str} disabled={disabled} onValueChange={x=>change(field.type==="stage"&&x===""?null:x)}>
       <option value="" disabled={field.type==="status"}>{t(m.permissionGroupChoose)}</option>
       {options.map(x=><option key={x} value={x}>{field.type==="status"?t(labels[x]):field.type==="stage"?stages?.find(s=>s.id===x)?.name??x:x}</option>)}
     </FieldMenu>;
   }
   if(field.type==="quiz")return <textarea aria-label={field.label} disabled={disabled} value={typeof v==="string"?v:JSON.stringify(v,null,2)} onChange={e=>change(e.target.value)} rows={6}/>;
   if(field.type==="minimum")return <input aria-label={field.label} type="number" disabled={disabled} value={str} onChange={e=>change(e.target.value===""?null:Number(e.target.value))}/>;
   if(field.type==="multiline")return <textarea aria-label={field.label} disabled={disabled} value={str} onChange={e=>change(e.target.value)} rows={4}/>;
   return <input aria-label={field.label+(index?(" "+(index+1)):"")} disabled={disabled} type={field.type==="color"?"color":"text"} inputMode={field.type==="number"?"decimal":undefined} value={str} onChange={e=>change(e.target.value)} list={field.type==="selectText"?"permission-options-"+field.key:undefined}/>;
 };
 if(!field.multiple)return <>{item(value,onChange)}{field.type==="selectText"&&<datalist id={"permission-options-"+field.key}>{field.options?.map(x=><option key={x} value={x}/>)}</datalist>}</>;
 const list=Array.isArray(value)?value:[];
 return <div className="permission-value-list">{list.map((v,i)=><div className="permission-line" key={i}>
    {item(v,x=>onChange(list.map((p,j)=>j===i?x:p)),i)}
    <ActionButton disabled={disabled} aria-label={t(m.permissionGroupRemoveValue)} onClick={()=>onChange(list.filter((_,j)=>i!==j))}><X size={15}/></ActionButton>
   </div>)}<ActionButton disabled={disabled||list.length>=100} onClick={()=>onChange([...list,""])}><Plus size={16}/>{t(m.propertyAddValue)}</ActionButton></div>;
}
export default function ScopedPermissionTree({treeId}:{treeId:string}){
 const {$tr:t}=useWorkspace();
 const [data,setData]=useState<ScopeData|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [mode,setMode]=useState<"tree"|"table"|"grid"|"slides">("tree"),[selected,setSelected]=useState<string|null>(null);
 const [collapsed,setCollapsed]=useState<Set<string>>(new Set()),[limit,setLimit]=useState(100);
 const [draft,setDraft]=useState<{nodeId:string;field:Field;value:unknown}|null>(null),[working,setWorking]=useState(false);
 const read=()=>api("/api/permission-tree?"+new URLSearchParams({id:treeId})) as Promise<ScopeData>;
 useEffect(()=>{let active=true;setData(null);void read().then(x=>{if(active)setData(x);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[treeId]);
 const fields=useMemo<Field[]>(()=>data?[...data.fields.map(f=>({...f,key:f.fieldKey,label:builtinLabel[f.fieldKey.slice(8)]??f.fieldKey,
    type:({image:"image",color:"color",description:"multiline",done:"boolean",status:"status",taskStageId:"stage",quiz:"quiz",quizPassMinimum:"minimum"} as Record<string,string>)[f.fieldKey.slice(8)]??"text"})),
    ...data.propertyDefinitions.filter(d=>d.type!=="heading").map(d=>({...d,key:("custom:"+d.id) as FieldKey,label:d.name}))]:[],[data]);
 const rows=useMemo(()=>{const children=new Map<string|null,ScopedNode[]>(),seen=new Set<string>(),result:{n:ScopedNode;level:number;hasChildren:boolean}[]=[];
   for(const n of data?.nodes??[]){const c=children.get(n.parentId)??[];c.push(n);children.set(n.parentId,c);}
   const stack=(children.get(null)??[]).slice().sort((a,b)=>b.order-a.order).map(n=>({n,level:0}));
   while(stack.length){const {n,level}=stack.pop()!;if(seen.has(n.id))continue;seen.add(n.id);const c=children.get(n.id)??[];result.push({n,level,hasChildren:c.length>0});
    if(mode!=="tree"||!collapsed.has(n.id))for(const x of c.slice().sort((a,b)=>b.order-a.order))stack.push({n:x,level:level+1});}
   return result;
 },[data,mode,collapsed]);
 const current=data?.nodes.find(n=>n.id===selected),showName=(n:ScopedNode)=>typeof n.name==="string"&&n.name?n.name:t(m.permissionGroupNoName);
 async function reload(){setData(null);setDraft(null);try{setData(await read());setError("");}catch(e){setError((e as Error).message);}}
 async function save(){
   if(!draft||!data||working)return;
   const field=data.nodes.find(n=>n.id===draft.nodeId);
   const currentField=fields.find(f=>f.key===draft.field.key);
   const submission=field&&currentField?scopedFieldSubmission(field,currentField,draft.value,fields):null;
   if(!submission)return;
   setWorking(true);setError("");setNotice("");
   try{
    const {value,intent}=submission;
    const result=await api("/api/permission-tree",{id:treeId,version:data.version,intent,patches:[{nodeId:draft.nodeId,field:draft.field.key,value}]});
    setDraft(null);if(result.proposed)setNotice(t(m.collaborationSubmitted));else await reload();
   }catch(e){setError((e as Error).message);try{setData(await read());}catch{setData(null);setSelected(null);setDraft(null);}}
   finally{setWorking(false);}
 }
 async function saveStructure(structuralPatches:StructuralPatch[],intent:"edit"|"propose"){
   if(!data||working||draft)return;
   setWorking(true);setError("");setNotice("");
   try{
     const result=await api("/api/permission-tree",{id:treeId,version:data.version,intent,structuralPatches});
     if(result.proposed)setNotice(t(m.collaborationSubmitted));else await reload();
   }catch(e){setError((e as Error).message);try{setData(await read());}catch{setData(null);setSelected(null);}}
   finally{setWorking(false);}
 }
 const draftNode=draft&&data?.nodes.find(n=>n.id===draft.nodeId);
 const draftField=draft&&fields.find(f=>f.key===draft.field.key);
 const draftSubmission=draft&&draftNode&&draftField?scopedFieldSubmission(draftNode,draftField,draft.value,fields):null;
 const choose=(n:ScopedNode)=>{setSelected(n.id);setDraft(null);};
 const caption=(n:ScopedNode,f:Field)=> <FieldValue field={f} value={valueOf(n,f)} treeId={treeId}/>;
 const list=rows.slice(0,limit),position=Math.max(0,rows.findIndex(x=>x.n.id===selected));
 return <section className="operation-group permission-scope">
  <h3>{data?.name??t(m.permissionGroupsTree)} <ActionButton aria-label={t(m.permissionGroupRefresh)} title={t(m.permissionGroupRefresh)} onClick={()=>void reload()}><RefreshCw size={16}/></ActionButton></h3>
  {error&&<p className="error" role="alert">{t(error)}</p>}{notice&&<p role="status">{notice}</p>}
  {data&&<>
    <p className="action-hint">{t(m.permissionGroupScopedInfo)}</p>
    <div className="permission-line">{([{v:"tree",i:LayoutList,l:m.tree},{v:"table",i:Rows3,l:m.table},{v:"grid",i:Grid,l:m.grid},{v:"slides",i:GalleryHorizontalEnd,l:m.slides}] as const).map(x=><ActionButton key={x.v} aria-pressed={mode===x.v} title={t(x.l)} onClick={()=>{setMode(x.v);if(!selected&&rows[0])choose(rows[0].n);}}><x.i size={17}/>{t(x.l)}</ActionButton>)}</div>
    {mode==="tree"&&<div className="permission-scroll">{list.map(({n,level,hasChildren})=><div key={n.id} className="permission-tree-row" style={{paddingInlineStart:Math.min(level,16)*12}}>
       {hasChildren?<ActionButton aria-label={showName(n)} aria-expanded={!collapsed.has(n.id)} onClick={()=>setCollapsed(prev=>{const x=new Set(prev);if(x.has(n.id))x.delete(n.id);else x.add(n.id);return x;})}>{collapsed.has(n.id)?<ChevronRight size={16}/>:<ChevronDown size={16}/>}</ActionButton>:<span className="permission-tree-inset"/>}
       <ActionButton className="permission-tree-name" aria-pressed={selected===n.id} onClick={()=>choose(n)}>{showName(n)}</ActionButton>
     </div>)}</div>}
    {mode==="table"&&<div className="permission-scroll"><table className="permission-table"><thead><tr><th>{t(m.nodes)}</th>{fields.map(f=><th key={f.key}>{t(f.label)}</th>)}</tr></thead><tbody>
      {list.map(({n},i)=><tr key={n.id}><td><ActionButton onClick={()=>choose(n)}>{i+1}</ActionButton></td>{fields.map(f=><td key={f.key}>{caption(n,f)}</td>)}</tr>)}
    </tbody></table></div>}
    {mode==="grid"&&<div className="permission-card-grid permission-scroll">{list.map(({n})=><article className="permission-card" key={n.id}><ActionButton onClick={()=>choose(n)}><strong>{showName(n)}</strong></ActionButton>{fields.filter(f=>f.key!=="builtin:name").map(f=><span key={f.key}>{t(f.label)}: {caption(n,f)}</span>)}</article>)}</div>}
    {mode==="slides"&&rows.length>0&&<div className="permission-slide"><div className="permission-line">
      <ActionButton disabled={position===0} onClick={()=>choose(rows[position-1].n)}><ChevronLeft size={17}/></ActionButton><span>{position+1} / {rows.length}</span><ActionButton disabled={position===rows.length-1} onClick={()=>choose(rows[position+1].n)}><ChevronRight size={17}/></ActionButton>
      <ActionButton onClick={()=>choose(rows[position].n)}><PencilLine size={16}/>{t(m.desktopOpen)}</ActionButton></div>
      <strong>{showName(rows[position].n)}</strong>{fields.filter(f=>f.key!=="builtin:name").map(f=><div key={f.key}>{t(f.label)}: {caption(rows[position].n,f)}</div>)}</div>}
    {mode!=="slides"&&rows.length>limit&&<ActionButton onClick={()=>setLimit(x=>x+100)}><Plus size={16}/>{limit} / {rows.length}</ActionButton>}
    <ScopedStructureControls key={treeId+":"+data.version+":"+(selected??"")} nodes={data.nodes} selected={selected} operations={data.structuralOperations} disabled={working||!!draft} onSubmit={saveStructure}/>
    {current&&<section className="permission-node-details"><h3>{showName(current)} <ActionButton aria-label={t(m.cancel)} onClick={()=>{setSelected(null);setDraft(null);}}><X size={16}/></ActionButton></h3>
      {fields.map(f=>{const Icon=roleIcon(f.role);return <div key={f.key} className="permission-field"><span>{t(f.label)}</span>{caption(current,f)}
      {current.editableFields.includes(f.key)&&!f.readOnly&&!f.valueRestricted&&<ActionButton title={t(roleLabel(f.role))} aria-label={t(roleLabel(f.role))+": "+t(f.label)} onClick={()=>setDraft({nodeId:current.id,field:f,value:valueOf(current,f)})}><Icon size={16}/></ActionButton>}</div>;})}
      {draft&&<div className="permission-editor"><strong>{t(draft.field.label)}</strong><FieldInput field={draft.field} value={draft.value} initialValue={draftNode&&draftField?valueOf(draftNode,draftField):undefined} onChange={value=>setDraft(p=>p?{...p,value}:null)} stages={data.taskStageOptions} disabled={working} onError={setError}/>
       <div className="permission-line"><ActionButton disabled={working||!draftSubmission} title={!draftSubmission?t(m.operationNotAllowed):undefined} onClick={()=>void save()}>{t((draftSubmission?.intent??(draft.field.role==="edit"?"edit":"propose"))==="edit"?m.save:m.collaborationSubmit)}</ActionButton><ActionButton disabled={working} onClick={()=>setDraft(null)}>{t(m.cancel)}</ActionButton></div></div>}
    </section>}
  </>}
 </section>;
}
