"use client";
import { useManagementConfig } from "../../../app-management/useManagementConfig";
import { shortcutControlProps } from "../../editor-shortcuts";
import { useState, type CSSProperties } from "react";
import { ChartNoAxesColumnIncreasing } from "lucide-react";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import { flatten } from "../../../../domain/trees/model";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { meetsQuizPassMinimum } from "../../../../domain/trees/quiz";
import {
  groupTaskStages,
  orderedTaskStages,
  taskStageTitle,
} from "../../../../domain/trees/task-stages";
import { useNodeTypeState } from "../fields/NodeTypeProvider";
import Dialog from "../../../../shared/ui/Dialog";
import ConfirmationContent from "../../../../shared/ui/ConfirmationContent";
import ActionButton from "../../../../shared/ui/ActionButton";

export default function TreeProgress({
  labeled = false,
  onClose,
}: { labeled?: boolean; onClose?: () => void } = {}) {
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const { $tr, modal, tree } = useWorkspace();
  const { language, activeLanguage, dataDictionary } = usePreferences();
  const state = useNodeTypeState();
  const [dialog, setDialog] = useState<"progress" | "confirm" | null>(onClose ? "progress" : null);
  if (!state || (!state.quiz && !state.tasks)) return null;
  const label = $tr(state.quiz ? messages.quizResult : messages.taskProgress);
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 4 });
  const result = state.results.total;
  const totalMinimum = state.results.totalMinimum;
  const categoryOutcomes =
    state.quiz && dialog === "progress" && tree
      ? flatten(tree.nodes).flatMap(({ node, depth }) => {
          if (node.kind !== "category") return [];
          const minimum = state.results.minimums.get(node.id);
          const score = state.results.scores.get(node.id);
          return minimum !== undefined && score?.questions
            ? [{ node, depth, score: score.score, minimum }]
            : [];
        })
      : [];
  function outcome(score: number, minimum: number) {
    const passed = meetsQuizPassMinimum(score, minimum);
    return (
      <strong data-answer-outcome={passed ? "correct" : "incorrect"}>
        {$tr(passed ? messages.quizPassed : messages.quizFailed)}
      </strong>
    );
  }
  const taskStages =
    state.tasks && dialog === "progress"
      ? groupTaskStages(tree?.nodes ?? [], orderedTaskStages(tree?.taskStages), 0)
      : [];
  const taskTotal = Object.values(state.counts).reduce((total, count) => total + count, 0);
  const close = onClose ?? (() => setDialog(null));
  return (
    <>
      {!onClose && (
        <button
          type="button"
          className="icon-button"
          aria-label={label}
          {...shortcutControlProps(label, "results", shortcuts)}
          aria-haspopup="dialog"
          onClick={() => setDialog("progress")}
        >
          <ChartNoAxesColumnIncreasing size={17} />
          {labeled && <span className="workspace-action-label">{label}</span>}
        </button>
      )}
      {dialog && (
        <Dialog
          className="modal"
          open={!modal}
          title={dialog === "confirm" ? $tr(messages.quizReset) : label}
          onCloseRequest={dialog === "confirm" ? () => setDialog("progress") : close}
        >
          {dialog === "confirm" ? (
            <ConfirmationContent
              question={$tr(messages.quizResetConfirm)}
              confirmLabel={$tr(messages.quizReset)}
              cancelLabel={$tr(messages.cancel)}
              tone="danger"
              confirmDisabled={!state.ready}
              onConfirm={() => {
                state.reset();
                setDialog("progress");
              }}
              onCancel={() => setDialog("progress")}
            />
          ) : state.quiz ? (
            <>
              {result.questions ? (
                <dl className="progress-stats">
                  <div>
                    <dt>{$tr(messages.quizGrade)}</dt>
                    <dd>
                      <bdi>
                        {number.format(result.score)} / {number.format(result.possible)}
                      </bdi>
                    </dd>
                  </div>
                  <div>
                    <dt>{$tr(messages.quizAnswered)}</dt>
                    <dd>
                      <bdi>
                        {number.format(result.answered)} / {number.format(result.questions)}
                      </bdi>
                    </dd>
                  </div>
                  {totalMinimum !== undefined && (
                    <>
                      <div>
                        <dt>{$tr(messages.quizPassMinimum)}</dt>
                        <dd>
                          <bdi>{number.format(totalMinimum)}</bdi>
                        </dd>
                      </div>
                      {state.ready && (
                        <div>
                          <dt>{$tr(messages.quizOutcome)}</dt>
                          <dd>{outcome(result.score, totalMinimum)}</dd>
                        </div>
                      )}
                    </>
                  )}
                </dl>
              ) : (
                <p>{$tr(messages.quizNoQuestions)}</p>
              )}
              {state.ready && categoryOutcomes.length > 0 && (
                <details>
                  <summary>{$tr(messages.quizCategoryOutcomes)}</summary>
                  <dl className="progress-stats quiz-category-outcomes">
                    {categoryOutcomes.map(({ node, depth, score, minimum }) => (
                      <div
                        key={node.id}
                        className="quiz-category-result"
                        data-depth={depth}
                        style={{ "--ui-quiz-category-depth": depth } as CSSProperties}
                      >
                        <dt>
                          <bdi>{translatedTreeText(node, node.name, language, dataDictionary)}</bdi>
                          {depth > 6 && (
                            <small className="muted quiz-category-depth">
                              {$tr(messages.depth)} <bdi>{number.format(depth)}</bdi>
                            </small>
                          )}
                        </dt>
                        <dd>
                          <bdi>
                            {number.format(score)} / {number.format(minimum)}
                          </bdi>
                          {" · "}
                          {outcome(score, minimum)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
              <ActionButton
                type="button"
                className="button"
                disabled={!state.ready || !Object.keys(state.answers).length}
                onClick={() => setDialog("confirm")}
              >
                {$tr(messages.quizReset)}
              </ActionButton>
            </>
          ) : (
            <>
              <progress max={Math.max(taskTotal, 1)} value={state.counts.done} aria-label={label} />
              <dl className="progress-stats">
                {taskStages.map(({ stage, total }) => (
                  <div key={stage.id}>
                    <dt>{taskStageTitle(stage, $tr, activeLanguage)}</dt>
                    <dd>{number.format(total)}</dd>
                  </div>
                ))}
              </dl>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={state.effects.strikeDone}
                  disabled={!state.ready}
                  onChange={(event) =>
                    state.setEffects({ ...state.effects, strikeDone: event.target.checked })
                  }
                />
                {$tr(messages.taskStrikeEffect)}
              </label>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={state.effects.redBlocked}
                  disabled={!state.ready}
                  onChange={(event) =>
                    state.setEffects({ ...state.effects, redBlocked: event.target.checked })
                  }
                />
                {$tr(messages.taskRedEffect)}
              </label>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
