"use client";
import { useSystemNodeContext } from "../../app-management/SystemNodeContext";
import { usePreferences } from "../../preferences/preferences";
import { Link2 } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";
import type { Node } from "../../../domain/trees/model";
import { taskStatus } from "../../../domain/trees/tasks";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import TextReplacementHighlight from "./TextReplacementHighlight";
import { useWorkspace } from "../../../workspace/context";
import { useNodeTypeState } from "./fields/NodeTypeProvider";

export function StyledNodeName({ node, showSystemIcon = true }: { node: Node; showSystemIcon?: boolean }) {
  const { $tr,textReplacement } = useWorkspace();
  const Icon = useSystemNodeContext()?.iconFor?.(node.id);
  const state = useNodeTypeState();
  const { activeLanguage, dataDictionary } = usePreferences();
  const status = state?.tasks && !node.shortcutTo ? taskStatus(node) : undefined;
  const effect =
    status === "done" && state?.effects.strikeDone
      ? "done"
      : status === "blocked" && state?.effects.redBlocked
        ? "blocked"
        : undefined;
  return (
    <bdi data-task-effect={effect}>
      {node.shortcutTo && (
        <span title={$tr(messages.nodeShortcut)}>
          <Link2 className="system-node-icon" size={15} aria-label={$tr(messages.nodeShortcut)} />
        </span>
      )}
      {showSystemIcon && Icon && <Icon className="system-node-icon" size={15} aria-hidden="true" />}
      {textReplacement?<TextReplacementHighlight nodeId={node.id} field="name" text={translatedTreeText(node,node.name,activeLanguage,dataDictionary)}/>:translatedTreeText(node,node.name,activeLanguage,dataDictionary)}
    </bdi>
  );
}

export default function NodeIndicators({
  node,
  display = "summary",
}: {
  node: Node;
  display?: "summary" | "card-front" | "card-back";
}) {
  const { $tr } = useWorkspace();
  const state = useNodeTypeState();
  const { language } = usePreferences();
  if (!state?.quiz) return null;
  const result = state.results.scores.get(node.id);
  if (!result?.questions) return null;
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 4 });
  if (display !== "summary") {
    const possible = format.format(result.possible),
      earned = format.format(result.score),
      back = display === "card-back";
    const pointsLabel = $tr(messages.quizPoints) + ": " + possible;
    const label = back ? $tr(messages.quizGrade) + ": " + earned + ". " + pointsLabel : pointsLabel;
    return (
      <span className="node-score node-score-card" title={label}>
        <span className="node-score-reading">{label}</span>
        <bdi dir="ltr" aria-hidden="true">
          {back ? earned + "/" + possible : possible}
        </bdi>
      </span>
    );
  }
  return (
    <span className="node-score" title={$tr(messages.quizGrade) + " / " + $tr(messages.quizPoints)}>
      <span>{$tr(messages.quizGrade)}</span>{" "}
      <bdi>
        {format.format(result.score)} / {format.format(result.possible)}
      </bdi>
    </span>
  );
}
