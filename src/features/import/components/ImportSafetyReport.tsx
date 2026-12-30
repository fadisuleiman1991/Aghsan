"use client";
import { messages as m } from "../../../shared/i18n/translations";
import type { ImportIssue, ImportIssueSeverity } from "../import-safety";
import { requiresImportApproval } from "../import-safety";

export default function ImportSafetyReport({issues,approved,onApprove,t,disabled=false}:{
  issues:readonly ImportIssue[];approved:boolean;onApprove:(value:boolean)=>void;t:(s:string)=>string;disabled?:boolean;
}){
  if(!issues.length)return null;
  const groups:[ImportIssueSeverity,string][]=[["block",m.importSafetyBlock],["repair",m.importSafetyRepair],["warning",m.importSafetyWarning]];
  return <section className="import-safety-report" aria-label={t(m.importSafety)}>
    <h3>{t(m.importSafety)}</h3>
    {groups.map(([severity,heading])=>{
      const list=issues.filter(issue=>issue.severity===severity);
      if(!list.length)return null;
      const kinds=[...new Set(list.map(issue=>issue.message))];
      return <details key={severity} open={severity==="block"||undefined}>
        <summary>{t(heading)} · {list.length}</summary>
        {kinds.map(message=><details key={message}>
          <summary>{t(message)} · {list.filter(x=>x.message===message).length}</summary>
          {list.filter(issue=>issue.message===message).map((issue,index)=>
            <details key={index} className="import-safety-issue">
              <summary><bdi>{issue.affected||t(m.importSafetyNode)}</bdi></summary>
              {issue.original!==undefined&&<p><span>{t(m.importSafetyOriginal)}: </span><bdi>{t(issue.original)}</bdi></p>}
              {issue.proposed!==undefined&&<p><span>{t(m.importSafetyProposed)}: </span><bdi>{t(issue.proposed)}</bdi></p>}
            </details>)}
        </details>)}
      </details>;
    })}
    {requiresImportApproval(issues)&&!issues.some(issue=>issue.severity==="block")&&<label className="check-label">
      <input type="checkbox" checked={approved} disabled={disabled} onChange={event=>onApprove(event.target.checked)}/>
      <span>{t(m.importSafetyApproval)}</span>
    </label>}
  </section>;
}
