"use client";
import {CompactField} from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { messages } from "../../../shared/i18n/translations";
import { Send } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import { descendants } from "../../../domain/trees/model";
import { definitionEntries } from "../../../domain/properties/tree-properties";
import { readPropertyLink } from "../../../domain/properties/link-property-value";
import { propertyTypeLabels } from "../../../domain/properties/property-types";
import { wantsStructure } from "../../../shared/assistant/structure-context";
import { parseManagementRequest } from "../../../shared/assistant/management-plan";
import { assistantLimits } from "../../../shared/assistant/trial-context";

export default function ChatDialog() {
  const {
    modal,tree,$tr,chatMode,setChatMode,capabilities,chatMessage,setChatMessage,busy,chat,chatPlan,
    chatConsent,setChatConsent,chatPreview,confirmChatPlan,cancelChatPlan,scope,chatManagementPreview,chatStructureImpacts=[],
  } = useWorkspace();
  const ai=chatMode==="ai";
  const management=parseManagementRequest(chatMessage,scope);
  const location=scope?tree?.nodes.find(n=>n.id===scope)?.name:$tr(messages.assistantWholeTree);
  const label=(id:string|null|undefined)=>id?tree?.nodes.find(n=>n.id===id)?.name??chatPlan?.operations.find(op=>op.action==="add"&&op.id===id)?.name??id:$tr(messages.assistantWholeTree);
  const fieldType=(id:string)=>chatPlan?.fields?.find(d=>d.id===id)?.type??definitionEntries(tree?.propertyDefinitions??[]).find(d=>d.definition.id===id)?.definition.type;
  const oldDefinition=(id:string)=>definitionEntries(tree?.propertyDefinitions??[]).find(d=>d.definition.id===id)?.definition;
  const fieldLabel=(id:string)=>chatPlan?.fields?.find(d=>d.id===id)?.name??definitionEntries(tree?.propertyDefinitions??[]).find(d=>d.definition.id===id)?.label??id;
  const variants=(values:Record<string,string>)=>Object.entries(values).map(([lang,text])=><p key={lang}>{lang.toUpperCase()}: {text}</p>);
  const count=(chatPlan?.operations.length??0)+(chatPlan?.fields?.length??0)+(chatPlan?.fieldEdits?.length??0)+(chatPlan?.fieldWrites?.length??0)+(chatPlan?.nodeVariants?.length??0)+(chatPlan?.structureActions?.length??0);
  const structureLabels={levelAdd:messages.addNodeLevel,levelRename:messages.assistantLevelRename,levelDelete:messages.assistantLevelDelete,levelAssign:messages.assistantLevelAssign,relationAdd:messages.addRelationType,relationRename:messages.assistantRelationRename,relationDelete:messages.assistantRelationDelete,parentRelationSet:messages.assistantParentRelationSet,allowedParentRelationsSet:messages.assistantAllowedParentRelations,allowedChildRelationsSet:messages.assistantAllowedChildRelations,shortcutAdd:messages.assistantShortcutAdd,shortcutRetarget:messages.assistantShortcutRetarget,shortcutDelete:messages.assistantShortcutDelete};
  const destructiveStructure=chatStructureImpacts.some(i=>i.action.endsWith("Delete"));
  const structuralLabel=(id:string)=>tree?.nodeLevels?.find(x=>x.id===id)?.label??tree?.relationTypes?.find(x=>x.id===id)?.label??chatStructureImpacts.find(x=>x.id===id)?.label??label(id);
  const impactValue=(value:string|string[]|null|undefined)=>Array.isArray(value)?value.map(structuralLabel).join(" · "):value==null?"—":structuralLabel(value);
  return (
    modal === "chat" && tree && (
      <div className="chat">
        <p>{$tr(messages.enterARequestToApplyToThe)}</p>
        <CompactField label={$tr(messages.mode)}>
          <FieldMenu value={chatMode} onValueChange={setChatMode}>
            <option value="commands">{$tr(messages.commandAssistantWorksLocally)}</option>
            <option value="ai">{$tr(messages.assistantTrialMode)}</option>
          </FieldMenu>
        </CompactField>
        {ai && !management && !capabilities.aiEnabled && (
          <p className="service-note">{$tr(messages.assistantTrialAdminOnly)}</p>
        )}
        {ai && !management && (
          <>
            <p className="service-note" id="assistant-trial-consent">{$tr(messages.assistantTrialConsent)} {wantsStructure(chatMessage)&&$tr(messages.assistantStructureConsent)} {/https?:\/\//i.test(chatMessage)&&$tr(messages.assistantSuppliedUrlConsent)} <strong>{location}</strong></p>
            <label className="check-label">
              <input type="checkbox" checked={chatConsent} disabled={busy||!capabilities.aiEnabled}
                aria-describedby="assistant-trial-consent" onChange={e=>setChatConsent(e.target.checked)} />
              {$tr(messages.assistantConsentCheck)}
            </label>
          </>
        )}
        {management&&<p className="service-note">{$tr(messages.assistantManagementLocal)}</p>}
        <label>
          <span>{$tr(messages.yourMessageToTheAssistant)} <RequiredMark /></span>
          <textarea rows={4} aria-required="true" maxLength={ai?assistantLimits.messageChars:4000}
            value={chatMessage} onChange={(e) => setChatMessage(e.target.value)} />
        </label>
        <button className="button primary full"
          disabled={busy || !chatMessage.trim() || (ai && !management && (!capabilities.aiEnabled || !chatConsent))}
          onClick={chat}>
          <Send size={16} />
          {$tr(ai||management?messages.assistantPreparePreview:messages.applyRequest)}
        </button>
        {chatPlan && !chatPreview && (
          <div className="plan-preview"><h3>{chatPlan.summary}</h3><ol>{chatPlan.operations.map((op,i)=><li key={i}>{op.action} {op.name||label(op.id)}</li>)}</ol><p role="status">{$tr(messages.theRequestWasAppliedToTheTree)}</p></div>
        )}
        {chatPlan && chatPreview && (
          <div className="plan-preview">
            <h3>{chatPlan.management?$tr(messages.assistantManagementPreview):chatPlan.summary}</h3>
            {chatManagementPreview&&<div role="region" aria-label={$tr(messages.assistantManagementPreview)}>
              <p className="service-note">{$tr(({clearTree:messages.assistantManagementClearTree,clearBranch:messages.assistantManagementClearBranch,deleteDefinitions:messages.assistantManagementDeleteDefinitions,clearValues:messages.assistantManagementClearValues})[chatManagementPreview.kind])}</p>
              <p>{$tr(messages.assistantManagementNodeCount)}: {chatManagementPreview.nodeCount} · {$tr(messages.assistantManagementDefinitionCount)}: {chatManagementPreview.definitionCount} · {$tr(messages.assistantManagementValueCount)}: {chatManagementPreview.valueCount}</p>
              <ol>{chatManagementPreview.paths.map((path,i)=><li key={i}>{path}</li>)}</ol>
              {!!chatManagementPreview.more&&<p>+{chatManagementPreview.more}</p>}
            </div>}
            <ol>
              {chatPlan.operations.map((op,i)=>(
                <li key={i}>
                  <strong>{$tr(({add:messages.assistantAdd,update:messages.assistantEdit,delete:messages.deleteBranch,move:messages.moveBranch})[op.action])}</strong>{" "}
                  {op.action==="add"?op.name:label(op.id)}
                  {op.action==="update"&&op.name!==undefined&&<> → {op.name}</>}
                  {(op.action==="add"||op.action==="move")&&<> → {label(op.parentId)}</>}
                  {op.action==="delete"&&op.id&&<> ({descendants(tree.nodes,op.id).size})</>}
                  {op.kind&&<> · {$tr(op.kind==="category"?messages.category:messages.item)}</>}
                  {op.description!==undefined&&<p>{op.description}</p>}
                  {op.color&&<> · {op.color}</>}
                </li>
              ))}
            </ol>
            {!!chatPlan.fields?.length&&<><h4>{$tr(messages.assistantNewFields)}</h4><ol>{chatPlan.fields.map(f=><li key={f.id}>{f.name} · {$tr(propertyTypeLabels[f.type])}{f.multiple?" · "+$tr(messages.bulkMultipleValues):""}{!!f.options.length&&<p>{f.options.join(" · ")}</p>}{variants(f.variants)}</li>)}</ol></>}
            {!!chatPlan.fieldEdits?.length&&<><h4>{$tr(messages.assistantFieldEdits)}</h4><ol>{chatPlan.fieldEdits.map(f=><li key={f.id}>{fieldLabel(f.id)}{f.name!==undefined&&<> → {f.name}</>}{f.type&&<p>{$tr(propertyTypeLabels[oldDefinition(f.id)?.type??f.type])} → {$tr(propertyTypeLabels[f.type])}</p>}{f.options!==undefined&&<p>{oldDefinition(f.id)?.options.join(" · ")||"—"} → {f.options.join(" · ")||"—"}</p>}{variants(f.variants)}</li>)}</ol></>}
            {!!chatPlan.fieldWrites?.length&&<><h4>{$tr(messages.assistantFieldWrites)}</h4><ol>{chatPlan.fieldWrites.map((f,i)=><li key={i}>{label(f.nodeId)} · {fieldLabel(f.propertyId)} → {fieldType(f.propertyId)==="link"?f.values.map((raw,i)=>{const link=readPropertyLink(raw);return <p key={i}>{link.label&&<strong>{link.label} · </strong>}<bdi dir="ltr">{link.url}</bdi></p>}):f.values.join(" · ")}{variants(f.variants)}</li>)}</ol></>}
            {!!chatPlan.nodeVariants?.length&&<><h4>{$tr(messages.assistantNodeVariants)}</h4><ol>{chatPlan.nodeVariants.map((f,i)=><li key={i}>{label(f.nodeId)} · {$tr(f.field==="name"?messages.name:messages.description)}{variants(f.variants)}</li>)}</ol></>}
            {!!chatStructureImpacts.length&&<><h4>{$tr(messages.assistantStructurePreview)}</h4><ol>{chatStructureImpacts.map((impact,i)=><li key={i}>
              <strong>{$tr(structureLabels[impact.action])}</strong> {impact.label} · {impact.affectedNodeIds.length}
              <p>{impactValue(impact.before)} → {impactValue(impact.after)}</p>
            </li>)}</ol></>}
            <p role="status">{$tr(messages.assistantPreviewPending)}</p>
            <div className="row" style={{display:"flex",gap:8}}>
              <button className={"button "+(chatManagementPreview||destructiveStructure?"danger":"primary")} disabled={busy||(!count&&!((chatManagementPreview?.nodeCount??0)+(chatManagementPreview?.definitionCount??0)+(chatManagementPreview?.valueCount??0)))} onClick={confirmChatPlan}>{$tr(chatManagementPreview||destructiveStructure?messages.assistantManagementConfirm:messages.applyRequest)}</button>
              <button className="button" disabled={busy} onClick={cancelChatPlan}>{$tr(messages.cancel)}</button>
            </div>
          </div>
        )}
      </div>
    )
  );
}
