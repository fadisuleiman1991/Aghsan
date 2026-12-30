"use client";
import { ContextHelpButton } from "../../../workspace/components/DialogHelp";
import {useRef,useState} from "react";
import {EyeOff,Eye,FileCheck,PencilLine,RotateCcw,Info} from "lucide-react";
import {useWorkspace} from "../../../workspace/context";
import {messages as m} from "../../../shared/i18n/translations";
import type {Role} from "../../../domain/permissions/policy";
import {legacyOperations,simplePermissionRole,isSimplePermissionMatrix,type OperationMatrix} from "../../../domain/permissions/operations";
import type {PropertyDefinition} from "../../../domain/properties/tree-properties";
import {groupedPropertyFields} from "../../tree-editor/property-field-tree";
import {PropertySettingsGroups} from "../../../shared/ui/PropertyFieldBranches";
import Dialog from "../../../shared/ui/Dialog";
import ActionButton from "../../../shared/ui/ActionButton";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {useDialogChild} from "../../../shared/ui/hooks/useDialogChild";

// Keep the durable four-field matrix contract. The three user-facing permissions
// (plus no access) deliberately map all value mutations to the same mode.
export type PermissionOperationMatrix=OperationMatrix;
export type PermissionOperationCommand={action:"setOperationMatrix";groupId:string;treeId:string;scopeMode:"whole"|"scoped";tree:PermissionOperationMatrix;fields:Record<string,PermissionOperationMatrix>};
export type PermissionMatrixField={key:string;label:string;operations?:PermissionOperationMatrix};
type Props={groupId:string;treeId:string;treeName:string;scopeMode:"whole"|"scoped";treeOperations:PermissionOperationMatrix;fields:PermissionMatrixField[];definitions?:PropertyDefinition[];language?:string;onSave:(command:PermissionOperationCommand)=>Promise<void>;onClose:()=>void};
type PermissionFieldChoice=PermissionMatrixField&{permissionKey:string};
const roles=["none","read","propose","edit"] as const;
const roleLabels={none:m.permissionGroupNone,read:m.collaborationRead,propose:m.collaborationPropose,edit:m.permissionSimpleEditDirect};
const roleIcons={none:EyeOff,read:Eye,propose:FileCheck,edit:PencilLine};
const same=(a:PermissionOperationMatrix,b:PermissionOperationMatrix)=>a.read===b.read&&a.add===b.add&&a.edit===b.edit&&a.delete===b.delete;
const sameOverrides=(a:Record<string,PermissionOperationMatrix>,b:Record<string,PermissionOperationMatrix>)=>Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([key,v])=>!!b[key]&&same(v,b[key]));
const initialOverrides=(fields:readonly PermissionMatrixField[])=>Object.fromEntries(fields.filter(f=>f.operations).map(f=>[f.key,{...f.operations!}]));

export default function PermissionOperationMatrixDialog(props:Props){
 const {$tr:t}=useWorkspace();
 const child=useDialogChild(true);
 const [scope,setScope]=useState(props.scopeMode),[tree,setTree]=useState<PermissionOperationMatrix>(()=>({...props.treeOperations}));
 const [originalFields]=useState(()=>initialOverrides(props.fields));
 const [overrides,setOverrides]=useState<Record<string,PermissionOperationMatrix>>(()=>({...originalFields}));
 const [saving,setSaving]=useState(false),[error,setError]=useState("");
 const submitting=useRef(false);
 const effective=(key:string)=>overrides[key]??tree;
 const change=(keys:readonly string[],role:Role)=>setOverrides(old=>({...old,...Object.fromEntries(keys.map(key=>[key,legacyOperations(role)]))}));
 const inherit=(key:string)=>setOverrides(old=>{const next={...old};delete next[key];return next;});
 const choices:PermissionFieldChoice[]=props.fields.map(f=>({...f,permissionKey:f.key,
  key:f.key.startsWith("builtin:")?f.key.slice(8):f.key.startsWith("custom:")?"p:"+f.key.slice(7):f.key,label:f.key.startsWith("builtin:")?t(f.label):f.label}));
 const groups=groupedPropertyFields(choices,props.definitions??[],t,false,props.language).filter(group=>group.fields.length>0);
 const nextFields=scope==="whole"?{}:overrides;
 const hasChanges=scope!==props.scopeMode||!same(tree,props.treeOperations)||!sameOverrides(nextFields,originalFields);
 const hadSpecial=[props.treeOperations,...Object.values(originalFields)].some(matrix=>!isSimplePermissionMatrix(matrix));
 const hadReadApproval=[props.treeOperations,...Object.values(originalFields)].some(matrix=>matrix.read==="propose");
 const requiresWholeRole=scope==="whole"&&props.scopeMode!=="whole"&&!isSimplePermissionMatrix(tree);
 const rowRole=(matrix:PermissionOperationMatrix)=>isSimplePermissionMatrix(matrix)?simplePermissionRole(matrix):undefined;
 // A mixed legacy matrix shows no simple role selected. Never pretend that a
 // restricted legacy policy grants one of these roles, or normalize it on mount.
 function buttons(name:string,selected:Role|undefined,onChange:(role:Role)=>void,disabled=false){
  return <div className="permission-role-buttons" role="group" aria-label={name}>
   {roles.map(role=>{const Icon=roleIcons[role],label=`${name}: ${t(roleLabels[role])}`;return <button key={role} type="button" className="card-format-button permission-role-icon" data-permission-role={role} aria-label={label} title={label} aria-pressed={selected===role} disabled={disabled||saving} onClick={()=>onChange(role)}><Icon size={16} aria-hidden="true"/></button>;})}
  </div>;
 }
 function legacyIndicator(matrix:PermissionOperationMatrix){return !isSimplePermissionMatrix(matrix)?<span className="permission-legacy-indicator" role="img" title={t(m.permissionSimpleLegacyRow)} aria-label={t(m.permissionSimpleLegacyRow)}><Info size={15} aria-hidden="true"/></span>:null;}
 function renderField(field:PermissionFieldChoice,name:string){
  const key=field.permissionKey,matrix=effective(key),inherited=!Object.hasOwn(overrides,key);
  const accessibleName=field.label===name?name:field.label;
  return <div className="column-order-row permission-role-row" data-permission-field={key}>
   <span className="column-visibility-option permission-role-name"><bdi>{name}</bdi>{legacyIndicator(matrix)}</span>
   <div className="permission-role-actions">{buttons(accessibleName,rowRole(matrix),role=>change([key],role))}
    <button type="button" className="card-format-button permission-role-inherit" aria-label={`${accessibleName}: ${t(m.permissionGroupInherit)}`} title={inherited?t(m.permissionOperationInherited):t(m.permissionGroupInherit)} disabled={saving||inherited} onClick={()=>inherit(key)}><RotateCcw size={15} aria-hidden="true"/></button>
   </div>
  </div>;
 }
 function categoryRow(name:string,members:PermissionFieldChoice[]){
  const keys=members.map(member=>member.permissionKey),values=keys.map(key=>rowRole(effective(key))),selected=values.length&&values.every(value=>value!==undefined&&value===values[0])?values[0]:undefined;
  return <div className="column-category-header permission-role-category"><h3><span className="column-visibility-option column-category-visibility"><bdi>{name}</bdi></span></h3>
   <div className="permission-role-actions">{buttons(name,selected,role=>change(keys,role),!keys.length)}<span className="permission-role-placeholder" aria-hidden="true"/></div>
  </div>;
 }
 async function save(){
  if(submitting.current||requiresWholeRole)return;
  if(!hasChanges){props.onClose();return;}
  submitting.current=true;setSaving(true);setError("");
  try{await props.onSave({action:"setOperationMatrix",groupId:props.groupId,treeId:props.treeId,scopeMode:scope,tree:{...tree},fields:nextFields});props.onClose();}
  catch{setError(t(m.permissionOperationSaveError));}
  finally{submitting.current=false;setSaving(false);}
 }
 const treeLabel=t(scope==="whole"?m.permissionGroupWhole:m.permissionGroupDefaultRole);
 return child.render(<Dialog open={child.active} className="modal permission-matrix-dialog" title={<>{t(m.permissionOperationMatrix)} · <bdi>{props.treeName}</bdi></>} onCloseRequest={props.onClose} busy={saving} headingActions={<ContextHelpButton topic="permissionMatrix" title={t(m.permissionOperationMatrix)} disabled={saving} />} footer={<><ActionButton disabled={saving} onClick={props.onClose}>{t(m.cancel)}</ActionButton><ActionButton disabled={saving||requiresWholeRole} onClick={()=>void save()}>{t(m.save)}</ActionButton></>}>
  <div className="permission-matrix-scope"><span>{t(m.permissionOperationScope)}</span><FieldMenu aria-label={t(m.permissionOperationScope)} disabled={saving} value={scope} onValueChange={v=>{if(v==="whole"||v==="scoped")setScope(v);}}><option value="whole">{t(m.permissionGroupWhole)}</option><option value="scoped">{t(m.permissionGroupScoped)}</option></FieldMenu></div>
  <div className="permission-role-legend" aria-label={t(m.permissionOperationMatrix)}>{roles.map(role=>{const Icon=roleIcons[role];return <span key={role}><Icon size={16} aria-hidden="true"/><span>{t(roleLabels[role])}</span></span>;})}</div>
  <div className="table-settings-panel permission-role-settings" role="group" aria-label={t(m.permissionOperationMatrix)}>
   <div className="column-order-row permission-role-row permission-role-default" data-permission-default="">
    <span className="column-visibility-option permission-role-name"><bdi>{treeLabel}</bdi>{legacyIndicator(tree)}</span>
    <div className="permission-role-actions">{buttons(treeLabel,rowRole(tree),role=>setTree(legacyOperations(role)))}<span className="permission-role-placeholder" aria-hidden="true"/></div>
   </div>
   {scope==="scoped"&&<PropertySettingsGroups groups={groups} groupAttribute="data-column-settings-group"
    render={renderField} renderCategory={categoryRow} disclosureLabel={name=>t(m.expandOrCollapse)+name} emptyLabel={t(m.tableColumnsEmptyCategory)}/>}
  </div>
  {scope==="whole"&&props.scopeMode!=="whole"&&Object.keys(overrides).length>0&&<p className="permission-matrix-hint">{t(m.permissionOperationWholeClearsOverrides)}</p>}
  {requiresWholeRole&&<p className="permission-matrix-hint">{t(m.permissionSimpleScopeRequiresRole)}</p>}
  {hadSpecial&&<p className="permission-matrix-hint">{t(m.permissionSimpleLegacyHint)}</p>}
  {hadReadApproval&&hasChanges&&<p className="permission-matrix-hint">{t(m.permissionSimpleReadApprovalReset)}</p>}
  {error&&<p role="alert" className="permission-error">{error}</p>}
 </Dialog>);
}
