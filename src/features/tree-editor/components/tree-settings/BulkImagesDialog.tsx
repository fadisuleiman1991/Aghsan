"use client";
import {useMemo,useRef,useState} from 'react';
import {CompactField} from '../../../../shared/ui/CompactField';
import {useWorkspace} from '../../../../workspace/context';
import {messages as m} from '../../../../shared/i18n/translations';
import {isMetaTree} from '../../../../domain/meta/meta-tree';
import {imageTargets,proposeImageSelection,planImageAssignments,additionalImageDefinition,applyUploadedImages,bulkImageLimit,type ImageSelection} from '../../node-form/bulk-image-attachments';
import {uploadNodeAttachment} from '../../node-form/upload-node-attachment';
import BulkPropertyUpdates from './BulkPropertyUpdates';
import {inferDefinitions} from '../../../../domain/properties/tree-properties';
export function ImageAssignments({importMode}:{importMode?:"replace"|"merge"}={}){
  const {tree,owned,canEdit,busy,run,commit,setModal,setError,$tr,propertySource}=useWorkspace();
  const [rows,setRows]=useState<ImageSelection[]>([]),[localReplace,setReplace]=useState(false),[done,setDone]=useState(0);
  const replace=importMode?importMode==="replace":localReplace;
  const current=useRef(tree);current.current=tree;
  const targets=useMemo(()=>imageTargets(tree?.nodes??[]),[tree]);
  const plan=useMemo(()=>planImageAssignments(rows,targets,replace),[rows,targets,replace]);
  if(!tree||!owned||!canEdit||propertySource||isMetaTree(tree))return null;
  const patch=(i:number,change:Partial<ImageSelection>)=>setRows(old=>old.map((r,j)=>i===j?{...r,...change}:r));
  const apply=async()=>{
    if(busy||plan.problems.size||!plan.assigned.length)return;
    const snapshot=tree;
    setDone(0);
    await run(async()=>{
      const assignments=plan.assigned;
      if(assignments.some(a=>a.extra))additionalImageDefinition(snapshot.propertyDefinitions??inferDefinitions(snapshot.nodes),$tr(m.bulkExtraImages));
      const uploaded:{nodeId:string;url:string;extra:boolean}[]=[];
      // Upload independently through the same authenticated media endpoint as one-file edit.
      // Only after every upload succeeds do we change this tree, in a single undoable commit.
      for(let i=0;i<assignments.length;i+=3){
        const results=await Promise.all(assignments.slice(i,i+3).map(async a=>({nodeId:a.nodeId,extra:a.extra,url:await uploadNodeAttachment(a.file)})));
        uploaded.push(...results);setDone(uploaded.length);
      }
      if(current.current!==snapshot)throw Error(m.bulkImageTreeChanged);
      const next=applyUploadedImages(snapshot.nodes,snapshot.propertyDefinitions,uploaded,$tr(m.bulkExtraImages));
      if(commit(next.nodes,next.definitions))setModal(null);
      else throw Error(m.bulkImageCommitFailed);
    });
  };
  const listId='bulk-image-paths';
  return <div className="bulk-update-form bulk-attachment-form">
    <p>{$tr(m.bulkImageHelp)}</p>
    <CompactField label={$tr(m.bulkImageChoose)}><input aria-label={$tr(m.bulkImageChoose)} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm,video/ogg,audio/mpeg,audio/ogg,audio/wav,application/pdf" multiple disabled={busy} onChange={e=>{const files=Array.from(e.target.files??[]);if(files.length>bulkImageLimit){setRows([]);setError(m.bulkImageLimit);return;}setRows(files.map(file=>proposeImageSelection(file,targets)));setDone(0);setError('');}}/></CompactField>
    {rows.length>0&&<>
      {!importMode&&<label className="inline-preference-check"><input type="checkbox" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)}/><span>{$tr(m.bulkImageReplace)}</span></label>}
      <datalist id={listId}>{targets.map(t=><option key={t.id} value={t.path}/>)}</datalist>
      <div className="bulk-attachment-list">{rows.map((row,i)=><div key={i} className="bulk-attachment-row">
        <bdi className="bulk-attachment-name">{row.file.name}</bdi>
        <input className="bulk-attachment-target" aria-label={$tr(m.bulkImageTarget)+' '+(i+1)} list={listId} value={row.target} disabled={busy||row.skip} onChange={e=>patch(i,{target:e.target.value})}/>
        <div className="bulk-attachment-choices"><label className="inline-preference-check"><input type="checkbox" checked={row.extra} disabled={busy||row.skip} onChange={e=>patch(i,{extra:e.target.checked})}/><span>{$tr(m.bulkImageExtra)}</span></label><label className="inline-preference-check"><input type="checkbox" checked={row.skip} disabled={busy} onChange={e=>patch(i,{skip:e.target.checked})}/><span>{$tr(m.bulkImageSkip)}</span></label></div>
        {plan.problems.has(i)&&<span className="form-error" role="alert">{$tr(plan.problems.get(i)!)}</span>}
      </div>)}</div>
      {plan.assigned.some(a=>a.extra)&&<p>{$tr(m.bulkImageExtraHint)}</p>}
      <p role="status">{$tr(m.bulkImageReady,plan.assigned.length,rows.length)}{busy&&` · ${done}/${plan.assigned.length}`}</p>
      <button type="button" className="button primary" disabled={busy||!!plan.problems.size||!plan.assigned.length} onClick={()=>void apply()}>{$tr(m.bulkImageApply)}</button>
    </>}
  </div>;
}

export default function BulkImagesDialog(){
 const {busy,$tr}=useWorkspace();const [mode,setMode]=useState<'files'|'values'>('files');
 return <div className="bulk-update-form"><div role="group" className="bulk-update-tabs">{(['files','values'] as const).map(item=><button type="button" className={"button "+(mode===item?"primary":"")} aria-pressed={mode===item} disabled={busy} key={item} onClick={()=>setMode(item)}>{$tr(item==='files'?m.bulkUpdateFiles:m.bulkUpdateValues)}</button>)}</div>{mode==='files'?<ImageAssignments/>:<BulkPropertyUpdates/>}</div>;
}
