"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { Node, Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";
import type { Run } from "../../workspace/contracts";

import { assistantContext, assistantLimits } from "../../shared/assistant/trial-context";
import { assistantFields,applyAssistantPlan } from "../../shared/assistant/property-plan";
import { parseManagementRequest,resolveManagementAction,previewManagementAction,manageableTree,type ManagementPreview } from "../../shared/assistant/management-plan";
import type { StructureImpact } from "../../domain/trees/assistant-structure";
import { assistantStructureContext,wantsStructure } from "../../shared/assistant/structure-context";
import { inferDefinitions } from "../../domain/properties/tree-properties";
import { applyPlan } from "../../shared/assistant/assistant-model";
import type { Plan } from "../../shared/assistant/assistant-model";
import type { useTreeEditor } from "../tree-editor/hooks/useTreeEditor";
import type { useTreePresentation } from "../tree-editor/hooks/useTreePresentation";

type Editor = ReturnType<typeof useTreeEditor>;
type Presentation = ReturnType<typeof useTreePresentation>;

export function useWorkspaceAssistant({
  tree,
  owned,
  commit,
  scope,
  latestTree,
  language,
  run,
  setNotice,
  modal,
  clearFilters,
}: Pick<Editor, "tree" | "owned" | "commit"> &
  Pick<Presentation, "scope"> & {
    latestTree: { current: Tree | null };
    language: Language;
    run: Run;
    setNotice: (message: string) => void;
    modal: string | null;
    clearFilters?: ()=>void;
  }) {
  const [chatMessage, setChatMessageValue] = useState(""),
    [chatMode, setChatMode] = useState("commands"),
    [chatPlan, setChatPlan] = useState<Plan | null>(null),
    [chatRevision, setChatRevision] = useState<Node[] | null>(null);
  const schemaRevision=useRef<Tree["propertyDefinitions"]>(undefined);
  const managementRevision=useRef<Tree|null>(null);
  const [chatStructureImpacts,setChatStructureImpacts]=useState<StructureImpact[]>([]);
  const [chatManagementPreview,setChatManagementPreview]=useState<ManagementPreview|null>(null);
  const [chatConsent,setChatConsent]=useState(false);
  const [chatPreview,setChatPreview]=useState(false);
  const current=useRef({scope,modal,chatMode,chatMessage});
  current.current={scope,modal,chatMode,chatMessage};
  useEffect(()=>{
    setChatConsent(false);
    setChatPlan(null);
    setChatPreview(false);
    setChatRevision(null);
    setChatManagementPreview(null);setChatStructureImpacts([]);
  },[tree?.id,scope,modal,chatMode]);
  useEffect(()=>{setChatConsent(false)},[tree?.nodes,tree?.propertyDefinitions]);
  function setChatMessage(value:string){
    setChatMessageValue(value);setChatConsent(false);setChatPlan(null);setChatPreview(false);setChatManagementPreview(null);setChatStructureImpacts([]);
  }
  async function chat() {
    const management=tree?parseManagementRequest(chatMessage,scope):null;
    if (!tree || !owned || (chatMode==="ai"&&!chatConsent&&!management)) return;

    const ai=chatMode==="ai";
    setChatConsent(false);
    setChatPlan(null);
    setChatPreview(false);
    setChatManagementPreview(null);setChatStructureImpacts([]);
    await run(async () => {
      if(management&&!manageableTree(tree,tree.owner))throw Error(messages.assistantManagementUnsupported);
      if(ai && chatMessage.length>assistantLimits.messageChars) throw Error(messages.assistantTrialInvalid);
      const result = await api("/api/assistant", management?{treeId:tree.id,mode:"management",scope,message:chatMessage,language}:{
        treeId: tree.id,
        nodes: ai ? assistantContext(tree.nodes,scope) : tree.nodes,
        scope,
        message: chatMessage,
        mode: chatMode,
        language,
        ...(ai?{consent:true,definitions:assistantFields(tree.propertyDefinitions??inferDefinitions(tree.nodes)),...(wantsStructure(chatMessage)?{structure:assistantStructureContext(tree,scope)}:{})}:{}),
      });
      if (latestTree.current?.id !== tree.id || latestTree.current.nodes !== tree.nodes || latestTree.current.propertyDefinitions !== tree.propertyDefinitions ||
          ((ai||management) && (current.current.scope!==scope || current.current.modal!==modal ||
          current.current.chatMode!==chatMode || current.current.chatMessage!==chatMessage)))
        throw Error(messages.theTreeChangedWhilePreparingTheRequest);
      if(ai||management||result.plan.operations.some((op:Plan["operations"][number])=>op.action==="delete")){
        if(management){
          const expected=resolveManagementAction(tree,management);
          if(result.mode!=="management"||JSON.stringify(result.plan.management)!==JSON.stringify(expected))throw Error(messages.assistantManagementUnsupported);
          const candidate=previewManagementAction(tree,expected);
          setChatManagementPreview(candidate.preview);
          managementRevision.current=tree;
        }else {const candidate=applyAssistantPlan(tree,result.plan,scope);setChatStructureImpacts(candidate.structureImpacts);managementRevision.current=tree;}
        schemaRevision.current=tree.propertyDefinitions;
        setChatPlan(result.plan);
        setChatRevision(tree.nodes);
        setChatPreview(true);
        return;
      }
      if (!commit(applyPlan(tree.nodes,result.plan.operations))) return;
      setChatPlan(result.plan);
      setChatRevision(tree.nodes);
      setChatMessageValue("");
      setNotice(messages.theRequestWasAppliedSaveToKeep);
    });
  }
  async function confirmChatPlan(){
    if(!chatPreview||!chatPlan||!tree||!owned) return;
    await run(async()=>{
      if(latestTree.current?.id!==tree.id||latestTree.current.nodes!==chatRevision||latestTree.current.propertyDefinitions!==schemaRevision.current||
         ((chatPlan.management||chatPlan.structureActions?.length||chatPlan.fieldEdits?.length)&&(latestTree.current!==managementRevision.current||current.current.scope!==(chatPlan.management?.scope??scope)||current.current.modal!==modal)))
        throw Error(messages.theTreeChangedAfterThisPlanWas);
      const candidate=chatPlan.management?previewManagementAction(tree,chatPlan.management):applyAssistantPlan(tree,chatPlan,scope);
      if(!commit(candidate.nodes,candidate.propertyDefinitions,chatPlan.structureActions?.length?candidate.relationTypes??[]:tree.relationTypes,chatPlan.structureActions?.length?candidate.nodeLevels:tree.nodeLevels))return;
      if(chatPlan.management?.kind==="deleteDefinitions"||chatPlan.fieldEdits?.some(f=>f.type!==undefined||f.options!==undefined))clearFilters?.();
      setChatManagementPreview(null);setChatStructureImpacts([]);
      setChatPreview(false);
      setChatPlan(null);
      setChatMessage("");
      setNotice(messages.theRequestWasAppliedSaveToKeep);
    });
  }
  function cancelChatPlan(){
    setChatPreview(false);setChatPlan(null);setChatRevision(null);setChatConsent(false);setChatManagementPreview(null);setChatStructureImpacts([]);
  }
  return {
    chatMessage,setChatMessage,chatMode,setChatMode,chatPlan,setChatPlan,chatRevision,setChatRevision,
    chat,chatConsent,setChatConsent,chatPreview,confirmChatPlan,cancelChatPlan,chatManagementPreview,chatStructureImpacts,
  };
}
