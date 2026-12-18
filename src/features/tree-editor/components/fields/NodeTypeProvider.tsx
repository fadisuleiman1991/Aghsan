"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useSavedState, useSettings } from "../../../preferences/settings-store";
import { usePreferences } from "../../../preferences/preferences";
import { type Node } from "../../../../domain/trees/model";
import { quizResults } from "../../../../domain/trees/quiz";
import { defaultTaskEffects, taskStatus } from "../../../../domain/trees/tasks";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { useWorkspace } from "../../../../workspace/context";

const noAnswers: Record<string, string> = {};
const noNodes: Node[] = [];

function useNodeTypes() {
  const { tree, activeType, user } = useWorkspace();
  const { ready, owner } = useSettings();
  const { answerDictionaries } = usePreferences();
  const prefix = "tree:" + (tree?.id ?? "none") + ":";
  const [answers, setAnswers] = useSavedState(prefix + "quizAnswers", noAnswers);
  const [effects, setEffects] = useSavedState(prefix + "taskEffects", defaultTaskEffects);
  const nodes = tree?.nodes ?? noNodes;
  const quiz = !isMetaTree(tree) && activeType?.semantics === "quiz";
  const tasks = !isMetaTree(tree) && activeType?.semantics === "tasks";
  const results = useMemo(
    () => quizResults(quiz ? nodes : noNodes, answers, answerDictionaries),
    [quiz, nodes, answers, answerDictionaries],
  );
  const counts = useMemo(() => {
    const next = { todo: 0, inProgress: 0, done: 0, blocked: 0 };
    if (tasks) for (const n of nodes) if (!n.shortcutTo && n.kind === "item") next[taskStatus(n)]++;
    return next;
  }, [tasks, nodes]);
  return {
    quiz,
    tasks,
    results,
    counts,
    answers,
    effects,
    setEffects,
    ready: ready && owner === (user?.id ?? null),
    setAnswer(id: string, value: string) {
      setAnswers((previous) => {
        const updated = { ...previous };
        if (value.trim())
          Object.defineProperty(updated, id, {
            value,
            enumerable: true,
            configurable: true,
            writable: true,
          });
        else delete updated[id];
        return updated;
      });
    },
    reset: () => setAnswers({}),
  };
}

const NodeTypes = createContext<ReturnType<typeof useNodeTypes> | null>(null);
export function NodeTypeProvider({ children }: { children: ReactNode }) {
  const value = useNodeTypes();
  return <NodeTypes.Provider value={value}>{children}</NodeTypes.Provider>;
}
export const useNodeTypeState = () => useContext(NodeTypes);
