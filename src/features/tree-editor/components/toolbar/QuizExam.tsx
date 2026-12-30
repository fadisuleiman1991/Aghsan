"use client";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";
import {CompactField} from "../../../../shared/ui/CompactField";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ChevronLeft, ChevronRight, Send } from "lucide-react";
import type { Node } from "../../../../domain/trees/model";
import {
  examPool,
  examPossible,
  restoreExamQuestions,
  gradeExam,
  recordCompletedExam,
  type ExamQuestion,
  type ExamResult,
} from "../../../../domain/trees/quiz-exam";
import {
  analyzeExamPlan,
  drawPlannedExam,
  type ExamPlan,
} from "../../../../domain/trees/quiz-exam-plan";
import { hasQuizOptions, quizChoiceIndices } from "../../../../domain/trees/quiz";
import { messages } from "../../../../shared/i18n/translations";
import {
  cleanExamSettings,
  emptyExamHistory,
  validExamHistory,
  visibleExamTotals,
  validExamSettings,
  type ExamDraft,
  type ExamSettings,
} from "../../../../shared/preferences/quiz-exam-history";
import ActionButton from "../../../../shared/ui/ActionButton";
import Dialog from "../../../../shared/ui/Dialog";
import { QuizExamResultStats, useExamHistory } from "./QuizExamHistory";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import MediaPreview from "../cards/MediaPreview";
import { QuizQuestion } from "../cards/QuizFace";

type Attempt = { questions: ExamQuestion[]; settings: ExamSettings };
const numeric = (value: string | number) => (String(value).trim() ? Number(value) : NaN);

export default function QuizExam({
  treeId,
  nodes,
  ready,
  onBack,
  onClose,
  open,
  plan,
  onSavePlan,
}: {
  treeId: string;
  nodes: readonly Node[];
  ready: boolean;
  onBack: () => void;
  onClose: () => void;
  open: boolean;
  plan?: ExamPlan;
  onSavePlan?: (plan: ExamPlan) => void;
}) {
  const { $tr } = useWorkspace();
  const { answerDictionaries, language } = usePreferences();
  const [history, setHistory] = useExamHistory(treeId, ready);
  const pool = useMemo(() => examPool(nodes), [nodes]);
  const savedSettings = plan ?? history.settings;
  const defaultCount = plan?.count ?? (Math.min(savedSettings?.count ?? 10, pool.length) || "");
  const [totalInput, setTotal] = useState<string>();
  const [staged, setStaged] = useState(false);
  const [count, setCount] = useState<string>();
  const [mode, setMode] = useState<"percent" | "points">();
  const [percentInput, setPercent] = useState<string>();
  const [pointsInput, setPoints] = useState<string>();
  const [newSetup, setNewSetup] = useState(false);
  const [attempt, setAttempt] = useState<Attempt>();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [result, setResult] = useState<ExamResult>();
  const finished = useRef(false);
  const questionContent = useRef<HTMLDivElement>(null);
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 4 });
  const active = attempt?.questions[index];
  const draft = history.draft;
  const restored = useMemo(() => draft && restoreExamQuestions(pool, draft), [pool, draft]);
  const countValue = numeric(count ?? defaultCount);
  const total = totalInput ?? savedSettings?.totalPoints ?? "";
  const totalPoints = String(total).trim() ? numeric(total) : undefined;
  const limits = useMemo(
    () => analyzeExamPlan(nodes, pool, { count: countValue, minimumPercent: 0, totalPoints }),
    [nodes, pool, countValue, totalPoints],
  );
  const pointsMax = limits.maxPoints;
  const selectedMode = mode ?? (savedSettings?.minimumPoints !== undefined ? "points" : "percent");
  const pointMinimum = pointsInput ?? savedSettings?.minimumPoints ?? pointsMax;
  const percentMinimum = percentInput ?? savedSettings?.minimumPercent ?? 80;
  const configured: ExamPlan = selectedMode === "points"
    ? { count: countValue, minimumPoints: numeric(pointMinimum), ...(totalPoints === undefined ? {} : { totalPoints }) }
    : { count: countValue, minimumPercent: numeric(percentMinimum), ...(totalPoints === undefined ? {} : { totalPoints }) };
  const valid = (totalPoints === undefined || (Number.isFinite(totalPoints) && totalPoints > 0)) &&
    limits.valid && validExamSettings(configured, pool.length) &&
    (configured.minimumPoints === undefined || configured.minimumPoints <= pointsMax);

  useLayoutEffect(() => {
    if (!active || result) return;
    questionContent.current?.closest(".dialog-body")?.scrollTo({ top: 0 });
    questionContent.current?.focus({ preventScroll: true });
  }, [active, result]);

  function persistProgress(
    current: Attempt,
    position: number,
    values: ReadonlyMap<string, string>,
  ) {
    const next: ExamDraft = {
      settings: current.settings,
      questionIds: current.questions.map(({ node }) => node.id),
      index: position,
      answers: Array.from(values),
    };
    setHistory((previous) => ({
      ...(validExamHistory(previous) ? previous : emptyExamHistory),
      draft: next,
    }));
  }

  function loadAttempt(current: Attempt, position: number, values: ReadonlyMap<string, string>) {
    setAttempt(current);
    setAnswers(values);
    setIndex(position);
    setResult(undefined);
    finished.current = false;
  }

  function begin() {
    if (!ready || !valid) return;
    const questions = drawPlannedExam(nodes, pool, configured);
    if (questions.length !== configured.count) return;
    const current = { questions, settings: cleanExamSettings(configured) };
    const values = new Map<string, string>();
    persistProgress(current, 0, values);
    loadAttempt(current, 0, values);
  }

  function navigate(position: number) {
    if (!attempt || !ready || position < 0 || position >= attempt.questions.length) return;
    persistProgress(attempt, position, answers);
    setIndex(position);
  }

  const unanswered = (attempt?.questions ?? []).flatMap(({ node, quiz }, position) => {
    const value = answers.get(node.id);
    return value?.trim() && (!hasQuizOptions(quiz.kind) || quizChoiceIndices(quiz, value).length)
      ? []
      : [position];
  });
  const firstUnanswered = unanswered[0];
  const complete = !!attempt && firstUnanswered === undefined;

  function finish() {
    if (!ready || !attempt || finished.current) return;
    const outcome = gradeExam(attempt.questions, answers, attempt.settings, answerDictionaries);
    if (!outcome) return;
    finished.current = true;
    const record = { id: crypto.randomUUID(), completedAt: Date.now() };
    setHistory((previous) =>
      recordCompletedExam(
        validExamHistory(previous) ? previous : emptyExamHistory,
        attempt.settings,
        outcome,
        record,
      ),
    );
    setResult(outcome);
  }

  const ratio = (a: number, b: number) => (
    <bdi dir="ltr">
      {number.format(a)} / {number.format(b)}
    </bdi>
  );

  const totals = visibleExamTotals(history);
  const stats = (
    <dl className="progress-stats" aria-live="polite">
      <div>
        <dt>{$tr(messages.quizExamHistory)}</dt>
        <dd>{ratio(totals.passed, totals.completed)}</dd>
      </div>
    </dl>
  );

  const examDialog = (body: React.ReactNode, footer?: React.ReactNode) => (
    <Dialog
      className={footer ? "modal quiz-exam-active" : "modal"}
      title={$tr(messages.quizExam)}
      headingActions={!attempt&&!result?<ContextHelpButton topic="quizSetup"/>:undefined}
      open={open}
      onCloseRequest={onClose}
      footer={footer}
    >
      {body}
    </Dialog>
  );

  if (result && attempt)
    return examDialog(
      <>
        <QuizExamResultStats result={result} settings={attempt.settings} />
        {stats}
        <div className="inline quiz-exam-actions">
          <ActionButton
            className="primary button"
            onClick={() => {
              setNewSetup(true);
              setAttempt(undefined);
              setResult(undefined);
            }}
          >
            {$tr(messages.quizExamAnother)}
          </ActionButton>
          <ActionButton className="button" onClick={onBack}>
            {$tr(messages.quizResult)}
          </ActionButton>
        </div>
      </>,
    );

  if (active && attempt)
    return examDialog(
      <div
        key={active.node.id}
        ref={questionContent}
        tabIndex={-1}
        aria-label={$tr(messages.quizPrompt)}
      >
        <p role="status">
          {$tr(messages.quizPrompt)} {ratio(index + 1, attempt.questions.length)}
          {attempt.settings.minimumPoints !== undefined && (
            <>
              {" "}
              · {$tr(messages.quizPassMinimum)}{" "}
              {ratio(attempt.settings.minimumPoints, examPossible(attempt.questions, attempt.settings))}
            </>
          )}
        </p>
        {active.node.image && (
          <MediaPreview
            scopedPlayback
            src={active.node.image}
            label={$tr(messages.quizPrompt)}
            className="node-image quiz-exam-media"
          />
        )}
        <QuizQuestion
          key={active.node.id}
          node={active.node}
          q={active.quiz}
          answer={answers.get(active.node.id) ?? ""}
          back={false}
          ready={ready}
          exam
          save={(value) => {
            if (!ready) return;
            const next = new Map(answers);
            if (value) next.set(active.node.id, value);
            else next.delete(active.node.id);
            setAnswers(next);
            persistProgress(attempt, index, next);
          }}
        />
      </div>,
      <>
        <p className="quiz-exam-answer-count" role="status">
          {$tr(messages.quizAnswered)}{" "}
          {ratio(attempt.questions.length - unanswered.length, attempt.questions.length)}
        </p>
        <div className="quiz-exam-nav">
          <ActionButton
            className="button"
            disabled={!ready || index === 0}
            onClick={() => navigate(index - 1)}
          >
            <ChevronLeft className="quiz-exam-direction" size={16} aria-hidden />
            {$tr(messages.quizExamPrevious)}
          </ActionButton>
          <ActionButton
            className="button"
            disabled={!ready || index + 1 >= attempt.questions.length}
            onClick={() => navigate(index + 1)}
          >
            {$tr(messages.quizExamNext)}
            <ChevronRight className="quiz-exam-direction" size={16} aria-hidden />
          </ActionButton>
          {firstUnanswered !== undefined && index > firstUnanswered ? (
            <ActionButton
              className="button"
              disabled={!ready}
              onClick={() => navigate(firstUnanswered)}
            >
              <ArrowDownToLine size={16} aria-hidden />
              {$tr(messages.quizExamFirstUnanswered)}
            </ActionButton>
          ) : (
            <span aria-hidden />
          )}
          {complete ? (
            <ActionButton className="primary button" disabled={!ready} onClick={finish}>
              <Send size={16} aria-hidden />
              {$tr(messages.quizExamFinish)}
            </ActionButton>
          ) : (
            <span aria-hidden />
          )}
        </div>
      </>,
    );

  if (draft && !newSetup)
    return examDialog(
      <>
        <p role="status">{$tr(restored ? messages.quizExamPaused : messages.quizExamChanged)}</p>
        <div className="inline quiz-exam-actions">
          {restored && (
            <ActionButton
              className="primary button"
              onClick={() =>
                loadAttempt(
                  { questions: restored, settings: draft.settings },
                  draft.index,
                  new Map(draft.answers),
                )
              }
            >
              {$tr(messages.quizExamResume)}
            </ActionButton>
          )}
          <ActionButton className="button" onClick={() => setNewSetup(true)}>
            {$tr(messages.quizExamAnother)}
          </ActionButton>
          <ActionButton className="button" onClick={onBack}>
            {$tr(messages.quizResult)}
          </ActionButton>
        </div>
        {stats}
      </>,
    );

  return examDialog(
    <>
      {pool.length > 0 ? (
        <form
          className="quiz-exam-setup"
          onSubmit={(event) => {
            event.preventDefault();
            begin();
          }}
        >
          <CompactField label={$tr(messages.quizExamCount)}>
              <input
              type="number"
              min={1}
              max={pool.length}
              step={1}
              required
              value={count ?? defaultCount}
              onChange={(event) => { setStaged(false); setCount(event.target.value); }}
            />
          </CompactField>
          <CompactField label={$tr(messages.quizExamTotalPoints)}>
              <input
              type="number"
              data-exam-total-points=""
              min={0}
              step="any"
              value={total}
              placeholder={$tr(messages.quizExamAutoTotal)}
              onChange={(event) => {
                setStaged(false);
                setTotal(event.currentTarget.value);
              }}
            />
          </CompactField>
          <label>
            {$tr(messages.quizExamPassMode)}
            <select
              value={selectedMode}
              onChange={(event) => {
                setStaged(false);
                setMode(event.target.value === "points" ? "points" : "percent");
              }}
            >
              <option value="percent">{$tr(messages.quizExamPercentMode)}</option>
              <option value="points">{$tr(messages.quizExamPointsMode)}</option>
            </select>
          </label>
          {selectedMode === "points" ? (
            <CompactField label={$tr(messages.quizExamMinimumPoints)}>
              <input
                type="number"
                min={0}
                max={pointsMax}
                step="any"
                required
                value={pointMinimum}
                onChange={(event) => { setStaged(false); setPoints(event.target.value); }}
              />
            </CompactField>
          ) : (
            <CompactField label={$tr(messages.quizExamMinimum)}>
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                required
                value={percentMinimum}
                onChange={(event) => { setStaged(false); setPercent(event.target.value); }}
              />
            </CompactField>
          )}
          {!valid && <p className="form-error" role="status">{$tr(messages.quizExamPlanInvalid)}</p>}
          <div className="inline quiz-exam-actions">
            <ActionButton className="primary button" type="submit" disabled={!ready || !valid}>
              {$tr(messages.quizExamStart)}
            </ActionButton>
            <ActionButton className="button" onClick={onBack}>
              {$tr(messages.quizResult)}
            </ActionButton>
            {onSavePlan && (
              <ActionButton
                className="button"
                disabled={!ready || !valid || staged}
                onClick={() => {
                  onSavePlan(configured);
                  setStaged(true);
                }}
              >
                {$tr(staged ? messages.quizExamPlanStaged : messages.quizExamApplyPlan)}
              </ActionButton>
            )}
          </div>
        </form>
      ) : (
        <p>{$tr(messages.quizNoQuestions)}</p>
      )}
    </>,
  );
}
