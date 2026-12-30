"use client";
import { useEffect, useId, useState } from "react";
import { messages } from "../../../../shared/i18n/translations";
import {
  configuredQuiz,
  encodeChoiceSelection,
  hasQuizOptions,
  quizChoiceIndices,
  maxAnswerLength,
  scoreNodeAnswer,
  type Quiz,
} from "../../../../domain/trees/quiz";
import { getLocale } from "../../../../shared/i18n/locales";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { usePreferences } from "../../../preferences/preferences";
import type { Node } from "../../../../domain/trees/model";
import { useWorkspace } from "../../../../workspace/context";
import TextReplacementHighlight from "../TextReplacementHighlight";
import { useNodeTypeState } from "../fields/NodeTypeProvider";

export default function QuizFace({
  node,
  back,
  measure = false,
  allowUngraded = false,
}: {
  node: Node;
  back: boolean;
  measure?: boolean;
  allowUngraded?: boolean;
}) {
  const state = useNodeTypeState();
  const configured = state?.quiz ? configuredQuiz(node) : undefined;
  const q = configured ?? (state?.quiz && allowUngraded && node.quiz?.prompt.trim() ? node.quiz : undefined);
  if (!q || !state) return null;
  const answer = Object.hasOwn(state.answers, node.id) ? state.answers[node.id] : "";
  return (
    <QuizQuestion
      key={node.id}
      node={node}
      q={q}
      back={back}
      measure={measure}
      answer={answer}
      ready={state.ready && !!configured}
      save={(value) => state.setAnswer(node.id, value)}
    />
  );
}

export function QuizQuestion({
  node,
  q,
  back,
  measure = false,
  exam = false,
  answer,
  ready,
  save,
}: {
  node: Node;
  q: Quiz;
  back: boolean;
  measure?: boolean;
  exam?: boolean;
  answer: string;
  ready: boolean;
  save: (answer: string) => void;
}) {
  const { $tr,textReplacement } = useWorkspace();
  const { language, activeLanguage, dataDictionary, answerDictionaries } = usePreferences();
  const { direction } = getLocale(language);
  const displayText = (source: string) =>
    translatedTreeText(node, source, activeLanguage, dataDictionary);
  const single = q.kind === "singleChoice";
  const group = useId();
  const correctChoices =
    back && hasQuizOptions(q.kind) ? new Set(quizChoiceIndices(q, q.correct)) : new Set<number>();
  const selectedChoices = hasQuizOptions(q.kind)
    ? new Set(quizChoiceIndices(q, answer))
    : new Set<number>();
  const [pending, setPending] = useState(answer);
  useEffect(() => setPending(answer), [answer]);
  const grade = back ? scoreNodeAnswer(node, q, answer, answerDictionaries) : undefined;
  const frozen = measure || back || !ready;
  const feedback = grade === undefined ? undefined : grade ? "correct" : "incorrect";
  return (
    <fieldset
      className="quiz-face"
      dir={direction}
      onClick={(event) => event.stopPropagation()}
      onDragStart={(event) => {
        if ((event.target as Element).closest("input,button")) event.preventDefault();
      }}
    >
      <legend>
        <bdi>{textReplacement?<TextReplacementHighlight nodeId={node.id} field="quizPrompt" text={displayText(q.prompt)}/>:displayText(q.prompt)}</bdi>
      </legend>
      {hasQuizOptions(q.kind) ? (
        <div className="quiz-options">
          {q.choices.map((choice, index) => {
            if (!choice) return null;
            const correct = correctChoices.has(index);
            const selected = selectedChoices.has(index);
            const outcome =
              back && correct ? "correct" : back && selected ? "incorrect" : undefined;
            return (
              <label className="quiz-option" key={index} data-answer-outcome={outcome}>
                <input
                  type={single ? "radio" : "checkbox"}
                  name={single ? group : undefined}
                  value={index}
                  disabled={frozen}
                  checked={back ? correct : selected}
                  onChange={(event) => {
                    if (frozen) return;
                    if (single) {
                      if (event.target.checked) save(String(index));
                      return;
                    }
                    const next = new Set(selectedChoices);
                    if (event.target.checked) next.add(index);
                    else next.delete(index);
                    save(encodeChoiceSelection(next));
                  }}
                />
                <bdi dir={direction}>{textReplacement?<TextReplacementHighlight nodeId={node.id} field="quizOptions" text={displayText(choice)}/>:displayText(choice)}</bdi>
                {outcome && (
                  <span className="quiz-feedback-label">
                    {$tr(
                      outcome === "correct"
                        ? messages.quizCorrectFeedback
                        : messages.quizWrongFeedback,
                    )}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      ) : (
        <label>
          {$tr(back ? messages.quizCorrect : messages.quizYourAnswer)}
          <input
            type="text"
            dir={direction}
            maxLength={maxAnswerLength}
            readOnly={frozen}
            disabled={measure}
            data-answer-outcome={back ? "correct" : undefined}
            value={back ? displayText(q.correct) : exam ? answer : pending}
            onChange={(event) => {
              const value = event.target.value;
              if (exam) {
                save(value);
                return;
              }
              setPending(value);
              if (!value.trim() && answer) save("");
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.nativeEvent.isComposing &&
                !exam &&
                !frozen &&
                pending.trim()
              ) {
                event.preventDefault();
                save(pending);
              }
            }}
          />
        </label>
      )}
      {!back && !exam && (
        <div className="inline quiz-answer-actions">
          {q.kind === "value" && (
            <button
              type="button"
              className="button"
              disabled={frozen || !pending.trim() || pending === answer}
              onClick={() => save(pending)}
            >
              {$tr(messages.quizSubmitAnswer)}
            </button>
          )}
          {answer && (
            <button
              type="button"
              className="text-button"
              disabled={frozen}
              onClick={() => save("")}
            >
              {$tr(messages.quizClearAnswer)}
            </button>
          )}
        </div>
      )}
      {back && (
        <>
          {grade === false && q.kind === "value" && (
            <p data-answer-outcome="incorrect">
              {$tr(messages.quizYourAnswer)}: <bdi dir={direction}>{answer}</bdi>
            </p>
          )}
          {feedback && (
            <p className="quiz-feedback-label" data-answer-outcome={feedback}>
              {$tr(grade ? messages.quizCorrectFeedback : messages.quizWrongFeedback)}
            </p>
          )}
          {q.correctExplanation && (
            <p>
              <strong>{$tr(messages.quizCorrectExplanation)}: </strong>
              <bdi dir={direction}>{displayText(q.correctExplanation)}</bdi>
            </p>
          )}
          {grade === false && q.wrongExplanation && (
            <p>
              <strong>{$tr(messages.quizWrongExplanation)}: </strong>
              <bdi dir={direction}>{displayText(q.wrongExplanation)}</bdi>
            </p>
          )}
        </>
      )}
    </fieldset>
  );
}
