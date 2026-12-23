"use client";
import { useState } from "react";
import { BarChart3, Trash2 } from "lucide-react";
import { removeExamRecord, type ExamResult } from "../../../../domain/trees/quiz-exam";
import {
  emptyExamHistory,
  validExamHistory,
  visibleExamTotals,
  type ExamSettings,
} from "../../../../shared/preferences/quiz-exam-history";
import { messages } from "../../../../shared/i18n/translations";
import ActionButton from "../../../../shared/ui/ActionButton";
import ConfirmationContent from "../../../../shared/ui/ConfirmationContent";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import { useSavedState } from "../../../preferences/settings-store";

export function useExamHistory(treeId: string, ready: boolean) {
  const [stored, set] = useSavedState("tree:" + treeId + ":quizExam", emptyExamHistory);
  return [ready && validExamHistory(stored) ? stored : emptyExamHistory, set] as const;
}

export function QuizExamResultStats({
  result,
  settings,
}: {
  result: ExamResult;
  settings: ExamSettings;
}) {
  const { $tr } = useWorkspace();
  const { language } = usePreferences();
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 4 });
  const percent = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 4 });
  const ratio = (a: number, b: number) => (
    <bdi dir="ltr">
      {number.format(a)} / {number.format(b)}
    </bdi>
  );
  return (
    <dl className="progress-stats">
      <div>
        <dt>{$tr(messages.quizAnswered)}</dt>
        <dd>{ratio(result.correct + result.incorrect, settings.count)}</dd>
      </div>
      <div>
        <dt>{$tr(messages.quizCorrectCount)}</dt>
        <dd>{number.format(result.correct)}</dd>
      </div>
      <div>
        <dt>{$tr(messages.quizIncorrectCount)}</dt>
        <dd>{number.format(result.incorrect)}</dd>
      </div>
      <div>
        <dt>{$tr(messages.quizGrade)}</dt>
        <dd>
          {ratio(result.score, result.possible)} · <bdi>{percent.format(result.percent / 100)}</bdi>
        </dd>
      </div>
      <div>
        <dt>{$tr(messages.quizPassMinimum)}</dt>
        <dd>
          {settings.minimumPoints === undefined ? (
            <bdi>{percent.format(settings.minimumPercent / 100)}</bdi>
          ) : (
            ratio(settings.minimumPoints, result.possible)
          )}
        </dd>
      </div>
      <div>
        <dt>{$tr(messages.quizOutcome)}</dt>
        <dd>
          <strong data-answer-outcome={result.passed ? "correct" : "incorrect"}>
            {$tr(result.passed ? messages.quizPassed : messages.quizFailed)}
          </strong>
        </dd>
      </div>
    </dl>
  );
}

export default function QuizExamHistory({ treeId, ready }: { treeId: string; ready: boolean }) {
  const { $tr } = useWorkspace();
  const { language } = usePreferences();
  const [history, setHistory] = useExamHistory(treeId, ready);
  const [confirm, setConfirm] = useState<string>();
  const number = new Intl.NumberFormat(language);
  const date = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  const records = history.records ?? [];
  const totals = visibleExamTotals(history);
  return (
    <section className="quiz-exam-history">
      <h3>
        <BarChart3 size={17} aria-hidden /> {$tr(messages.quizExamPast)}
      </h3>
      <dl className="progress-stats">
        <div>
          <dt>{$tr(messages.quizExamHistory)}</dt>
          <dd>
            <bdi dir="ltr">
              {number.format(totals.passed)} / {number.format(totals.completed)}
            </bdi>
          </dd>
        </div>
      </dl>
      {!records.length && <p>{$tr(messages.quizExamNoHistory)}</p>}
      {records
        .slice()
        .reverse()
        .map((entry) => (
          <details key={entry.id} className="quiz-exam-history-entry">
            <summary>
              <bdi>{date.format(entry.completedAt)}</bdi> ·{" "}
              {$tr(entry.passed ? messages.quizPassed : messages.quizFailed)}
            </summary>
            <QuizExamResultStats result={entry} settings={entry.settings} />
            {confirm === entry.id ? (
              <ConfirmationContent
                question={$tr(messages.quizExamDeleteConfirm)}
                confirmLabel={$tr(messages.quizExamDelete)}
                cancelLabel={$tr(messages.cancel)}
                tone="danger"
                confirmDisabled={!ready}
                onConfirm={() => {
                  if (!ready) return;
                  setHistory((previous) =>
                    validExamHistory(previous) ? removeExamRecord(previous, entry.id) : previous,
                  );
                  setConfirm(undefined);
                }}
                onCancel={() => setConfirm(undefined)}
              />
            ) : (
              <ActionButton
                className="button"
                disabled={!ready}
                onClick={() => setConfirm(entry.id)}
              >
                <Trash2 size={16} aria-hidden />
                {$tr(messages.quizExamDelete)}
              </ActionButton>
            )}
          </details>
        ))}
    </section>
  );
}
