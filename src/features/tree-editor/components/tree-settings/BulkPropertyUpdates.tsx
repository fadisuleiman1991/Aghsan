"use client";
import {useEffect,useMemo,useState} from 'react';
import {useWorkspace} from '../../../../workspace/context';
import {messages as m,catalog} from '../../../../shared/i18n/translations';
import FieldMenu from '../../../../shared/ui/FieldMenu';
import {groupedPropertyFields} from '../../property-field-tree';
import {inferDefinitions} from '../../../../domain/properties/tree-properties';
import {CompactField,CompactFieldGroup} from '../../../../shared/ui/CompactField';
import {parseBulkUpdates,readBulkUpdateFile,updateFields,planPropertyUpdates,type UpdateRow,type UpdateMode} from '../../node-form/bulk-property-updates';
export default function BulkPropertyUpdates({importMode}:{importMode?:UpdateMode}={}){
 const {tree,owned,canEdit,busy,commit,setModal,run,setError,$tr}=useWorkspace();
 const [text,setText]=useState(''),[rows,setRows]=useState<UpdateRow[]>([]),[matchColumn,setMatchColumn]=useState(''),[mapping,setMapping]=useState<Record<string,string>>({}),[localMode,setMode]=useState<UpdateMode>('merge'),[clearBlank,setClearBlank]=useState(false),[approved,setApproved]=useState(false);
 const mode=importMode??localMode;
 const fields=useMemo(()=>tree?updateFields(tree):[],[tree]);
 const schemas=useMemo(()=>tree?.propertyDefinitions??inferDefinitions(tree?.nodes??[]),[tree]);const propertyGroups=useMemo(()=>groupedPropertyFields(fields.filter(f=>f.key.startsWith('p:')),schemas,$tr),[fields,schemas,$tr]);
 const columns=useMemo(()=>[...new Set(rows.flatMap(r=>Object.keys(r)))],[rows]);
 const plan=useMemo(()=>tree&&rows.length?planPropertyUpdates(tree,rows,matchColumn,columns.map(column=>({column,field:mapping[column]??''})),mode,clearBlank):null,[tree,rows,matchColumn,mapping,columns,mode,clearBlank]);
 useEffect(()=>{setApproved(false);setClearBlank(false);},[tree,mode]);
 if(!tree||!owned||!canEdit)return null;
 const choose=(data:UpdateRow[])=>{
  const cols=[...new Set(data.flatMap(r=>Object.keys(r)))];const path=cols.find(k=>['path',...Object.values(catalog.bulkUpdatePathHeader),...Object.values(catalog.bulkUpdatePath)].includes(k));
  setRows(data);setMatchColumn(path??cols[0]);
  setMapping(Object.fromEntries(cols.map(column=>{const found=fields.filter(f=>f.key===column||f.label===column||f.name===column||$tr(f.label)===column||f.key==='p:'+column);return [column,found.length===1?found[0].key:''];})));setApproved(false);setError('');
 };
 return <div className="bulk-update-form">
   <p>{$tr(m.bulkUpdateHelp)}</p>
   {fields.some(field=>field.key==="quizOptions")&&<p>{$tr(m.bulkUpdateQuizHelp)}</p>}
   {Object.values(mapping).includes("dataTranslations")&&<p>{$tr(m.bulkUpdateTranslationHelp)}</p>}
   <CompactFieldGroup><CompactField label={$tr(m.bulkUpdateDataFile)}><input type="file" accept=".json,.csv,.tsv,.txt,.xlsx" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file){setRows([]);setApproved(false);void run(async()=>choose(await readBulkUpdateFile(file)));}}}/></CompactField>
   <CompactField label={$tr(m.bulkUpdateManual)}><textarea rows={4} value={text} dir="auto" disabled={busy} onChange={e=>{setText(e.target.value);setRows([]);setApproved(false);}} placeholder={$tr(m.bulkUpdateExample)}/></CompactField></CompactFieldGroup>
   <button className="button" type="button" disabled={busy||!text.trim()} onClick={()=>{try{choose(parseBulkUpdates(text));}catch(e){setRows([]);setError((e as Error).message);}}}>{$tr(m.bulkUpdatePreview)}</button>
   {rows.length>0&&<><CompactFieldGroup><CompactField label={$tr(m.bulkUpdatePathHeader)}><FieldMenu value={matchColumn} disabled={busy} onValueChange={v=>{setMatchColumn(v);setApproved(false);}}>{columns.map(c=><option key={c}>{c}</option>)}</FieldMenu></CompactField>
   {!importMode&&<CompactField label={$tr(m.bulkUpdateMode)}><FieldMenu value={mode} disabled={busy} onValueChange={v=>{setMode(v as UpdateMode);setClearBlank(false);setApproved(false);}}><option value="merge">{$tr(m.applicationSettingsMerge)}</option><option value="replace">{$tr(m.applicationSettingsReplace)}</option></FieldMenu></CompactField>}</CompactFieldGroup>
   <div style={{maxHeight:'27vh',overflowY:'auto'}}><CompactFieldGroup>{columns.filter(c=>c!==matchColumn).map(c=><CompactField key={c} label={c}><FieldMenu value={mapping[c]??''} disabled={busy} propertyGroups={propertyGroups} onValueChange={v=>{setMapping(old=>({...old,[c]:v}));setApproved(false);}}><option value="">{$tr(m.bulkImageSkip)}</option>{fields.map(f=><option key={f.key} value={f.key}>{$tr(f.label)}</option>)}</FieldMenu></CompactField>)}</CompactFieldGroup></div>
   {mode==='replace'&&<label className="inline-preference-check"><input type="checkbox" checked={clearBlank} disabled={busy} onChange={e=>{setClearBlank(e.target.checked);setApproved(false);}}/><span>{$tr(m.bulkUpdateClearBlank)}</span></label>}
   {plan&&<div style={{maxHeight:'30vh',overflowY:'auto'}}>{Array.from(plan.errors).map(([row,error])=><p role="alert" className="form-error" key={row}>{row>0?`${row}: `:''}{$tr(error)}</p>)}{plan.previews.map(p=><div key={p.row} style={{paddingBlock:4,borderBottom:'1px solid var(--border)'}}><strong>{p.path}</strong>{p.changes.map(c=><div key={c.field}><bdi>{$tr(c.field)}</bdi>: <del><bdi>{c.before||'—'}</bdi></del> → <bdi>{c.after||'—'}</bdi></div>)}</div>)}</div>}
   <p role="status">{$tr(m.bulkUpdateCount,plan?.previews.length??0,rows.length)}</p>
   <label className="inline-preference-check"><input type="checkbox" checked={approved} disabled={busy||!plan?.previews.length||!!plan.errors.size} onChange={e=>setApproved(e.target.checked)}/><span>{$tr(m.bulkUpdateConfirm)}</span></label>
   <button type="button" className="button primary" disabled={busy||!approved||!plan?.previews.length||!!plan.errors.size} onClick={()=>{if(plan&&!plan.errors.size&&approved&&commit(plan.nodes))setModal(null);}}>{$tr(m.bulkUpdateApply)}</button></>}
 </div>;
}
