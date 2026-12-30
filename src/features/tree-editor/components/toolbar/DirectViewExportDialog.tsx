"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {FileDown,FlipHorizontal,Rows3} from "lucide-react";
import {useWorkspace,WorkspaceContext,type WorkspaceController} from "../../../../workspace/context";
import {messages} from "../../../../shared/i18n/translations";
import Dialog from "../../../../shared/ui/Dialog";
import {CompactField} from "../../../../shared/ui/CompactField";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import ActionButton from "../../../../shared/ui/ActionButton";
import {ContextHelpButton} from "../../../../workspace/components/DialogHelp";
import NodeCard from "../cards/NodeCard";
import TreeOutline from "../outline/TreeOutline";
import {printColumnCount,printFaces,openDirectPrintWindow,finishDirectPrint,captureCardGeometry,configurePrintCardGeometry,type DirectPrintWindow,type PrintFace,type PrintViewMode} from "../../../export/direct-view-print";

export type DirectViewPrintJob={target:DirectPrintWindow;faces:Map<string,PrintFace>;snapshot:WorkspaceController};
/** Open synchronously from the invoking click. Opening from a later effect
 * would lose user activation and may be blocked by mobile browsers. */
export function prepareDirectViewPrint(mode:PrintViewMode,title:string,screenColumns:number,columns:number,snapshot:WorkspaceController):DirectViewPrintJob|null{
  const target=openDirectPrintWindow(mode,title);
  if(!target)return null;
  try{
    if(mode!=="tree")configurePrintCardGeometry(target.root,captureCardGeometry(mode,screenColumns),columns,mode);
    const faces=new Map<string,PrintFace>();
    for(const card of document.querySelectorAll<HTMLElement>(".canvas-scroll [data-card-face][data-node-id]")){
      const side=card.dataset.cardFace;
      if(side==="front"||side==="back")faces.set(card.dataset.cardOccurrence||card.dataset.nodeId!,side);
    }
    return {target,faces,snapshot};
  }catch(error){target.popup.close();throw error;}
}

export default function DirectViewExportDialog({mode,onClose,directJob}:{mode:PrintViewMode;onClose:()=>void;directJob?:DirectViewPrintJob}){
  const w=useWorkspace();
  const {$tr}=w;
  const [both,setBoth]=useState(false);
  const [columns,setColumns]=useState(()=>printColumnCount(w.gridColumns||w.autoGridColumns||2));
  const [job,setJob]=useState<DirectViewPrintJob|null>(directJob??null);
  const [failed,setFailed]=useState(false);
  const active=useRef(true);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const source=job?.snapshot??w;
  const rows=source.repeatedSortKey?(source.levelOccurrences??[]):(source.levelNodes??[]).map(node=>({node,occurrence:undefined}));
  const title=$tr(messages.export);
  function start(){
    try{
      const prepared=prepareDirectViewPrint(mode,w.tree?.name||title,w.gridColumns||w.autoGridColumns||1,columns,w);
      if(!prepared){setFailed(true);return;}
      setFailed(false);setJob(prepared);
    }catch{setFailed(true);}
  }
  useEffect(()=>{
    if(!job)return;
    const target=job.target;
    let completed=false;
    // The portal is rendered before this delay; media metadata may finish
    // asynchronously. Share the standard workspace run/busy state for
    // dialog-free exports, including error reporting and cleanup.
    const timer=setTimeout(()=>void (async()=>{
      try{
        if(mode!=="grid"&&w.run){
          const ok=await w.run(async()=>{await finishDirectPrint(target);});
          if(!ok&&!target.popup.closed)target.popup.close();
        }else await finishDirectPrint(target);
        completed=true;
        if(active.current){setJob(null);onClose();}
      }catch{
        if(!target.popup.closed)target.popup.close();
        if(active.current){
          setJob(null);
          if(mode==="grid")setFailed(true);
          else {w.setError?.(messages.allowPrintWindow);onClose();}
        }
      }finally{if(mode!=="grid")w.setBusy?.(false);}
    })(),900);
    return()=>{
      clearTimeout(timer);
      // A development StrictMode effect replay is not a cancelled export.
      // Only a genuinely unmounted, unfinished renderer closes its window.
      if(!completed)queueMicrotask(()=>{
        if(!active.current){if(!target.popup.closed)target.popup.close();if(mode!=="grid")w.setBusy?.(false);}
      });
    };
  },[job]);
  function face(nodeId:string,occurrenceId?:string):PrintFace{
    return job?.faces.get(occurrenceId||nodeId)??(source.cardFace==="description"?"back":"front");
  }
  const cards=job&&rows.flatMap(({node,occurrence})=>{
    const sides=printFaces(face(node.id,occurrence?.id),mode==="slides"||both);
    const rendered=sides.map(side=><NodeCard key={(occurrence?.id||node.id)+":"+side} node={node} occurrence={occurrence} printFace={side} pinchPreview/>);
    // Grid faces are independent row-major cards; slide faces share a
    // portrait page in one column, with the grid renderer and slide format.
    return mode==="slides"?[<section className="print-slide-page" key={occurrence?.id||node.id}><div className="grid-view print-grid-rows">{rendered}</div></section>]:rendered;
  });
  return <>
    {mode==="grid"&&<Dialog open title={title} className="modal view-format-dialog" busy={!!job} onCloseRequest={onClose}
      headingActions={<ContextHelpButton topic="directViewExport" title={title}/>}
      footer={<ActionButton className="button primary" disabled={!!job||!rows.length} onClick={start}><FileDown size={17}/>{title}</ActionButton>}>
      <div className="view-format-fields">
        <CompactField leadingIcon={<FlipHorizontal/>} label={$tr(messages.directViewExportFaces)}>
          <FieldMenu aria-label={$tr(messages.directViewExportFaces)} value={both?"both":"current"} onValueChange={v=>setBoth(v==="both")}>
            <option value="current">{$tr(messages.directViewExportCurrentFace)}</option>
            <option value="both">{$tr(messages.directViewExportBothFaces)}</option>
          </FieldMenu>
        </CompactField>
        <CompactField leadingIcon={<Rows3/>} label={$tr(messages.cardsPerRow)}>
          <FieldMenu aria-label={$tr(messages.cardsPerRow)} value={String(columns)} onValueChange={v=>setColumns(printColumnCount(Number(v)))}>
            {Array.from({length:8},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}
          </FieldMenu>
        </CompactField>
        {failed&&<p role="alert">{$tr(messages.allowPrintWindow)}</p>}
      </div>
    </Dialog>}
    {job&&createPortal(<WorkspaceContext.Provider value={job.snapshot}>{mode==="tree"?<div className="outline" data-outline-density={source.outlineFormat?.density} data-outline-guides={(!source.favoritesOnly&&source.outlineFormat?.guides)||undefined}><TreeOutline print/></div>:
      mode==="grid"?<div className="grid-view print-grid-rows">{cards}</div>:cards}</WorkspaceContext.Provider>,job.target.root)}
  </>;
}
