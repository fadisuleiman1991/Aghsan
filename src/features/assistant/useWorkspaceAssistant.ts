"use client";
import { useState } from "react";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { Node, Tree } from "../../domain/trees/model";
import type { Language } from "../../shared/i18n/locales";
import type { Run } from "../../workspace/contracts";

import { descendants, nodeIndex } from "../../domain/trees/model";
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
}: Pick<Editor, "tree" | "owned" | "commit"> &
  Pick<Presentation, "scope"> & {
    latestTree: { current: Tree | null };
    language: Language;
    run: Run;
    setNotice: (message: string) => void;
  }) {
  const [chatMessage, setChatMessage] = useState(""),
    [chatMode, setChatMode] = useState("commands"),
    [chatPlan, setChatPlan] = useState<Plan | null>(null),
    [chatRevision, setChatRevision] = useState<Node[] | null>(null);
  async function chat() {
    if (!tree || !owned) return;
    await run(async () => {
      let context = tree.nodes;
      if (chatMode === "ai" && scope) {
        const ids = descendants(tree.nodes, scope);
        let parent = tree.nodes.find((n) => n.id === scope)?.parentId;
        const index = nodeIndex(tree.nodes);
        while (parent) {
          ids.add(parent);
          parent = index.byId.get(parent)?.parentId;
        }
        context = tree.nodes.filter((n) => ids.has(n.id));
      }
      const result = await api("/api/assistant", {
        treeId: tree.id,
        nodes: context,
        scope,
        message: chatMessage,
        mode: chatMode,
        language,
      });
      if (latestTree.current?.id !== tree.id || latestTree.current.nodes !== tree.nodes)
        throw Error(messages.theTreeChangedWhilePreparingTheRequest);
      if (!commit(applyPlan(tree.nodes, result.plan.operations))) return;
      setChatPlan(result.plan);
      setChatRevision(tree.nodes);
      setChatMessage("");
      setNotice(messages.theRequestWasAppliedSaveToKeep);
    });
  }

  return {
    chatMessage,
    setChatMessage,
    chatMode,
    setChatMode,
    chatPlan,
    setChatPlan,
    chatRevision,
    setChatRevision,
    chat,
  };
}
