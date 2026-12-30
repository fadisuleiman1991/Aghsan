"use client";
import {useEffect,useState} from "react";
import {Check,X} from "lucide-react";
import {useWorkspace} from "../context";
import {messages} from "../../shared/i18n/translations";
import {MarkReplacementRanges} from "../../features/tree-editor/components/TextReplacementHighlight";

export default function TextReplacementPreview(){
  const {textReplacement,confirmTextReplacement,cancelTextReplacement,busy,label,$tr}=useWorkspace();
  const [limit,setLimit]=useState(100);
  useEffect(()=>setLimit(100),[textReplacement]);
  if(!textReplacement)return null;
  const {query,replacement,count,edits}=textReplacement;
  return <section className="text-replacement-preview" aria-label={$tr(messages.textReplacePreview)}>
    <details open className="text-replacement-details">
      <summary>{$tr(messages.textReplaceDetails)} ({count})</summary>
      <div className="text-replacement-matches" role="list">
        {edits.slice(0,limit).map((edit,index)=><div className="text-replacement-match" role="listitem" key={index}>
          <small><bdi>{edit.nodeName}</bdi> · <bdi>{label(edit.field)}</bdi>{edit.language&&<> · <bdi>{edit.language}</bdi></>}</small>
          <bdi><MarkReplacementRanges text={edit.before} ranges={edit.ranges}/></bdi>
        </div>)}
        {limit<edits.length&&<button type="button" className="button" onClick={()=>setLimit(n=>n+100)}>{$tr(messages.textReplaceMore)}</button>}
      </div>
    </details>
    <div className="text-replacement-confirm" role="group" aria-label={$tr(messages.textReplacePreview)}>
      <span role="status">{$tr(messages.textReplaceSummary,query,replacement||$tr(messages.textReplaceEmpty),count)}</span>
      <button type="button" className="icon-button" disabled={busy} title={$tr(messages.textReplaceConfirm)} aria-label={$tr(messages.textReplaceConfirm)} onClick={confirmTextReplacement}><Check size={18}/></button>
      <button type="button" className="icon-button" title={$tr(messages.cancel)} aria-label={$tr(messages.cancel)} onClick={cancelTextReplacement}><X size={18}/></button>
    </div>
  </section>;
}
