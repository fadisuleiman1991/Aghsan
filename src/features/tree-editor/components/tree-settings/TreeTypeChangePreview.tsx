"use client";
import { Copy, AlertTriangle } from "lucide-react";
import { messages as m } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import type { TypeChangeImpact } from "../../../../domain/trees/type-change-impact";
import { quizColumnLabels } from "../../../../domain/trees/quiz-columns";

const ruleLabels={filter:m.filter,sort:m.propertyViewSortGroup,search:m.search} as const;
const fieldLabels:Record<string,string>={status:m.taskStatusLabel,taskAssignee:m.taskAssigneeColumnLabel,...quizColumnLabels};
export default function TreeTypeChangePreview({impact,sourceName,targetName,busy,stale,settingsReady,t,cancel,copy,apply}:{
  impact:TypeChangeImpact;sourceName:string;targetName:string;busy:boolean;stale:boolean;settingsReady:boolean;
  t:(message:string,...args:unknown[])=>string;cancel:()=>void;copy:()=>void;apply:()=>void;
}){
  const hasIncompatible=!!impact.lostBehavior||impact.unavailableExpressions.length>0||impact.clearedSessionRules.length>0;
  return <section className="plan-preview" role="region" aria-label={t(m.treeTypeChangePreview)} data-tree-type-change-preview="">
    <h3>{t(m.treeTypeChangePreview)}</h3>
    <p><bdi>{sourceName}</bdi> → <bdi>{targetName}</bdi></p>
    <p>{t(m.treeTypeChangeDataRetained)}</p>
    {stale&&<p className="form-error" role="status">{t(m.treeTypeChangeStale)}</p>}
    {impact.lostBehavior&&<div>
      <h4>{t(m.treeTypeChangeUnavailable)}</h4>
      <p>{impact.unavailableFields.map(key=>t(fieldLabels[key]??key)).join(" · ")}</p>
      {impact.lostBehavior==="tasks"?<>
        <p>{t(m.treeTypeChangeTasks,impact.taskCount,impact.taskStageCount)}</p>
        <p>{impact.collaborationAssignments===null?t(m.treeTypeChangeTaskAssignmentsUnknown):
          t(m.treeTypeChangeTaskAssignments,impact.collaborationAssignments,impact.collaborationTypeCount??0)}</p>
      </>:<>
        <p>{t(m.treeTypeChangeQuiz,impact.quizQuestions,impact.quizMinimums)}</p>
        {settingsReady&&<p>{t(m.treeTypeChangeQuizHistory,impact.quizSavedAnswers,impact.quizHistoryCount)}</p>}
        {impact.quizExamPlan&&<p>{t(m.treeTypeChangeQuizPlan)}</p>}
      </>}
    </div>}
    {!!impact.retainedTypeProperties.length&&<div>
      <h4>{t(m.treeTypeChangeRetainedProperties)} ({impact.retainedTypeProperties.length})</h4>
      <ul>{impact.retainedTypeProperties.map((prop,index)=><li key={index}><bdi>{prop.name}</bdi> · {t(m.treeTypeChangePropertyCount,prop.populatedNodes)}</li>)}</ul>
    </div>}
    {!!impact.missingTargetDefaults.length&&<div>
      <h4>{t(m.treeTypeChangeTargetDefaults)} ({impact.missingTargetDefaults.length})</h4>
      <ul>{impact.missingTargetDefaults.map((name,index)=><li key={index}><bdi>{name}</bdi></li>)}</ul>
    </div>}
    {(impact.sourceTemplateUnknown||impact.targetTemplateUnknown)&&<p>{t(m.treeTypeChangeTemplateUnknown)}</p>}
    {!!impact.unavailableExpressions.length&&<p className="action-hint">{t(m.treeTypeChangeExpressions)}</p>}
    {!!impact.clearedSessionRules.length&&<div>
      <h4>{t(m.treeTypeChangeClearedRules)}</h4>
      <ul>{impact.clearedSessionRules.map(rule=><li key={rule}>{t(ruleLabels[rule])}</li>)}</ul>
    </div>}
    {!hasIncompatible&&settingsReady&&<p>{t(m.treeTypeChangeNoKnownLoss)}</p>}
    {!settingsReady&&<p className="action-hint">{t(m.treeTypeChangePreferencesUnknown)}</p>}
    <p>{t(m.treeTypeChangeCopyHint)}</p>
    <p className="action-hint">{t(m.treeTypeChangeStageHint)}</p>
    <div className="operation-menu embedded">
      <ActionButton className="primary" data-tree-type-change-copy="" disabled={busy||stale} onClick={copy}><Copy size={17} aria-hidden="true"/>{t(m.treeTypeChangeCopy)}</ActionButton>
      <ActionButton className="danger" data-tree-type-change-confirm="" disabled={busy||stale||!settingsReady} onClick={apply}><AlertTriangle size={17} aria-hidden="true"/>{t(m.treeTypeChangeApply)}</ActionButton>
      <ActionButton data-tree-type-change-cancel="" disabled={busy} onClick={cancel}>{t(m.cancel)}</ActionButton>
    </div>
  </section>;
}
