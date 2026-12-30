"use client";
import {CompactField} from "../../../../shared/ui/CompactField";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { useId } from "react";
import { Trash2 } from "lucide-react";
import { messages } from "../../../../shared/i18n/translations";
import {
  choiceSelectionIndices,
  encodeChoiceSelection,
  emptyQuiz,
  hasQuizOptions,
  quizKinds,
  maxChoices,
  maxAnswerLength,
  maxQuizPassMinimum,
  configuredQuiz,
  type Quiz,
} from "../../../../domain/trees/quiz";
import { quizKindLabel } from "../../../../domain/trees/quiz-columns";
import {
  assignTaskStage,
  currentTaskStage,
  orderedTaskStages,
  taskStageTitle,
} from "../../../../domain/trees/task-stages";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { getLocale } from "../../../../shared/i18n/locales";
import { usePreferences } from "../../../preferences/preferences";
import type { Node } from "../../../../domain/trees/model";
import { useWorkspace } from "../../../../workspace/context";

export default function NodeTypeFields({
  draft,
  setDraft,
}: {
  draft: Node;
  setDraft: (draft: Node) => void;
}) {
  const { $tr, tree, activeType } = useWorkspace();
  const correctGroup = useId();
  const { language, activeLanguage } = usePreferences();
  const { direction } = getLocale(language);
  if (isMetaTree(tree)) return null;
  if (activeType?.semantics === "tasks") {
    if (draft.kind !== "item") return null;
    const stages = orderedTaskStages(tree?.taskStages);
    return (
      <CompactField label={$tr(messages.taskStatusLabel)}>
              <FieldMenu
          value={currentTaskStage(draft, stages).id}
          onValueChange={(id) => {
            const stage = stages.find((candidate) => candidate.id === id);
            if (stage) setDraft(assignTaskStage(draft, stage));
          }}
        >
          {stages.map((stage) => (
            <option key={stage.id} value={stage.id}>
              {taskStageTitle(stage, $tr, activeLanguage)}
            </option>
          ))}
        </FieldMenu>
      </CompactField>
    );
  }
  if (activeType?.semantics !== "quiz") return null;
  if (draft.kind === "category")
    return (
      <fieldset className="quiz-editor">
        <legend>{$tr(messages.quizType)}</legend>
        <CompactField label={$tr(messages.quizPassMinimum)}>
              <input
            type="number"
            min={0}
            max={maxQuizPassMinimum}
            step="any"
            value={draft.quizPassMinimum ?? ""}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              setDraft({ ...draft, quizPassMinimum: Number.isFinite(value) ? value : undefined });
            }}
          />
          <small className="action-hint">{$tr(messages.quizPassMinimumHint)}</small>
        </CompactField>
      </fieldset>
    );
  const q = draft.quiz ?? emptyQuiz;
  const single = q.kind === "singleChoice";
  const correctIndices = hasQuizOptions(q.kind)
    ? new Set(choiceSelectionIndices(q.correct))
    : new Set<number>();
  const update = (patch: Partial<Quiz>) => setDraft({ ...draft, quiz: { ...q, ...patch } });
  return (
    <fieldset className="quiz-editor">
      <legend>{$tr(messages.quizType)}</legend>
      <div className="form-grid">
        <CompactField label={$tr(messages.quizPoints)}>
              <input
            type="number"
            min={0}
            max={100000}
            step="any"
            value={q.points}
            onChange={(event) => update({ points: Number(event.target.value) })}
          />
        </CompactField>
        <CompactField label={$tr(messages.quizKind)}>
              <FieldMenu
            value={q.kind}
            onValueChange={(fieldValue) => {
              const kind = fieldValue as Quiz["kind"];
              const compatible =
                hasQuizOptions(q.kind) &&
                hasQuizOptions(kind) &&
                (kind !== "singleChoice" || correctIndices.size === 1);
              update({ kind, correct: compatible ? q.correct : "" });
            }}
          >
            {quizKinds.map((kind) => (
              <option key={kind} value={kind}>
                {quizKindLabel(kind, $tr)}
              </option>
            ))}
          </FieldMenu>
        </CompactField>
      </div>
      <label>
        {$tr(messages.quizPrompt)}
        <textarea
          rows={2}
          maxLength={4000}
          value={q.prompt}
          onChange={(event) => update({ prompt: event.target.value })}
        />
      </label>
      {hasQuizOptions(q.kind) ? (
        <fieldset>
          <legend>{$tr(messages.quizOptions)}</legend>
          <p className="action-hint quiz-editor-hint">
            {$tr(single ? messages.quizMarkCorrectChoice : messages.quizMarkCorrectChoices)}
          </p>
          <div className="quiz-choice-editor-list">
            {q.choices.map((choice, index) => {
              const selected = correctIndices.has(index);
              return (
                <div className="quiz-choice-editor" key={index}>
                  <input
                    type={single ? "radio" : "checkbox"}
                    name={single ? correctGroup : undefined}
                    checked={selected}
                    disabled={!choice.trim() && !selected}
                    aria-label={$tr(messages.quizCorrect) + " " + (index + 1)}
                    onChange={(event) => {
                      if (single) {
                        if (event.target.checked) update({ correct: String(index) });
                        return;
                      }
                      const next = new Set(correctIndices);
                      if (event.target.checked) next.add(index);
                      else next.delete(index);
                      update({ correct: encodeChoiceSelection(next) });
                    }}
                  />
                  <input
                    dir={direction}
                    aria-label={$tr(messages.quizOptions) + " " + (index + 1)}
                    value={choice}
                    maxLength={maxAnswerLength}
                    onChange={(event) =>
                      update({
                        choices: q.choices.map((previous, i) =>
                          i === index ? event.target.value : previous,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="icon-button danger"
                    disabled={q.choices.length <= 2}
                    aria-label={$tr(messages.quizRemoveOption) + " " + (index + 1)}
                    title={$tr(messages.quizRemoveOption)}
                    onClick={() =>
                      update({
                        choices: q.choices.filter((_, i) => i !== index),
                        correct: encodeChoiceSelection(
                          [...correctIndices]
                            .filter((i) => i !== index)
                            .map((i) => (i > index ? i - 1 : i)),
                        ),
                      })
                    }
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="button"
            disabled={q.choices.length >= maxChoices}
            onClick={() => update({ choices: [...q.choices, ""] })}
          >
            {$tr(messages.quizAddOption)}
          </button>
        </fieldset>
      ) : (
        <CompactField label={$tr(messages.quizCorrect)}>
              <input
            dir={direction}
            value={q.correct}
            maxLength={maxAnswerLength}
            onChange={(event) => update({ correct: event.target.value })}
          />
        </CompactField>
      )}
      <label>
        {$tr(messages.quizCorrectExplanation)}
        <textarea
          dir={direction}
          rows={2}
          maxLength={4000}
          value={q.correctExplanation}
          onChange={(event) => update({ correctExplanation: event.target.value })}
        />
      </label>
      <label>
        {$tr(messages.quizWrongExplanation)}
        <textarea
          dir={direction}
          rows={2}
          maxLength={4000}
          value={q.wrongExplanation}
          onChange={(event) => update({ wrongExplanation: event.target.value })}
        />
      </label>
      {!configuredQuiz({
        ...draft,
        quiz: {
          ...q,
          prompt: q.prompt.trim(),
          correct: q.correct.trim(),
          choices: q.choices.map((choice) => choice.trim()),
        },
      }) && <p className="muted">{$tr(messages.quizUnconfigured)}</p>}
    </fieldset>
  );
}
