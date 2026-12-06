"use client";
import { messages } from "../../../shared/i18n/translations";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import type { Node } from "../../../domain/trees/model";
import { taskLabels, taskStates, taskStatus, type TaskStatus } from "../../../domain/trees/tasks";
import { useNodeEditingState } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";

export default function TaskStatusField({ node }: { node: Node }) {
  const { $tr, tree, commit, owned } = useNodeEditingState();
  const { language, dataDictionary } = usePreferences();
  const status = taskStatus(node);
  const label = $tr(messages.taskStatusLabel) + ": " + translatedTreeText(node, node.name, language, dataDictionary);
  return owned ? (
    <select className="node-status" aria-label={label} title={label} value={status}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => {
        const status = event.target.value as TaskStatus;
        if (!tree) return;
        commit(tree.nodes.map((n) => n.id === node.id ? { ...n, status, done: status === "done" } : n));
      }}>
      {taskStates.map((value) => <option value={value} key={value}>{$tr(taskLabels[value])}</option>)}
    </select>
  ) : <span className="node-status">{$tr(taskLabels[status])}</span>;
}
