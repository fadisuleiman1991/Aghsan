"use client";
import type { ProgressivePreview } from "../../../../domain/external-sources/progressive-classification";
import { messages } from "../../../../shared/i18n/translations";

export default function ProgressiveClassificationPreview({preview,busy,t,confirm,cancel}:{
  preview:ProgressivePreview;busy:boolean;t:(message:string)=>string;confirm:()=>void;cancel:()=>void;
}){
  return <div className="plan-preview" role="region" aria-label={t(messages.progressiveClassification)}>
    <p>{t(messages.progressiveClassificationHelp)}</p>
    <p>{t(messages.progressiveClassificationRemaining)}: {preview.remaining}</p>
    {!preview.groups.length&&<p role="status">{t(messages.progressiveClassificationEmpty)}</p>}
    {preview.groups.map((group,i)=><div key={i}>
      {group.category&&<p><strong>{t(messages.assistantAdd)}: {group.category.name}</strong></p>}
      <ol>{group.moves.map(move=><li key={move.nodeId}>{move.from} → {move.to}</li>)}</ol>
    </div>)}
    <div style={{display:"flex",gap:8}}>
      <button className="button primary" disabled={busy||!preview.groups.length} onClick={confirm}>{t(messages.applyRequest)}</button>
      <button className="button" disabled={busy} onClick={cancel}>{t(messages.cancel)}</button>
    </div>
  </div>;
}
